// =============================================================================
// Cálculo dos números do item (spec v10 §1 + guia 09)
//   Dureza = ⌊(Dureza do material + bônus das runas, com teto do grau) × multiplicador⌋
//   PV = Dureza × 4 (mundano) ou × 8 (com runa fundamental); LQ = ⌊PV / 2⌋
// =============================================================================

import { MOD, TIPOS, ESCADA, TETO_GRAU, MULT, config } from "./constantes.js";
import { materialDoItem } from "./materiais.js";

/** Escudo Robusto mantém os valores oficiais do PF2e. */
export const ehRobusto = (item) => item?.type === "shield" && /sturdy-shield/.test(item.system?.slug ?? item._source?.system?.slug ?? "");

/**
 * O módulo cuida deste item? (armas, armaduras e escudos de qualquer dono)
 * Itens de NPC têm Dureza/PV/preço da casa, mas não se desgastam em combate
 * (os gatilhos e os efeitos de Quebrado valem só para personagens).
 */
export function gerenciado(item) {
  return item instanceof Item && TIPOS.includes(item.type);
}

/** Categoria para o multiplicador. A ficha pode forçar (flag "categoria"). */
export function categoria(item) {
  return categoriaComMotivo(item).categoria;
}

/** Categoria e o porquê (para o painel de origem). */
export function categoriaComMotivo(item) {
  const forcada = item.getFlag?.(MOD, "categoria");
  const s = item.system ?? {};
  if (item.type === "armor") return { categoria: "armadura", motivo: "armadura" };
  if (item.type === "shield") {
    if (forcada === "torre" || forcada === "escudo") return { categoria: forcada, motivo: "escolhido no painel" };
    const b = `${s.baseItem ?? ""} ${s.slug ?? ""}`;
    return /tower-shield|fortress-shield/.test(b) ? { categoria: "torre", motivo: "Escudo-Torre/Fortaleza" } : { categoria: "escudo", motivo: "escudo comum" };
  }
  if (["leve", "umaMao", "duasMaos"].includes(forcada)) return { categoria: forcada, motivo: "escolhido no painel" };
  const grupo = item._rdurGrupo !== undefined ? item._rdurGrupo : s.group;
  if (grupo === "bow") return { categoria: "duasMaos", motivo: "arco (regra da casa: 2 mãos)" };
  const uso = s.usage?.value ?? item._source?.system?.usage?.value;
  if (uso === "held-in-two-hands") return { categoria: "duasMaos", motivo: "usada com 2 mãos" };
  if (uso === "held-in-one-plus-hands") return { categoria: "umaMao", motivo: "1 mão com opção de 2 (base de 1 mão)" };
  const tracos = s.traits?.value ?? [];
  const volume = Number(item._source?.system?.bulk?.value ?? 1);
  if (tracos.includes("agile")) return { categoria: "leve", motivo: "traço ágil" };
  if (volume > 0 && volume < 1) return { categoria: "leve", motivo: "Volume L" };
  return { categoria: "umaMao", motivo: "usada com 1 mão" };
}

/** Runas fundamentais → estágio 0..6 da escada. */
export function runas(item) {
  const r = item.system?.runes ?? {};
  if (item.type === "shield") {
    const reforco = Math.max(0, Math.min(6, Number(r.reinforcing) || 0));
    return { potencia: 0, segunda: reforco, estagio: reforco, magico: reforco > 0 };
  }
  const potencia = Math.max(0, Math.min(4, Number(r.potency) || 0));
  const segunda = Math.max(0, Math.min(4, Number(item.type === "weapon" ? r.striking : r.resilient) || 0));
  const magico = potencia > 0 || segunda > 0;
  if (!potencia) return { potencia, segunda, estagio: 0, magico };
  // runas míticas (+4 / golpe ou resiliente mítico): estágio 7 com uma delas, 8 com as duas
  if (potencia === 4 && segunda === 4) return { potencia, segunda, estagio: 8, magico };
  if ((potencia === 4 && segunda === 3) || (potencia === 3 && segunda === 4)) return { potencia, segunda, estagio: 7, magico };
  const pelaPotencia = [0, 2, 4, 6, 6][potencia];
  const pelaSegunda = [1, 3, 5, 6, 6][segunda];
  return { potencia, segunda, estagio: Math.min(pelaPotencia, pelaSegunda), magico };
}

/** Números máximos do item (não lê o dano sofrido). */
export function calcular(item) {
  if (!item || !TIPOS.includes(item.type)) return null;
  if (ehRobusto(item)) {
    return {
      oficial: true, categoria: "escudo", dureza: item.system.hardness ?? 0,
      max: item.system.hp?.max ?? 0, lq: item.system.hp?.brokenThreshold ?? 0
    };
  }
  const mat = materialDoItem(item);
  const cat = categoria(item);
  const { estagio, magico } = runas(item);
  const bruto = ESCADA[estagio] ?? 0;
  let teto = TETO_GRAU[mat.grau] ?? 7;
  if (mat.comum && !config("comunsBaixoGrau", true)) teto = 9;
  const bonus = Math.min(bruto, teto);
  const usaItem = cat === "armadura" || cat === "torre";
  const base = Number(usaItem ? mat.item : mat.fina) || 0;
  const mult = MULT[cat] ?? 1;
  const dureza = Math.floor((base + bonus) * mult);
  const max = Math.max(1, dureza * (magico ? 8 : 4));
  return {
    oficial: false, material: mat, categoria: cat, estagio, bonusBruto: bruto, bonus, teto,
    travado: bruto > teto, base, usaItem, mult, magico, dureza, max, lq: Math.floor(max / 2)
  };
}

/** Itens cujo PV atual mora no sistema (escudos: o Bloqueio com Escudo do PF2e desconta dali). */
export const pvNoSistema = (item) => item.type === "shield";

/** Estágio de conservação pelo PV. */
export function estadoDe(pv, c) {
  if (pv <= 0) return { estado: "destruido", rotulo: "Destruído" };
  if (pv <= c.lq) return { estado: "quebrado", rotulo: "Quebrado" };
  if (pv <= c.max * 0.75) return { estado: "desgastado", rotulo: "Desgastado" };
  return { estado: "intacto", rotulo: "Intacto" };
}

/**
 * Dureza no estágio (guia 09):
 *  Desgastado: −2 ou −25% (o que for maior); material padrão reduz a penalidade em 1, alto grau em 2.
 *  Quebrado: metade. Destruído: 0.
 */
export function durezaNoEstado(c, estado) {
  if (c.oficial) return c.dureza;
  if (estado === "destruido") return 0;
  if (estado === "quebrado") return Math.floor(c.dureza / 2);
  if (estado === "desgastado") {
    const reducao = { padrao: 1, alto: 2 }[c.material?.grau] ?? 0;
    const pen = Math.max(0, Math.max(2, Math.floor(c.dureza * 0.25)) - reducao);
    return Math.max(0, c.dureza - pen);
  }
  return c.dureza;
}

/** Estado completo: números + PV atual, PV temporários e estágio de conservação. */
export function ler(item) {
  if (!gerenciado(item)) return null;
  const c = calcular(item);
  if (!c) return null;
  const pvTemp = Math.max(0, Math.floor(Number(item.getFlag(MOD, "pvTemp")) || 0));
  let pv;
  if (pvNoSistema(item)) pv = Math.max(0, Math.min(c.max, Number(item._source?.system?.hp?.value ?? item.system.hp?.value ?? c.max)));
  else pv = Math.max(0, Math.min(c.max, c.max - (Number(item.getFlag(MOD, "dano")) || 0)));
  const est = estadoDe(pv, c);
  return { ...c, durezaPlena: c.dureza, dureza: durezaNoEstado(c, est.estado), pv, pvTemp, ...est, pct: c.max ? Math.round((pv / c.max) * 100) : 0 };
}

export const ehQuebrado = (d) => d && (d.estado === "quebrado" || d.estado === "destruido");
