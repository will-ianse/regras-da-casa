// =============================================================================
// Ficha do grupo — dados: personagens (membros do PF2e) e companheiros
// (montarias, familiares, animais) guardados numa flag do ator do grupo.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { naOrdem } from "./calculos.js";

const num = (v, p = 0) => (Number.isFinite(Number(v)) ? Number(v) : p);
const fmtMod = (m) => (m == null ? "—" : `${m >= 0 ? "+" : ""}${m}`);

/** Lista de companheiros do grupo: [{ actorId, dono, montado, limite, tipo }] */
export const companheirosDe = (party) => foundry.utils.deepClone(party?.getFlag?.(MODULO, "companheiros") ?? []);

export async function salvarCompanheiros(party, lista) {
  await party.setFlag(MODULO, "companheiros", lista);
}

/** Tipo do companheiro: familiar (sem carga), montaria, companheiro. */
export function tipoDoCompanheiro(a, c = {}) {
  if (c.tipo) return c.tipo;
  if (a?.type === "familiar") return "familiar";
  return "montaria";
}

/** Personagem de jogador dono de um ator (o primeiro personagem do primeiro jogador dono). */
export function donoProvavel(a) {
  const u = game.users.find(x => !x.isGM && a?.testUserPermission?.(x, "OWNER"));
  return u?.character?.id ?? game.actors.find(x => x.type === "character" && u && x.testUserPermission(u, "OWNER"))?.id ?? null;
}

/** Barra de PV (percentual e cor). */
function pv(a) {
  const hp = a?.system?.attributes?.hp ?? {};
  const max = num(hp.max, 1), val = num(hp.value), temp = num(hp.temp);
  const pct = Math.max(0, Math.min(100, Math.round(val / Math.max(1, max) * 100)));
  return { val, max, temp, pct, cor: pct > 60 ? "#15803d" : pct > 30 ? "#b45309" : "#b91c1c" };
}

/** Volume em texto ("2, 5L"). */
function volume(a) {
  const b = a?.inventory?.bulk;
  if (!b) return null;
  const v = b.value;
  const dec = v?.toLightBulk ? v.toLightBulk() : (num(v?.normal) * 10 + num(v?.light));
  return { usado: String(v ?? "—"), dec, sobrecarga: num(b.encumberedAfter), max: num(b.max) };
}

const idioma = (k) => { const l = CONFIG.PF2E?.languages?.[k]; return l ? game.i18n.localize(l) : k; };

/** Perícias de um personagem (sem saberes), com o modificador. */
function pericias(a) {
  return Object.values(a.skills ?? {}).filter(s => !s.lore).map(s => ({ slug: s.slug, nome: s.label, mod: num(s.mod), rank: num(s.rank) }));
}

/** Cartão de um personagem. */
export function cartaoPersonagem(a) {
  const hero = a.system?.resources?.heroPoints ?? { value: 0, max: 3 };
  const conds = (a.conditions?.active ?? []).map(c => ({ nome: c.name, img: c.img, valor: c.value ?? null }));
  const efeitos = (a.itemTypes?.effect ?? []).map(e => ({ nome: e.name, img: e.img }));
  return {
    id: a.id, uuid: a.uuid, nome: a.name, img: a.img, nivel: a.level,
    classe: [a.ancestry?.name, a.class?.name].filter(Boolean).join(" "),
    pv: pv(a), ca: a.armorClass?.value ?? a.system?.attributes?.ac?.value ?? "—",
    per: fmtMod(a.perception?.mod), fort: fmtMod(a.saves?.fortitude?.mod), ref: fmtMod(a.saves?.reflex?.mod), von: fmtMod(a.saves?.will?.mod),
    heroi: Array.from({ length: Math.max(num(hero.max, 3), 0) }, (_, i) => i < num(hero.value)),
    conds, efeitos, meu: a.isOwner, volume: volume(a),
    ancestralidade: a.heritage?.name ?? a.ancestry?.name ?? "", classeNome: a.class?.name ?? "",
    pronome: a.system?.details?.gender?.value ?? "",
    deslocamento: num(a.movement?.speeds?.land?.value, 0) || null,
    perMod: num(a.perception?.mod),
    sentidos: (a.perception?.senses ?? []).map(s => ({ nome: s.label ?? s.type, alcance: Number.isFinite(s.range) ? s.range : null })),
    melhores: pericias(a).filter(s => s.rank > 0).sort((x, y) => y.mod - x.mod).slice(0, 4).map(s => ({ ...s, txt: fmtMod(s.mod), rankCls: `r${s.rank}` }))
  };
}

/** Idiomas do grupo (com quantos falam) e tabela de perícias de todos. */
export function resumoDoGrupo(membros) {
  const conta = new Map();
  for (const a of membros) for (const k of a.system?.details?.languages?.value ?? []) conta.set(k, (conta.get(k) ?? 0) + 1);
  const idiomas = [...conta].map(([k, n]) => ({ nome: idioma(k), n, quem: membros.filter(a => (a.system?.details?.languages?.value ?? []).includes(k)).map(a => a.name).join(", ") }))
    .sort((x, y) => y.n - x.n || x.nome.localeCompare(y.nome));
  const base = membros[0] ? pericias(membros[0]) : [];
  const linhas = base.map(p => {
    const valores = membros.map(a => { const s = a.skills?.[p.slug]; return { id: a.id, mod: num(s?.mod), txt: fmtMod(num(s?.mod)), rank: num(s?.rank), rankCls: `r${num(s?.rank)}` }; });
    const max = Math.max(...valores.map(v => v.mod));
    valores.forEach(v => { v.melhor = v.mod === max; });
    return { slug: p.slug, nome: p.nome, valores };
  });
  const per = membros.map(a => ({ id: a.id, mod: num(a.perception?.mod), txt: fmtMod(num(a.perception?.mod)) }));
  const maxPer = Math.max(...per.map(v => v.mod), -99);
  per.forEach(v => { v.melhor = v.mod === maxPer; });
  return { idiomas, linhas, percepcao: per, nomes: membros.map(a => ({ id: a.id, nome: a.name, img: a.img })) };
}

/** Cartão de um companheiro. */
export function cartaoCompanheiro(c) {
  const a = game.actors.get(c.actorId);
  if (!a) return { faltando: true, actorId: c.actorId };
  const tipo = tipoDoCompanheiro(a, c);
  const vol = tipo === "familiar" ? null : volume(a);
  const desl = a.system?.attributes?.speed?.value ?? a.movement?.speeds?.land?.value ?? null;
  return {
    actorId: a.id, nome: a.name, img: a.img, tipo, nivel: a.level,
    tipoNome: { montaria: "Montaria", companheiro: "Companheiro", familiar: "Familiar" }[tipo] ?? tipo,
    pv: pv(a), deslocamento: desl,
    dono: game.actors.get(c.dono)?.name ?? null, donoId: c.dono ?? "",
    montado: game.actors.get(c.montado)?.name ?? null, montadoId: c.montado ?? "",
    volume: vol, meu: a.isOwner
  };
}

/** Os personagens do grupo na ordem da ficha (o PF2e sempre devolve em ordem alfabética, por isso ela é guardada aqui). */
export const personagensDe = (party) => naOrdem((party?.members ?? []).filter(a => a.type === "character"), party?.getFlag?.(MODULO, "ordem") ?? []);
