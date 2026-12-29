// Bardo — Martial Performance: feriu um inimigo com um golpe, o canto ativo dura mais 1 rodada (uma vez por conjuração).
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { aEstender, feriuComGolpe } from "./regras.js";
const FEZ = "martialPerformance", tem = (a) => a?.itemTypes?.feat?.some(f => f.slug === "martial-performance");

/** Efeitos de quem pode estar com o canto: os tokens da cena do alvo e o próprio bardo. */
function efeitos(bardo, cena) {
  const atores = new Set([bardo, ...(cena?.tokens ?? []).map(t => t.actor), ...(game.actors.party?.members ?? [])].filter(Boolean)); return [...atores].flatMap(a => a.itemTypes?.effect ?? []);
}
async function ver(m) {
  if (!game.users.activeGM?.isSelf) return; const f = m.flags?.pf2e; if (!feriuComGolpe(f)) return;
  const quem = fromUuidSync(f.origin?.actor ?? "") ?? fromUuidSync(f.origin?.uuid ?? "")?.actor; if (!tem(quem)) return;
  const alvo = await fromUuid(f.appliedDamage.uuid); if (!alvo || !quem.isEnemyOf(alvo)) return;
  const cena = alvo.token?.parent ?? alvo.getActiveTokens(true, true)[0]?.parent ?? canvas.scene, l = efeitos(quem, cena), dele = !!game.modules.get("pf2e-bard-helper")?.active;
  const outro = [...(cena?.tokens ?? [])].some(t => t.actor && t.actor !== quem && t.actor.class?.slug === "bard"); // sem saber de quem é o canto, só vale com um bardo na cena
  const lidos = l.map(e => ({ e, slug: e.slug, origem: e.system.context?.origin?.actor ?? null, valor: e.system.duration.value, unidade: e.system.duration.unit, vencido: e.isExpired, jaFoi: !!e.getFlag(MODULO, FEZ) || !!e.flags?.["pf2e-automations"]?.extendedMartialPerformance || (dele && Object.values(e.flags ?? {}).some(x => x?.stamped)) }));
  const vai = aEstender(lidos, quem.uuid, { semDono: !outro }); if (!vai.length) return;
  // quem já aumentou esta conjuração (outro aliado com o mesmo canto) não aumenta de novo
  for (const { e, valor } of vai) await e.update({ "system.duration.value": valor + 1, [`flags.${MODULO}.${FEZ}`]: true });
  const nomes = [...new Set(vai.map(v => v.e.name.replace(/^[^:]+:\s*/, "")))].map(n => `<span>${foundry.utils.escapeHTML(n)}</span>`).join(", ");
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: quem }), content: `<p><i class="fa-solid fa-music"></i> <b>${foundry.utils.escapeHTML(quem.itemTypes.feat.find(x => x.slug === "martial-performance").name)}</b>: ${nomes} dura mais 1 rodada.</p>` });
}
export function registrarBardo() { Hooks.on("createChatMessage", (m) => { ver(m).catch(e => console.error("rotr | Martial Performance", e)); }); }
