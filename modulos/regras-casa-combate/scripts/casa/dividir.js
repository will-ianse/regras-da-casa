// =============================================================================
// Entrar, atacar e sair (regra da casa): quem avisa ANTES de andar pode parar no
// meio do Stride, atacar e sair até o quadrado livre mais próximo, no mesmo Stride. Uma vez por turno.
// O contador de ações (AAT) pergunta por api.movimento.continuar.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { continuar, naoPode } from "./dividir-regras.js";
import { botoesGuardar, podeGuardar, avisar } from "./guardar.js";
import { livresPerto } from "./caminho.js";

const AAT = "pf2e-auto-action-tracker", ligado = () => game.settings.get(MODULO, "dividirMovimento");
const turno = (t) => { const c = t.combatant?.combat; return c?.started && c.combatant?.id === t.combatant.id ? `${c.id}:${c.round}:${c.turn}` : null; };
const marca = (t) => { const f = t.getFlag(MODULO, "dividir"); return f && f.t === turno(t) ? f : null; };
const fins = new Map(); // o que já foi continuado, antes de a flag voltar do servidor

export async function alternarDividir(t) {
  const h = turno(t); if (!h) return ui.notifications.warn("Só no turno deste personagem, em combate.");
  const f = marca(t); if (f) { if (f.fim != null || fins.has(`${t.uuid}|${h}`)) return ui.notifications.warn("Já dividiu o movimento neste turno."); await t.unsetFlag(MODULO, "dividir"); return ui.notifications.info("Movimento dividido cancelado."); }
  const log = t.combatant.flags?.[AAT]?.log ?? [], nao = naoPode(log.at(-1)?.category); if (nao) return ui.notifications.warn(nao);
  const pes = t.actor?.movement?.speeds?.land?.value ?? 25;
  await t.setFlag(MODULO, "dividir", { t: h, antes: log.filter(l => l.category === "move").map(l => l.msgId), fim: null });
  await avisar(t, "", `<p><b>Entrar, atacar e sair</b>: anda até ${pes} pés, ataca e sai até o quadrado livre mais próximo, tudo no mesmo movimento.</p>`);
}
/** Já andou e já agiu depois de avisar: falta sair. */
function saindo(t) {
  const f = marca(t); if (!f || f.fim != null || f.saida) return null; const log = t.combatant.flags?.[AAT]?.log ?? [];
  return log.some(l => l.category === "move" && !f.antes?.includes(l.msgId)) && log.at(-1)?.category !== "move" ? f : null;
}
/** Chamado pelo contador (cliente do Mestre): id do andar que este movimento continua, ou null. */
function paraContador(t, andares, n) {
  if (!ligado()) return null; const h = turno(t), k = `${t.uuid}|${h}`, f = marca(t); if (!f?.saida || fins.has(k) || f.saida.x !== t._source.x || f.saida.y !== t._source.y) return null;
  const r = continuar(f, h, andares, n); if (!r) return null; fins.clear(); fins.set(k, r.fim); t.setFlag(MODULO, "dividir", { ...f, fim: r.fim }); return r.id;
}
/** Depois do ataque: até o quadrado livre mais próximo está incluso; mais longe gasta outra ação. */
function aoSair(t, mov, op) {
  if (!ligado() || op.rotrSair || op.isUndo || !["dragging", "keyboard", "hud"].includes(mov.method)) return; const f = saindo(t); if (!f) return;
  const ws = [...mov.passed.waypoints, ...(mov.pending?.waypoints ?? [])], d = ws.at(-1), l = livresPerto(t), q = l.find(c => Math.abs(c.x - d.x) < 2 && Math.abs(c.y - d.y) < 2);
  (async () => {
    const vai = (w) => t.move(w, { method: mov.method, rotrSair: true, constrainOptions: mov.constrainOptions, showRuler: mov.showRuler });
    if (q) { await t.setFlag(MODULO, "dividir", { ...f, saida: q }); return vai([{ ...q, action: d.action }]); }
    const sim = await foundry.applications.api.DialogV2.confirm({ window: { title: "Sair depois do ataque" }, content: `<p>${l.length ? "O movimento avisado só dá para sair até um dos quadrados marcados em verde." : "Não há quadrado livre por perto."}</p><p>Andar até aí gasta <b>outra ação</b>.</p>`, yes: { label: "Gastar outra ação" }, no: { label: "Voltar" }, rejectClose: false });
    if (sim) { await t.setFlag(MODULO, "dividir", { ...f, fim: -1 }); await vai(ws.map(({ x, y, elevation, action, snapped, explicit, checkpoint }) => ({ x, y, elevation, action, snapped, explicit, checkpoint }))); }
  })().catch(e => console.error("rotr | sair", e));
  return false;
}
let verdes = null;
/** Marca em verde os quadrados da saída, para quem controla o token. */
function pintarSaida() {
  if (verdes && !verdes.destroyed) verdes.clear(); if (!canvas?.ready || !ligado()) return; const t = game.combat?.combatant?.token; if (!t?.isOwner || !t.object || !saindo(t)) return;
  if (!verdes || verdes.destroyed) { verdes = canvas.interface.addChild(new PIXI.Graphics()); verdes.eventMode = "none"; }
  const s = canvas.grid.size; verdes.lineStyle(3, 0x22c55e, 0.9).beginFill(0x22c55e, 0.18); for (const c of livresPerto(t)) verdes.drawRect(c.x + 3, c.y + 3, t.width * s - 6, t.height * s - 6); verdes.endFill();
}
export function registrarDividirInit() {
  game.settings.register(MODULO, "dividirMovimento", { name: "Entrar, atacar e sair", hint: "Regra da casa: quem avisa antes de andar pode dividir um Stride em volta de uma ação (andar, atacar, sair até o quadrado livre mais próximo), uma vez por turno. Botão no menu do token (botão direito).", scope: "world", config: true, type: Boolean, default: true });
  Hooks.on("preMoveToken", aoSair);
  Hooks.on("renderTokenHUD", (hud, html) => {
    const t = hud.object?.document, el = html instanceof HTMLElement ? html : html?.[0]; if (!t?.isOwner || !t.combatant || el.querySelector(".rotr-turno-hud")) return;
    for (const x of [...botaoDividir(t, true), ...botoesGuardar(t)]) {
      const b = Object.assign(document.createElement("button"), { type: "button", className: `control-icon rotr-turno-hud${x.ativo ? " active" : ""}`, disabled: !!x.parado, innerHTML: `<i class="fa-solid ${x.icone}"></i>` }); b.dataset.tooltip = `${x.texto}. ${x.dica}`;
      b.addEventListener("click", async (ev) => { ev.preventDefault(); ev.stopPropagation(); await x.fazer(); hud.render(); }); el.querySelector(".col.left")?.append(b);
    }
  });
}

// ---- lembrete na tela, no turno do jogador ---------------------------------------------------------
const LUGAR = "rotr-turno-lugar"; let barra = null;
/** Tokens do usuário neste combate (o da vez primeiro). */
function meusTokens() { const c = game.combat; if (!c?.started) return []; return [...new Set([c.combatant, ...c.combatants])].map(x => x?.token).filter(t => t?.isOwner && t.combatant); }
function botaoDividir(t, noMenu = false) { // no menu do token o botão fica sempre, apagado quando não dá
  if (!ligado()) return []; const f = marca(t), cinza = (dica) => noMenu ? [{ icone: "fa-arrows-split-up-and-left", texto: "Entrar, atacar e sair", dica, parado: true, fazer: () => {} }] : [];
  if (!turno(t)) return cinza("Só no turno deste personagem, com o combate começado."); if (f && (f.fim != null || fins.has(`${t.uuid}|${f.t}`))) return cinza("Já usou neste turno.");
  const andou = !f && naoPode((t.combatant.flags?.[AAT]?.log ?? []).at(-1)?.category);
  return [{ icone: "fa-arrows-split-up-and-left", texto: f ? "Movimento dividido: avisado" : "Entrar, atacar e sair", dica: andou || "Avise antes de andar: você entra, ataca e sai até o quadrado livre mais próximo, no mesmo movimento. Uma vez por turno.", ativo: !!f, parado: !!andou, fazer: () => alternarDividir(t) }];
}
export function lembrete(forcar = false) {
  pintarSaida(); const l = meusTokens().flatMap(t => forcar || !game.user.isGM ? [...botaoDividir(t), ...botoesGuardar(t)] : podeGuardar(t.actor) && t.actor.type === "npc" ? botoesGuardar(t) : []); // o Mestre só vê os NPCs únicos
  if (!l.length) { barra?.remove(); barra = null; return; }
  if (!barra) {
    barra = Object.assign(document.createElement("div"), { id: "rotr-turno" }); document.body.append(barra);
    try { const p = JSON.parse(localStorage.getItem(LUGAR)); if (p) Object.assign(barra.style, { left: `${Math.min(innerWidth - 80, p.x)}px`, top: `${Math.min(innerHeight - 40, p.y)}px`, transform: "none" }); } catch { /* sem lugar guardado */ }
    barra.addEventListener("pointerdown", (ev) => { // arrastar pela alça
      if (!ev.target.closest(".rt-alca")) return; const b = barra.getBoundingClientRect(), dx = ev.clientX - b.x, dy = ev.clientY - b.y; let p = null;
      const mover = (e) => { p = { x: Math.max(0, e.clientX - dx), y: Math.max(0, e.clientY - dy) }; if (barra) Object.assign(barra.style, { left: `${p.x}px`, top: `${p.y}px`, transform: "none" }); };
      window.addEventListener("pointermove", mover); window.addEventListener("pointerup", () => { window.removeEventListener("pointermove", mover); try { if (p) localStorage.setItem(LUGAR, JSON.stringify(p)); } catch { /* não guarda */ } }, { once: true });
    });
  }
  const h = foundry.utils.escapeHTML; barra.innerHTML = `<i class="fa-solid fa-grip-vertical rt-alca" data-tooltip="Arraste para mudar de lugar"></i>${l.map(b => `<button type="button" class="${b.ativo ? "ativo" : ""} ${b.chama ? "chama" : ""}" ${b.parado ? "disabled" : ""} data-tooltip="${h(b.dica)}"><i class="fa-solid ${b.icone}"></i> ${h(b.texto)}</button>`).join("")}`;
  barra.querySelectorAll("button").forEach((e, k) => e.addEventListener("click", () => l[k].fazer()));
}
const redesenhar = foundry.utils.debounce(() => lembrete(), 120);
export function registrarLembrete() {
  for (const h of ["updateCombat", "deleteCombat", "combatStart", "updateCombatant", "updateToken", "canvasReady", "renderCombatTracker"]) Hooks.on(h, redesenhar); redesenhar();
}
export const apiMovimento = { dividir: alternarDividir, continuar: paraContador, lembrete };
