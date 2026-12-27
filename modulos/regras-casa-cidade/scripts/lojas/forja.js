// =============================================================================
// Lojas — o lojista artesão: prazo real de fabricação pela calculadora de forja
// do módulo "rotr-durabilidade", com as fichas do lojista (oculto dos jogadores).
// O lojista trabalha mais horas por dia (padrão 12) que um aventureiro (8).
// =============================================================================

import { resolverItem } from "./dados.js";
import { calcularPrazo } from "./prazo-regras.js";

export const ARTESAO_PADRAO = { usar: false, nome: "", nivel: 4, rank: 2, bonus: 12, criacaoMagica: true, criacaoAlquimica: false, ajudantes: 0, horasDia: 12, bonusTempo: 0, vagas: 2, diaria: "", atorUuid: "" };

export function apiForja() {
  const m = game.modules.get("rotr-durabilidade");
  return m?.active ? m.api?.forja ?? null : null;
}

/** Números de Artesanato de uma ficha (nível, bônus, grau, talentos). */
export function statsDoAtor(ator) {
  if (!ator) return null;
  const out = { nome: ator.name, nivel: Number(ator.level ?? ator.system?.details?.level?.value ?? 0) };
  const cr = ator.skills?.crafting;
  if (cr?.mod != null) out.bonus = Number(cr.mod);
  if (Number(cr?.rank) > 0) out.rank = Number(cr.rank);
  const feats = ator.itemTypes?.feat ?? [];
  if (feats.length) { out.criacaoMagica = feats.some(f => f.slug === "magical-crafting"); out.criacaoAlquimica = feats.some(f => f.slug === "alchemical-crafting"); }
  return out;
}

/** Artesão no formato da calculadora de forja. */
export function artesaoDaLoja(cat) {
  let a = { ...ARTESAO_PADRAO, ...(cat?.artesao ?? {}) };
  if (!a.usar) return null;
  if (a.daFicha && cat?.lojistaUuid) {
    const s = statsDoAtor(fromUuidSync(cat.lojistaUuid));
    if (s) a = { ...a, ...s };
  }
  const nivel = Math.max(0, Number(a.nivel) || 0), rank = Math.max(0, Math.min(4, Number(a.rank) || 0));
  const base = rank > 0 ? nivel + 2 * rank : 0;
  return {
    nome: a.nome || cat.dono || cat.nome, nivel, rank,
    criacaoMagica: !!a.criacaoMagica, criacaoAlquimica: !!a.criacaoAlquimica,
    extraFicha: (Number(a.bonus) || 0) - base, bonusTempo: Number(a.bonusTempo) || 0,
    aid: "", ajudantes: Math.max(0, Math.min(2, Number(a.ajudantes) || 0)), dupla: false,
    horasDia: Math.max(1, Number(a.horasDia) || 12)
  };
}

/** Etapa de forja para uma runa avulsa (item de runa do compêndio). */
function etapaDeRuna(doc) {
  const s = doc.system ?? {};
  const p = s.price?.value ?? {};
  const valor = Number(p.gp ?? 0) + Number(p.sp ?? 0) / 10 + Number(p.cp ?? 0) / 100 + Number(p.pp ?? 0) * 10;
  return { nome: doc.name, nivel: Number(s.level?.value ?? 0), valor, raridade: s.traits?.rarity ?? "common",
    volume: 0.1, magico: true, grau: null, precioso: false, formula: true, fabricar: true };
}

/** Calcula o prazo de um documento de item. */
export function tempoDoDoc(cat, doc, { runa = false } = {}) {
  const F = apiForja(), art = artesaoDaLoja(cat);
  if (!F || !art || !doc) return null;
  const R = F.regras();
  const etapas = runa ? [etapaDeRuna(doc)] : F.etapasDoItem(doc);
  if (!etapas.length) return null;
  const partes = etapas.map(et => ({ nome: et.nome, r: F.calcularEtapa(et, art, R) }));
  const dias8 = partes.reduce((s, p) => s + p.r.bruto, 0);
  const horas = dias8 * (Number(R.horasDia) || 8);
  // O prazo da loja é o tempo mínimo mais o trabalho extra que paga os outros 50% (o lucro do artesão)
  const cheio = horas * (1 + (Number(R.janela) || 0));
  const dias = Math.max(1, Math.ceil(cheio / art.horasDia - 1e-6));
  return {
    dias, minimo: calcularPrazo({ dias, extra: Number(R.janela) || 0 }).minimo, horas, horasDia: art.horasDia, artesao: art,
    partes: partes.map(p => ({ nome: p.nome, horas: p.r.bruto * (Number(R.horasDia) || 8), cd: p.r.cd, nivel: p.r.nivel, exigido: p.r.exigido, impedimentos: p.r.impedimentos, avisos: p.r.avisos })),
    impedimentos: [...new Set(partes.flatMap(p => p.r.impedimentos))],
    avisos: [...new Set(partes.flatMap(p => p.r.avisos))],
    cd: Math.max(...partes.map(p => p.r.cd))
  };
}

/** Prazo de uma entrada da loja (item do compêndio ou runa). */
export async function tempoDaEntrada(cat, e) {
  if (!e?.item || e.tipo === "formula") return null;
  const ref = await resolverItem(e.item);
  const doc = ref ? await fromUuid(ref.uuid) : null;
  return tempoDoDoc(cat, doc, { runa: e.acao === "runa" });
}
