// =============================================================================
// Tabela de materiais (spec v10 §5) — editável pelo Mestre
//   fina = Dureza "fina" (armas e escudos comuns)
//   item = Dureza "item" (armaduras, Escudo-Torre e Escudo-Fortaleza)
// =============================================================================

import { MOD, NOME_GRAU, NOME_RARIDADE, NOME_FAMILIA, ORDEM_GRAU, esc, config } from "./constantes.js";
import { EFEITOS_PADRAO, ESCOLHAS, defEfeito, editadoPeloMestre } from "./efeitos-materiais.js";
import { paraLinhas, paraRegras, htmlLinhas, NOVA } from "./editor-efeitos.js";

const M = (id, base, grau, raridade, familia, fina, item, extra = {}) =>
  ({ id, base, grau, raridade, familia, fina, item, comum: false, dragao: false, oculto: false, ...extra });

export const MATERIAIS_PADRAO = [
  // ---- Metais ----
  M("aco", "Aço Comum", "baixo", "comum", "metal", 5, 9, { comum: true }),
  M("ferro-frio-baixo", "Ferro Frio", "baixo", "comum", "metal", 5, 9),
  M("prata-baixo", "Prata", "baixo", "comum", "metal", 3, 5),
  M("mitril-baixo", "Mitril (Dawnsilver)", "baixo", "incomum", "metal", 5, 8, { menosVolume: true }),
  M("adamante-baixo", "Adamante", "baixo", "incomum", "metal", 7, 11),
  M("ferro-frio-padrao", "Ferro Frio", "padrao", "comum", "metal", 7, 11),
  M("prata-padrao", "Prata", "padrao", "comum", "metal", 5, 7),
  M("aco-damasco", "Aço Damasco", "padrao", "comum", "metal", 7, 11),
  M("aco-anao", "Aço Anão", "padrao", "incomum", "metal", 7, 11),
  M("mitril-padrao", "Mitril (Dawnsilver)", "padrao", "incomum", "metal", 5, 9, { menosVolume: true }),
  M("adamante-padrao", "Adamante", "padrao", "incomum", "metal", 10, 14),
  M("aco-soberano-padrao", "Aço Soberano", "padrao", "raro", "metal", 8, 12),
  M("siccatite-padrao", "Siccatite", "padrao", "raro", "metal", 6, 10),
  M("inubrix-padrao", "Inubrix", "padrao", "raro", "metal", 4, 6),
  M("djezet-padrao", "Djezet", "padrao", "raro", "metal", 5, 8),
  M("noqual-padrao", "Noqual", "padrao", "raro", "metal", 6, 10),
  M("ferro-frio-alto", "Ferro Frio", "alto", "incomum", "metal", 10, 14),
  M("prata-alto", "Prata", "alto", "incomum", "metal", 8, 10),
  M("mitril-alto", "Mitril (Dawnsilver)", "alto", "raro", "metal", 8, 12, { menosVolume: true }),
  M("aco-soberano-alto", "Aço Soberano", "alto", "raro", "metal", 11, 15),
  M("siccatite-alto", "Siccatite", "alto", "raro", "metal", 10, 13),
  M("inubrix-alto", "Inubrix", "alto", "raro", "metal", 7, 9),
  M("djezet-alto", "Djezet", "alto", "raro", "metal", 8, 11),
  M("noqual-alto", "Noqual", "alto", "raro", "metal", 10, 13),
  M("adamante-alto", "Adamante", "alto", "raro", "metal", 13, 17),
  M("oricalco-padrao", "Oricalco", "padrao", "raro", "metal", 13, 15),
  M("oricalco", "Oricalco", "alto", "raro", "metal", 16, 18),
  // ---- Couros (só têm Dureza "item"; a fina repete o valor) ----
  M("couro", "Couro Comum", "baixo", "comum", "couro", 4, 4, { comum: true }),
  M("couro-monstro", "Couro de Monstro", "padrao", "incomum", "couro", 6, 6),
  M("couro-dragao-padrao", "Couro de Dragão", "padrao", "raro", "couro", 8, 8, { dragao: true }),
  M("couro-ancestral", "Couro de Besta Ancestral", "alto", "raro", "couro", 9, 9),
  M("couro-dragao-alto", "Couro de Dragão", "alto", "raro", "couro", 11, 11, { dragao: true }),
  // ---- Tecidos ----
  M("linho", "Linho / Lã Comum", "baixo", "comum", "tecido", 2, 2, { comum: true }),
  M("seda-aranha", "Seda de Aranha / Lã Mágica", "padrao", "incomum", "tecido", 4, 4),
  M("seda-sombria-baixo", "Seda Sombria", "baixo", "incomum", "tecido", 2, 2, { leve: true, menosVolume: true }),
  M("seda-sombria-padrao", "Seda Sombria", "padrao", "incomum", "tecido", 3, 3, { leve: true, menosVolume: true }),
  M("seda-sombria-alto", "Seda Sombria", "alto", "raro", "tecido", 5, 5, { leve: true, menosVolume: true }),
  M("seda-planar", "Seda Planar", "alto", "raro", "tecido", 6, 6),
  M("fio-fenix", "Fio de Fênix", "alto", "raro", "tecido", 6, 6),
  // ---- Madeiras ----
  M("madeira", "Madeira Comum", "baixo", "comum", "madeira", 3, 5, { comum: true }),
  M("madeira-negra-baixo", "Madeira Negra (Duskwood)", "baixo", "incomum", "madeira", 4, 6),
  M("madeira-negra-padrao", "Madeira Negra (Duskwood)", "padrao", "incomum", "madeira", 5, 7),
  M("madeira-ferrea-padrao", "Madeira Férrea (Ironwood)", "padrao", "incomum", "madeira", 7, 11),
  M("pessego-padrao", "Madeira de Pêssego", "padrao", "raro", "madeira", 5, 8),
  M("madeira-negra-alto", "Madeira Negra (Duskwood)", "alto", "raro", "madeira", 8, 10),
  M("madeira-ferrea-alto", "Madeira Férrea (Ironwood)", "alto", "raro", "madeira", 10, 14),
  M("pessego-alto", "Madeira de Pêssego", "alto", "raro", "madeira", 8, 11)
];

// Preço do material (po) por categoria — spec v10 §5 — e nível mínimo do item
// ---- Custo-base e níveis (documento "Materiais Preciosos: Preços, Matéria-prima e Níveis") ----
// Os principais vêm do documento; os demais por analogia (mesma faixa de nível e preço).
// golarion = material só de Golarion (escondido quando a opção de Faerûn está ligada).
const BASES = {
  "ferro-frio": { custo: 20, niveis: [1, 5, 12] }, prata: { custo: 20, niveis: [1, 5, 12] },
  mitril: { custo: 60, niveis: [3, 7, 13] }, adamante: { custo: 80, niveis: [3, 7, 13] },
  oricalco: { custo: 200, niveis: [null, 10, 16] },
  "aco-damasco": { custo: 15, niveis: [null, 4, null] }, "aco-anao": { custo: 25, niveis: [null, 5, null] },
  "aco-soberano": { custo: 100, niveis: [null, 8, 14], golarion: true },
  siccatite: { custo: 100, niveis: [null, 8, 14], golarion: true },
  inubrix: { custo: 60, niveis: [null, 7, 13], golarion: true },
  djezet: { custo: 100, niveis: [null, 8, 14], golarion: true },
  noqual: { custo: 100, niveis: [null, 8, 14], golarion: true },
  "couro-monstro": { custo: 40, niveis: [null, 6, null] }, "couro-dragao": { custo: 60, niveis: [null, 7, 13] },
  "couro-ancestral": { custo: 80, niveis: [null, null, 14] },
  "seda-aranha": { custo: 40, niveis: [null, 6, null] }, "seda-sombria": { custo: 40, niveis: [2, 6, 12] },
  "seda-planar": { custo: 100, niveis: [null, null, 14] }, "fio-fenix": { custo: 120, niveis: [null, null, 15] },
  "madeira-negra": { custo: 60, niveis: [3, 7, 13] }, "madeira-ferrea": { custo: 80, niveis: [null, 7, 13] },
  pessego: { custo: 100, niveis: [null, 8, 14], golarion: true }
};
const IDX_GRAU = { baixo: 0, padrao: 1, alto: 2 };
for (const m of MATERIAIS_PADRAO) {
  const b = BASES[m.id.replace(/-(baixo|padrao|alto)$/, "")] ?? {};
  Object.assign(m, { custo: m.comum ? 0 : b.custo ?? 0, nivelFR: m.comum ? 0 : b.niveis?.[IDX_GRAU[m.grau]] ?? null, golarion: !!b.golarion, nivelManual: null });
}

// ---- Regras de preço e nível (editáveis na aba "Preços e níveis") ----
export const REGRAS_PRECO_PADRAO = {
  mGrau: { baixo: 1, padrao: 6, alto: 30 },
  mVolume: { L: 0.5, "1": 1, "2": 1.5, "3": 2, "4": 2.5, acima: 0.5 },
  mTipo: { arma: 1, escudo: 1, armadura: 1.5 },
  fracaoBruta: 0.25,
  niveis: "faerun",                     // "faerun" (tabela do cenário) ou "faixas"
  faixas: { baixo: 4, padrao: 8, alto: 13, incomum: 1, raro: 2 },
  esconderGolarion: true
};
export function regrasPreco() {
  const salvas = config("regrasPreco", {}) ?? {};
  return foundry.utils.mergeObject(foundry.utils.deepClone(REGRAS_PRECO_PADRAO), salvas, { inplace: false });
}

/** Nível que o material teria sem edição manual (pela opção de níveis). */
export function nivelAutomatico(m, R = regrasPreco()) {
  if (!m || m.comum) return 0;
  const faixa = (Number(R.faixas[m.grau]) || 0) + (m.raridade === "incomum" ? Number(R.faixas.incomum) || 0 : m.raridade === "raro" ? Number(R.faixas.raro) || 0 : 0);
  return R.niveis === "faerun" && m.nivelFR != null ? m.nivelFR : faixa;
}

const tipoPreco = (item) => item?.type === "weapon" ? "arma" : item?.type === "shield" ? "escudo" : "armadura";
export function fatorVolume(volume, R = regrasPreco()) {
  const v = Number(volume) || 0;
  if (v < 1) return Number(R.mVolume.L) || 0.5;
  const f = Math.floor(v);
  if (f <= 4) return Number(R.mVolume[String(f)]) || 1;
  return (Number(R.mVolume["4"]) || 2.5) + (f - 4) * (Number(R.mVolume.acima) || 0.5);
}
/** Preço do material no item: Base × Grau × Volume × Tipo (somado ao preço do item no PF2e). */
export function precoChassi(m, item, R = regrasPreco()) {
  if (!m || m.comum) return 0;
  const volume = Number(item?._source?.system?.bulk?.value ?? item?.system?.bulk?.value ?? 1);
  return (Number(m.custo) || 0) * (Number(R.mGrau[m.grau]) || 1) * fatorVolume(volume, R) * (Number(R.mTipo[tipoPreco(item)]) || 1);
}
/** Matéria-prima (lingote, prancha, pele curtida, fardo) por Volume: Base × Grau × 0,25. */
export function precoBruto(m, R = regrasPreco()) {
  if (!m || m.comum) return 0;
  return (Number(m.custo) || 0) * (Number(R.mGrau[m.grau]) || 1) * (Number(R.fracaoBruta) || 0.25);
}
/** Volume de matéria-prima que o item pede: Volume × Tipo (sempre 25% do preço do material). */
export function volumeBruto(item, R = regrasPreco()) {
  const volume = Number(item?._source?.system?.bulk?.value ?? item?.system?.bulk?.value ?? 1);
  return fatorVolume(volume, R) * (Number(R.mTipo[tipoPreco(item)]) || 1);
}
export const NOME_BRUTO = { metal: "lingote", madeira: "prancha", couro: "pele curtida", tecido: "fardo" };
export const NOME_PEDACO = { metal: "pedaço", madeira: "lasca", couro: "retalho", tecido: "retalho" };

const CAMPOS = ["base", "grau", "raridade", "familia", "fina", "item", "comum", "dragao", "oculto", "golarion", "nivelManual", "custo"];
const LIMPAR = (e) => { const { nivel, precoArma, precoEscudo, precoArmadura, precoBruto, ...resto } = e ?? {}; return resto; };   // campos das versões antigas

/** Material do PF2e (system.material.type) → prefixo do id na tabela. Os que o PF2e não tem viram "rdur-<prefixo>". */
const DO_PF2E = {
  adamantine: "adamante", "cold-iron": "ferro-frio", dawnsilver: "mitril", mithral: "mitril", silver: "prata",
  orichalcum: "oricalco", "sovereign-steel": "aco-soberano", siccatite: "siccatite", inubrix: "inubrix",
  djezet: "djezet", noqual: "noqual", duskwood: "madeira-negra", darkwood: "madeira-negra",
  peachwood: "pessego", dragonhide: "couro-dragao", dreamweb: "seda-sombria"
};
const GRAU_PF2E = { low: "baixo", standard: "padrao", high: "alto" };
const TIPO_PF2E = {
  adamante: "adamantine", "ferro-frio": "cold-iron", mitril: "dawnsilver", prata: "silver", oricalco: "orichalcum",
  "aco-soberano": "sovereign-steel", siccatite: "siccatite", inubrix: "inubrix", djezet: "djezet", noqual: "noqual",
  "madeira-negra": "duskwood", pessego: "peachwood", "couro-dragao": "dragonhide", "seda-sombria": "dreamweb"
};
const GRAU_PARA_PF2E = { baixo: "low", padrao: "standard", alto: "high" };
export const prefixoDe = (m) => m.id.replace(/-(baixo|padrao|alto)$/, "");

/** {type, grade} que o PF2e guarda para esta linha da tabela (null = material comum, sem material precioso). */
export function pf2eDe(m) {
  if (!m || m.comum) return null;
  const p = prefixoDe(m);
  return { type: TIPO_PF2E[p] ?? `rdur-${p}`, grade: GRAU_PARA_PF2E[m.grau] ?? "standard" };
}

/** Linha da tabela para um material do PF2e (exato: mesmo tipo e grau). */
export function linhaDoPf2e(type, grade) {
  if (!type) return null;
  const prefixo = type.startsWith("rdur-") ? type.slice(5) : DO_PF2E[type];
  if (!prefixo) return null;
  const grau = GRAU_PF2E[grade] ?? "padrao";
  return material(`${prefixo}-${grau}`) ?? ((m) => (m && (!grade || m.grau === grau) ? m : null))(material(prefixo));
}

let cache = null;
export function invalidarTabela() { cache = null; }

/** Tabela em uso: padrão + edições do Mestre + materiais criados. */
export function tabela() {
  if (cache) return cache;
  const cfg = config("materiais", {}) ?? {};
  const editados = cfg.editados ?? {};
  const R = regrasPreco();
  cache = [
    ...MATERIAIS_PADRAO.map(m => ({ ...m, ...LIMPAR(editados[m.id]), padrao: true })),
    ...(cfg.novos ?? []).map(m => ({ comum: false, dragao: false, oculto: false, golarion: false, custo: 60, nivelFR: null, nivelManual: null, ...LIMPAR(m), padrao: false }))
  ].map(m => {
    const manual = m.nivelManual === "" || m.nivelManual == null ? null : Number(m.nivelManual);
    return { ...m, nivel: m.comum ? 0 : manual ?? nivelAutomatico(m, R), escondido: !!m.oculto || (!!m.golarion && !!R.esconderGolarion) };
  });
  return cache;
}

export const material = (id) => tabela().find(m => m.id === id) ?? null;
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString("pt-BR");
export const nomeMaterial = (m) => m ? `${m.base} (${NOME_GRAU[m.grau] ?? m.grau})` : "—";

/** Material automático: o do PF2e (se houver na tabela) ou o comum pelo tipo/grupo do item. */
const slug = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Material aplicado pelo módulo pf2e-custom-materials → prefixo do id na tabela (por slug ou nome). */
function prefixoCustom(slugCustom) {
  if (!slugCustom) return null;
  if (DO_PF2E[slugCustom]) return DO_PF2E[slugCustom];
  const alvo = slug(slugCustom);
  const m = tabela().find(r => slug(r.base) === alvo || r.id === alvo || r.id.replace(/-(baixo|padrao|alto)$/, "") === alvo);
  return m ? m.id.replace(/-(baixo|padrao|alto)$/, "") : null;
}

export function materialAutomatico(item) {
  const s = item.system ?? {};
  const custom = item.flags?.["pf2e-custom-materials"]?.applied;
  const tipo = s.material?.type;
  const prefixo = prefixoCustom(custom?.slug) ?? (tipo?.startsWith?.("rdur-") ? tipo.slice(5) : DO_PF2E[tipo]);
  if (prefixo) {
    const grau = GRAU_PF2E[custom?.slug && prefixoCustom(custom.slug) ? custom.grade : s.material?.grade] ?? "padrao";
    // 1º o grau exato (com ou sem sufixo: "oricalco" é o alto), depois o grau mais próximo
    const exato = material(`${prefixo}-${grau}`) ?? (material(prefixo)?.grau === grau ? material(prefixo) : null);
    if (exato) return exato;
    const ordem = ORDEM_GRAU.filter(g => g !== grau);
    for (const g of ordem) { const m = material(`${prefixo}-${g}`); if (m) return m; }
    const m = material(prefixo); if (m) return m;
  }
  let id = "aco";
  const grupo = item._rdurGrupo !== undefined ? item._rdurGrupo : s.group;
  if (item.type === "armor") {
    if (s.category === "unarmored" || grupo === "cloth") id = "linho";
    else if (["leather", "skeletal"].includes(grupo)) id = "couro";
    else if (grupo === "wood") id = "madeira";
  } else if (item.type === "shield") {
    const b = s.baseItem ?? s.slug ?? "";
    if (/wooden|tower/.test(b)) id = "madeira";
  } else if (item.type === "weapon") {
    if (["bow", "club"].includes(grupo)) id = "madeira";
    else if (grupo === "sling") id = "couro";
  }
  return material(id) ?? tabela()[0];
}

/** De onde veio o material do item (para o painel de origem). */
export function origemMaterial(item) {
  if (item.getFlag?.(MOD, "material") && material(item.getFlag(MOD, "material"))) return "escolhido no painel";
  if (item.flags?.["pf2e-custom-materials"]?.applied) return "pf2e-custom-materials";
  if (item.system?.material?.type) return "material do PF2e";
  return "comum, pelo tipo do item";
}

/** Material do item: o escolhido na ficha (flag) ou o automático. */
export function materialDoItem(item) {
  const id = item.getFlag?.(MOD, "material");
  return (id && material(id)) || materialAutomatico(item);
}

// ---- Janela de edição ----------------------------------------------------------

const { ApplicationV2 } = foundry.applications.api;

export class JanelaMateriais extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "rdur-materiais",
    classes: ["rotr-cartao", "rdur-janela"],
    window: { title: "Durabilidade — tabela de materiais", icon: "fa-solid fa-cubes", resizable: true },
    position: { width: 1240, height: 700 }
  };

  constructor(opcoes = {}) {
    super(opcoes);
    this.linhas = tabela().map(m => ({ ...m }));
    this.aba = "tabela";
    this.efeitoSel = null;
  }

  async _renderHTML() {
    const abas = `<nav class="rdur-abas">
      <a data-aba="tabela" class="${this.aba === "tabela" ? "ativa" : ""}"><i class="fa-solid fa-table"></i> Tabela</a>
      <a data-aba="efeitos" class="${this.aba === "efeitos" ? "ativa" : ""}"><i class="fa-solid fa-wand-sparkles"></i> Efeitos</a>
      <a data-aba="precos" class="${this.aba === "precos" ? "ativa" : ""}"><i class="fa-solid fa-coins"></i> Preços e níveis</a>
    </nav>`;
    return abas + (this.aba === "efeitos" ? this.#htmlEfeitos() : this.aba === "precos" ? this.#htmlPrecos() : this.#htmlTabela());
  }

  #htmlPrecos() {
    const R = this.rp ??= regrasPreco();
    const n = (caminho, valor, passo = "0.05") => `<input type="number" data-rp="${caminho}" value="${valor}" step="${passo}" min="0">`;
    // exemplos do documento, com os números atuais
    const ex = [["Espada longa de Ferro Frio", "ferro-frio-baixo", "weapon", 1], ["Rapieira de Prata", "prata-padrao", "weapon", 1],
      ["Peitoral de Mitril", "mitril-baixo", "armor", 2], ["Machado grande de Adamante", "adamante-padrao", "weapon", 2],
      ["Cota de malha de Mitril", "mitril-alto", "armor", 2], ["Full plate de Mitril", "mitril-alto", "armor", 4],
      ["Full plate de Adamante", "adamante-alto", "armor", 4], ["Escudo de Oricalco", "oricalco", "shield", 1]];
    const linhasEx = ex.map(([nome, id, type, vol]) => {
      const m = tabela().find(x => x.id === id); if (!m) return "";
      const item = { type, system: { bulk: { value: vol } } };
      const vb = volumeBruto(item, R), pb = precoBruto(m, R);
      return `<tr><td>${esc(nome)} (${esc(NOME_GRAU[m.grau])})</td><td>${nivelAutomatico(m, R)}</td><td>${vol}</td>
        <td><b>${fmt(precoChassi(m, item, R))} po</b></td><td>${fmt(vb)} × ${fmt(pb)} = ${fmt(vb * pb)} po</td></tr>`;
    }).join("");
    return `<div class="rdur-tabela rdur-precos">
      <div class="rdur-precos-grade">
        <fieldset><legend>Preço do material no item</legend>
          <p class="rdur-dica">Base (coluna da tabela) × Grau × Volume × Tipo, somado ao preço do item no PF2e.</p>
          <label>Grau baixo ${n("mGrau.baixo", R.mGrau.baixo)}</label><label>Grau padrão ${n("mGrau.padrao", R.mGrau.padrao)}</label><label>Grau alto ${n("mGrau.alto", R.mGrau.alto)}</label>
          <label>Volume L ${n("mVolume.L", R.mVolume.L)}</label><label>Volume 1 ${n("mVolume.1", R.mVolume["1"])}</label><label>Volume 2 ${n("mVolume.2", R.mVolume["2"])}</label>
          <label>Volume 3 ${n("mVolume.3", R.mVolume["3"])}</label><label>Volume 4 ${n("mVolume.4", R.mVolume["4"])}</label><label>Cada Volume acima de 4 ${n("mVolume.acima", R.mVolume.acima)}</label>
          <label>Arma ${n("mTipo.arma", R.mTipo.arma)}</label><label>Escudo ${n("mTipo.escudo", R.mTipo.escudo)}</label><label>Armadura ${n("mTipo.armadura", R.mTipo.armadura)}</label>
          <label>Matéria-prima (fração da Base × Grau, por Volume) ${n("fracaoBruta", R.fracaoBruta)}</label>
        </fieldset>
        <fieldset><legend>Níveis dos materiais</legend>
          <label class="rdur-radio"><input type="radio" name="rdur-niveis" data-rp="niveis" value="faerun" ${R.niveis === "faerun" ? "checked" : ""}> Por cenário (tabela de Faerûn)</label>
          <label class="rdur-radio"><input type="radio" name="rdur-niveis" data-rp="niveis" value="faixas" ${R.niveis === "faixas" ? "checked" : ""}> Faixas fixas</label>
          <label>Faixa: baixo ${n("faixas.baixo", R.faixas.baixo, "1")}</label><label>padrão ${n("faixas.padrao", R.faixas.padrao, "1")}</label><label>alto ${n("faixas.alto", R.faixas.alto, "1")}</label>
          <label>+ se incomum ${n("faixas.incomum", R.faixas.incomum, "1")}</label><label>+ se raro ${n("faixas.raro", R.faixas.raro, "1")}</label>
          <p class="rdur-dica">Na aba Tabela, um nível digitado à mão vale por cima destas opções (apague o número para voltar ao automático).</p>
          <label class="rdur-radio"><input type="checkbox" data-rp="esconderGolarion" ${R.esconderGolarion ? "checked" : ""}> Esconder os materiais só de Golarion (coluna "G" da tabela)</label>
        </fieldset>
      </div>
      <div class="rdur-rolagem"><table>
        <thead><tr><th>Exemplo</th><th>Nível</th><th>Volume</th><th>Preço do material</th><th>Matéria-prima (Volume × po)</th></tr></thead>
        <tbody>${linhasEx}</tbody></table></div>
      <footer class="rdur-rodape">
        <button type="button" data-acao="precos-padrao"><i class="fa-solid fa-rotate-left"></i> Restaurar padrão</button>
        <span class="rdur-esp"></span>
        <button type="button" data-acao="precos-salvar" class="rdur-principal"><i class="fa-solid fa-floppy-disk"></i> Salvar</button>
      </footer>
    </div>`;
  }

  /** Rascunho do material aberto na aba Efeitos (sobrevive a adicionar/remover linhas). */
  #rascunho(m) {
    if (this.ed?.id === m?.id) return this.ed;
    const def = defEfeito(m?.id) ?? {};
    this.ed = {
      id: m?.id, escolha: def.escolha ?? "",
      texto: { arma: def.texto?.arma ?? "", armadura: def.texto?.armadura ?? "" },
      linhas: { arma: paraLinhas(def.regras?.arma), armadura: paraLinhas(def.regras?.armadura) },
      json: { arma: JSON.stringify(def.regras?.arma ?? [], null, 2), armadura: JSON.stringify(def.regras?.armadura ?? [], null, 2) }
    };
    return this.ed;
  }

  #htmlEfeitos() {
    const lista = tabela().filter(m => !m.comum).sort((a, b) => a.base.localeCompare(b.base) || (ORDEM_GRAU.indexOf(a.grau) - ORDEM_GRAU.indexOf(b.grau)));
    if (!this.efeitoSel || !lista.some(m => m.id === this.efeitoSel)) this.efeitoSel = lista[0]?.id;
    const m = lista.find(x => x.id === this.efeitoSel);
    const ed = this.#rascunho(m);
    const editado = editadoPeloMestre(m?.id);
    const avancado = !!this.modoAvancado;
    const opts = lista.map(x => `<option value="${x.id}" ${x.id === this.efeitoSel ? "selected" : ""}>${esc(x.base)} (${esc(NOME_GRAU[x.grau] ?? x.grau)})${editadoPeloMestre(x.id) ? " ✎" : EFEITOS_PADRAO[x.id] ? "" : " —"}</option>`).join("");
    const lado = (chave, titulo, ehArma) => `<section class="rdur-ef-lado">
        <h3>${titulo}</h3>
        <label>Texto no painel do item<textarea data-ef="texto-${chave}" rows="2" placeholder="o que o material faz (inclusive o que é aplicado à mão)">${esc(ed.texto[chave])}</textarea></label>
        ${avancado
          ? `<label>Regras (JSON)<textarea data-ef="json-${chave}" rows="10" class="rdur-json">${esc(ed.json[chave])}</textarea></label>`
          : htmlLinhas(ed.linhas[chave], chave, ehArma)}
      </section>`;
    return `<div class="rdur-tabela rdur-efeitos-ed">
      <div class="rdur-efeitos-topo">
        <label>Material <select data-ef="material">${opts}</select></label>
        <span class="rdp-de">${editado ? "✎ editado por você" : EFEITOS_PADRAO[m?.id] ? "padrão do módulo" : "sem efeito"}</span>
        <label>Escolha no painel do item <select data-ef="escolha">
          <option value="">nenhuma</option>
          ${Object.entries(ESCOLHAS).map(([k, e]) => `<option value="${k}" ${ed.escolha === k ? "selected" : ""}>${esc(e.rotulo)}: ${Object.values(e.opcoes).map(esc).join(" / ")}</option>`).join("")}
        </select></label>
        <span class="rdur-esp"></span>
        <button type="button" data-acao="efeito-modo"><i class="fa-solid ${avancado ? "fa-table-list" : "fa-code"}"></i> ${avancado ? "Modo tabela" : "Avançado (JSON)"}</button>
      </div>
      <div class="rdur-efeitos-grade">
        ${lado("arma", '<i class="fa-solid fa-hand-back-fist"></i> Na arma <span class="rdp-de">(enquanto empunhada)</span>', true)}
        ${lado("armadura", '<i class="fa-solid fa-shirt"></i> Na armadura <span class="rdp-de">(enquanto vestida)</span>', false)}
      </div>
      <p class="rdur-dica">${avancado
        ? `Rule Elements do PF2e (lista entre colchetes). Marcadores: <code>{id}</code> = id do item · <code>{escolha}</code> = o escolhido no painel · <code>{oposto}</code> = fogo↔frio · <code>{elemento}</code> = elemento do Couro de Dragão.`
        : `Os efeitos valem enquanto o item está equipado e somem se ele quebrar. "Em / de": onde entra o bônus, ou o tipo de dano da resistência. Bônus com valor negativo vira penalidade. Para algo que não cabe aqui, use o modo avançado.`}</p>
      <footer class="rdur-rodape">
        <button type="button" data-acao="efeito-padrao" ${editado ? "" : "disabled"}><i class="fa-solid fa-rotate-left"></i> Voltar ao padrão deste material</button>
        <span class="rdur-esp"></span>
        <button type="button" data-acao="efeito-salvar" class="rdur-principal"><i class="fa-solid fa-floppy-disk"></i> Salvar efeito</button>
      </footer>
    </div>`;
  }

  #htmlTabela() {
    const ordemFam = Object.keys(NOME_FAMILIA);
    const idx = this.linhas.map((l, i) => i).sort((a, b) => {
      const A = this.linhas[a], B = this.linhas[b];
      return (ordemFam.indexOf(A.familia) - ordemFam.indexOf(B.familia)) || (A.padrao === B.padrao ? 0 : A.padrao ? -1 : 1)
        || A.base.localeCompare(B.base) || (ORDEM_GRAU.indexOf(A.grau) - ORDEM_GRAU.indexOf(B.grau));
    });
    const sel = (campo, valor, opcoes) => `<select data-campo="${campo}">${Object.entries(opcoes).map(([k, v]) =>
      `<option value="${k}" ${k === valor ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;
    const R = regrasPreco();
    const linhas = idx.map(i => {
      const l = this.linhas[i];
      return `<tr data-i="${i}" class="${l.oculto ? "rdur-oculto" : ""} ${l.padrao ? "" : "rdur-novo"}">
        <td class="c"><input type="checkbox" data-campo="oculto" ${l.oculto ? "checked" : ""} data-tooltip="Esconder das listas"></td>
        <td class="c"><input type="checkbox" data-campo="golarion" ${l.golarion ? "checked" : ""} data-tooltip="Só de Golarion (some com a opção de Faerûn)"></td>
        <td><input type="text" data-campo="base" value="${esc(l.base)}"></td>
        <td>${sel("grau", l.grau, NOME_GRAU)}</td>
        <td>${sel("raridade", l.raridade, NOME_RARIDADE)}</td>
        <td>${sel("familia", l.familia, NOME_FAMILIA)}</td>
        <td><input type="number" data-campo="fina" value="${l.fina}" min="0" step="1"></td>
        <td><input type="number" data-campo="item" value="${l.item}" min="0" step="1"></td>
        <td><input type="number" data-campo="nivelManual" value="${l.nivelManual ?? ""}" placeholder="${nivelAutomatico(l, R)}" min="0" max="25" step="1" data-tooltip="Vazio = automático (${nivelAutomatico(l, R)})"></td>
        <td><input type="number" class="rdur-preco" data-campo="custo" value="${l.comum ? 0 : l.custo ?? 0}" min="0" step="1" ${l.comum ? "disabled" : ""}></td>
        <td class="rdur-calc">${l.comum ? "—" : `${fmt(precoBruto(l, R))}`}</td>
        <td class="c"><input type="checkbox" data-campo="comum" ${l.comum ? "checked" : ""} data-tooltip="Material comum (conta como baixo grau, se a opção estiver ligada)"></td>
        <td class="c"><input type="checkbox" data-campo="dragao" ${l.dragao ? "checked" : ""} data-tooltip="Couro de Dragão: imune ao elemento escolhido na ficha"></td>
        <td class="c">${l.padrao ? `<span class="rdur-id" data-tooltip="${esc(l.id)}"><i class="fa-solid fa-book"></i></span>`
          : `<button type="button" data-acao="apagar" data-tooltip="Apagar"><i class="fa-solid fa-trash"></i></button>`}</td>
      </tr>`;
    }).join("");
    return `<div class="rdur-tabela">
      <p class="rdur-dica">Fina = armas e escudos comuns · Item = armaduras, Escudo-Torre e Escudo-Fortaleza. <b>Base</b> = custo do material: o item soma Base × Grau × Volume × Tipo ao preço do PF2e (multiplicadores na aba "Preços e níveis"). <b>po/Vol</b> = matéria-prima por Volume (lingote, prancha, pele curtida, fardo). Nível vazio = automático; o item fica com pelo menos esse nível. <b>G</b> = só de Golarion. Os da tabela padrão não se apagam, só se escondem.</p>
      <div class="rdur-rolagem"><table>
        <thead><tr><th>Esc.</th><th>G</th><th>Material</th><th>Grau</th><th>Raridade</th><th>Família</th><th>Fina</th><th>Item</th><th>Nível</th><th>Base</th><th>po/Vol</th><th>Comum</th><th>Dragão</th><th></th></tr></thead>
        <tbody>${linhas}</tbody>
      </table></div>
      <footer class="rdur-rodape">
        <button type="button" data-acao="novo"><i class="fa-solid fa-plus"></i> Novo material</button>
        <button type="button" data-acao="restaurar"><i class="fa-solid fa-rotate-left"></i> Restaurar padrão</button>
        <button type="button" data-acao="compendio" data-tooltip="Cria ou atualiza lingotes, pedaços, rolos e tábuas no compêndio do módulo"><i class="fa-solid fa-boxes-stacked"></i> Atualizar compêndio</button>
        <span class="rdur-esp"></span>
        <button type="button" data-acao="salvar" class="rdur-principal"><i class="fa-solid fa-floppy-disk"></i> Salvar</button>
      </footer>
    </div>`;
  }

  _replaceHTML(resultado, conteudo) {
    conteudo.innerHTML = resultado;
    conteudo.querySelectorAll("[data-aba]").forEach(a => a.addEventListener("click", (ev) => {
      ev.preventDefault(); this.aba = a.dataset.aba; this.render();
    }));
    conteudo.querySelector('[data-ef="material"]')?.addEventListener("change", (ev) => { this.efeitoSel = ev.target.value; this.ed = null; this.render(); });
    // rascunho dos efeitos: guarda cada mudança para não perder ao adicionar/remover linhas
    conteudo.querySelector('[data-ef="escolha"]')?.addEventListener("change", (ev) => { if (this.ed) this.ed.escolha = ev.target.value; });
    for (const ch of ["arma", "armadura"]) {
      conteudo.querySelector(`[data-ef="texto-${ch}"]`)?.addEventListener("change", (ev) => { if (this.ed) this.ed.texto[ch] = ev.target.value; });
      conteudo.querySelector(`[data-ef="json-${ch}"]`)?.addEventListener("change", (ev) => { if (this.ed) this.ed.json[ch] = ev.target.value; });
    }
    conteudo.querySelectorAll("[data-rp]").forEach(el => el.addEventListener("change", (ev) => {
      const t = ev.target, R = this.rp ??= regrasPreco();
      const v = t.type === "checkbox" ? t.checked : t.type === "radio" ? t.value : Math.max(0, Number(t.value) || 0);
      foundry.utils.setProperty(R, t.dataset.rp, v);
      this.render();
    }));
    conteudo.querySelectorAll("[data-lc]").forEach(el => el.addEventListener("change", (ev) => {
      const tr = ev.target.closest("tr"); const l = this.ed?.linhas[tr.dataset.lado]?.[Number(tr.dataset.li)];
      if (!l) return;
      const campo = ev.target.dataset.lc;
      l[campo] = ev.target.type === "number" ? Number(ev.target.value) || 0 : ev.target.value;
      if (campo === "cond") this.render();   // mostra/esconde o campo de traço
    }));
    conteudo.querySelectorAll("[data-campo]").forEach(el => el.addEventListener("change", (ev) => {
      const tr = ev.target.closest("tr"); const l = this.linhas[Number(tr.dataset.i)];
      const campo = ev.target.dataset.campo;
      if (ev.target.type === "checkbox") l[campo] = ev.target.checked;
      else if (campo === "nivelManual") l[campo] = ev.target.value === "" ? null : Math.max(0, Math.floor(Number(ev.target.value) || 0));
      else if (ev.target.type === "number") l[campo] = Math.max(0, Math.floor(Number(ev.target.value) || 0));
      else l[campo] = ev.target.value;
      if (campo === "oculto") tr.classList.toggle("rdur-oculto", l.oculto);
    }));
    conteudo.querySelectorAll("[data-acao]").forEach(b => b.addEventListener("click", (ev) => {
      ev.preventDefault();
      this.#acao(b.dataset.acao, b.closest("tr"), b);
    }));
  }

  async #acao(acao, tr, botao) {
    if (acao === "novo") {
      this.linhas.push({ id: `novo-${foundry.utils.randomID(8)}`, base: "Novo material", grau: "padrao", raridade: "incomum",
        familia: "metal", fina: 5, item: 9, comum: false, dragao: false, oculto: false, padrao: false,
        golarion: false, nivelManual: null, custo: 60 });
      await this.render();
      this.element.querySelector(".rdur-rolagem")?.scrollTo({ top: 1e6 });
    } else if (acao === "apagar" && tr) {
      this.linhas.splice(Number(tr.dataset.i), 1);
      await this.render();
    } else if (acao === "restaurar") {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: "Restaurar a tabela da spec?" },
        content: "<p>Desfaz renomeações, valores editados e materiais escondidos, e <strong>apaga os materiais criados</strong>. Itens que usavam um material apagado voltam ao automático.</p>"
      });
      if (!ok) return;
      this.linhas = MATERIAIS_PADRAO.map(m => ({ ...m, padrao: true }));
      await this.render();
    } else if (acao === "salvar") {
      await this.#salvar();
    } else if (acao === "compendio") {
      const { gerarCompendio } = await import("./compendio.js");
      await gerarCompendio();
    } else if (acao === "precos-salvar") {
      await game.settings.set(MOD, "regrasPreco", this.rp ?? regrasPreco());
      this.rp = null; this.linhas = tabela().map(m => ({ ...m }));
      ui.notifications.info("Preços e níveis salvos. Os itens com material foram recalculados.");
      this.render();
    } else if (acao === "precos-padrao") {
      this.rp = foundry.utils.deepClone(REGRAS_PRECO_PADRAO);
      this.render();
    } else if (acao === "linha-nova") {
      this.ed.linhas[botao.dataset.lado].push(NOVA[botao.dataset.tipo]());
      this.render();
    } else if (acao === "linha-apagar" && tr) {
      this.ed.linhas[tr.dataset.lado].splice(Number(tr.dataset.li), 1);
      this.render();
    } else if (acao === "efeito-modo") {
      const rotulo = tabela().find(x => x.id === this.efeitoSel)?.base ?? "Material";
      if (this.modoAvancado) {   // JSON → tabela
        try { for (const ch of ["arma", "armadura"]) this.ed.linhas[ch] = paraLinhas(this.#lerJson(ch)); }
        catch (e) { return ui.notifications.error(`JSON inválido: ${e.message}`); }
      } else {                    // tabela → JSON
        for (const ch of ["arma", "armadura"]) this.ed.json[ch] = JSON.stringify(paraRegras(this.ed.linhas[ch], rotulo), null, 2);
      }
      this.modoAvancado = !this.modoAvancado;
      this.render();
    } else if (acao === "efeito-salvar") {
      await this.#salvarEfeito();
    } else if (acao === "efeito-padrao") {
      const todos = foundry.utils.deepClone(config("efeitosMateriais", {}) ?? {});
      delete todos[this.efeitoSel];
      await game.settings.set(MOD, "efeitosMateriais", todos);
      this.ed = null;
      ui.notifications.info("Efeito voltou ao padrão do módulo.");
      this.render();
    }
  }

  #lerJson(ch) {
    const t = String(this.ed.json[ch] ?? "").trim();
    if (!t) return [];
    const v = JSON.parse(t);
    if (!Array.isArray(v)) throw new Error("as regras precisam estar entre colchetes [ ]");
    return v;
  }

  async #salvarEfeito() {
    // pega o que está digitado agora (o "change" só dispara ao sair do campo)
    for (const ch of ["arma", "armadura"]) {
      const t = this.element.querySelector(`[data-ef="texto-${ch}"]`); if (t) this.ed.texto[ch] = t.value;
      const j = this.element.querySelector(`[data-ef="json-${ch}"]`); if (j) this.ed.json[ch] = j.value;
    }
    const rotulo = tabela().find(x => x.id === this.efeitoSel)?.base ?? "Material";
    let arma, armadura;
    if (this.modoAvancado) {
      try { arma = this.#lerJson("arma"); armadura = this.#lerJson("armadura"); }
      catch (e) { return ui.notifications.error(`JSON inválido: ${e.message}`); }
    } else {
      arma = paraRegras(this.ed.linhas.arma, rotulo);
      armadura = paraRegras(this.ed.linhas.armadura, rotulo);
    }
    const efeito = {
      escolha: this.ed.escolha || undefined,
      texto: { arma: this.ed.texto.arma.trim() || undefined, armadura: this.ed.texto.armadura.trim() || undefined },
      regras: { arma, armadura }
    };
    const todos = foundry.utils.deepClone(config("efeitosMateriais", {}) ?? {});
    todos[this.efeitoSel] = efeito;
    await game.settings.set(MOD, "efeitosMateriais", todos);
    this.ed = null;
    ui.notifications.info("Efeito salvo. Personagens com o material equipado são atualizados.");
    this.render();
  }

  async #salvar() {
    if (this.linhas.some(l => !String(l.base).trim())) return ui.notifications.warn("Há material sem nome.");
    const padrao = new Map(MATERIAIS_PADRAO.map(m => [m.id, m]));
    const editados = {}, novos = [];
    for (const l of this.linhas) {
      const p = padrao.get(l.id);
      if (p) {
        if (l.nivelManual === "") l.nivelManual = null;
        const dif = {};
        for (const c of CAMPOS) if ((l[c] ?? false) !== (p[c] ?? false)) dif[c] = l[c];
        if (Object.keys(dif).length) editados[l.id] = dif;
      } else {
        const n = { id: l.id };
        for (const c of CAMPOS) n[c] = l[c];
        n.base = String(n.base).trim();
        novos.push(n);
      }
    }
    await game.settings.set(MOD, "materiais", { editados, novos });
    ui.notifications.info("Tabela de materiais salva.");
  }
}
