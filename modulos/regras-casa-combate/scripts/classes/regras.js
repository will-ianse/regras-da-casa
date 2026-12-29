// Ajudantes de classe — contas puras (sem Foundry).
const CANTOS = ["courageous-anthem", "rallying-anthem", "song-of-strength"];
const limpo = (s) => String(s ?? "").replace(/^spell-effect-/, "");
/** Martial Performance: quais efeitos ganham 1 rodada. efeitos: [{ slug, origem, valor, unidade, vencido, jaFoi }] ; cada conjuração só aumenta uma vez. */
export function aEstender(efeitos, bardo, { semDono = false } = {}) {
  return efeitos.filter(e => CANTOS.includes(limpo(e.slug)) && (e.origem ? e.origem === bardo : semDono) && !e.jaFoi && !e.vencido && e.unidade === "rounds" && e.valor > 0);
}
/** Golpe que feriu um inimigo? f = flags.pf2e da mensagem de dano aplicado. */
export const feriuComGolpe = (f) => f?.context?.type === "damage-taken" && (f.context.options ?? []).includes("action:strike") && !!f.appliedDamage && !f.appliedDamage.isHealing && (f.appliedDamage.updates ?? []).length > 0;

/** A magia cabe no Spellstrike? s: { tempo, ataque, salva, foco, magus } */
export const cabeNoGolpe = (s) => { const n = parseInt(s.tempo); return n >= 1 && n <= 2 && /^\d/.test(String(s.tempo)) && (!!s.ataque || !!s.salva) && !(s.foco && s.magus); };
/** Magia de confluência que recarrega: foco, do magus, de 1 ação ou mais. */
export const recarrega = (s) => !!s.foco && !!s.magus && parseInt(s.tempo) >= 1;
/** O que acontece com a magia, pelo grau do golpe (0 falha crítica … 3 sucesso crítico). */
export function desfecho(grau, { ataque, salva }) {
  if (grau == null) return { magia: null, texto: "" };
  const golpe = grau >= 2;
  if (!ataque && salva) return grau === 0 ? { golpe, magia: false, salvamento: false, texto: "Falha crítica: a magia foi perdida." } : { golpe, magia: true, salvamento: true, texto: golpe ? "O alvo ainda faz o salvamento da magia." : "O golpe errou, mas a magia sai: o alvo faz o salvamento." };
  return grau === 3 ? { golpe, magia: true, dobro: true, texto: "Crítico no golpe e na magia." } : grau === 2 ? { golpe, magia: true, texto: "O golpe e a magia acertam." } : { golpe, magia: false, texto: "O golpe e a magia erram." };
}
/** Tipos de dano que a Arcane Cascade aceita: força sempre, e os da magia deste turno. */
export const tiposDaCascata = (doTurno = [], aceitos = []) => [...new Set(["force", ...doTurno.filter(t => aceitos.includes(t))])];
