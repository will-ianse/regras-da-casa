// =============================================================================
// Lojas — pergaminhos e varinhas com a magia dentro (como o PF2e faz ao soltar
// uma magia no inventário). Entrada: { magia: { uuid|slug|nome, rank, tipo } }.
// =============================================================================

import { slugDe } from "./dados.js";

export const TIPOS_MAGIA = { scroll: "Pergaminho", wand: "Varinha" };
const PACK_MAGIAS = "pf2e.spells-srd";

export async function acharMagia(m) {
  if (m?.uuid) { const d = await fromUuid(m.uuid).catch(() => null); if (d) return d; }
  const pack = game.packs.get(PACK_MAGIAS);
  if (!pack) return null;
  const idx = await pack.getIndex({ fields: ["system.slug"] });
  const e = idx.find(i => (m.slug && (i.system?.slug === m.slug || slugDe(i.name) === m.slug || slugDe(i.originalName) === m.slug))
    || (m.nome && (slugDe(i.name) === slugDe(m.nome) || slugDe(i.originalName) === slugDe(m.nome))));
  return e ? pack.getDocument(e._id) : null;
}

/** UUID do pergaminho/varinha genérico daquele nível (o PF2e guarda em CONFIG). */
export const uuidGenerico = (tipo, rank) => CONFIG.PF2E?.spellcastingItems?.[tipo]?.compendiumUuids?.[rank] ?? null;

/** Dados do item pronto (pergaminho/varinha com a magia), para criar na ficha. */
export async function dadosDeMagia(m, nome = null) {
  const magia = await acharMagia(m);
  const rank = Math.max(magia?.baseRank ?? 1, Number(m.rank) || 1);
  const ger = uuidGenerico(m.tipo, rank);
  const base = ger ? await fromUuid(ger).catch(() => null) : null;
  if (!magia || !base) return null;
  const src = base.toObject();
  delete src._id;
  const tr = src.system.traits;
  tr.value = [...new Set([...(tr.value ?? []), ...(magia.system?.traits?.value ?? [])])].sort();
  tr.rarity = magia.system?.traits?.rarity ?? tr.rarity;
  src.name = nome || `${TIPOS_MAGIA[m.tipo] ?? m.tipo} de ${magia.name} (${rank}º nível)`;
  src.system.description.value = `${src.system.description.value ?? ""}<hr><p>@UUID[${magia.uuid}]{${magia.name}}</p>`;
  src.system.spell = foundry.utils.mergeObject(magia.toObject(), { _id: foundry.utils.randomID(), system: { location: { value: null, heightenedLevel: rank } } }, { inplace: false });
  return src;
}

/** Entrada de catálogo para uma magia solta no editor. */
export function entradaDeMagia(magia, secao, tipo, rank) {
  const sl = magia.system?.slug || slugDe(magia.name);
  const ger = uuidGenerico(tipo, rank);
  return {
    id: `${tipo === "wand" ? "v" : "p"}-${sl}-${rank}`, secao, nome: `${TIPOS_MAGIA[tipo]} de ${magia.name} (${rank}º)`, tipo: "item",
    ...(ger ? { item: { uuid: ger } } : {}),
    magia: { uuid: magia.uuid, slug: sl, nome: magia.name, rank, tipo }, desc: ""
  };
}
