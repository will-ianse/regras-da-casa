// =============================================================================
// Lojas — runas: transformar um item de runa do compêndio numa entrada de loja
// e gravar a runa (fundamental ou de propriedade) no item do personagem.
// =============================================================================

import { paraPC } from "./dados.js";

const camel = (s) => String(s ?? "").replace(/-([a-z0-9])/g, (m, c) => c.toUpperCase());
const GRAU = (s) => /major/.test(s) ? 3 : /greater/.test(s) ? 2 : 1;

/** É um item de runa? (o PF2e marca com "etched-onto-…") */
export function ehRuna(doc) {
  const uso = doc?.system?.usage?.value ?? "";
  return /^etched-onto/.test(uso);
}

/** Alvo da runa a partir do uso. */
export function alvoDaRuna(doc) {
  const uso = doc?.system?.usage?.value ?? "";
  if (/shield/.test(uso)) return "escudo";
  if (/armor/.test(uso)) return "armadura";
  return "arma";
}

/** {campo, valor} para runas fundamentais, {propriedade} para as demais. */
export function definicaoRuna(doc) {
  const slug = doc?.system?.slug ?? "";
  const nome = (doc?.name ?? "").toLowerCase();
  const txt = `${slug} ${nome}`;
  const num = (txt.match(/\+?(\d)\b/) ?? [])[1];
  if (/potency/.test(txt) && num) return { campo: "potency", valor: Number(num) };
  if (/striking/.test(txt)) return { campo: "striking", valor: GRAU(txt) };
  if (/resilient/.test(txt)) return { campo: "resilient", valor: GRAU(txt) };
  if (/reinforcing/.test(txt)) {
    const g = ["minor", "lesser", "moderate", "greater", "major", "supreme"].findIndex(x => txt.includes(x));
    return { campo: "reinforcing", valor: g >= 0 ? g + 1 : 1 };
  }
  return { propriedade: camel(slug) };
}

/** Entrada de loja para uma runa do compêndio. */
export function entradaDeRuna(doc, secao = "runas", dias = null) {
  const nivel = doc.system?.level?.value ?? 0;
  return {
    id: `runa-${doc.system?.slug || foundry.utils.randomID(6)}`,
    secao, nome: doc.name, tipo: "servicoItem", alvo: alvoDaRuna(doc), acao: "runa",
    runa: definicaoRuna(doc), item: { uuid: doc.uuid },
    dias: dias ?? Math.max(1, Math.ceil(nivel / 2)),
    desc: `Runa gravada no seu item (nível ${nivel}).`
  };
}

/** Grava a runa no item. Devolve { ok, texto }. */
export async function gravarRuna(item, runa) {
  const runes = item.system?.runes ?? {};
  if (runa?.campo) {
    const atual = runes[runa.campo] ?? 0;
    if (atual >= runa.valor) return { ok: false, texto: "já tem essa runa (ou melhor)" };
    await item.update({ [`system.runes.${runa.campo}`]: runa.valor });
    return { ok: true, texto: "gravada" };
  }
  if (runa?.propriedade) {
    const k = runa.propriedade;
    const lista = [...(runes.property ?? [])];
    if (lista.includes(k)) return { ok: false, texto: "já tem essa runa" };
    // versão maior substitui a menor (greaterFlaming no lugar de flaming)
    const base = k.replace(/^(greater|major|true)([A-Z])/, (m, g, c) => c.toLowerCase());
    const i = base !== k ? lista.findIndex(x => x === base || x.replace(/^(greater|major|true)([A-Z])/, (m, g, c) => c.toLowerCase()) === base) : -1;
    if (i >= 0) lista[i] = k;
    else {
      const espacos = Number(runes.potency ?? 0);
      if (lista.length >= espacos) return { ok: false, texto: `sem espaço para runas de propriedade (potência +${espacos} dá ${espacos})` };
      lista.push(k);
    }
    await item.update({ "system.runes.property": lista });
    return { ok: true, texto: "gravada" };
  }
  return { ok: false, texto: "runa sem definição" };
}

/** Lista as runas do compêndio (para escolher quais a loja faz). */
export async function runasDoCompendio(packId = "pf2e.equipment-srd") {
  const pack = game.packs.get(packId);
  if (!pack) return [];
  const idx = await pack.getIndex({ fields: ["system.usage", "system.level", "system.slug", "system.price", "system.traits.rarity"] });
  return idx.filter(e => /^etched-onto/.test(e.system?.usage?.value ?? ""))
    .map(e => ({
      uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`, nome: e.name, img: e.img,
      nivel: e.system?.level?.value ?? 0, raridade: e.system?.traits?.rarity ?? "common",
      precoCp: paraPC(e.system?.price?.value), uso: e.system?.usage?.value ?? ""
    }))
    .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome));
}
