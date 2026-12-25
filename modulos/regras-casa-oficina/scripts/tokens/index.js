// Oficina de tokens — configurações, botão na barra, sorteio da imagem e botão no HUD.
import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { sortear } from "./regras.js";
import { aparencia } from "./aparencia.js";
import { abrirOficina, abrirDaFicha, BORDAS_INICIAIS } from "./janela.js";

const listaDe = (token) => {
  const l = (token.baseActor ?? game.actors.get(token.actorId))?.getFlag(MODULO, "tokens")?.lista;
  return Array.isArray(l) && l.length > 1 ? l : null;
};
const imagem = (token, v) => ({ "texture.src": v.token, ...aparencia(v.token, token, (token.baseActor ?? game.actors.get(token.actorId))?.size), ...(token.actorLink || !v.arte ? {} : { "delta.img": v.arte }) });
/** Imagens já postas nesta leva (soltar vários de uma vez: a cena ainda não tem os outros). */
let leva = [], limpar = 0;

export function registrarTokensInit() {
  const g = (k, type, d) => game.settings.register(MODULO, k, { scope: "world", config: false, type, default: d });
  g("tokensPasta", String, ""); g("tokensBordas", Array, campanha.bordas ?? BORDAS_INICIAIS); g("tokensPadrao", Object, campanha.bordas ? { npc: "padrao", pj: "preta" } : { npc: "ferro", pj: "bronze" }); g("tokensAjustes", Object, {}); g("tokensFeitos", Object, {}); g("tokensIgnoradas", Array, []);

  Hooks.on("preCreateToken", (token, dados, opcoes) => {
    if (opcoes.isUndo || token.getFlag(MODULO, "sorteado")) return; // copiado, recortado ou desfeito: fica como estava
    const l = listaDe(token); if (!l || !l.some(v => v.token === token.texture.src)) return;
    const v = sortear(l, [...(token.parent?.tokens ?? [])].filter(t => t.actorId === token.actorId).map(t => t.texture.src).concat(leva));
    leva.push(v.token); clearTimeout(limpar); limpar = setTimeout(() => { leva = []; }, 300);
    token.updateSource({ "texture.src": v.token, ...aparencia(v.token, token, game.actors.get(token.actorId)?.size), [`flags.${MODULO}.sorteado`]: true });
  });
  // o retrato da ficha deste token acompanha a imagem sorteada (só dá depois de criado)
  Hooks.on("createToken", (token, opcoes, userId) => {
    if (userId !== game.user.id || opcoes.isUndo || token.actorLink || !token.getFlag(MODULO, "sorteado")) return;
    const arte = listaDe(token)?.find(v => v.token === token.texture.src)?.arte;
    if (arte && token.actor && token.actor.img !== arte) token.update({ "delta.img": arte }).catch(() => {});
  });

  Hooks.on("getSceneControlButtons", (controles) => {
    const t = controles.tokens ?? controles.token; if (!t?.tools || !game.user.isGM) return;
    t.tools.rotrTokens = { name: "rotrTokens", title: "Oficina de tokens", icon: "fa-solid fa-circle-user", order: Object.keys(t.tools).length + 1, button: true, visible: true, onChange: () => abrirOficina() };
  });

  // Janela de token (a do protótipo, na ficha, e a do token no mapa): atalhos ao lado da imagem
  const atalhos = (app, el) => {
    el = el instanceof HTMLElement ? el : el?.[0]; const a = app.actor ?? app.token?.actor ?? app.document?.actor ?? app.token?.parent, base = a?.isToken ? game.actors.get(a.id) : a;
    if (!game.user.isGM || !base?.prototypeToken || base.pack || !el || el.querySelector(".rotr-token-atalhos")) return; const campo = el.querySelector("[name='texture.src']")?.closest(".form-group"); if (!campo) return;
    const d = document.createElement("div"); d.className = "rotr-token-atalhos"; d.innerHTML = `<button type="button" data-o="achar"><i class="fa-solid fa-magnifying-glass"></i> Achar imagem</button><button type="button" data-o="alinhar"><i class="fa-solid fa-crop-simple"></i> Alinhar com a borda</button>`;
    d.addEventListener("click", (ev) => { const b = ev.target.closest("[data-o]"); if (!b) return; ev.preventDefault(); ev.stopPropagation(); app.close(); abrirDaFicha(base, b.dataset.o); }); (el.querySelector("nav.tabs, nav.sheet-tabs") ?? campo).after(d);
  };
  for (const n of ["PrototypeTokenConfig", "TokenConfig"]) Hooks.on(`render${n}`, atalhos);

  Hooks.on("renderTokenHUD", (hud, html) => {
    const doc = hud.object?.document, el = html instanceof HTMLElement ? html : html?.[0];
    if (!game.user.isGM || !doc || !listaDe(doc) || el.querySelector(".rotr-sortear")) return;
    const b = Object.assign(document.createElement("button"), { type: "button", className: "control-icon rotr-sortear", innerHTML: '<i class="fa-solid fa-shuffle"></i>' });
    b.dataset.tooltip = "Trocar a imagem (todos os selecionados)";
    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); trocarImagem([doc, ...canvas.tokens.controlled.map(t => t.document)]); });
    el.querySelector(".col.right")?.append(b);
  });
}

export async function trocarImagem(docs) {
  const alvos = [...new Set(docs)].filter(listaDe), cena = alvos[0]?.parent; if (!cena) return;
  const usadas = cena.tokens.filter(t => !alvos.includes(t)).map(t => t.texture.src);
  await cena.updateEmbeddedDocuments("Token", alvos.map(t => {
    const v = sortear(listaDe(t), usadas, t.texture.src); usadas.push(v.token);
    return { _id: t.id, ...imagem(t, v), [`flags.${MODULO}.sorteado`]: true };
  }));
}

export const registrarTokensReady = () => ({ abrir: abrirOficina, trocarImagem });
