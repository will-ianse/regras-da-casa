// =============================================================================
// Integração com o material do PF2e
//   • A lista "Material" da ficha do PF2e passa a mostrar a tabela do módulo
//     (materiais escondidos somem; criados aparecem; Adamante/Mitril de baixo grau existem).
//   • Materiais que o PF2e não tem são registrados como "rdur-<prefixo>".
//   • Preço, nível e raridade do material vêm da tabela do módulo (spec v10 §4):
//     preço do material + 10% por Volume (5% se Volume L), somado ao preço do item.
// =============================================================================

import { MOD, NOME_GRAU, NOME_FAMILIA, ORDEM_GRAU, config } from "./constantes.js";
import { dadosRuna } from "./runas.js";
import { tabela, pf2eDe, linhaDoPf2e, precoChassi } from "./materiais.js";

/** Registra no PF2e os tipos de material que só existem na tabela do módulo. */
export function registrarTiposPF2e() {
  const lista = CONFIG.PF2E?.preciousMaterials;
  if (!lista) return;
  for (const m of tabela()) {
    const pf = pf2eDe(m);
    if (!pf) continue;
    if (pf.type.startsWith("rdur-") || !(pf.type in lista)) lista[pf.type] = m.base;
  }
}

const RARIDADE = { common: 0, uncommon: 1, rare: 2, unique: 3 };
const RARIDADE_PF2E = { comum: "common", incomum: "uncommon", raro: "rare" };

// ---- Preço: o PF2e calcula sem o material; o módulo soma o da tabela -------------------

/** Fim do prepareBaseData: esconde o material do cálculo de preço do PF2e. */
export function ocultarMaterialDoPreco(item) {
  item._rdurMat = null;
  try {
    const m = item.system?.material;
    if (!m?.type || item.isSpecific) return;
    const linha = linhaDoPf2e(m.type, m.grade);
    if (!linha) return;
    item._rdurMat = { original: { ...m }, linha };
    item.system.material = { ...m, type: null, grade: null };
    // Seda Sombria: penalidade de teste 1 menor (o Volume diminui em aplicarMaterialNoPreco)
    // Mitril: também pede 1 a menos de Força e, do grau padrão em diante, atrapalha 1,5 m a menos
    const mitril = linha.id.startsWith("mitril-");
    if (mitril && item.type === "armor") {
      if (typeof item.system.strength === "number") item.system.strength -= 1;
      if (linha.grau !== "baixo" && typeof item.system.speedPenalty === "number") item.system.speedPenalty = Math.min(0, item.system.speedPenalty + 5);
    }
    if ((linha.leve || mitril) && item.type === "armor") {
      if (typeof item.system.checkPenalty === "number") item.system.checkPenalty = Math.min(0, item.system.checkPenalty + 1);
    }
  } catch (e) {
    console.warn(`${MOD} | material de ${item?.name}`, e);
  }
}

/** Um passo a menos de Volume: 2 → 1, 1 → L; L e nada ficam como estão. */
export const menosUmVolume = (v) => { const n = Number(v) || 0; return n >= 2 ? n - 1 : n >= 1 ? 0.1 : n; };

/** Fim do prepareDerivedData: devolve o material e aplica preço, nível e raridade da tabela. */
export function aplicarMaterialNoPreco(item) {
  const info = item._rdurMat;
  if (!info) return;
  item.system.material = info.original;
  try {
    const { linha } = info;
    // Mitril e Seda Sombria: Volume −1, vestido, empunhado ou guardado. Preço e categoria usam o Volume normal (_source).
    const b = item.system.bulk;
    if (linha.menosVolume && b) { b.value = menosUmVolume(b.value); if (typeof b.heldOrStowed === "number") b.heldOrStowed = menosUmVolume(b.heldOrStowed); }
    const base = precoChassi(linha, item);   // Base × Grau × Volume × Tipo, somado ao preço do PF2e
    if (base > 0) {
      const cp = Math.round(base * 100);
      const preco = item.system.price?.value;
      if (preco?.plus) item.system.price.value = preco.plus({ gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 });
    }
    const nivel = Number(linha.nivel) || 0;
    if (nivel > (item.system.level?.value ?? 0)) item.system.level.value = nivel;
    const rar = RARIDADE_PF2E[linha.raridade];
    if (rar && RARIDADE[rar] > (RARIDADE[item.system.traits?.rarity] ?? 0)) item.system.traits.rarity = rar;
    if (item.identificationStatus === "identified" && game.pf2e?.system?.generateItemName) {
      item.name = game.pf2e.system.generateItemName(item);
    }
  } catch (e) {
    console.warn(`${MOD} | preço de ${item?.name}`, e);
  }
}

// ---- Lista "Material" da ficha do PF2e ---------------------------------------------------

function opcoesMateriais(item, original) {
  const familias = item.type === "armor" ? ["metal", "couro", "tecido", "madeira"] : ["metal", "madeira"];
  const ordemFam = Object.keys(NOME_FAMILIA);
  const linhas = tabela().filter(m => !m.escondido && !m.comum && familias.includes(m.familia))
    .sort((a, b) => (ordemFam.indexOf(a.familia) - ordemFam.indexOf(b.familia)) || a.base.localeCompare(b.base)
      || (ORDEM_GRAU.indexOf(a.grau) - ORDEM_GRAU.indexOf(b.grau)));
  const lista = [{ value: JSON.stringify({ type: null, grade: null }), label: "", group: "" }];
  for (const m of linhas) {
    lista.push({ value: JSON.stringify(pf2eDe(m)), label: `${m.base} (${NOME_GRAU[m.grau] ?? m.grau})`, group: NOME_FAMILIA[m.familia] });
  }
  // o material atual do item sempre aparece, mesmo escondido
  const atual = item._source?.system?.material;
  if (atual?.type) {
    const valor = JSON.stringify({ type: atual.type, grade: atual.grade ?? null });
    if (!lista.some(o => o.value === valor)) {
      lista.push(original?.materials?.find(o => o.value === valor) ?? { value: valor, label: `${atual.type} (${atual.grade})`, group: "Outros" });
    }
  }
  return lista;
}

export function registrarFichaMaterial() {
  const feitos = new Set();
  for (const tipo of ["weapon", "armor", "shield"]) {
    for (const reg of Object.values(CONFIG.Item.sheetClasses?.[tipo] ?? {})) {
      let proto = reg.cls?.prototype;
      while (proto && !Object.prototype.hasOwnProperty.call(proto, "getMaterialSheetData")) proto = Object.getPrototypeOf(proto);
      if (!proto || feitos.has(proto) || proto._rdurMaterialPatch) continue;
      const original = proto.getMaterialSheetData;
      proto.getMaterialSheetData = function (item, valores) {
        const r = original.call(this, item, valores);
        try {
          if (item?.isSpecific || !r) return r;
          return { ...r, materials: opcoesMateriais(item, r) };
        } catch (e) {
          console.warn(`${MOD} | lista de materiais`, e);
          return r;
        }
      };
      proto._rdurMaterialPatch = true;
      feitos.add(proto);
    }
  }
  return feitos.size > 0;
}

// ---- Lista de runas de propriedade na ficha: por nível, com o nível no nome, e (opcional) só as fórmulas conhecidas ----
const normal = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function formulasConhecidas(ator) {
  const set = new Set();
  for (const f of ator.system?.crafting?.formulas ?? []) {
    const it = f?.uuid ? await fromUuid(f.uuid).catch(() => null) : null;
    if (it) { set.add(normal(it.slug)); set.add(normal(it.name)); }
  }
  return set;
}

async function ajustarListaRunas(item, data) {
  const lista = data?.runeTypes?.property;
  if (!Array.isArray(lista)) return;
  const filtro = config("runasSoFormulas", false) && item.actor?.type === "character" ? await formulasConhecidas(item.actor) : null;
  const atuais = new Set((item.system.runes?.property ?? []).map(normal));
  const nova = lista
    .map(r => ({ ...r, nivel: dadosRuna(item.type, r.slug)?.nivel ?? null }))
    .filter(r => !filtro || atuais.has(normal(r.slug)) || filtro.has(normal(r.slug)) || filtro.has(normal(r.name)))
    .sort((a, b) => (a.nivel ?? 99) - (b.nivel ?? 99) || a.name.localeCompare(b.name))
    .map(r => ({ slug: r.slug, name: `${r.nivel != null ? `[${r.nivel}] ` : ""}${r.name}` }));
  data.runeTypes = { ...data.runeTypes, property: nova };
}

export function registrarListaRunas() {
  for (const tipo of ["weapon", "armor"]) {
    for (const reg of Object.values(CONFIG.Item.sheetClasses?.[tipo] ?? {})) {
      const proto = reg.cls?.prototype;
      if (!proto || proto._rdurRunasPatch || !Object.prototype.hasOwnProperty.call(proto, "getData")) continue;
      const original = proto.getData;
      proto.getData = async function (...args) {
        const data = await original.apply(this, args);
        try { await ajustarListaRunas(this.item, data); } catch (e) { console.warn(`${MOD} | lista de runas`, e); }
        return data;
      };
      proto._rdurRunasPatch = true;
    }
  }
}
