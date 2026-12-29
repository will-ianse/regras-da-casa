// =============================================================================
// Bestiário — registro: configurações, atalho, botões e ganchos
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { registrarDadosBestiario, registrarSocketBestiario, registrarEncontro, opcoes, souGMAtivo, acharPorChave } from "./dados.js";
import { abrirBestiario, redesenharBestiario, escolherFormas, registrarFormas, editarOpcoes } from "./janela.js";
import { pedirTeste, aoRenderizarRK, aoCriarRolagem, testeFimDeCombate } from "./recordar.js";
import { escolherInfos } from "./escolher.js";
import { chaveDoAtor } from "./ficha.js";
import { registrarTaumaturgoInit, registrarTaumaturgoReady } from "../pontes/taumaturgo.js";
import { itemCabecalho } from "../../../rotr-sistemas-casa/scripts/cabecalho.js";

const PARCIAIS = {
  "bt-aprox": `<i class="fa-solid fa-book-open-reader bt-est-i" data-tooltip="{{#if @root.gmVendo}}O grupo sabe por alto: {{est.txt}}{{else}}Sabem por alto, sem certeza{{/if}}{{#if est.origem}} ({{est.origem}}){{/if}}"></i>`,
  "bt-olho": `<a class="bt-olho {{#unless rev}}fechado{{/unless}}" data-action="olho" data-k="{{k}}" data-tooltip="{{#if rev}}O grupo sabe (clique para esconder){{else}}Escondido (clique para revelar){{/if}}"><i class="fa-solid {{#if rev}}fa-eye{{else}}fa-eye-slash{{/if}}"></i></a>`,
  "bt-olho-bloco": `<a class="bt-olho bt-olho-bloco {{#if oculto}}fechado{{/if}}" data-action="olhoBloco" data-bloco="{{bl}}" {{#if salv}}data-salv="1"{{/if}} data-tooltip="{{#if oculto}}Revelar o bloco todo{{else}}Esconder o bloco todo{{/if}}"><i class="fa-solid fa-layer-group"></i></a>`,
  "bt-lista": `<div class="bt-sec"><div class="bt-sec-t"><i class="fa-solid {{i}}"></i> {{t}}{{#if @root.gmVendo}}{{#unless b.vazio}}{{> bt-olho-bloco bl=bl oculto=b.oculto}}{{/unless}}{{/if}}</div>
    <div class="bt-chips">{{#each b.itens}}<span class="bt-chip {{#unless rev}}bt-oculto{{/unless}} {{#if aprox}}bt-aprox{{/if}}">{{txt}}{{#if est}} {{> bt-aprox}}{{/if}}{{#if @root.gmVendo}}{{> bt-olho k=k rev=rev}}{{/if}}</span>{{else}}<span class="bt-nada">{{#if @root.gmVendo}}{{../nada}}{{else}}?{{/if}}</span>{{/each}}</div></div>`,
  "bt-bloco": `<div class="bt-sec"><div class="bt-sec-t"><i class="fa-solid {{i}}"></i> {{t}}{{#if @root.gmVendo}}{{#unless b.vazio}}{{> bt-olho-bloco bl=bl oculto=b.oculto}}{{/unless}}{{/if}}</div>
    <div class="bt-chips {{#if grade}}bt-chips-grade{{/if}}">{{#each b.itens}}<span class="bt-chip {{#if ../desc}}bt-chip-largo{{/if}} {{#unless rev}}bt-oculto{{/unless}} {{#if aprox}}bt-aprox{{/if}}">{{#if rot}}<b>{{rot}}</b> {{/if}}{{#if rank}}<em>{{rank}}</em> {{/if}}{{txt}}{{#if custo}} <em>{{custo}}</em>{{/if}}{{#if est}} {{> bt-aprox}}{{/if}}{{#if @root.gmVendo}}{{> bt-olho k=k rev=rev}}{{/if}}{{#if ../desc}}{{#if desc}}<details><summary>descrição</summary>{{{desc}}}</details>{{/if}}{{/if}}</span>{{else}}<span class="bt-nada">{{#if @root.gmVendo}}Nenhuma{{else}}?{{/if}}</span>{{/each}}</div></div>`
};

export function registrarBestiarioInit() {
  registrarTaumaturgoInit();
  registrarDadosBestiario(() => redesenharBestiario());
  if (!ligada("bestiario")) return;
  for (const [nome, t] of Object.entries(PARCIAIS)) Handlebars.registerPartial(nome, t);
  game.keybindings.register(MODULO, "abrirBestiario", {
    name: "Abrir o Bestiário",
    editable: [{ key: "KeyB", modifiers: ["Shift"] }],
    onDown: () => { abrirBestiario(); return true; }
  });
}

export function registrarBestiarioReady() {
  registrarTaumaturgoReady();
  registrarSocketBestiario({ "bestiario-rk": (p) => pedirTeste(p.id) });

  // Combate começa: os NPCs visíveis entram como "Combatida"
  Hooks.on("combatStart", async (combat) => {
    if (!souGMAtivo() || !opcoes().combate) return;
    const vistos = new Set();
    for (const c of combat.combatants) {
      const a = c.actor;
      if (a?.type !== "npc" || c.hidden || c.token?.hidden) continue;
      const chave = chaveDoAtor(a);
      if (!chave || vistos.has(chave)) continue;
      vistos.add(chave);
      await registrarEncontro(a, "combatida");
    }
  });
  // Fim do combate: teste secreto opcional
  // (foto dos combatentes antes de apagar, caso o combate já chegue vazio)
  const fotos = new Map();
  Hooks.on("preDeleteCombat", (combat) => { fotos.set(combat.id, [...combat.combatants].map(c => c.actor).filter(Boolean)); });
  Hooks.on("deleteCombat", (combat) => {
    const foto = fotos.get(combat.id);
    fotos.delete(combat.id);
    testeFimDeCombate(combat, foto?.length ? foto : null).catch(e => console.warn(`${MODULO} | bestiário`, e));
  });
  // Condição Morto: "Derrotada"
  Hooks.on("createActiveEffect", (efeito, opts, userId) => {
    if (!souGMAtivo()) return;
    const a = efeito.parent;
    if (a?.type !== "npc" || !efeito.statuses?.has?.(CONFIG.specialStatusEffects.DEFEATED)) return;
    registrarEncontro(a, "derrotada");
  });
  // Extração de essência: "Extraída" + a pedra
  Hooks.on("rotrEssenciaExtraida", (tokenDoc, qualidade) => {
    if (!game.user.isGM || !tokenDoc?.actor) return;
    registrarEncontro(tokenDoc.actor, "extraida", { tokenDoc, qualidade });
  });
  // Rolagens de Recordar Conhecimento do bestiário
  Hooks.on("createChatMessage", (m) => { aoCriarRolagem(m).catch(e => console.warn(`${MODULO} | bestiário`, e)); });
  document.body.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("[data-bt-abrir]");
    if (!a) return;
    ev.preventDefault();
    abrirBestiario(a.dataset.btAbrir);
  });
  return { abrir: abrirBestiario, registrar: registrarEncontro, opcoes: editarOpcoes, pedirTeste, escolher: escolherInfos };
}

Hooks.on("renderChatMessageHTML", (m, html) => { if (ligada("bestiario")) aoRenderizarRK(m, html, (id, o) => escolherInfos(id, { n: o.revelar, quem: o.quem })); });

/** Mestre: adiciona ao bestiário pelo token ou pela ficha. */
async function adicionarDoAtor(actor, tokenDoc = null) {
  const formas = await escolherFormas(actor.name);
  if (!formas.length) return;
  const e = await registrarFormas(actor, formas, { tokenDoc });
  if (e?.id) abrirBestiario(e.id);
}

Hooks.on("renderTokenHUD", (hud, html) => {
  if (!game.user.isGM || !ligada("bestiario")) return;
  const token = hud.object;
  if (token?.actor?.type !== "npc") return;
  const el = html instanceof HTMLElement ? html : html?.[0];
  const coluna = el?.querySelector(".col.left");
  if (!coluna || coluna.querySelector(".rotr-bestiario-hud")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "control-icon rotr-bestiario-hud";
  const ja = acharPorChave(chaveDoAtor(token.actor));
  b.dataset.tooltip = ja ? "Bestiário: abrir / registrar encontro" : "Pôr no bestiário";
  b.innerHTML = `<i class="fa-solid fa-dragon"></i>`;
  b.addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation(); hud.close();
    if (ja && !ev.shiftKey) abrirBestiario(ja.id); else adicionarDoAtor(token.actor, token.document);
  });
  coluna.appendChild(b);
});

itemCabecalho({ label: "Bestiário", icon: "fa-solid fa-dragon",
  pode: (a) => a?.type === "npc" && ligada("bestiario"),
  acao: (sheet) => {
    const ja = acharPorChave(chaveDoAtor(sheet.actor));
    ja ? abrirBestiario(ja.id) : adicionarDoAtor(sheet.actor, sheet.token ?? null);
  } });

Hooks.on("getHeaderControlsActorSheetV2", (app, controles) => {
  if (!game.user.isGM || app.document?.type !== "npc" || !ligada("bestiario")) return;
  controles.push({ icon: "fa-solid fa-dragon", label: "Bestiário", action: "rotrBestiario", onClick: () => {
    const ja = acharPorChave(chaveDoAtor(app.document));
    ja ? abrirBestiario(ja.id) : adicionarDoAtor(app.document, app.token ?? null);
  } });
});

Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("bestiario")) return;
  tokens.tools.rotrBestiario = {
    name: "rotrBestiario", title: "Bestiário", icon: "fa-solid fa-dragon",
    order: Object.keys(tokens.tools).length + 1, button: true, visible: true,
    onChange: () => abrirBestiario()
  };
});
