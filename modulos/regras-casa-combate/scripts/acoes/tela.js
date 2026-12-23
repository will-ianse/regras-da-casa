// Contador na tela: no rastreador de combate do Foundry e no do PF2e HUD.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { valendo, estado, opcoes, pedir, esc, daVez } from "./contador.js";
import { montar, penalidade, abertaDe, faltam } from "./regras.js";
const { DialogV2 } = foundry.applications.api, meu = (k) => game.settings.get(MODULO, k), HUD = "pf2e-hud-tracker";
/** O jogador pode saber o que foi? (rolagem secreta do Mestre) */
const visivel = (e) => { const m = game.messages.get(e.msg); return !m || m.visible && (!m.blind || game.user.isGM); };
function dica(log, e) {
  if (!visivel(e)) return "Ação secreta"; const dentro = log.filter(x => x.dentro === e.id).map(x => `· ${esc(x.nome)}${x.custo && x.tipo === "acao" ? ` (+${x.custo})` : ""}`), f = e.at && !e.fechada && abertaDe(log)?.id === e.id ? faltam(log, e) : [];
  const jeito = e.cat === "sistema" ? "" : `<br><small>${e.msg ? "Clique: ver no chat. " : ""}Botão direito: desfazer</small>`; return [`<b>${esc(e.nome)}</b>`, ...dentro, ...(f.length ? [`<i>Ainda cabe: ${esc(f.join(", "))}</i>`] : [])].join("<br>") + jeito;
}
function desenhar(c, compacto) {
  const s = estado(c), op = opcoes(c, s), m = montar(s.log, op), p = penalidade(s.log), pode = game.user.isGM || c.isOwner, h = [];
  const bola = (e, glifo, cls, vazio) => e ? `<a class="ra-bola cheia ${cls} c-${visivel(e) ? e.cat : "secreta"}" data-ra="${visivel(e) ? e.id : ""}" data-tooltip-html="${esc(dica(s.log, e))}">${glifo}</a>` : `<span class="ra-bola ${cls}" data-tooltip="${esc(vazio)}">${glifo}</span>`;
  let passou = 0; const dentroPagas = new Set(s.log.filter(e => e.dentro).map(e => e.id));
  for (const b of m.bolas) { if (b.passou) { passou += b.n; if (passou > b.n) continue; } h.push(bola(b.e, b.n, `${b.ouro ? "ouro" : ""} ${b.passou ? "passou" : ""} ${b.e && dentroPagas.has(b.e.id) ? "extra" : ""}`, b.ouro ? "Ação a mais (Acelerado): Golpe, Stride e parecidas" : "Ação disponível")); }
  if (m.excesso) h.push(`<b class="ra-passou" data-tooltip="Passou das ações do turno">+${m.excesso}</b>`);
  h.push(`<span class="ra-risco"></span>`); for (const r of m.reacoes) h.push(bola(r.e, "R", "reacao", r.so ? `${r.nome} disponível` : "Reação disponível")); if (!m.reacoes.length) h.push(`<span class="ra-bola reacao sem" data-tooltip="Sem reação nesta condição">R</span>`); if (m.reacoesDemais) h.push(`<b class="ra-passou" data-tooltip="Usou mais reações do que tem">!</b>`);
  const outras = s.log.filter(e => !e.dentro && (e.tipo === "fora" || e.tipo === "livre")); if (outras.length) h.push(...outras.slice(-3).map(e => bola(e, e.tipo === "livre" ? "F" : "•", e.tipo === "livre" ? "livre" : "fora", "")));
  if (p.ataques) h.push(`<span class="ra-map" data-tooltip="Penalidade do próximo ataque (com arma ágil: ${p.agil})">${p.normal}</span>`);
  if (pode) { const a = abertaDe(s.log); h.push(a && daVez(c) ? `<a class="ra-mais" data-ra-fim data-tooltip="${esc(`Concluir ${a.nome}: o que vier depois conta separado`)}"><i class="fa-solid fa-circle-check"></i></a>` : `<a class="ra-mais" data-ra-mais data-tooltip="Anotar uma ação à mão"><i class="fa-solid fa-circle-plus"></i></a>`); }
  return h.join("");
}
function por(raiz, onde, compacto) {
  const combate = compacto ? game.combat : ui.combat?.viewed ?? game.combat; if (!raiz || !combate?.started) return;
  for (const c of combate.combatants) {
    const linha = raiz.querySelector(`[data-combatant-id="${c.id}"]`), alvo = linha?.querySelector(onde); if (!alvo) continue; const mostra = c.actor && (game.user.isGM || c.isOwner || !compacto && c.actor.hasPlayerOwner); let el = linha.querySelector(".rotr-acoes");
    if (!mostra) { el?.remove(); continue; } const html = desenhar(c, compacto); if (el?.parentElement === alvo && el.dataset.chave === html) continue;
    if (!el || el.parentElement !== alvo) { el?.remove(); el = Object.assign(document.createElement("div"), { className: `rotr-acoes${compacto ? " compacto" : ""}` }); for (const n of ["click", "contextmenu", "dblclick", "pointerdown"]) el.addEventListener(n, (ev) => clique(ev, c.uuid)); alvo.append(el); }
    el.dataset.chave = html; el.innerHTML = html;
  }
}
async function clique(ev, uuid) {
  ev.stopPropagation(); if (ev.type === "pointerdown" || ev.type === "dblclick") return; ev.preventDefault(); const c = fromUuidSync(uuid), b = ev.target.closest("[data-ra]"), dono = game.user.isGM || c?.isOwner; if (!c) return;
  if (ev.type === "click" && ev.target.closest("[data-ra-mais]")) return anotar(c); if (ev.type === "click" && ev.target.closest("[data-ra-fim]")) return pedir({ faz: "concluir", c: uuid });
  const e = b?.dataset.ra && estado(c).log.find(x => x.id === b.dataset.ra); if (!e) return;
  if (ev.type === "contextmenu") { if (!dono) return; return e.cat === "sistema" && !game.user.isGM ? ui.notifications.warn("Só o Mestre tira esta.") : pedir({ faz: "desfazer", c: uuid, id: e.id }); }
  if (!e.msg) return; ui.sidebar?.changeTab?.("chat", "primary"); await new Promise(r => setTimeout(r, 60)); const li = document.querySelector(`.chat-message[data-message-id="${e.msg}"]`); if (!li) return ui.notifications.info("Essa mensagem já não está na tela do chat."); li.scrollIntoView({ block: "center", behavior: "smooth" }); li.animate?.([{ outline: "3px solid #f0c96a" }, { outline: "3px solid transparent" }], 1600);
}
async function anotar(c) {
  const e = await DialogV2.prompt({ window: { title: `Anotar ação: ${c.name}` }, rejectClose: false, content: `<div class="form-group"><label>O que fez</label><input name="nome" placeholder="Abrir a porta" autofocus></div><div class="form-group"><label>Gasta</label><select name="g"><option value="1">1 ação</option><option value="2">2 ações</option><option value="3">3 ações</option><option value="r">Reação</option><option value="l">Ação livre</option></select></div>`, ok: { label: "Anotar", callback: (ev, b) => { const f = b.form.elements, g = f.g.value; return { nome: f.nome.value.trim() || "Ação", tipo: g === "r" ? "reacao" : g === "l" ? "livre" : "acao", custo: Number(g) || 1 }; } } }); if (e) pedir({ faz: "mao", c: c.uuid, e });
}
let olho = null, visto = null;
function pintarHud() {
  const h = document.getElementById(HUD); if (!h || !meu("acoesNoHud")) { h?.querySelectorAll(".rotr-acoes").forEach(e => e.remove()); return; } por(h, ".controls", true);
  if (visto !== h) { olho?.disconnect(); visto = h; olho = new MutationObserver(foundry.utils.debounce(() => { if (visto?.isConnected) por(visto, ".controls", true); }, 30)); olho.observe(h, { childList: true, subtree: true }); }
}
export const pintar = foundry.utils.debounce(() => { if (!valendo()) return; if (meu("acoesNoRastreador")) for (const el of [ui.combat?.element, ui.combat?.popout?.element]) por(el, ".token-name", false); pintarHud(); }, 40);
export function registrarTela() {
  for (const h of ["renderCombatTracker", "updateCombatant", "updateCombat", "deleteCombat", "createItem", "deleteItem", "updateChatMessage", "canvasReady"]) Hooks.on(h, () => pintar());
  new MutationObserver((l) => { if (l.some(x => [...x.addedNodes].some(n => n.id === HUD))) pintar(); }).observe(document.body, { childList: true }); pintar();
}
