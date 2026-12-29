// Tradução — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { itemCabecalho } from "../../../rotr-sistemas-casa/scripts/cabecalho.js";
import { GLOSSARIO } from "./regras.js";
import { carregar, ligarTela, redesenharTudo, quantas, emPortugues, mostrando, nomeNaTela } from "./dados.js";
import { traduzirOutros } from "./outros.js";
import { traduzirCompendios, abrirTradutor, traduzirDoc, corrigir, atualizarJanela } from "./janela.js";

class Menu extends foundry.applications.api.ApplicationV2 { async render() { abrirTradutor(); return this; } }
export function registrarTraducaoInit() {
  const r = (k, o) => game.settings.register(MODULO, k, o);
  r("traducaoVer", { name: "Mostrar textos traduzidos", hint: "Fichas, itens, magias e mensagens aparecem em português quando o Mestre já traduziu. O original não é apagado; Alt + T alterna.", scope: "client", config: true, type: Boolean, default: true, onChange: () => { redesenharTudo(); atualizarJanela(); } });
  r("traducaoMelhores", { name: "Tradução: só os modelos melhores", hint: "Usa só os modelos grátis de melhor qualidade. Quando o limite do dia deles acaba, para em vez de passar para os modelos leves (Lite).", scope: "client", config: true, type: Boolean, default: false });
  r("traducaoPerguntou", { scope: "client", config: false, type: Boolean, default: false });
  r("traducaoVersao", { scope: "world", config: false, type: Number, default: 0, onChange: async () => { await carregar(); if (!Object.values(ui.windows ?? {}).some(a => a.element?.[0]?.contains(document.activeElement) && document.activeElement?.matches("input, textarea, [contenteditable=true]"))) redesenharTudo(); atualizarJanela(); } });
  r("traducaoProntos", { scope: "world", config: false, type: Object, default: {} }); r("traducaoGlossario", { scope: "world", config: false, type: String, default: GLOSSARIO }); r("geminiModelo", { scope: "client", config: false, type: String, default: "" });
  r("geminiKey", { scope: "client", config: false, type: String, default: "" }); // só neste navegador; nunca vai para o mundo nem para o outro Mestre
  game.settings.registerMenu(MODULO, "traducaoMenu", { name: "Tradução para o português", label: "Abrir o tradutor", hint: "Traduz fichas de monstros, magias, itens e diários com o Gemini (precisa de uma chave sua).", icon: "fa-solid fa-language", type: Menu, restricted: true });
  game.keybindings.register(MODULO, "traducaoAlternar", { name: "Alternar português / inglês", editable: [{ key: "KeyT", modifiers: ["Alt"] }], onDown: () => { game.settings.set(MODULO, "traducaoVer", !game.settings.get(MODULO, "traducaoVer")); return true; } });
  const botao = (b) => { if (quantas().textos) b.unshift({ label: "", class: "rotr-idioma", icon: "fa-solid fa-language", tooltip: "Português / inglês", onclick: () => game.settings.set(MODULO, "traducaoVer", !game.settings.get(MODULO, "traducaoVer")) }); };
  Hooks.on("getActorSheetHeaderButtons", (s, b) => botao(b)); Hooks.on("getItemSheetHeaderButtons", (s, b) => { botao(b); if (game.user.isGM) b.unshift({ label: "", class: "rotr-traduzir", icon: "fa-solid fa-earth-americas", tooltip: "Traduzir (clique) ou corrigir a tradução (Shift + clique)", onclick: (ev) => ev.shiftKey ? corrigir(s.item) : traduzirDoc(s.item) }); });
  itemCabecalho({ label: "Traduzir", icon: "fa-solid fa-language", pode: (a) => !!a && a.type !== "party", acao: (s) => traduzirDoc(s.actor) }); itemCabecalho({ label: "Corrigir tradução", icon: "fa-solid fa-spell-check", pode: (a) => !!a && a.type !== "party" && quantas().textos > 0, acao: (s) => corrigir(s.actor) });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && game.user.isGM) g.tools.rotrTraducao = { name: "rotrTraducao", title: "Tradução para o português", icon: "fa-solid fa-language", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirTradutor() }; });
}
/** Quem ainda usa o Foundry em inglês recebe a oferta uma vez só. */
async function oferecerIdioma() {
  const M = game.modules.get("regras-casa-traducao"); if (emPortugues() || !quantas().textos || game.settings.get(MODULO, "traducaoPerguntou") || !M?.languages?.size) return; await game.settings.set(MODULO, "traducaoPerguntou", true);
  if (await foundry.applications.api.DialogV2.confirm({ window: { title: "Ficha em português?" }, rejectClose: false, content: "<p>A ficha, os traços e os botões do Pathfinder também podem ficar em português neste navegador. A página recarrega.</p><p>Para voltar: Configurar opções, Idioma.</p>" })) { await game.settings.set("core", "language", "pt-BR"); location.reload(); }
}
export async function registrarTraducaoReady() { await traduzirOutros().catch(e => console.warn("rotr | outros módulos", e)); /* antes dos nomes: "Plant" na tela dele é fincar, não planta */ ligarTela(); await carregar(); oferecerIdioma(); return { nome: (n) => mostrando() ? nomeNaTela(n) ?? n : n, abrir: abrirTradutor, traduzir: traduzirDoc, corrigir, compendios: traduzirCompendios }; }
