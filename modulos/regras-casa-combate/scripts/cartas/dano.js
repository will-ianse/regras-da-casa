// Cartas de crítico — o dano rolado já sai normal, dobrado ou triplicado, conforme a carta.
// A rolagem de crítico do PF2e já vem com "2 ×". O botão Triplo em cima dela daria seis vezes; aqui o "2 ×" vira "3 ×" (ou "1 ×").
//  mensagem de dano.flags["rotr-sistemas-casa"].fator = { f, antes: { rolls, content }, titulo, aviso }
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { trocarFator, multiplicarDados } from "./regras.js";
const ctx = (m) => m.flags?.pf2e?.context ?? {}, ATAQUES = new Set(["attack-roll", "spell-attack-roll"]);
const mesmo = (a, b) => (a.flags?.pf2e?.origin?.uuid ?? 0) === (b.flags?.pf2e?.origin?.uuid ?? 1) && (a.actor?.uuid ?? a.speaker?.actor) === (b.actor?.uuid ?? b.speaker?.actor);
export const ehDano = (m) => ctx(m).type === "damage-roll" && !!m.rolls?.[0]?.instances;
/** O ataque de onde veio este dano: o último da mesma arma (ou magia), da mesma ficha. */
export const ataqueDe = (d) => { const l = game.messages.contents, i = l.indexOf(d); for (let k = (i < 0 ? l.length : i) - 1; k >= 0; k--) if (ATAQUES.has(ctx(l[k]).type) && mesmo(l[k], d)) return l[k]; return null; };
export const danosDe = (id) => { const l = game.messages.contents, i = l.findIndex(m => m.id === id); return i < 0 ? [] : l.slice(i + 1).filter(d => ehDano(d) && ataqueDe(d)?.id === id); };
const jaDobrado = (m) => ctx(m).outcome === "criticalSuccess" && (/(^|[^\d.])2 \* /.test(m.rolls?.[0]?.formula ?? "") || !!m.rolls?.[0]?.dice?.some(d => /\bdoubled\b/.test(d.flavor ?? ""))); // "2 ×" ou, na regra de dobrar os dados, os dados marcados
export const eraDobrado = (m) => { const a = m.flags?.[MODULO]?.fator?.antes; return a ? !!m.flags[MODULO].fator.dobrado : jaDobrado(m); };

export const dadosDobram = () => game.settings.get("pf2e", "critRule") === "doubledice", dado = (f) => Math.ceil((1 - CONFIG.Dice.randomUniform()) * f) || 1;
/** Rolagem nova com os mesmos dados e outro fator. null quando não dá. extras: os dados a mais que foram rolados, [faces, valor]. */
function refazer(roll, fator, dobrado, extras = []) {
  const rolar = (f) => { const v = dado(f); extras.push([f, v]); return v; };
  if (!dobrado && (fator !== 3 || !dadosDobram())) return fator === 3 ? roll.alter(3, 0) : null; let trocou = !dobrado;
  const inst = roll.instances.map(i => { const x = dobrado ? trocarFator(i.head.toJSON(), fator, rolar) : { termo: multiplicarDados(i.head.toJSON(), fator, rolar) }; trocou ||= x.trocou; const T = CONFIG.Dice.termTypes[x.termo.class] ?? i.head.constructor; return i.constructor.fromTerms([T.fromData(x.termo)], foundry.utils.deepClone(i.options)); });
  if (!trocou) return null; return roll.constructor.fromTerms([roll.terms[0].constructor.fromRolls(inst)], foundry.utils.deepClone(roll.options));
}
/** Dados 3D na tela para os que entraram depois da rolagem. */
async function mostrarDados(extras, todos) {
  if (!extras.length || !game.dice3d?.showForRoll) return; const por = Map.groupBy ? Map.groupBy(extras, x => x[0]) : extras.reduce((m, x) => m.set(x[0], [...(m.get(x[0]) ?? []), x]), new Map());
  for (const [f, l] of por) { const r = await new Roll(`${l.length}d${f}`).evaluate(); r.dice[0].results.forEach((x, i) => { x.result = l[i][1]; }); game.dice3d.showForRoll(r, game.user, todos); }
}
const imune = (m) => !!m.target?.actor?.system?.attributes?.immunities?.some?.(i => i.type === "critical-hits");
function montar(m, orig, antes, fator, dobrado, titulo) {
  const g = fator === 3 && !imune(m) ? m.flags?.[MODULO]?.triplo : null; if (g) return { rolls: g.rolls, content: g.content, extras: [], fator: { f: 3, antes, titulo, aviso: "", dobrado } }; // já foi triplo antes: os mesmos dados
  const extras = []; let nova = null, aviso = ""; if (fator === 3 && imune(m)) aviso = "imune"; else { nova = refazer(orig, fator, dobrado, extras); if (!nova && !(fator === 1 && !dobrado)) aviso = "mao"; }
  return { rolls: nova ? [JSON.stringify(nova.toJSON()), ...antes.rolls.slice(1)] : antes.rolls, content: nova ? String(nova.total) : antes.content, extras, fator: { f: fator, antes, titulo, aviso, dobrado } };
}
/** Guarda os dados do triplo na mensagem: trocar para o dobro e voltar não rola de novo. */
const guardar = (x) => x.fator.f === 3 && !x.fator.aviso ? { [`flags.${MODULO}.triplo`]: { rolls: x.rolls, content: x.content } } : {};
/** A carta já saiu quando o dano é rolado: ele nasce com a conta certa, e os dados 3D mostram todos. */
export function anteciparFator(m, fator, titulo) {
  if (![1, 3].includes(fator) || m.flags?.[MODULO]?.fator) return; const antes = { rolls: [...m._source.rolls], content: m._source.content }, x = montar(m, m.rolls[0], antes, fator, jaDobrado(m), titulo);
  m.updateSource({ rolls: x.rolls, content: x.content, [`flags.${MODULO}.fator`]: x.fator, ...guardar(x) });
}
/** Deixa o dano com o fator pedido (1, 2 ou 3). Só o Mestre ativo. */
export async function porFator(m, fator, titulo = "") {
  const antigo = m.flags?.[MODULO]?.fator ?? null, dobrado = eraDobrado(m); if (antigo ? antigo.f === fator && antigo.titulo === titulo : fator === 2) return false;
  const volta = antigo ? { rolls: antigo.antes.rolls, content: antigo.antes.content } : null, D = m.rolls[0].constructor;
  if (fator === 2) { await m.update({ ...volta, [`flags.${MODULO}.fator`]: foundry.data.operators.ForcedDeletion.create() }); return true; }
  const antes = volta ?? { rolls: [...m._source.rolls], content: m._source.content }, x = montar(m, D.fromJSON(antes.rolls[0]), antes, fator, dobrado, titulo);
  await m.update({ rolls: x.rolls, content: x.content, [`flags.${MODULO}.fator`]: foundry.data.operators.ForcedReplacement.create(x.fator), ...guardar(x) }); mostrarDados(x.extras, !m.whisper.length && !m.blind).catch(() => {});
  const l = game.messages.contents, i = l.indexOf(m), orgm = m.flags?.pf2e?.origin?.uuid; // já aplicado com o valor antigo?
  if (l.slice(i + 1).some(x => ctx(x).type === "damage-taken" && x.flags.pf2e.origin?.uuid === orgm && !x.flags.pf2e.appliedDamage?.isReverted)) ui.notifications.warn("Este dano já tinha sido aplicado com o valor antigo. Desfaça no cartão do dano recebido e aplique de novo.");
  return true;
}
const NOME = { 1: "Dano normal", 3: "Dano triplo" };
export function marcar(m, el) {
  const x = m.flags?.[MODULO]?.fator; if (!x || m.isContentVisible === false) return; const p = document.createElement("p"); p.className = "rotr-fator";
  p.innerHTML = `<b>${NOME[x.f]}</b>${x.titulo ? ` pela carta <span>${foundry.utils.escapeHTML(x.titulo)}</span>` : ""}. ${x.aviso === "imune" ? "O alvo é imune a crítico: aplique com Dano, sem multiplicar." : x.aviso === "mao" ? "Não consegui refazer esta rolagem: acerte o valor à mão." : "Já está no total: aplique com o botão Dano."}`;
  const c = el.querySelector(".message-content") ?? el; c.prepend(p); if (x.aviso !== "mao") el.classList.add("rotr-so-dano"); // o CSS esconde Dobro e Triplo, também os do Assistente de Alvo do Toolbelt
}
/** Botão Triplo do PF2e num crítico já dobrado: passa a rolagem para o triplo certo e aplica. */
export function ligarTriplo() {
  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-action$=applyDamage][data-multiplier='3']"), id = b?.closest("[data-message-id]")?.dataset.messageId, m = id && game.messages.get(id); if (!m || !game.user.isGM || !ehDano(m) || !jaDobrado(m) || m.flags?.[MODULO]?.fator) return;
    e.preventDefault(); e.stopImmediatePropagation(); const acao = b.dataset.action, seletor = (n) => `[data-message-id="${id}"] [data-action="${acao}"][data-multiplier='${n}']`, onde = b.closest("#chat, .chat-log, #chat-popout, #chat-notifications") ?? document, qual = [...onde.querySelectorAll(seletor(3))].indexOf(b); // no Toolbelt há um por alvo
    if (!await porFator(m, 3)) return; await new Promise(r => setTimeout(r, 600)); [...onde.querySelectorAll(seletor(1))].at(qual)?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: e.shiftKey }));
  }, true);
}
