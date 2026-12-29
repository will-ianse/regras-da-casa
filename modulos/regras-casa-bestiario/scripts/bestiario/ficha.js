// =============================================================================
// Bestiário — lê a ficha de NPC do PF2e e devolve a lista de itens reveláveis
// (só o Mestre roda isto: os jogadores não têm permissão de ler a ficha)
// =============================================================================

import { DENSIDADES, AFINIDADES, QUALIDADES } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerEssencia } from "../pontes/essencia-dados.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";

const loc = (s) => (s ? game.i18n.localize(s) : "");
const sinal = (n) => (Number(n) >= 0 ? `+${Number(n)}` : `${Number(n)}`);
const rotulo = (tabela, slug) => loc(CONFIG.PF2E?.[tabela]?.[slug]) || slug;
const DESL = { land: "Terrestre", burrow: "Escavação", climb: "Escalada", fly: "Voo", swim: "Natação" };
const maiuscula = (s) => String(s ?? "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
const ACOES = { 1: "◆", 2: "◆◆", 3: "◆◆◆", reaction: "⟲", free: "◇" };

/** Chave da criatura: fichas iguais (tokens, cópias do mesmo compêndio) são a mesma entrada. */
export function chaveDoAtor(actor) {
  const base = (actor && game.actors.get(actor.id)) ?? actor;
  const src = base?._stats?.compendiumSource ?? base?.flags?.core?.sourceId;
  return src || base?.uuid || null;
}
export const atorBase = (actor) => (actor && game.actors.get(actor.id)) ?? actor;

function iwr(lista, bloco, prefixo) {
  return (lista ?? []).map((x, ordem) => ({
    k: `${prefixo}:${x.type}`, bloco, tipo: x.type, ordem, ...(x.value ? { valor: x.value } : {}),
    txt: maiuscula(x.label ?? `${rotulo("immunityTypes", x.type)}${x.value ? ` ${x.value}` : ""}`)
  }));
}

/** Itens da ficha (cada valor ou linha que o Mestre pode revelar). */
export function fichaDoAtor(actor) {
  if (!actor) return null;
  const s = actor.system ?? {};
  const itens = [];
  const add = (i) => itens.push(i);

  add({ k: "nome", bloco: "nome", txt: actor.name, ordem: 0 });
  add({ k: "img", bloco: "img", src: actor.img, ordem: 0 });
  add({ k: "nivel", bloco: "nivel", txt: `Nível ${actor.level}`, valor: actor.level, ordem: 0 });
  const tam = s.traits?.size?.value;
  if (tam) add({ k: "tamanho", bloco: "cab", txt: rotulo("actorSizes", tam), ordem: 0 });
  const raridade = s.traits?.rarity;
  if (raridade && raridade !== "common") add({ k: "raridade", bloco: "cab", slug: raridade, txt: rotulo("rarityTraits", raridade), ordem: 1 });
  (s.traits?.value ?? []).forEach((t, ordem) => add({ k: `traco:${t}`, bloco: "traco", slug: t, txt: rotulo("creatureTraits", t), ordem }));

  // Coluna da esquerda
  add({ k: "ca", bloco: "lado", rot: "CA", icone: "fa-shield-halved", txt: String(s.attributes?.ac?.value ?? "?"), ordem: 0 });
  add({ k: "pv", bloco: "lado", rot: "PV", icone: "fa-heart", txt: String(s.attributes?.hp?.max ?? "?"), ordem: 1 });
  const sv = actor.saves ?? {};
  [["fort", "fortitude", "Fort"], ["ref", "reflex", "Ref"], ["von", "will", "Von"]].forEach(([k, slug, rot], i) =>
    add({ k, bloco: "lado", salv: true, rot, txt: sinal(sv[slug]?.mod ?? s.saves?.[slug]?.value ?? 0), ordem: 10 + i }));
  for (const i of iwr(actor.attributes?.immunities ?? s.attributes?.immunities, "imu", "imu")) add(i);
  for (const i of iwr(actor.attributes?.weaknesses ?? s.attributes?.weaknesses, "fraq", "fraq")) add(i);
  for (const i of iwr(actor.attributes?.resistances ?? s.attributes?.resistances, "res", "res")) add(i);
  // "Nenhuma" também é uma informação que o Mestre pode revelar
  for (const [bloco, prefixo] of [["imu", "imu"], ["fraq", "fraq"], ["res", "res"]]) {
    if (!itens.some(i => i.bloco === bloco)) add({ k: `${prefixo}:_nenhuma`, bloco, txt: "Nenhuma", ordem: 0 });
  }
  const vel = s.movement?.speeds ?? {};
  Object.entries(vel).filter(([t, v]) => t !== "travel" && v && (v.value ?? v.total)).forEach(([t, v], ordem) =>
    add({ k: `desl:${t}`, bloco: "desl", txt: `${DESL[t] ?? t} ${v.total ?? v.value} pés`, ordem }));

  // Atributos, percepção e sentidos, perícias
  const ab = actor.abilities ?? s.abilities ?? {};
  ["str", "dex", "con", "int", "wis", "cha"].forEach((a, ordem) =>
    add({ k: `atr:${a}`, bloco: "atr", rot: { str: "For", dex: "Des", con: "Con", int: "Int", wis: "Sab", cha: "Car" }[a], txt: sinal(ab[a]?.mod ?? 0), ordem }));
  add({ k: "percepcao", bloco: "sent", txt: `Percepção ${sinal(actor.perception?.mod ?? s.perception?.mod ?? 0)}`, ordem: 0 });
  (s.perception?.senses ?? []).forEach((x, i) => {
    const nome = x.label ?? rotulo("senses", x.type);
    const extra = /\d/.test(nome) ? "" : [x.acuity && x.acuity !== "precise" ? rotulo("senseAcuities", x.acuity) : "", x.range && Number.isFinite(x.range) ? `${x.range} pés` : ""].filter(Boolean).join(", ");
    add({ k: `sent:${x.type}`, bloco: "sent", txt: extra ? `${nome} (${extra})` : nome, ordem: i + 1 });
  });
  const pericias = Object.keys(actor._source?.system?.skills ?? {});
  pericias.forEach((slug, ordem) => {
    const st = actor.skills?.[slug];
    if (st) add({ k: `per:${slug}`, bloco: "per", txt: `${st.label} ${sinal(st.mod)}`, ordem });
  });
  (actor.itemTypes?.lore ?? []).forEach((l, i) => {
    const st = actor.skills?.[l.slug] ?? actor.skills?.[game.pf2e?.system?.sluggify?.(l.name)];
    add({ k: `per:${l.id}`, bloco: "per", txt: `${l.name} ${sinal(st?.mod ?? l.system?.mod?.value ?? 0)}`, ordem: 100 + i });
  });

  // Ataques (nome e traços separados de bônus e dano)
  (actor.itemTypes?.melee ?? []).forEach((m, ordem) => {
    const tracos = (m.system?.traits?.value ?? []).map(t => rotulo("npcAttackTraits", t)).join(", ");
    const distancia = m.isRanged ?? (m.system?.traits?.value ?? []).some(t => t.startsWith("range"));
    add({ k: `atq:${m.id}`, bloco: "atq", id: m.id, ordem, tipoAtq: distancia ? "À distância" : "Corpo a corpo", txt: m.name, tracos });
    const b = m.system?.bonus?.value ?? 0;
    const dano = Object.values(m.system?.damageRolls ?? {}).map(d => `${d.damage} ${rotulo("damageTypes", d.damageType)}`).join(" + ");
    const ag = (m.system?.traits?.value ?? []).includes("agile");
    add({ k: `atqd:${m.id}`, bloco: "atqd", id: m.id, ordem, txt: `${sinal(b)} (${sinal(b - (ag ? 4 : 5))}/${sinal(b - (ag ? 8 : 10))})${dano ? ` · ${dano}` : ""}` });
  });

  // Ações e passivas
  let oa = 0, op = 0;
  for (const a of actor.itemTypes?.action ?? []) {
    const tipo = a.system?.actionType?.value;
    const custo = tipo === "action" ? ACOES[a.system?.actions?.value] : ACOES[tipo] ?? "";
    const desc = a.system?.description?.value ?? "";
    if (tipo === "passive") add({ k: `pass:${a.id}`, bloco: "pass", txt: a.name, desc, ordem: op++ });
    else add({ k: `acao:${a.id}`, bloco: "acao", txt: a.name, custo, desc, ordem: oa++ });
  }

  // Magias (nome e círculo)
  (actor.itemTypes?.spell ?? []).forEach((m, ordem) => add({
    k: `mag:${m.id}`, bloco: "mag", txt: m.name,
    rank: m.isCantrip ? "Truque" : `${m.rank ?? m.system?.level?.value ?? "?"}º`, ordem
  }));

  // Saber (notas públicas da ficha)
  const saber = s.details?.publicNotes;
  if (saber && String(saber).replace(/<[^>]+>/g, "").trim()) add({ k: "saber", bloco: "saber", html: saber, txt: String(saber).replace(/<[^>]+>/g, " "), ordem: 0 });

  // Pedra de essência (o Mestre pode revelar mesmo sem extração; a extração põe a qualidade)
  try { const p = ligada("essencia") ? itemPedra(lerEssencia(actor)) : null; if (p) add(p); } catch { /* Essência desligada ou ficha sem dados */ }

  return { itens, rk: recordarDoAtor(actor) };
}

/** CDs de Recordar Conhecimento pelo PF2e (padrão, perícias pelos traços, Saber fácil/muito fácil). */
export function recordarDoAtor(actor) {
  const id = actor?.identificationDCs;
  if (!id) return null;
  return {
    cd: id.standard?.dc,
    pericias: (id.skills ?? []).map(slug => ({ slug, nome: loc(CONFIG.PF2E.skills?.[slug]?.label ?? CONFIG.PF2E.skills?.[slug]) || slug })),
    loreFacil: id.lore?.[0]?.dc, loreMuitoFacil: id.lore?.[1]?.dc
  };
}

/** Item "pedra" a partir dos dados de essência do corpo extraído. */
export function itemPedra(ess, qualidade) {
  if (!ess) return null;
  const e = ess.efetivo ?? {};
  return {
    k: "pedra", bloco: "pedra", ordem: 0,
    densidade: DENSIDADES[e.densidade]?.label ?? "", afinidade: AFINIDADES[e.afinidade]?.label ?? "",
    pecado: e.pecado ? (e.pecadoTipo || "Sim") : "Não", nivel: ess.pedra?.nivel, cor: ess.pedra?.cor ?? "",
    qualidade: QUALIDADES[qualidade]?.label ?? "",
    txt: ["Pedra", ess.pedra?.cor, DENSIDADES[e.densidade]?.label, e.pecado ? e.pecadoTipo : ""].filter(Boolean).join(" ")
  };
}
