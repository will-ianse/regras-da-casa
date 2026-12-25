// Saque — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirSaque, redesenhar, fichaDoSistema } from "./janela.js";
import { ouvir, alvos, alvoDe, podeAbrir } from "./mesa.js";
import { QUANTO } from "./regras.js";
import { morto, daCasa } from "../cozinha/mesa.js";

/** Clique duplo num monstro caído abre o saque: o Mestre sempre; o jogador, só o que foi liberado. */
function cliqueDuplo() {
  const proto = CONFIG.Token?.objectClass?.prototype; if (!proto || proto._rotrSaque) return; proto._rotrSaque = true;
  const corpo = (t) => { if (!game.settings.get(MODULO, "saqueClique") || !t?.document || !morto(t.document) || daCasa(t.actor)) return null; const x = alvoDe(t.document); return x?.tipo === "corpo" && podeAbrir(x) ? x : null; }, ver = proto._canView, duplo = proto._onClickLeft2;
  proto._canView = function (user, ev) { return (user === game.user && !user.isGM && !!corpo(this)) || ver.call(this, user, ev); };
  proto._onClickLeft2 = function (ev) { const alt = ev?.altKey ?? ev?.nativeEvent?.altKey, x = alt ? null : corpo(this); return x ? void abrirSaque(x.uuid) : duplo.call(this, ev); };
}
export function registrarSaqueInit() {
  const r = (k, d) => game.settings.register(MODULO, k, { scope: "world", ...d, onChange: redesenhar });
  r("saqueQuanto", { name: "Saque: quantidade nos corpos", hint: "Quanto o módulo sorteia em moedas, bugigangas e couro. As Pedras de Essência não mudam: elas já contam como tesouro, por isso o padrão é Pouco. Também dá para trocar na própria janela do Saque.", config: true, type: String, default: "pouco", choices: Object.fromEntries(Object.entries(QUANTO).map(([k, q]) => [k, q.nome])) });
  r("saqueAvisar", { name: "Saque: lembrar o Mestre no fim do combate", hint: "Se sobraram corpos na cena, o Mestre recebe um botão no chat para preparar e liberar o saque.", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "saqueFicha", { name: "Saque: baús na nossa janela", hint: "As fichas de saque do PF2e (baús, pilhas) abrem na janela da casa. As lojas do PF2e (Merchant) continuam na ficha do sistema.", scope: "world", config: true, type: Boolean, default: true, requiresReload: true });
  r("saqueClique", { name: "Saque: clique duplo no corpo abre o saque", hint: "Vale para monstros caídos. Para abrir a ficha, segure Alt no clique duplo ou use o botão Ficha na janela.", config: true, type: Boolean, default: true });
  Hooks.once("setup", cliqueDuplo);
  r("saqueLugar", { config: false, type: String, default: "" }); r("saqueMinhas", { config: false, type: String, default: "" }); r("saqueDia", { config: false, type: Object, default: {} });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools) g.tools.rotrSaque = { name: "rotrSaque", title: "Saque (corpos e baús)", icon: "fa-solid fa-sack", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirSaque() }; });
  for (const k of ["updateToken", "deleteToken", "canvasReady"]) Hooks.on(k, () => redesenhar());
  for (const k of ["createItem", "updateItem", "deleteItem"]) Hooks.on(k, (i) => { if (["loot", "npc", "party"].includes(i.actor?.type)) redesenhar(); });
  Hooks.on("updateActor", (a) => { if (["loot", "npc"].includes(a.type)) redesenhar(); });
  Hooks.on("renderTokenHUD", (hud, html) => {
    const t = hud.object?.document, col = (html instanceof HTMLElement ? html : html?.[0])?.querySelector(".col.right"); if (!game.user.isGM || !col || !t?.actor || t.actor.type !== "npc" || !morto(t) || daCasa(t.actor)) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "control-icon"; b.dataset.tooltip = "Saque deste corpo"; b.innerHTML = `<i class="fa-solid fa-sack"></i>`; b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); hud.close(); abrirSaque(t.uuid); }); col.append(b);
  });
  Hooks.on("renderChatMessageHTML", (_m, el) => el.querySelector("[data-rotr-saque]")?.addEventListener("click", (e) => abrirSaque(e.currentTarget.dataset.rotrSaque || null)));
  Hooks.on("deleteCombat", (_c, _o, uid) => { if (uid !== game.user.id || !game.user.isGM || !game.settings.get(MODULO, "saqueAvisar")) return; const n = alvos().filter(x => x.tipo === "corpo" && !x.aberto); if (n.length) ChatMessage.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id), speaker: { alias: "Saque" }, content: `<div class="rotr-saque-chat"><p><i class="fa-solid fa-sack"></i> ${n.length > 1 ? `${n.length} corpos` : "1 corpo"} para revistar. Prepare e libere quando quiser.</p><button type="button" data-rotr-saque="${n[0].uuid}">Abrir o saque</button></div>` }); });
  if (!game.settings.get(MODULO, "saqueFicha")) return;
  /** A "ficha" de baú só leva à janela; loja do PF2e e ficha de compêndio abrem no sistema. */
  class FichaSaque extends foundry.applications.sheets.ActorSheetV2 {
    async render() { const a = this.document; if (a.system?.lootSheetType === "Merchant" || a.pack) fichaDoSistema(a); else abrirSaque(a.isToken ? a.token.uuid : a.uuid); return this; }
  }
  foundry.documents.collections.Actors.registerSheet(MODULO, FichaSaque, { types: ["loot"], makeDefault: true, label: "Saque (Regras da Casa)" });
}
export function registrarSaqueReady() { ouvir(); return { abrir: abrirSaque }; }
