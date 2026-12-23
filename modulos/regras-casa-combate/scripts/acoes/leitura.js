// O que as outras regras da casa perguntam ao contador, seja ele o nosso ou o PF2e Automated Action Tracker.
import { AAT, valendo, estado } from "./contador.js";
import { gastas } from "./regras.js";
const doAAT = () => !!game.modules.get(AAT)?.active;
export const temContador = () => valendo() || doAAT();
/** [{ category, msgId, type }] como o AAT guarda. */
export function registroDe(t) {
  const c = t?.combatant; if (!c) return []; if (doAAT()) return c.flags?.[AAT]?.log ?? []; if (!valendo()) return [];
  return estado(c).log.filter(e => e.tipo !== "fora" && e.cat !== "sistema").map(e => ({ category: e.cat === "mover" ? "move" : e.cat, msgId: e.id, type: e.tipo === "reacao" ? "reaction" : "action" }));
}
export const gastasDe = (t) => doAAT() ? t.combatant?.flags?.[AAT]?.actionsSpent ?? 0 : valendo() && t.combatant ? gastas(estado(t.combatant).log) : 0;
