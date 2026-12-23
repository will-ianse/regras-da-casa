// =============================================================================
// Passou por dentro do quadrado de um inimigo: avisa só o Mestre, com o teste de
// Tumble Through (Acrobacia contra a CD de Reflexos do inimigo). Opcional: o token
// para antes do inimigo e só atravessa depois do teste.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { foraDeCombate, pedirMestre } from "./obstaculos.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? "")), TAM = ["tiny", "sm", "med", "lg", "huge", "grg"];
const cdDe = (o) => o.actor.saves?.reflex?.dc?.value ?? o.actor.getStatistic?.("reflex")?.dc?.value;
const sobre = (t, p, o) => { const s = t.parent.grid.size, { x, y } = o._source; return p.x < x + o.width * s - 1 && p.x + t.width * s > x + 1 && p.y < y + o.height * s - 1 && p.y + t.height * s > y + 1; };
const vez = (t) => { const c = t.combatant?.combat; return `${c?.id}:${c?.round}:${c?.turn}`; };
const passou = new Map(), abertos = new Set(); // quem já ganhou a passagem neste turno; janelas abertas
const liberado = (t, o) => { const p = passou.get(t.uuid); return p?.t === vez(t) && p.ids.has(o.id); };
const liberar = (t, o) => { const k = vez(t), p = passou.get(t.uuid); if (p?.t === k) p.ids.add(o.id); else passou.set(t.uuid, { t: k, ids: new Set([o.id]) }); };
const vale = (t, mov, op) => !op.isUndo && t.actor && t.combatant?.combat?.started && ["dragging", "keyboard", "hud"].includes(mov.method);

/** Com a trava ligada: cancela, anda até antes do inimigo e abre a janela. */
function aoTentar(t, mov, op) {
  if (!game.settings.get(MODULO, "travaTumble") || !vale(t, mov, op)) return; if (abertos.has(t.uuid)) return false;
  const ws = [...mov.passed.waypoints, ...(mov.pending?.waypoints ?? [])]; if (!ws.length || ws.some(w => CONFIG.Token.movement.actions[w.action]?.teleport)) return;
  const l = inimigosNoCaminho(t, [mov.origin, ...ws]).filter(o => !liberado(t, o)); if (!l.length) return;
  let i = ws.findIndex(w => l.some(o => sobre(t, w, o))); if (i < 0) return; const o = l.find(x => sobre(t, ws[i], x)); abertos.add(t.uuid);
  perguntar(t, o, ws, i, mov, op).catch(e => { console.error("rotr | tumble", e); ui.notifications.error(`Tumble Through: ${e.message}`); }).finally(() => abertos.delete(t.uuid));
  return false;
}
async function perguntar(t, o, ws, i, mov, op) {
  const limpo = ({ x, y, elevation, width, height, depth, shape, level, action, snapped }) => ({ x, y, elevation, width, height, depth, shape, level, action, snapped, explicit: true });
  const ir = async (l) => { if (!l.length) return; await t.move(l.map(limpo), { method: mov.method, autoRotate: mov.autoRotate, showRuler: mov.showRuler, constrainOptions: mov.constrainOptions, rotrObst: op.rotrObst, rotrSair: op.rotrSair }); await t.object?.movementAnimationPromise; };
  await new Promise(r => setTimeout(r, 0)); abertos.delete(t.uuid); await ir(ws.slice(0, i)); abertos.add(t.uuid);
  const gm = game.user.isGM, cd = cdDe(o), dentro = sobre(t, ws.at(-1), o), nome = o.object?.visible === false ? "uma criatura" : o.name;
  if (dentro && !gm) return ui.notifications.warn("Não dá para terminar o movimento no quadrado de um inimigo.");
  const id = await foundry.applications.api.DialogV2.wait({
    window: { title: "Tumble Through", icon: "fa-solid fa-person-running" }, classes: ["rotr-obst"], position: { width: 380 }, rejectClose: false,
    content: `<div class="ro-topo"><b>${esc(t.name)}</b> quer passar por <b>${esc(nome)}</b>${dentro ? "<div>O caminho termina no quadrado dele.</div>" : ""}</div>`,
    buttons: [{ action: "rolar", label: `Rolar Acrobacia${gm && cd ? ` · CD ${cd}` : ""}`, class: "ro-b" }, { action: "livre", label: gm ? "Passar sem teste (Mestre)" : "Pedir para passar sem teste", class: "ro-b" }, { action: "nao", label: "Ficar aqui", class: "ro-b ro-nao" }],
    render: (ev, dlg) => { const n = (a, s) => (dlg.element ?? ev.target?.element)?.querySelector(`[data-action="${a}"]`)?.insertAdjacentHTML("beforeend", `<small>${s}</small>`); n("rolar", "contra os Reflexos do inimigo; se falhar, para aqui"); if (!gm) n("livre", "o Mestre precisa permitir"); }
  });
  if (id === "livre") { if (!gm && await pedirMestre("passar", t, { nome, altura: 0 }) !== "sim") return void ui.notifications.warn("O Mestre não permitiu."); }
  else if (id === "rolar") {
    // o teste faz parte do mesmo Stride: só conta ação própria se falhar sem ter andado
    const h = Hooks.on("preCreateChatMessage", (m) => { const c = m.flags?.pf2e?.context; if (!c?.options?.includes("action:tumble-through")) return; Hooks.off("preCreateChatMessage", h); if (i > 0 || /success/i.test(c.outcome ?? "")) m.updateSource({ [`flags.${MODULO}.semAcao`]: true }); });
    const r = (await game.pf2e.actions.get("tumble-through").use({ actors: [t.actor], target: o.object ?? o.actor }))?.[0]; setTimeout(() => Hooks.off("preCreateChatMessage", h), 1000);
    if (!r) return; if (!/success/i.test(r.outcome ?? "")) return void ui.notifications.warn(`${t.name} não conseguiu passar por ${nome}: o movimento acaba aqui e pode provocar reações.`);
  } else return;
  liberar(t, o); abertos.delete(t.uuid); await ir(ws.slice(i)); // outro inimigo adiante pede outro teste
}

/** Inimigos cujos quadrados o caminho cruzou ou onde terminou. pontos: posições (canto) do caminho. */
export function inimigosNoCaminho(t, pontos) {
  const g = t.parent.grid, s = g.size, r = new Set(), cs = pontos.map(p => ({ x: p.x + t.width * s / 2, y: p.y + t.height * s / 2 }));
  const cam = g.isSquare ? g.getDirectPath(cs.map(p => ({ x: p.x - (t.width - 1) * s / 2, y: p.y - (t.height - 1) * s / 2 }))).slice(1).map(o => ({ x: o.j * s, y: o.i * s })) : cs.slice(1).map(p => ({ x: p.x - s / 2, y: p.y - s / 2 }));
  for (const o of t.parent.tokens) {
    if (o === t || o.hidden || !o.actor || ["loot", "hazard", "party", "vehicle"].includes(o.actor.type) || !t.actor.isEnemyOf(o.actor) || foraDeCombate(o)) continue;
    if (Math.abs((o.elevation ?? 0) - (pontos.at(-1).elevation ?? 0)) >= 5 || Math.abs(TAM.indexOf(o.actor.size) - TAM.indexOf(t.actor.size)) >= 3) continue;
    if (!sobre(t, pontos[0], o) && cam.some(p => sobre(t, p, o))) r.add(o);
  }
  return [...r];
}
export function registrarAtravessar() {
  game.settings.register(MODULO, "avisoTumble", { name: "Avisar o Mestre do Tumble Through", hint: "Em combate, quando um token passa pelo quadrado de um inimigo (não derrotado), o Mestre recebe um sussurro com o teste.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "travaTumble", { name: "Tumble Through: parar antes do inimigo", hint: "Em combate, o token para antes do quadrado do inimigo e abre a janela com o teste; só atravessa se passar. Com isto ligado, o aviso ao Mestre não é preciso e não aparece.", scope: "world", config: true, type: Boolean, default: false });
  Hooks.on("preMoveToken", aoTentar);
  Hooks.on("moveToken", (t, mov, op) => {
    if (!game.users.activeGM?.isSelf || !game.settings.get(MODULO, "avisoTumble") || game.settings.get(MODULO, "travaTumble") || !vale(t, mov, op)) return;
    const ws = mov.passed.waypoints; if (!ws.length || ws.some(w => CONFIG.Token.movement.actions[w.action]?.teleport)) return;
    const l = inimigosNoCaminho(t, [mov.origin, ...ws]); if (!l.length) return;
    const linhas = l.map(o => { const cd = cdDe(o); return `<li><b>${esc(o.name)}</b>${cd ? ` · CD ${cd} (Reflexos) @Check[acrobatics|dc:${cd}|name:Tumble Through|traits:move]` : ""}</li>`; }).join("");
    ChatMessage.implementation.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id), speaker: { ...ChatMessage.implementation.getSpeaker({ actor: t.actor, token: t }), alias: t.name }, content: `<p><b>Tumble Through</b>: ${esc(t.name)} passou pelo quadrado de:</p><ul>${linhas}</ul><p><small>Falhou: para antes do inimigo, e o movimento pode provocar reações.</small></p>` });
  });
}
