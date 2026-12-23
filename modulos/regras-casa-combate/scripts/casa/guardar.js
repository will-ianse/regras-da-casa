// =============================================================================
// Movimento guardado (regra da casa): quem termina o turno com ação sobrando pode
// guardá-la e andar uma parte do deslocamento fora do turno, até o próximo turno dele.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { pesGuardados, aindaVale } from "./guardar-regras.js";
import { registroDe, gastasDe } from "../acoes/leitura.js";

const cfg = (k) => game.settings.get(MODULO, k), esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const PRESO = { immobilized: "imobilizado", grabbed: "agarrado", restrained: "contido", paralyzed: "paralisado", petrified: "petrificado", unconscious: "inconsciente", prone: "caído" };
export const guardarLigado = () => cfg("guardarMovimento");
const minhaVez = (t) => { const c = t.combatant?.combat; return !!c?.started && c.combatant?.id === t.combatant.id; };
/** A flag, se ainda vale: { c, r, pes, resta, usando, msg } */
export function guardado(t) { const c = t.combatant?.combat, f = t.getFlag(MODULO, "guardou"); return c?.started && aindaVale(f, { c: c.id, r: c.round, minhaVez: minhaVez(t) }) ? f : null; }
const velocidade = (t) => { const v = t.actor?.movement?.speeds ?? {}, k = { fly: "fly", swim: "swim", climb: "climb", burrow: "burrow" }[t.movementAction]; return v[k]?.value ?? v.land?.value ?? 0; };
/** Quem pode guardar: personagens e NPCs únicos. */
export const podeGuardar = (a) => a?.type === "character" || (a?.type === "npc" && (a.rarity ?? a.system?.traits?.rarity) === "unique");
/** Aviso só para os Mestres e para quem fez, para não encher o chat dos outros. */
export const avisar = (t, flavor, content) => ChatMessage.implementation.create({ whisper: [...new Set([game.user.id, ...game.users.filter(u => u.isGM).map(u => u.id)])], speaker: { ...ChatMessage.implementation.getSpeaker({ actor: t.actor, token: t }), alias: t.name }, flavor, content });
const titulo = (nome, glifo) => `<h4 class="action"><strong>${nome}</strong> <span class="action-glyph">${glifo}</span></h4>`; // com o símbolo, o contador de ações soma sozinho

/** Por que não dá para guardar agora (texto), ou null. */
export function porQueNaoGuarda(t) {
  if (!minhaVez(t)) return "Só no turno deste personagem."; if (guardado(t)) return "Já guardou.";
  return gastasDe(t) >= 3 ? "Não sobrou ação." : null;
}
export async function guardar(t) {
  const nao = porQueNaoGuarda(t); if (nao) return ui.notifications.warn(nao); const pes = pesGuardados(velocidade(t), cfg("guardarPct")); if (!pes) return ui.notifications.warn("Este personagem não tem deslocamento.");
  const m = await avisar(t, titulo("Movimento guardado", "1"), `<p>Guarda uma ação para andar até <b>${pes} pés</b> fora do turno${cfg("guardarReacao") ? ", gastando também a reação" : ""}. Vale até o próximo turno.</p>`), c = t.combatant.combat;
  await t.setFlag(MODULO, "guardou", { c: c.id, r: c.round, pes, resta: pes, usando: false, msg: m.id });
}
export async function desfazer(t) { const f = guardado(t); if (!f || !minhaVez(t)) return; await t.unsetFlag(MODULO, "guardou"); await game.messages.get(f.msg)?.delete(); }
export async function usar(t) {
  const f = guardado(t); if (!f || f.usando) return; if (minhaVez(t)) return ui.notifications.warn("É para usar fora do turno.");
  const p = Object.keys(PRESO).find(k => t.actor.hasCondition(k)); if (p || t.actor.isDead) return ui.notifications.warn(`${t.name} não pode andar: está ${PRESO[p] ?? "fora de combate"}.`);
  const re = cfg("guardarReacao"); // o contador anota reação com custo 0: vale o tipo
  if (re && registroDe(t).some(l => l.type === "reaction") && !await foundry.applications.api.DialogV2.confirm({ window: { title: "Reação já usada" }, content: "<p>O contador mostra que a reação já foi gasta nesta rodada. Usar mesmo assim (tem outra reação)?</p>", rejectClose: false })) return;
  await avisar(t, re ? titulo("Usa o movimento guardado", "R") : "<h4><strong>Usa o movimento guardado</strong></h4>", `<p>Anda até <b>${f.resta} pés</b>.</p>`);
  await t.setFlag(MODULO, "guardou", { ...f, usando: true });
}
export const concluir = (t) => t.unsetFlag(MODULO, "guardou");

const custo = (t, mov, ate) => { const l = [mov.origin, ...mov.passed.waypoints, ...(ate ? mov.pending?.waypoints ?? [] : [])]; return l.length < 2 ? 0 : (t.object ?? t).measureMovementPath(l).cost ?? 0; };
/** Botões da barra na tela para este token: [{ id, icone, texto, dica, ativo, parado, fazer }] */
export function botoesGuardar(t) {
  if (!guardarLigado() || !podeGuardar(t.actor)) return []; const f = guardado(t);
  if (minhaVez(t)) {
    if (f) return [{ icone: "fa-hourglass-half", texto: `Guardado: ${f.pes} pés`, dica: "Clique para desfazer. Use fora do seu turno.", ativo: true, fazer: () => desfazer(t) }];
    const nao = porQueNaoGuarda(t); return [{ icone: "fa-hourglass-start", texto: "Guardar 1 ação para andar", dica: nao ?? `Sobrou ação? Guarde e ande até ${pesGuardados(velocidade(t), cfg("guardarPct"))} pés fora do turno, até o seu próximo turno.`, parado: !!nao, fazer: () => guardar(t) }];
  }
  if (!f) return [];
  return f.usando ? [{ icone: "fa-check", texto: `${t.name}: restam ${f.resta} pés. Concluir`, dica: "Ande com o token; clique quando terminar.", ativo: true, fazer: () => concluir(t) }]
    : [{ icone: "fa-person-running", texto: `${t.name}: usar movimento guardado (${f.resta} pés)`, dica: "Use entre os turnos, sem interromper a ação de ninguém. Provoca reações.", chama: true, fazer: () => usar(t) }];
}
let perguntando = false;
/** Jogador andando fora do turno: para o token e pergunta. true = barrado. */
function barrarForaDoTurno(t, mov, op) {
  if (game.user.isGM || op.rotrFora || !cfg("travaForaDoTurno") || !t.combatant?.combat?.started || minhaVez(t) || guardado(t)?.usando) return false;
  if (mov.method === "keyboard") { ui.notifications.warn(`Não é o turno de ${t.name}.`); return true; } if (perguntando) return true; perguntando = true;
  const ws = [...mov.passed.waypoints, ...(mov.pending?.waypoints ?? [])].map(({ x, y, elevation, action, snapped, explicit, checkpoint }) => ({ x, y, elevation, action, snapped, explicit, checkpoint })), g = guardarLigado() && podeGuardar(t.actor) ? guardado(t) : null;
  (async () => {
    const r = await foundry.applications.api.DialogV2.wait({ window: { title: "Fora do seu turno" }, rejectClose: false, content: `<p>Não é o turno de <b>${esc(t.name)}</b>.</p>${g ? `<p>Você guardou uma ação para andar até <b>${g.resta} pés</b>.</p>` : guardarLigado() && podeGuardar(t.actor) ? "<p>Para andar fora do turno, guarde uma ação antes de passar a vez.</p>" : ""}<p>Se uma reação ou efeito deixa andar agora, pode seguir: o Mestre é avisado.</p>`,
      buttons: [...(g ? [{ action: "guardado", label: "Usar o movimento guardado", icon: "fa-solid fa-person-running", default: true }] : []), { action: "efeito", label: "Andar por reação ou efeito", icon: "fa-solid fa-bolt" }, { action: "nao", label: "Ficar", icon: "fa-solid fa-xmark", ...(g ? {} : { default: true }) }] });
    if (r === "guardado") return usar(t); // arrasta de novo, já com o limite
    if (r === "efeito" && await t.move(ws, { method: mov.method, rotrFora: true, constrainOptions: mov.constrainOptions, showRuler: mov.showRuler })) await avisar(t, "", `<p><b>${esc(t.name)}</b> andou fora do turno, por reação ou efeito.</p>`);
  })().catch(e => console.error("rotr | fora do turno", e)).finally(() => { perguntando = false; });
  return true;
}
export function registrarGuardarInit() {
  game.settings.register(MODULO, "travaForaDoTurno", { name: "Travar movimento fora do turno", hint: "Em combate, o token do jogador não anda fora da vez dele sem ter guardado a ação. Uma janela deixa seguir quando é reação ou efeito, e avisa o Mestre. O Mestre nunca é barrado.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "guardarMovimento", { name: "Movimento guardado", hint: "Regra da casa: personagem de jogador (ou NPC de raridade única) com ação sobrando pode guardá-la e andar fora do turno, até o próximo turno dele.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "guardarPct", { name: "Movimento guardado: quanto anda (%)", hint: "Porcentagem do deslocamento, arredondada para baixo de 5 em 5 pés (50% de 25 pés = 10).", scope: "world", config: true, type: Number, default: 50, range: { min: 10, max: 100, step: 5 } });
  game.settings.register(MODULO, "guardarReacao", { name: "Movimento guardado: gasta a reação", hint: "Ligado, usar o movimento guardado gasta também a reação.", scope: "world", config: true, type: Boolean, default: false });
  Hooks.on("preMoveToken", (t, mov, op) => { // não passa do que guardou
    if (op.isUndo || !["dragging", "keyboard", "hud"].includes(mov.method)) return; if (barrarForaDoTurno(t, mov, op)) return false; const f = guardado(t); if (!f?.usando) return;
    const c = custo(t, mov, true); if (c > f.resta) { ui.notifications.warn(`Passa do movimento guardado: são ${c} pés, e restam ${f.resta}.`); return false; }
  });
  Hooks.on("moveToken", async (t, mov, op, user) => {
    if (user.id !== game.user.id || op.isUndo || !["dragging", "keyboard", "hud"].includes(mov.method)) return; const f = guardado(t); if (!f?.usando) return;
    const resta = f.resta - custo(t, mov, false); if (resta < 5) { await concluir(t); ui.notifications.info(`${t.name}: movimento guardado usado.`); } else await t.setFlag(MODULO, "guardou", { ...f, resta });
  });
  Hooks.on("combatTurnChange", (c) => { const t = c.combatant?.token, f = t?.getFlag(MODULO, "guardou"); if (f && game.users.activeGM?.isSelf && (f.c !== c.id || f.r !== c.round)) t.unsetFlag(MODULO, "guardou"); }); // começou o turno dele: perde
  Hooks.on("deleteCombat", (c) => { if (game.users.activeGM?.isSelf) for (const x of c.combatants) if (x.token?.getFlag(MODULO, "guardou")) x.token.unsetFlag(MODULO, "guardou"); });
}
