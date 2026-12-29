// Spellstrike — golpe e magia num dano só, como manda a regra: resistência e fraqueza contam uma vez para o total.
// A mensagem é a do golpe, feita pelo PF2e; o dano da magia entra nela antes de ela sair.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
const classe = (n) => CONFIG.Dice.termTypes[n], num = (n) => ({ class: "NumericTerm", number: n, evaluated: true });
/** Quanto entra da magia num salvamento básico, pelo grau (0 a 3). */
export const PARTE = [2, 1, 0.5, 0];
const grupo = (t) => ({ class: "Grouping", term: t.toJSON(), evaluated: true });
const conta = (operator, a, b, options = {}) => classe("ArithmeticExpression").fromData({ class: "ArithmeticExpression", operator, operands: [a, b], options, evaluated: true });

/** Multiplica uma parte do dano. Crítico vai como "2 × X" (o PF2e e as cartas reconhecem); falha crítica no salvamento, como "X × 2": não é crítico do golpe. */
function vezes(i, { critico, parte }) {
  if (!critico && (parte ?? 1) === 1) return i; const t = critico ? conta("*", num(2), grupo(i.head), { crit: 2 }) : parte === 2 ? conta("*", grupo(i.head), num(2)) : conta("/", grupo(i.head), num(2));
  return i.constructor.fromTerms([t], foundry.utils.deepClone(i.options));
}
/** golpe e magia: rolagens de dano já feitas. Junta os tipos iguais. */
export function somar(golpe, magia, modo) {
  const l = [...golpe.instances]; for (const m of magia.instances.map(i => vezes(i, modo))) {
    const k = m.persistent ? -1 : l.findIndex(i => !i.persistent && i.type === m.type); if (k < 0) { l.push(m); continue; }
    l[k] = l[k].constructor.fromTerms([conta("+", grupo(l[k].head), grupo(m.head))], foundry.utils.deepClone(l[k].options));
  }
  return golpe.constructor.fromTerms([golpe.terms[0].constructor.fromRolls(l)], foundry.utils.deepClone(golpe.options));
}
/** O último salvamento do alvo depois do cartão: grau 0 a 3, ou null. */
export function salvou(cartao, alvo, qual) {
  const l = game.messages.contents, i = l.indexOf(cartao), G = ["criticalFailure", "failure", "success", "criticalSuccess"], m = l.slice(i + 1).findLast(x => { const c = x.flags?.pf2e?.context; return c?.type === "saving-throw" && (c.domains ?? []).includes(qual) && x.actor?.uuid === alvo?.uuid; });
  const g = G.indexOf(m?.flags.pf2e.context.outcome); return g < 0 ? null : g;
}
/** Rola a magia, depois o golpe, e a mensagem do golpe já sai com os dois. modo: { critico } ou { parte }. */
export async function rolarJuntos({ golpe, magia, castRank, variante, alvo, critico, parte, vez, evento }) {
  const v = magia.loadVariant({ castRank, ...(variante ? { overlayIds: [variante] } : {}) }) ?? magia, dano = parte === 0 ? null : await v.getDamage({ target: alvo }); if (parte !== 0 && !dano) return; // fechou a janela
  const rm = dano ? await dano.template.damage.roll.evaluate() : null, pronto = (m) => {
    const c = m.flags?.pf2e; if (c?.context?.type !== "damage-roll" || c.origin?.uuid !== golpe.item.uuid || !m.rolls[0]?.instances) return; Hooks.off("preCreateChatMessage", id);
    const r = rm ? somar(m.rolls[0], rm, { critico, parte }) : m.rolls[0]; m.updateSource({ rolls: [JSON.stringify(r.toJSON()), ...m._source.rolls.slice(1)], content: String(r.total), [`flags.${MODULO}.juntos`]: { magia: magia.name, parte: critico ? "critico" : parte ?? 1 } });
  }, id = Hooks.on("preCreateChatMessage", pronto);
  try { await golpe[critico || evento.critico ? "critical" : "damage"]({ event: evento.ev, target: alvo?.object, mapIncreases: vez }); } finally { Hooks.off("preCreateChatMessage", id); }
}
const DIZ = { critico: "crítica também, multiplicada como o golpe", 2: "em dobro: o alvo teve falha crítica no salvamento", 1: "inteira", 0.5: "pela metade: o alvo passou no salvamento", 0: "sem dano: o alvo teve sucesso crítico no salvamento" };
export function marcarJuntos(m, el) {
  const x = m.flags?.[MODULO]?.juntos; if (!x || m.isContentVisible === false) return; const p = document.createElement("p"); p.className = "rotr-fator";
  p.innerHTML = `<b>Golpe e magia juntos.</b> <span>${foundry.utils.escapeHTML(x.magia)}</span> entra ${DIZ[x.parte]}. Aplique com o botão Dano.`; const c = el.querySelector(".message-content") ?? el; c.prepend(p);
  for (const b of c.querySelectorAll("[data-action=applyDamage]:is([data-multiplier='2'], [data-multiplier='3'])")) b.hidden = true;
}
