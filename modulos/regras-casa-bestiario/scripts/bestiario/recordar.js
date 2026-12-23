// =============================================================================
// Bestiário — Recordar Conhecimento pelo chat
// Cartão com as perícias certas → rolagem secreta → o Mestre vê o grau e quantas
// informações é recomendado revelar, e escolhe quais (ou o módulo sorteia).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { entrada, atorDaEntrada, souGMAtivo, opcoes, revelar, acharPorChave, SOCKET } from "./dados.js";
import { recordarDoAtor, fichaDoAtor, chaveDoAtor } from "./ficha.js";
import { grauDoTeste, GRAUS, recomendado, nomeVisivel, escolherAoAcaso, escolherQuemRola } from "./regras.js";

const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const gms = () => game.users.filter(u => u.isGM).map(u => u.id);
const OPCAO = "rotr-bestiario";

/** Pede o teste: o Mestre posta o cartão; o jogador pede ao Mestre (só ele lê a ficha). */
export async function pedirTeste(id) {
  if (!game.user.isGM) {
    game.socket.emit(SOCKET, { tipo: "bestiario-rk", id, uid: game.user.id });
    return ui.notifications.info("Pedido de Recordar Conhecimento enviado ao Mestre.");
  }
  const e = entrada(id);
  const actor = await atorDaEntrada(e);
  const rk = recordarDoAtor(actor);
  if (!e || !rk) return ui.notifications.warn("Não achei a ficha dessa criatura para calcular a CD.");
  const img = e.revelado?.img?.src;
  const botoes = rk.pericias.map(p => `<button type="button" data-bt-rolar="${h(p.slug)}" data-bt-id="${h(id)}"><i class="fa-solid fa-book"></i> ${h(p.nome)}</button>`).join("")
    + `<button type="button" data-bt-rolar="_lore" data-bt-id="${h(id)}"><i class="fa-solid fa-scroll"></i> Saber específico</button>`;
  await ChatMessage.create({
    speaker: { alias: "Bestiário" },
    content: `<div class="rotr-bt-rk">
      <header>${img ? `<img src="${h(img)}" alt="">` : `<i class="fa-solid fa-dragon"></i>`}<div><b>Recordar Conhecimento</b><span>${h(nomeVisivel(e))}</span></div></header>
      <p>Quem quiser tentar, clique na perícia (o teste é secreto).</p>
      <div class="rotr-bt-rk-botoes">${botoes}</div>
      <p class="rotr-bt-rk-gm" data-visibility="gm">CD ${rk.cd}${rk.loreFacil ? ` · Saber específico CD ${rk.loreFacil} (fácil) ou ${rk.loreMuitoFacil} (muito fácil)` : ""}</p></div>`,
    flags: { [MODULO]: { bestiarioRK: { id } } }
  });
}

/** Rola o Recordar Conhecimento secreto do personagem. */
export async function rolar(actor, slug, id, { auto = false } = {}) {
  const stat = actor?.skills?.[slug];
  if (!stat) return ui.notifications.warn(`${actor?.name ?? "O personagem"} não tem essa perícia.`);
  const tipo = stat.lore ? "lore" : "std";
  return stat.roll({
    skipDialog: true,
    messageMode: game.user.isGM ? "gm" : "blind",
    extraRollOptions: ["secret", "action:recall-knowledge", `${OPCAO}:${id}:${tipo}${auto ? ":auto" : ""}`]
  });
}

function personagemDoUsuario() {
  return canvas?.tokens?.controlled?.find(t => t.actor?.type === "character")?.actor ?? game.user.character ?? null;
}

async function escolherSaber(actor) {
  const lores = Object.values(actor.skills ?? {}).filter(s => s.lore);
  if (!lores.length) { ui.notifications.warn(`${actor.name} não tem nenhum Saber.`); return null; }
  if (lores.length === 1) return lores[0].slug;
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Qual Saber?" }, rejectClose: false,
    buttons: lores.map(s => ({ action: s.slug, label: `${s.label} ${s.mod >= 0 ? "+" : ""}${s.mod}` }))
  });
  return r && r !== "close" ? r : null;
}

/** Botões dos cartões no chat (rolar / escolher o que revelar). */
export function aoRenderizarRK(message, html, abrir) {
  const el = html instanceof HTMLElement ? html : html?.[0];
  if (!el) return;
  el.querySelectorAll("[data-bt-rolar]").forEach(b => b.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const actor = personagemDoUsuario();
    if (!actor) return ui.notifications.warn(game.user.isGM ? "Selecione o token do personagem que vai rolar." : "Você não tem um personagem escolhido (Configurar jogador) nem um token selecionado.");
    const slug = b.dataset.btRolar === "_lore" ? await escolherSaber(actor) : b.dataset.btRolar;
    if (slug) rolar(actor, slug, b.dataset.btId);
  }));
  el.querySelectorAll("[data-bt-revelar]").forEach(b => b.addEventListener("click", (ev) => {
    ev.preventDefault();
    abrir(b.dataset.btRevelar, { revelar: Number(b.dataset.btN) || 0, quem: b.dataset.btQuem ?? "" });
  }));
}

/** Mestre: chegou uma rolagem do bestiário → cartão com o grau e o recomendado. */
export async function aoCriarRolagem(message) {
  if (!souGMAtivo()) return;
  const ops = message.flags?.pf2e?.context?.options ?? [];
  const marca = ops.find(o => typeof o === "string" && o.startsWith(`${OPCAO}:`));
  if (!marca) return;
  const [, id, tipo, auto] = marca.split(":");
  const e = entrada(id);
  const actor = await atorDaEntrada(e);
  const rk = recordarDoAtor(actor);
  const roll = message.rolls?.[0];
  if (!e || !rk || !roll) return;
  const cd = tipo === "lore" ? rk.loreFacil : rk.cd;
  const dado = roll.dice?.[0]?.total ?? 0;
  const grau = grauDoTeste(roll.total, dado, cd);
  const n = recomendado(grau);
  const quem = message.speaker?.alias ?? game.actors.get(message.speaker?.actor)?.name ?? "?";
  const pericia = message.flags?.pf2e?.context?.title ?? message.flavor?.replace(/<[^>]+>/g, " ").trim() ?? "";

  if (auto === "auto" && opcoes().aoAcaso && n > 0) {
    const ficha = fichaDoAtor(actor);
    const chaves = escolherAoAcaso(ficha.itens, e.revelado ?? {}, n);
    const feitos = await revelar(id, chaves, true);
    if (feitos?.length) await anunciar(id, feitos, quem);
    return ChatMessage.create({ whisper: gms(), speaker: { alias: "Bestiário" },
      content: `<p><b>${h(quem)}</b> — ${h(pericia)} ${roll.total} (d20 ${dado}) contra CD ${cd}: <b>${GRAUS[grau]}</b>. Revelado ao acaso: ${feitos?.length ? feitos.map(f => h(f.txt ?? f.k)).join("; ") : "nada"}.</p>` });
  }
  const aviso = grau === 0 ? " O personagem acha que sabe: conte uma informação errada, se quiser." : "";
  await ChatMessage.create({
    whisper: gms(), speaker: { alias: "Bestiário" },
    content: `<div class="rotr-bt-rk"><p><b>${h(quem)}</b> sobre <b>${h(actor?.name ?? nomeVisivel(e))}</b>: ${h(pericia)} <b>${roll.total}</b> (d20 ${dado}) contra CD ${cd}: <b>${GRAUS[grau]}</b>.</p>
      <p>Recomendado: <b>${n}</b> informação(ões).${aviso}</p>
      ${n > 0 ? `<button type="button" data-bt-revelar="${h(id)}" data-bt-n="${n}" data-bt-quem="${h(quem)}"><i class="fa-solid fa-eye"></i> Escolher o que revelar</button>` : ""}</div>`
  });
}

/** Conta ao grupo o que foi descoberto. */
export async function anunciar(id, itens, quem = "") {
  const e = entrada(id);
  if (!e || !itens?.length) return;
  const linhas = itens.map(i => `<li>${h(textoDoItem(i))}</li>`).join("");
  return ChatMessage.create({
    speaker: { alias: "Bestiário" },
    content: `<div class="rotr-bt-rk"><p><i class="fa-solid fa-dragon"></i> ${quem ? `<b>${h(quem)}</b> lembrou` : "O grupo descobriu"} sobre <a data-bt-abrir="${h(id)}"><b>${h(nomeVisivel(e))}</b></a>:</p><ul>${linhas}</ul></div>`
  });
}

const PREFIXO = { imu: "Imune a", fraq: "Fraqueza", res: "Resistência", desl: "Deslocamento", per: "Perícia", atq: "Ataque",
  atqd: "Ataque (bônus e dano)", acao: "Ação", pass: "Habilidade", mag: "Magia", traco: "Traço", atr: "Atributo", sent: "Sentido" };
export function textoDoItem(i) {
  if (i.k === "nome") return `Nome: ${i.txt}`;
  if (i.k === "img") return "Aparência";
  if (i.k === "pedra") return `Pedra de essência: ${i.txt}`;
  if (i.k === "saber") return "Uma descrição (veja no bestiário)";
  if (i.rot) return `${i.rot} ${i.txt}`;
  const pre = PREFIXO[i.bloco];
  return pre ? `${pre}: ${i.txt}` : i.txt;
}

// ---- Teste automático ao fim do combate -------------------------------------
export async function testeFimDeCombate(combat, foto = null) {
  const modo = opcoes().fimCombate;
  if (!souGMAtivo() || !modo || modo === "off") return;
  const linhas = [];
  const avisar = () => ChatMessage.create({ whisper: gms(), speaker: { alias: "Bestiário" },
    content: `<div class="rotr-bt-rk"><p><b>Teste do fim do combate</b> (${modo === "acaso" ? "jogador ao acaso" : "o mais apto"}):</p><ul>${linhas.map(l => `<li>${l}</li>`).join("")}</ul></div>` });
  try {
    const atores = foto ?? [...(combat?.combatants ?? [])].map(c => c.actor ?? game.actors.get(c.actorId)).filter(Boolean);
    const pcs = atores.filter(a => a.type === "character" && a.hasPlayerOwner);
    if (!pcs.length) { linhas.push("Nenhum personagem de jogador estava no combate; nada rolado."); return avisar(); }
    const vistos = new Set();
    for (const a of atores) {
      if (a.type !== "npc") continue;
      const chave = chaveDoAtor(a);
      if (!chave || vistos.has(chave)) continue;
      vistos.add(chave);
      const e = acharPorChave(chave);
      if (!e) { linhas.push(`${h(a.name)}: não está no bestiário (adicione e role à mão).`); continue; }
      const rk = recordarDoAtor(a);
      if (!rk?.pericias?.length) { linhas.push(`${h(a.name)}: nenhum traço dá perícia de Recordar Conhecimento.`); continue; }
      const escolha = escolherQuemRola(pcs, rk.pericias.map(p => p.slug), modo);
      if (!escolha) { linhas.push(`${h(a.name)}: ninguém do grupo tem ${h(rk.pericias.map(p => p.nome).join(" ou "))}.`); continue; }
      linhas.push(`${h(a.name)}: ${h(escolha.pc.name)} rola ${h(rk.pericias.find(p => p.slug === escolha.slug)?.nome ?? escolha.slug)} (${escolha.mod >= 0 ? "+" : ""}${escolha.mod}).`);
      await rolar(escolha.pc, escolha.slug, e.id, { auto: true });
    }
    if (!vistos.size) linhas.push("Nenhum NPC no combate.");
  } catch (err) {
    console.error(`${MODULO} | teste do fim do combate`, err);
    linhas.push(`Erro: ${h(err?.message ?? err)} (detalhes no console, F12).`);
  }
  return avisar();
}
