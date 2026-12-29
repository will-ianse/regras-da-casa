// Cartas de crítico × especialização em crítico da arma: a regra das cartas manda escolher uma das duas.
// A especialização é do PF2e (vai como nota no dano) e o PF2e Automations, se estiver ligado, aplica sozinho. Nada dele é alterado:
// escolhida a carta, a marca que ele procura sai da mensagem de dano antes de ela ser criada, e o efeito que já entrou no alvo é retirado.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ataqueDe, danosDe, ehDano } from "./dano.js";
const PA = "pf2e-automations", DELE = { sword: "YsNqG4OocHoErbc9", spear: "lsICo0LAyrWy2cDm" }, uuid = (g) => `Compendium.${PA}.effects.Item.${DELE[g]}`, MARCA = "critical-specialization";
/** O grupo da arma, se quem atacou tem a especialização em crítico dela. */
export function grupoComEspec(m) {
  const w = m.item, a = m.actor, cs = a?.synthetics?.criticalSpecializations; if (!cs || !w?.group) return null; const op = new Set(m.flags?.pf2e?.context?.options ?? []);
  try { return cs.standard.some(f => f?.(w, op)?.length) ? w.group : null; } catch { return null; }
}
export const nomeGrupo = (g) => game.i18n.localize(CONFIG.PF2E.weaponGroups?.[g] ?? g);
/** "carta", "arma", "ambos" ou null (falta escolher). */
export const escolhaDe = (c) => c.lado !== "H" || !c.grupoEspec ? "ambos" : c.espec ?? ({ carta: "carta", arma: "arma", ambos: "ambos" }[game.settings.get(MODULO, "cartasEspecializacao")] ?? null);
export const cartaDoAtaque = (id) => id ? game.messages.contents.findLast(x => x.flags?.[MODULO]?.carta?.de === id)?.flags[MODULO].carta ?? null : null;

export function ligarEspec(temEfeito) {
  Hooks.on("preCreateChatMessage", (m) => {
    if (!ehDano(m)) return; const op = m.flags.pf2e.context.options ?? []; if (!op.includes(MARCA)) return; const c = cartaDoAtaque(ataqueDe(m)?.id); if (!c || !temEfeito(c) || escolhaDe(c) !== "carta") return;
    m.updateSource({ "flags.pf2e.context.options": op.filter(o => o !== MARCA), [`flags.${MODULO}.semEspec`]: true });
  });
}
/** Acerta o alvo depois da escolha. Só o Mestre ativo. */
export async function acertarEspec(c) {
  const e = escolhaDe(c), alvo = await fromUuid(c.alvo ?? ""), at = game.messages.get(c.de), g = c.grupoEspec; if (!alvo || !at || !e || !g) return; const danos = danosDe(c.de); if (!danos.length) return; // ainda não rolou: a marca sai (ou fica) na hora do dano
  const dele = DELE[g] ? alvo.itemTypes.effect.filter(x => x.sourceId === uuid(g) && x.system.context?.origin?.actor === c.atacante) : [], novo = dele.filter(x => (x._stats?.createdTime ?? 0) >= at.timestamp);
  const d = danos.at(-1), tirado = !!d.flags?.[MODULO]?.semEspec, marca = (v) => d.update({ [`flags.${MODULO}.semEspec`]: v }), mod = game.modules.get(PA)?.active;
  if (e === "carta") { if (novo.length) { await alvo.deleteEmbeddedDocuments("Item", novo.map(x => x.id)); await marca(true); } else if (!DELE[g] && mod && !tirado) { await marca(true); ui.notifications.info(`Se o efeito da especialização (${nomeGrupo(g)}) já entrou no alvo, tire à mão.`); } return; }
  if (!tirado || dele.length || !mod) return; await marca(false); const doc = DELE[g] ? await fromUuid(uuid(g)).catch(() => null) : null; // volta o que a carta tinha tirado
  if (!doc) return ui.notifications.info(`Aplique a especialização (${nomeGrupo(g)}) pela nota da rolagem de dano.`);
  const src = doc.toObject(); delete src._id; src._stats = { ...src._stats, compendiumSource: uuid(g) }; src.system.context = { origin: { actor: c.atacante, token: at.token?.uuid ?? null, item: null, spellcasting: null, rollOptions: [] }, target: null, roll: null }; await alvo.createEmbeddedDocuments("Item", [src]);
}
