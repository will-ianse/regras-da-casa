// =============================================================================
// D4 — Calculadora de forja (documento "Crafting: Regras e Cálculo", 03/12)
//   Cada componente é uma ETAPA própria (chassi do material, cada runa), com
//   nível, valor, CD e tempo próprios — itens de alto nível quase sempre são
//   o chassi + runas transferidas ou runas novas.
//   T_mín = (nível + 2) × M_Nível × M_Rank × M_Volume × M_Raridade × M_Fórmula
//   Cada etapa guarda o tempo exato (com decimais); só o TOTAL das etapas marcadas
//   é arredondado para o inteiro mais próximo (mínimo 1 dia).
//   CD = CD do nível do item. O teste de abertura é secreto: o jogador rola às cegas.
// =============================================================================

import { MOD, CD_NIVEL, NOME_GRAU, esc, config } from "./constantes.js";
import { materialDoItem, precoChassi, precoBruto, volumeBruto, NOME_BRUTO, NOME_PEDACO, prefixoDe, tabela } from "./materiais.js";
import { dadosRuna, nomeRuna } from "./runas.js";
import { bonusAid, somarAids, grauNaDupla, opcoesAid, converterAid } from "./forja-aid.js";

const { ApplicationV2, DialogV2 } = foundry.applications.api;

// ---- Regras (editáveis nas opções do módulo) ------------------------------------------

export const REGRAS_PADRAO = {
  diasBase: 2,
  horasDia: 8,
  porNivelAcima: 0.05,
  porNivelAbaixo: 0.15,
  mRank: { "-1": 1.5, "0": 1, "1": 0.7, "2": 0.4, "3": 0.1 },
  mVolume: { N: 0.6, L: 0.8, "1": 1, "2": 1.3, "3": 1.6, "4": 2, porVolume5: 0.25 },
  mRaridade: { common: 1, uncommon: 1.3, rare: 2, unique: 3.5 },
  mSemFormula: { common: 1.25, uncommon: 1.5, rare: 2, unique: 3 },
  ranksAcima: 1,
  rankPorGrau: { baixo: 1, padrao: 2, alto: 3 },      // piso de grau pelo material (um abaixo da regra antiga)
  cdRaridade: { common: 0, uncommon: 1, rare: 2, unique: 3 },
  alcanceNivel: { "1": 1, "2": 2, "3": 3, "4": 4 },
  critReducao: 0.25,
  janela: 0.5,
  falhaEm: 0.25,
  falhaMinDias: 2,
  // perdas: fração dos INSUMOS entregues (os 50% do início), não do valor do item
  perdaFalhaIns: 0,          // falha: perde só o tempo (como no PF2e)
  perdaCritMinIns: 0.10,     // falha crítica: 10% dos insumos (= 5% do valor, como no PF2e)…
  perdaCritMaxIns: 0.25,     // …subindo pela margem até 25% dos insumos
  porPontoPericia: 0.03,     // −3% do tempo por ponto de bônus extra (além de nível + proficiência)
  limitePericia: 0.30,       // até −30%
  porAjudante: 0.15,         // −15% do tempo por ajudante trabalhando junto o projeto inteiro
  limiteGrupo: 0.30,         // até −30%
  melhorarGrau: 0.5,         // melhorar o grau do material: metade do tempo (o chassi já existe)
  melhorarRuna: 0.5,         // melhorar uma runa fundamental: metade do tempo
  aidCd: 0,                  // CD do Aid de um ajudante comum = CD do teste + este número
  aidCdDupla: -5,            // CD do Aid do parceiro da Forja em Dupla = CD do teste + este número
  compassoDupla: true,       // "No mesmo compasso": Aid crítico leva o sucesso a crítico; Aid com falha crítica piora um grau
  aidExtraDupla: 1,          // parceiro da Forja em Dupla: +1 no Aid (sucesso +2; crítico +3/+4/+5)
  perdaPorPontoIns: 0.02     // falha crítica: +2% dos insumos por ponto abaixo de (CD − 10), até a máxima
};

/** Índice da etapa a partir da chave da lista ("2", "2~1" = 2ª tentativa da etapa 2, "junto"). */
const baseDaChave = (ch) => (String(ch).startsWith("junto") ? "junto" : Number(String(ch).split("~")[0]));

/** Quanto a CD do Aid difere da CD do teste (parceiro da Forja em Dupla tem vantagem). */
export const cdAidMod = (R, artesao) => Number(artesao?.dupla ? R.aidCdDupla : R.aidCd) || 0;

/** Regra do Aid para quem está fabricando (comum ou Forja em Dupla). */
const regraAid = (R, dupla) => ({ dupla: !!dupla, extraDupla: Number(R.aidExtraDupla) || 0, compasso: R.compassoDupla !== false });

export function regras() {
  const salvas = config("regrasForja", {}) ?? {};
  return foundry.utils.mergeObject(foundry.utils.deepClone(REGRAS_PADRAO), salvas, { inplace: false });
}

export const NOME_RANK = { 0: "Destreinado", 1: "Treinado", 2: "Especialista", 3: "Mestre", 4: "Lendário" };
const NOME_RAR = { common: "Comum", uncommon: "Incomum", rare: "Raro", unique: "Único" };
const RARIDADE_PF2E = { comum: "common", incomum: "uncommon", raro: "rare" };
const ORDEM_RAR = ["common", "uncommon", "rare", "unique"];
const maisRara = (a, b) => (ORDEM_RAR.indexOf(a) >= ORDEM_RAR.indexOf(b) ? a : b);

// ---- Runas fundamentais (PF2e Remaster): [nível, preço] ----------------------------------
const FUND = {
  potenciaArma: { 1: [2, 35], 2: [10, 935], 3: [16, 8935], 4: [20, 70000] },
  golpe: { 1: [4, 65], 2: [12, 1065], 3: [19, 31065], 4: [20, 70000] },
  potenciaArmadura: { 1: [5, 160], 2: [11, 1060], 3: [18, 20560], 4: [20, 70000] },
  resiliente: { 1: [8, 340], 2: [14, 3440], 3: [20, 49440], 4: [20, 70000] },
  reforco: { 1: [4, 75], 2: [7, 300], 3: [10, 900], 4: [13, 3000], 5: [16, 10000], 6: [19, 40000] }
};
const NOME_GOLPE = { 1: "golpe", 2: "golpe maior", 3: "golpe superior", 4: "golpe mítico" };
const NOME_RESIL = { 1: "resiliente", 2: "resiliente maior", 3: "resiliente superior", 4: "resiliente mítico" };
const NOME_REFORCO = { 1: "menor", 2: "inferior", 3: "moderado", 4: "maior", 5: "superior", 6: "supremo" };

// ---- Cálculo de uma etapa ------------------------------------------------------------

/** Rank exigido: mágico pelo nível (≤8 especialista, 9–15 mestre, 16+ lendário); material pelo grau. */
/** Materiais que sempre exigem Lendário (prefixo do id na tabela). */
export const SO_LENDARIO = ["oricalco"];

/**
 * Grau exigido:
 *  - item mundano de material comum: treinado;
 *  - item mágico ou de material precioso, pelo nível efetivo: até 8 especialista · 9–15 mestre · 16+ lendário;
 *  - piso pelo grau do material: baixo treinado · padrão especialista · alto mestre (editável);
 *  - Oricalco: sempre lendário.
 */
export function rankExigido(etapa, R = regras()) {
  let r = 1, motivo = "item mundano";
  if (etapa.magico || etapa.precioso) {
    const tipo = etapa.magico ? "item mágico" : "item de material precioso";
    if (etapa.nivel >= 16) { r = 4; motivo = `${tipo} de nível 16+`; }
    else if (etapa.nivel >= 9) { r = 3; motivo = `${tipo} de nível 9 a 15`; }
    else { r = 2; motivo = `${tipo} até nível 8`; }
  }
  const porGrau = Number(R.rankPorGrau?.[etapa.grau] ?? 0);
  if (porGrau > r) { r = porGrau; motivo = `material de grau ${NOME_GRAU[etapa.grau]}`; }
  if (etapa.prefixo && SO_LENDARIO.includes(etapa.prefixo) && r < 4) { r = 4; motivo = "Oricalco: só lendário"; }
  return { rank: r, motivo };
}

function mVolume(volume, R) {
  if (!(Number(volume) > 0)) return Number(R.mVolume.N ?? 0.6);   // Volume N (desprezível)
  if (volume < 1) return R.mVolume.L;
  if (volume >= 5) return 1 + volume * R.mVolume.porVolume5;
  return R.mVolume[String(Math.floor(volume))] ?? 1;
}

/** Números derivados de um tempo (T_mín exato) e de um valor: abatimento, crítico, falha. */
function derivados(bruto, valor, R, diasExtras = 0) {
  const tMin = Math.max(1, Math.round(bruto * 10) / 10);           // mínimo 1 dia; o arredondamento final é no total
  const tCrit = Math.max(1, Math.round(bruto * (1 - R.critReducao) * 10) / 10);
  const metade = valor * 0.5;
  const janela = (t) => Math.ceil(t * R.janela);
  const porDia = (t) => (janela(t) ? metade / janela(t) : 0);
  const saldo = (t) => Math.max(0, metade - Math.min(diasExtras, janela(t)) * porDia(t));
  return {
    tMin, tCrit, tMinExato: Math.max(0, bruto), tCritExato: Math.max(0, bruto * (1 - R.critReducao)), insumos: metade,
    janela: janela(tMin), porDia: porDia(tMin), saldo: saldo(tMin),
    janelaCrit: janela(tCrit), porDiaCrit: porDia(tCrit), saldoCrit: saldo(tCrit),
    falhaEm: Math.max(R.falhaMinDias, Math.round(tMin * R.falhaEm)),
    perdaFalha: metade * (Number(R.perdaFalhaIns) || 0), perdaCritMin: metade * (Number(R.perdaCritMinIns) || 0), perdaCritMax: metade * (Number(R.perdaCritMaxIns) || 0)
  };
}

/**
 * Uma etapa. semBase = rolagem única do conjunto: sem os +2 dias-base (usa só o nível, mínimo 1).
 */
const cdDoNivel = (nivel) => CD_NIVEL[Math.min(20, nivel)] ?? CD_NIVEL[20] + (nivel - 20) * 2;

export function calcularEtapa(etapa, artesao, R = regras(), diasExtras = 0, { semBase = false } = {}) {
  const nivel = Math.max(0, Math.round(etapa.nivel));
  const ex = rankExigido({ ...etapa, nivel }, R);
  // Forja em Dupla (talento da casa): o principal conta como 1 nível acima para alcance e M_Nível
  artesao = artesao.dupla ? { ...artesao, nivel: (Number(artesao.nivel) || 1) + 1 } : artesao;
  const difRank = artesao.rank - ex.rank;
  const alcance = Number(R.alcanceNivel[String(artesao.rank)] ?? 0);
  const impedimentos = [], avisos = [];
  if (artesao.rank < 1) impedimentos.push("precisa ser pelo menos treinado em Artesanato");
  if (difRank < -R.ranksAcima) impedimentos.push(`exige ${NOME_RANK[ex.rank]} (só dá para tentar até ${R.ranksAcima} grau acima do seu)`);
  if (artesao.rank >= 1 && nivel > artesao.nivel + alcance) impedimentos.push(`nível ${nivel} passa do alcance de um ${NOME_RANK[artesao.rank]} de nível ${artesao.nivel} (até ${artesao.nivel + alcance})`);
  if (etapa.alquimico) {
    if (artesao.criacaoAlquimica === false) avisos.push("item alquímico: o personagem não tem o talento Criação Alquímica (Alchemical Crafting)");
    else if (artesao.criacaoAlquimica == null) avisos.push("item alquímico: pede o talento Criação Alquímica (Alchemical Crafting)");
  }
  if (etapa.magico) {
    if (artesao.criacaoMagica === false) avisos.push("item mágico: o personagem não tem o talento Criação Mágica (Magical Crafting), que exige Especialista em Artesanato");
    else if (artesao.criacaoMagica == null && artesao.rank < 2) avisos.push("item mágico: pede o talento Criação Mágica (Magical Crafting), que exige Especialista em Artesanato");
  }

  const dBase = semBase ? Math.max(1, nivel) : Math.max(R.diasBase, nivel + R.diasBase);
  const delta = artesao.nivel - nivel;
  const mNivel = delta >= 0 ? Math.max(0, 1 - R.porNivelAcima * delta) : 1 + R.porNivelAbaixo * -delta;
  const mRank = Number(R.mRank[String(Math.max(-1, Math.min(3, difRank)))] ?? 1);
  const mVol = mVolume(etapa.volume, R);
  const mRar = Number(R.mRaridade[etapa.raridade] ?? 1);
  const mForm = etapa.formula ? 1 : Number(R.mSemFormula[etapa.raridade] ?? 1.25);
  // bônus de Artesanato além de nível + proficiência (Int, item, talentos…), manual e Aid
  // positivo acelera, negativo atrasa (3% por ponto), zero não muda; limite nos dois sentidos
  const extraTempo = (Number(artesao.extraFicha) || 0) + (Number(artesao.bonusTempo) || 0) + (Number(artesao.aid) || 0);
  const lim = Number(R.limitePericia) || 0;
  const mPericia = 1 - Math.max(-lim, Math.min(lim, (Number(R.porPontoPericia) || 0) * extraTempo));
  const ajudantes = Math.max(0, Number(artesao.ajudantes) || 0) + (artesao.dupla ? 2 : 0);
  const mGrupo = 1 - Math.min(Number(R.limiteGrupo) || 0, (Number(R.porAjudante) || 0) * ajudantes);
  const mObra = Number(etapa.fatorTempo) || 1;
  const bruto = dBase * mNivel * mRank * mVol * mRar * mForm * mPericia * mGrupo * mObra;
  const lote = etapa.consumivel ? Math.max(1, Math.min(4, Number(etapa.lote) || 1)) : 1;
  const valor = Math.max(0, Number(etapa.valor) || 0) * lote;
  return {
    nivel, exigido: ex.rank, motivoRank: ex.motivo, difRank, impedimentos, avisos, pode: !impedimentos.length,
    cdNivel: cdDoNivel(nivel), cdRar: Number(R.cdRaridade?.[etapa.raridade] ?? 0),
    cd: cdDoNivel(nivel) + Number(R.cdRaridade?.[etapa.raridade] ?? 0),
    dBase, semBase, delta, mNivel, mRank, mVol, mRar, mForm, mPericia, extraTempo, mGrupo, ajudantes, mObra, bruto: Math.max(1, bruto), valor,
    metal: etapa.mp ? etapa.mp.total : null, mp: etapa.mp ?? null,
    reagentes: etapa.mp ? Math.max(0, valor * 0.5 - etapa.mp.total) : null,
    ...derivados(Math.max(1, bruto), valor, R, diasExtras)
  };
}

/** Rolagem única: um teste com a CD e o grau mais altos; tempo = soma das etapas sem os +2 dias-base. */
export function calcularConjunto(etapas, artesao, R = regras(), diasExtras = 0) {
  const partes = etapas.map(e => ({ e, r: calcularEtapa(e, artesao, R, 0, { semBase: true }) }));
  if (!partes.length) return null;
  const maior = partes.reduce((m, p) => (p.r.cd > m.r.cd ? p : m), partes[0]);
  const bruto = partes.reduce((s, p) => s + p.r.bruto, 0);
  const valor = partes.reduce((s, p) => s + p.r.valor, 0);
  const metal = partes.reduce((s, p) => s + (p.r.metal ?? 0), 0);
  return {
    partes, cd: maior.r.cd, cdNivel: maior.r.cdNivel, cdRar: maior.r.cdRar, nivel: maior.r.nivel, origemCd: maior.e.nome,
    exigido: Math.max(...partes.map(p => p.r.exigido)),
    impedimentos: [...new Set(partes.flatMap(p => p.r.impedimentos))],
    avisos: [...new Set(partes.flatMap(p => p.r.avisos))],
    pode: partes.every(p => p.r.pode), bruto, valor,
    metal: metal || null, mp: null,
    reagentes: metal ? Math.max(0, valor * 0.5 - metal) : null,
    ...derivados(bruto, valor, R, diasExtras)
  };
}

export const RESULTADOS = { critico: "Sucesso crítico", sucesso: "Sucesso", falha: "Falha", falhaCritica: "Falha crítica" };

/** Dias gastos e dinheiro perdido conforme o resultado do teste (crítico usa o T_mín reduzido). */
export function aplicarResultado(r, escolha, { impecavel = false, total = null, R = regras() } = {}) {
  if (impecavel && escolha === "sucesso") escolha = "critico";
  if (escolha === "falhaCritica" && total != null && total !== "") {
    // perda pela margem: mínima + X% por ponto abaixo de (CD − 10), até a máxima
    const abaixo = Math.max(0, (r.cd - 10) - Number(total));
    const pct = Math.min(Number(R.perdaCritMaxIns) || 0, (Number(R.perdaCritMinIns) || 0) + (Number(R.perdaPorPontoIns) || 0) * abaixo);
    const perda = Math.round(r.insumos * pct * 100) / 100;
    return { dias: r.falhaEm, perdaMin: perda, perdaMax: perda, texto: `acidente no dia ${r.falhaEm}; total ${total} (${abaixo} abaixo de CD−10) → perde ${Math.round(pct * 100)}% dos insumos.` };
  }
  if (escolha === "critico") return { dias: r.tCrit, perdaMin: 0, perdaMax: 0, texto: `T<sub>mín</sub> cai para ${dias(r.tCrit, r.tCritExato)}; Encaixe Sublime (CD −2 em manutenção e reparo).` };
  if (escolha === "sucesso") return { dias: r.tMin, perdaMin: 0, perdaMax: 0, texto: `trabalha o T<sub>mín</sub> completo (${dias(r.tMin, r.tMinExato)}).` };
  if (escolha === "falha") return { dias: r.falhaEm, perdaMin: r.perdaFalha, perdaMax: r.perdaFalha, texto: `o problema aparece no dia ${r.falhaEm}; ${r.perdaFalha ? `perde ${po(r.perdaFalha)} dos insumos` : "perde só o tempo, os insumos voltam"}.` };
  if (escolha === "falhaCritica") return { dias: r.falhaEm, perdaMin: r.perdaCritMin, perdaMax: r.perdaCritMax, texto: `acidente no dia ${r.falhaEm}; perde de ${po(r.perdaCritMin)} a ${po(r.perdaCritMax)} dos insumos (pela margem).` };
  return null;
}

// ---- Etapas a partir de um item ----------------------------------------------------------

const parteMaterialPO = (item, m) => precoChassi(m, item);

/** Matéria-prima que o chassi pede: Volume × Tipo, em unidades de Volume 1 e pedaços de L (1/10). */
function brutoDoItem(item, m) {
  const vol = volumeBruto(item);
  const porVol = precoBruto(m);
  const inteiros = Math.floor(vol + 1e-9);
  const pedacos = Math.ceil(Math.round((vol - inteiros) * 1000) / 100);
  const fem = ["madeira", "couro"].includes(m.familia);
  const grauAdj = (fem ? { baixo: "Bruta", padrao: "Refinada", alto: "Pura" } : { baixo: "Bruto", padrao: "Refinado", alto: "Puro" })[m.grau] ?? "";
  return { volume: vol, porVolume: porVol, total: vol * porVol, inteiros, pedacos,
    nome: NOME_BRUTO[m.familia] ?? "lingote", nomePedaco: NOME_PEDACO[m.familia] ?? "pedaço", grauAdj, material: m.base };
}

export function etapasDoItem(item) {
  const s = item._source?.system ?? {};
  const volume = Number(s.bulk?.value ?? 1);
  const m = materialDoItem(item);
  const precioso = !!m && !m.comum;
  const etapas = [];
  const precoBase = Number(s.price?.value?.gp ?? 0) + Number(s.price?.value?.sp ?? 0) / 10 + Number(s.price?.value?.cp ?? 0) / 100 + Number(s.price?.value?.pp ?? 0) * 10;
  const tracos = s.traits?.value ?? [];
  if (!["weapon", "armor", "shield"].includes(item.type)) {
    // outros itens físicos (consumíveis, munição, equipamento, kits…): uma etapa só
    const consumivel = item.type === "consumable" || item.type === "ammo" || tracos.includes("consumable");
    const por = Number(s.price?.per ?? 1) || 1;
    etapas.push({
      nome: `${item.name}${por > 1 ? ` (preço por ${por})` : ""}`,
      nivel: Number(s.level?.value ?? 0), valor: Math.round(precoBase * 100) / 100,
      raridade: s.traits?.rarity ?? "common", volume,
      magico: tracos.includes("magical") || tracos.includes("invested") && !tracos.includes("alchemical"),
      alquimico: tracos.includes("alchemical"),
      grau: null, precioso: false, formula: true, fabricar: true, consumivel, lote: consumivel ? 4 : 1, porUnidades: por
    });
    return etapas;
  }
  etapas.push({
    nome: `Chassi: ${item.name}${precioso ? ` — ${m.base} (${NOME_GRAU[m.grau]})` : ""}`, chassi: true,
    nivel: Math.max(Number(s.level?.value ?? 0), precioso ? Number(m.nivel) || 0 : 0),
    valor: Math.round((precoBase + (precioso ? parteMaterialPO(item, m) : 0)) * 100) / 100,
    raridade: maisRara(s.traits?.rarity ?? "common", precioso ? RARIDADE_PF2E[m.raridade] ?? "common" : "common"),
    volume, magico: false, grau: precioso ? m.grau : null, prefixo: precioso ? prefixoDe(m) : null, precioso, formula: true, fabricar: true,
    mp: precioso ? brutoDoItem(item, m) : null
  });
  const r = s.runes ?? {};
  const runa = (nome, [nivel, valor], raridade = "common", extra = {}) =>
    etapas.push({ nome, nivel, valor, raridade, volume: 0.1, magico: true, grau: null, precioso: false, formula: true, fabricar: true, ...extra });
  if (item.type === "weapon") {
    if (r.potency) runa(`Runa de potência de arma +${r.potency}`, FUND.potenciaArma[Math.min(4, r.potency)], r.potency >= 4 ? "rare" : "common", { fundamental: "potency" });
    if (r.striking) runa(`Runa de ${NOME_GOLPE[r.striking]}`, FUND.golpe[Math.min(4, r.striking)], r.striking >= 4 ? "rare" : "common", { fundamental: "striking" });
  } else if (item.type === "armor") {
    if (r.potency) runa(`Runa de potência de armadura +${r.potency}`, FUND.potenciaArmadura[Math.min(4, r.potency)], r.potency >= 4 ? "rare" : "common", { fundamental: "potency" });
    if (r.resilient) runa(`Runa ${NOME_RESIL[r.resilient]}`, FUND.resiliente[Math.min(4, r.resilient)], r.resilient >= 4 ? "rare" : "common", { fundamental: "resilient" });
  } else if (item.type === "shield" && r.reinforcing) {
    runa(`Runa de reforço ${NOME_REFORCO[r.reinforcing]}`, FUND.reforco[Math.min(6, r.reinforcing)], "common", { fundamental: "reinforcing" });
  }
  for (const slug of (Array.isArray(r.property) ? r.property : Object.values(r.property ?? {})).filter(Boolean)) {
    const d = dadosRuna(item.type, slug);
    if (d) runa(`Runa: ${nomeRuna(item, slug)}`, [d.nivel, d.preco], d.raridade, { propriedade: slug });
  }
  return etapas;
}

/** Melhorias possíveis das runas fundamentais (+1 → +2, golpe → golpe maior…): paga a diferença de preço. */
export function melhoriasDeRunas(item) {
  const r = item._source?.system?.runes ?? item.system?.runes ?? {};
  const op = [];
  const add = (chave, nomeDe, nomePara, tabelaRunas, de, max, rar = (n) => (n >= 4 ? "rare" : "common")) => {
    for (let n = (Number(de) || 0) + 1; n <= max; n++) {
      if (!(Number(de) > 0)) break;   // sem runa: é fabricar, não melhorar
      const [nivel, preco] = tabelaRunas[n], [, precoDe] = tabelaRunas[de];
      op.push({ id: `${chave}:${n}`, fundamental: chave, nome: `${nomeDe(de)} → ${nomePara(n)}`, nivel, valor: Math.max(0, preco - precoDe), raridade: rar(n),
        melhoria: { de: nomeDe(de), para: nomePara(n), precoDe, precoPara: preco, nivelDe: tabelaRunas[de][0] } });
    }
  };
  if (item.type === "weapon") {
    add("potency", n => `potência +${n}`, n => `+${n}`, FUND.potenciaArma, r.potency, 4);
    add("striking", n => NOME_GOLPE[n], n => NOME_GOLPE[n], FUND.golpe, r.striking, 4);
  } else if (item.type === "armor") {
    add("potency", n => `potência +${n}`, n => `+${n}`, FUND.potenciaArmadura, r.potency, 4);
    add("resilient", n => NOME_RESIL[n], n => NOME_RESIL[n], FUND.resiliente, r.resilient, 4);
  }
  // runas de propriedade com versões maiores (Flamejante → Flamejante Maior, Esmagadora → … Maior → … Superior…)
  if (item.type === "weapon" || item.type === "armor") {
    const TIERS = ["", "greater", "major", "true"];
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    (r.property ?? []).forEach((slug, idx) => {
      if (!slug) return;
      const m = /^(greater|major|true)([A-Z].*)$/.exec(slug);
      const tier = m ? TIERS.indexOf(m[1]) : 0;
      const base = m ? m[2].charAt(0).toLowerCase() + m[2].slice(1) : slug;
      const atual = dadosRuna(item.type, slug);
      if (!atual) return;
      for (let t = tier + 1; t < TIERS.length; t++) {
        const novo = `${TIERS[t]}${cap(base)}`;
        const d = dadosRuna(item.type, novo);
        if (!d) continue;
        op.push({ id: `prop:${idx}:${novo}`, propriedade: novo, propriedadeDe: slug, indice: idx,
          nome: `${nomeRuna(item, slug)} → ${nomeRuna(item, novo)}`, nivel: d.nivel, valor: Math.max(0, d.preco - atual.preco), raridade: d.raridade ?? "common",
          melhoria: { de: nomeRuna(item, slug), para: nomeRuna(item, novo), precoDe: atual.preco, precoPara: d.preco, nivelDe: atual.nivel } });
      }
    });
  }
  if (item.type === "shield") {
    add("reinforcing", n => `reforço ${NOME_REFORCO[n]}`, n => NOME_REFORCO[n], FUND.reforco, r.reinforcing, 6, () => "common");
  }
  return op;
}

/** Graus acima do atual do mesmo material (para "Melhorar grau"). */
export function grausAcima(item) {
  const m = materialDoItem(item);
  if (!m || m.comum || !["weapon", "armor", "shield"].includes(item.type)) return [];
  const ordem = ["baixo", "padrao", "alto"];
  const p = prefixoDe(m);
  return tabela().filter(x => prefixoDe(x) === p && !x.escondido && ordem.indexOf(x.grau) > ordem.indexOf(m.grau));
}
/** Etapa de melhoria do grau: paga a diferença de preço e a matéria-prima do grau novo, metade do tempo (GM Core). */
export function etapaMelhoria(item, novo, R = regras()) {
  const m = materialDoItem(item);
  const s = item._source?.system ?? {};
  const precoDe = precoChassi(m, item), precoPara = precoChassi(novo, item);
  return {
    melhoria: { de: `${m.base} ${NOME_GRAU[m.grau]}`, para: `${novo.base} ${NOME_GRAU[novo.grau]}`, precoDe, precoPara, nivelDe: m.nivel },
    nome: `Melhorar grau: ${item.name} — ${m.base} ${NOME_GRAU[m.grau]} → ${NOME_GRAU[novo.grau]}`,
    nivel: Math.max(Number(s.level?.value ?? 0), Number(novo.nivel) || 0),
    valor: Math.round(Math.max(0, precoChassi(novo, item) - precoChassi(m, item)) * 100) / 100,
    raridade: RARIDADE_PF2E[novo.raridade] ?? "common", volume: Number(s.bulk?.value ?? 1),
    magico: false, grau: novo.grau, prefixo: prefixoDe(novo), precioso: true, formula: true, fabricar: true,
    mp: brutoDoItem(item, novo), fatorTempo: Number(R.melhorarGrau) || 0.5, chassi: true
  };
}

/** O item de um arraste: item comum ou uma fórmula da aba Fabricação (o PF2e manda a fórmula de outro jeito). */
export const uuidDoArraste = (d) => d?.uuid ?? d?.itemUuid ?? d?.pf2e?.itemUuid ?? (d?.type === "CraftingFormula" ? d.itemUuid : null) ?? null;
/** O artesão tem a fórmula? Sem artesão, supõe que sim. Itens comuns de nível 0 vêm no livro de fórmulas básico. */
export function temFormula(ator, item) {
  if (ator?.type !== "character" || !item) return true; const s = item._source?.system ?? item.system ?? {}; if (Number(s.level?.value ?? 0) <= 0 && (s.traits?.rarity ?? "common") === "common") return true;
  const l = new Set((ator._source?.system?.crafting?.formulas ?? []).map(f => f.uuid)), org = [item.uuid, item._stats?.compendiumSource, item.flags?.core?.sourceId].filter(Boolean); if (org.some(u => l.has(u))) return true;
  const slug = item.slug ?? s.slug; return !!slug && [...l].some(u => fromUuidSync(u, { strict: false })?.system?.slug === slug);
}
const ehRuna = (item) => /^etched/.test(item?.system?.usage?.value ?? "");
/** O que mostrar de um item sem abrir a calculadora: { cd, dias, insumos, valor, extras, pode, impedimentos }. */
export function resumoDeForja(ator, item, lote = 1) {
  const R = regras(), a = artesaoDe(ator, item), sabe = temFormula(ator, item), es = etapasDoItem(item).map((e, i) => ({ ...e, ...(i ? {} : { formula: sabe }), ...(e.consumivel ? { lote: Math.max(1, Math.min(4, lote)) } : {}) })), rs = es.map(e => calcularEtapa(e, a, R));
  return { cd: Math.max(...rs.map(r => r.cd)), dias: totalDias(rs.map(r => r.bruto)), insumos: rs.reduce((s, r) => s + r.insumos, 0), valor: rs.reduce((s, r) => s + r.valor, 0), extras: rs.reduce((s, r) => s + r.janela, 0), pode: rs.every(r => r.pode), impedimentos: rs.flatMap(r => r.impedimentos), lote: es[0]?.consumivel ? es[0].lote * (es[0].porUnidades || 1) : 1, etapas: es.length, sabe };
}
const precisaPedir = () => !game.user.isGM && !!config("forjaPermissao", false);
const etapaManual = () => ({ nome: "Etapa manual", nivel: 1, valor: 10, raridade: "common", volume: 1, magico: false, grau: null, precioso: false, formula: true, fabricar: true, manual: true });

/** Bônus de Artesanato numa rolagem de forja: testa os modificadores condicionais (ferramentas, Specialty Crafting…) com as opções da forja e do item. */
const opcoesDeForja = (ator, item) => {
  const opcoes = new Set([...(ator.getRollOptions?.(["all", "skill-check", "crafting", "int-based"]) ?? []), "action:craft", "rdur:forja"]);
  if (item?.getRollOptions) for (const o of item.getRollOptions("item")) opcoes.add(o);
  return opcoes;
};

/** Bônus da ficha que podem valer na forja (ferramentas, Specialty Crafting, magias…), já marcados se a condição bate. */
export function bonusDaFicha(ator, item = null) {
  const st = ator?.skills?.crafting;
  if (!st) return [];
  const opcoes = opcoesDeForja(ator, item);
  return (st.modifiers ?? []).filter(m => !["ability", "proficiency"].includes(m.type) && m.modifier)
    .map(m => ({ slug: m.slug, rotulo: m.label, tipo: m.type, valor: m.modifier,
      contado: m.enabled !== false && !m.ignored,                                       // já está no número da ficha
      ativo: m.predicate?.length ? m.predicate.test(opcoes) : m.enabled !== false }));    // vale na forja (pela condição)
}

export function bonusDeForja(ator, item = null, marcados = null) {
  const st = ator?.skills?.crafting;
  if (!st) return null;
  let total = Number(st.mod ?? 0);
  for (const m of bonusDaFicha(ator, item)) {
    const on = marcados?.[m.slug] ?? m.ativo;
    if (on && !m.contado) total += m.valor;
    else if (!on && m.contado) total -= m.valor;
  }
  return total;
}

export function artesaoDe(ator, item = null) {
  if (ator?.type !== "character") return { nome: "", nivel: 1, rank: 1, uuid: null, criacaoMagica: null, criacaoAlquimica: null, totalFicha: null, extraFicha: 0, bonusTeste: 0, bonusTempo: 0, aid: "", ajudantes: 0 };
  const talentos = ator.itemTypes?.feat ?? [];
  const criacaoMagica = talentos.some(f => f.slug === "magical-crafting");
  const criacaoAlquimica = talentos.some(f => f.slug === "alchemical-crafting");
  const rank = Number(ator.skills?.crafting?.rank ?? 0);
  const ficha = Number(ator.skills?.crafting?.mod ?? 0);
  const total = bonusDeForja(ator, item) ?? ficha;
  const base = rank > 0 ? (ator.level ?? 1) + 2 * rank : 0;
  const impecavel = talentos.some(f => f.slug === "impeccable-crafting");
  return { nome: ator.name, nivel: ator.level ?? 1, rank, uuid: ator.uuid, criacaoMagica, criacaoAlquimica,
    modsFicha: bonusDaFicha(ator, item), modsMarcados: {},
    totalFicha: total, fichaSemForja: ficha, extraFicha: total - base, bonusTeste: 0, bonusTempo: 0, aid: "", ajudantes: 0,
    temImpecavel: impecavel, impecavel: false };
}

// ---- Janela -------------------------------------------------------------------------------

/** "2 dias (≈ 13 h)": dias de regra e, entre parênteses, o tempo exato em horas de trabalho (antes do mínimo de 1 dia). */
const horas = (exato) => {
  const h = exato * (Number(regras().horasDia) || 8);
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${h.toLocaleString("pt-BR", { maximumFractionDigits: h < 10 ? 1 : 0 })} h`;
};
const dias = (n, exato = n) => `${Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${n === 1 ? "dia" : "dias"} <span class="rdur-horas">(≈ ${horas(exato)})</span>`;
/** Total das etapas: soma os tempos exatos e só então arredonda (mínimo 1 dia). */
export const totalDias = (tempos) => Math.max(1, Math.round(tempos.reduce((s, t) => s + t, 0)));
const pctN = (v) => `${(Math.round(Number(v) * 1000) / 10).toLocaleString("pt-BR")}%`;
const fmtN = (n) => (Math.round(n * 100) / 100).toLocaleString("pt-BR");
const po = (n) => `${(Math.round(n * 100) / 100).toLocaleString("pt-BR")} po`;
const x = (n) => `×${(Math.round(n * 100) / 100).toLocaleString("pt-BR")}`;

let calcAberta = null;

export class CalculadoraForja extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "rdur-forja",
    classes: ["rotr-cartao", "rdur-janela", "rdur-forja"],
    window: { title: "Calculadora de forja", icon: "fa-solid fa-fire-burner", resizable: true },
    position: { width: 780, height: 760 }
  };

  constructor(opcoes = {}, { artesao, etapas, titulo } = {}) {
    super(opcoes);
    this.artesao = artesao ?? artesaoDe(null);
    this.etapas = etapas ?? [etapaManual()];
    this.titulo = titulo ?? "";
    this.extras = {};        // dias extras de abatimento por etapa (ou "junto")
    this.resultados = {};    // resultado do teste por etapa (ou "junto")
    this.modo = "separado";  // "separado" (um teste por etapa) | "junto" (rolagem única)
    this.aids = {};          // Aid por etapa (vindo das rolagens do chat)
    this.ajudantesPC = [];   // uuids dos ajudantes escolhidos (um por vaga)
    this.cartaoId = null;    // cartão do chat ligado a esta calculadora
    calcAberta = this;
  }

  /** Artesão com o Aid desta etapa (o rolado no chat, se houver). */
  #artesaoDa(chave) {
    const aid = this.aids[chave];
    return aid == null ? this.artesao : { ...this.artesao, aid: String(aid) };
  }

  /** Vagas de ajudante: o parceiro da Forja em Dupla, ou a quantidade de ajudantes. */
  get vagas() {
    if (this.artesao.dupla) return 1;
    const n = Math.max(0, Math.min(2, Number(this.artesao.ajudantes) || 0));
    return n || (this.artesao.aidAvulso ? 1 : 0);
  }

  /** PCs: personagens com dono jogador. */
  static pcs() {
    return game.actors.filter(a => a.type === "character" && a.hasPlayerOwner).sort((x, y) => x.name.localeCompare(y.name));
  }

  static deItem(item) {
    const c = new CalculadoraForja({}, { artesao: artesaoDe(item.actor, item), etapas: etapasDoItem(item), titulo: item.name });
    c.itemRef = item;
    return c;
  }

  /** Uma fórmula (ou item de compêndio) com quem vai fabricar já escolhido. */
  static deFormula(ator, item, lote = null) {
    const c = new CalculadoraForja({}, { artesao: artesaoDe(ator, item), etapas: [], titulo: item.name }); c.#montar(item, ator, lote); return c;
  }
  #montar(item, ator, lote = null) {
    const es = etapasDoItem(item), sabe = temFormula(ator, item); if (es[0]) es[0].formula = sabe; if (lote && es[0]?.consumivel) es[0].lote = Math.max(1, Math.min(4, lote)); this.etapas = es; this.titulo = item.name; this.itemRef = item; this.extras = {}; this.resultados = {}; this.tentativas = {};
  }
  // ---- permissão do Mestre: o pedido leva tudo o que o jogador montou ----
  estado() { return { etapas: foundry.utils.deepClone(this.etapas), artesao: foundry.utils.deepClone(this.artesao), titulo: this.titulo, item: this.itemRef?.uuid ?? null, modo: this.modo, ajudantes: [...this.ajudantesPC], extras: { ...this.extras } }; }
  static async deEstado(s) { const c = new CalculadoraForja({}, { artesao: s.artesao, etapas: s.etapas, titulo: s.titulo }); c.itemRef = s.item ? await fromUuid(s.item) : null; c.modo = s.modo; c.ajudantesPC = s.ajudantes ?? []; c.extras = s.extras ?? {}; return c; }
  enviarTeste() { return this.#enviarAoChat(); }
  async #pedir() {
    const z = this.resumoChat, ativos = this.etapas.filter(e => e.fabricar); if (!ativos.length) return ui.notifications.warn("Nenhuma etapa marcada."); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado.");
    const impedido = (this.itensLista ?? []).flatMap(i => i.r.impedimentos ?? []); if (impedido.length) return ui.notifications.warn(`Ainda não dá para tentar: ${[...new Set(impedido)].join("; ")}.`);
    await ChatMessage.create({ speaker: this.artesao.uuid ? ChatMessage.getSpeaker({ actor: fromUuidSync(this.artesao.uuid) }) : ChatMessage.getSpeaker(), whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
      content: `<div class="rdur-chat rdur-chat-forja"><h3><i class="fa-solid fa-fire-burner"></i> Pedido de forja: ${esc(this.titulo || "projeto")}</h3><p><b>${esc(this.artesao.nome || game.user.name)}</b> quer fabricar. ${z ? `Trabalho: <b>${dias(totalDias([z.diasFinais]), z.diasExatos)}</b>. Insumos: <b>${po(z.insumos)}</b> agora. Valor: ${po(z.valor)}.` : ""}</p><ul>${(this.itensLista ?? []).map(i => `<li>${esc(i.nome)}: CD ${i.r.cd}</li>`).join("")}</ul><div class="rdur-chat-botoes" data-rdur-pedido></div></div>`,
      flags: { [MOD]: { forjaPedido: { estado: this.estado(), uid: game.user.id } } } });
    ui.notifications.info("Pedido enviado ao Mestre. Quando ele liberar, o teste aparece no chat.");
  }

  static deAtor(ator) {
    return new CalculadoraForja({}, { artesao: artesaoDe(ator), etapas: [] });
  }

  #seletorResultado(chave) {
    const v = this.resultados[chave] ?? "";
    return `<label class="rdur-resultado-sel">Resultado do teste <select data-resultado="${chave}">
      <option value="" ${!v ? "selected" : ""}>— ainda não rolado —</option>
      ${Object.entries(RESULTADOS).map(([k, t]) => `<option value="${k}" ${v === k ? "selected" : ""}>${t}</option>`).join("")}
    </select></label>${this.artesao?.dupla && regras().compassoDupla !== false ? `<span class="rdp-de rdur-dupla-aviso"><i class="fa-solid fa-people-arrows"></i> Forja em Dupla: se o Aid do parceiro foi crítico, um sucesso vira sucesso crítico; se foi falha crítica, piore o resultado em um grau. As rolagens pelo chat já fazem isso sozinhas.</span>` : ""}`;
  }

  async _renderHTML() {
    const R = regras(), a = this.artesao;
    const optRank = [1, 2, 3, 4].map(r => `<option value="${r}" ${r === a.rank ? "selected" : ""}>${NOME_RANK[r]}</option>`).join("");
    const resultados = this.etapas.map((e, i) => ({ e, i, r: calcularEtapa(e, this.#artesaoDa(i), R, Number(this.extras[i]) || 0) }));
    const ativos = resultados.filter(o => o.e.fabricar);
    const junto = this.modo === "junto" && ativos.length > 1;
    const conj = junto ? calcularConjunto(ativos.map(o => o.e), this.#artesaoDa("junto"), R, Number(this.extras.junto) || 0) : null;

    // cartões das etapas (no modo junto, só os dados e o tempo da etapa, sem teste próprio)
    const cards = resultados.map(({ e, i, r }) => this.#cartao(e, i, junto && e.fabricar ? calcularEtapa(e, a, R, 0, { semBase: true }) : r, junto && e.fabricar)).join("");

    // lista final: marcar etapas, rolar, resultado, dias extras; totais
    let resumo = "", faixa = "";
    if (this.etapas.length) {
      const imp = !!a.impecavel;
      const base = junto ? [{ chave: "junto", nome: "Rolagem única", r: conj }] : ativos.map(o => ({ chave: o.i, nome: o.e.nome, r: o.r }));
      this.tentativas ??= {};
      const itens = [];
      for (const b of base) {
        itens.push(b);
        for (let k = 1; k <= (this.tentativas[b.chave] ?? 0); k++) itens.push({ chave: `${b.chave}~${k}`, nome: `↻ ${b.nome} — tentativa ${k + 1}`, r: b.r, retry: true, base: b.chave });
      }
      this.itensLista = itens;
      const somaExata = junto ? conj.bruto : ativos.reduce((s, o) => s + o.r.bruto, 0);
      let diasFinais = 0, diasExatos = 0, perdaMin = 0, perdaMax = 0, janelaTot = 0, extrasTot = 0, saldoTot = 0, todosRolados = true, algumCrit = false;
      const linhasTab = [], linhasChat = [];
      // abatimento geral: distribui os dias primeiro nas etapas que abatem mais ouro por dia
      const infoDe = (it) => {
        let e = this.resultados[it.chave];
        if (imp && e === "sucesso") e = "critico";
        const janela = !e ? it.r.janela : e === "critico" ? it.r.janelaCrit : e === "sucesso" ? it.r.janela : 0;
        return { janela, porDia: e === "critico" ? it.r.porDiaCrit : it.r.porDia };
      };
      let alocado = null;
      if (Number(this.extraGeral) > 0) {
        alocado = {};
        let resto = Number(this.extraGeral);
        for (const it of [...itens].sort((p, q) => infoDe(q).porDia - infoDe(p).porDia)) {
          const d = Math.min(resto, infoDe(it).janela);
          alocado[it.chave] = d; resto -= d;
        }
      }
      for (const it of itens) {
        let escolha = this.resultados[it.chave];
        if (imp && escolha === "sucesso") escolha = "critico";
        const res = aplicarResultado(it.r, escolha, { total: this.totais?.[it.chave] ?? null, R });
        const extra = alocado ? alocado[it.chave] ?? 0 : Number(this.extras[it.chave]) || 0;
        let janela;
        if (!res) { todosRolados = false; diasFinais += it.r.tMin; diasExatos += it.r.tMinExato; janela = it.r.janela; }
        else {
          diasExatos += escolha === "critico" ? it.r.tCritExato : escolha === "sucesso" ? it.r.tMinExato : res.dias;
          diasFinais += res.dias; perdaMin += res.perdaMin; perdaMax += res.perdaMax;
          janela = escolha === "critico" ? it.r.janelaCrit : escolha === "sucesso" ? it.r.janela : 0;
          const temChassi = junto ? ativos.some(o => o.e.chassi) : !!this.etapas[baseDaChave(it.chave)]?.chassi;
          if (escolha === "critico" && temChassi) algumCrit = true;
        }
        janelaTot += janela;
        const extraUsado = Math.min(extra, janela);
        extrasTot += extraUsado;
        const porDia = escolha === "critico" ? it.r.porDiaCrit : it.r.porDia;
        if (janela) saldoTot += Math.max(0, it.r.insumos - extraUsado * porDia);
        {
          const cls = escolha === "critico" ? "crit" : escolha === "sucesso" ? "suc" : escolha === "falha" ? "falha" : escolha === "falhaCritica" ? "fcrit" : "pend";
          const det = [];
          det.push(`<i class="fa-regular fa-clock"></i> ${res ? dias(res.dias) : `T<sub>mín</sub> ${dias(it.r.tMin, it.r.tMinExato)}`}`);
          if (res?.perdaMin) det.push(`<i class="fa-solid fa-coins"></i> perde ${res.perdaMin === res.perdaMax ? po(res.perdaMin) : `${po(res.perdaMin)} a ${po(res.perdaMax)}`}`);
          if (extraUsado) det.push(`<i class="fa-solid fa-hammer"></i> +${extraUsado} dia(s) de abatimento (−${po(extraUsado * porDia)})`);
          if (escolha === "critico") det.push(`★ bônus do crítico`);
          linhasChat.push(`<div class="rdur-cf-etapa rdur-cf-${cls}"><div class="rdur-cf-nome">${esc(it.nome)}</div>
            <div class="rdur-cf-res">${escolha ? `${RESULTADOS[escolha]}${imp && this.resultados[it.chave] === "sucesso" ? " (Impeccable)" : ""}` : "sem resultado"}</div>
            <div class="rdur-cf-det">${det.join("<br>")}</div></div>`);
        }
        const podeRolar = it.r.pode && this.artesao.uuid && !precisaPedir();
        linhasTab.push(`<tr>
          <td>${junto ? `<b>${esc(it.nome)}</b>` : `<label class="rdur-marca"><input type="checkbox" data-etapa="${it.chave}" data-campo="fabricar" checked> ${esc(it.nome)}</label>`}</td>
          <td class="c"><b>${it.r.cd}</b><br><span class="rdp-de">Aid ${it.r.cd + cdAidMod(R, a)}${this.aids[it.chave] != null ? ` → ${this.aids[it.chave] > 0 ? "+" : ""}${this.aids[it.chave]}` : ""}</span></td>
          <td class="c">${podeRolar ? `<button type="button" data-acao="rolar" data-chave="${it.chave}" data-tooltip="Rolar às cegas (só o Mestre vê)"><i class="fa-solid fa-eye-slash"></i></button>` : ""}</td>
          <td><select data-resultado="${it.chave}"><option value="">—</option>${Object.entries(RESULTADOS).map(([k, t]) => `<option value="${k}" ${this.resultados[it.chave] === k ? "selected" : ""}>${t}</option>`).join("")}</select>
            ${imp && this.resultados[it.chave] === "sucesso" ? `<br><span class="rdp-de">→ crítico (Impeccable)</span>` : ""}
            ${escolha === "falhaCritica" ? `<br><label class="rdp-de" data-tooltip="Total do teste: a perda sobe ${pctN(R.perdaPorPontoIns)} dos insumos por ponto abaixo de CD−10 (de ${pctN(R.perdaCritMinIns)} a ${pctN(R.perdaCritMaxIns)})">total <input type="number" data-total="${it.chave}" value="${this.totais?.[it.chave] ?? ""}" step="1"></label> ${res?.perdaMin != null ? `perde ${po(res.perdaMin)}` : ""}` : ""}
            ${escolha === "critico" ? this.#bonusCritico(it.chave, junto, ativos) : ""}
            ${(escolha === "falha" || escolha === "falhaCritica") && this.#ultimaTentativa(it) ? `<br><button type="button" class="rdur-mini" data-acao="retentar" data-base="${it.retry ? it.base : it.chave}" data-tooltip="Recomeçar esta etapa: os dias e a perda desta tentativa ficam; a nova tentativa entra embaixo"><i class="fa-solid fa-rotate-right"></i> Retentar</button>` : ""}
            ${it.retry && this.#ultimaTentativa(it) ? `<button type="button" class="rdur-mini" data-acao="tirar-tentativa" data-base="${it.base}" data-tooltip="Tirar esta tentativa"><i class="fa-solid fa-xmark"></i></button>` : ""}
            ${this.#avisoAid(it.chave)}</td>
          <td class="c">${res ? dias(res.dias) : dias(it.r.tMin, it.r.tMinExato)}</td>
          <td class="c">${janela ? `${po(porDia)}` : "—"}</td>
          <td class="c">${janela ? `<input type="number" data-extra="${it.chave}" value="${extra}" min="0" max="${janela}" step="1" ${alocado ? "disabled" : ""}> / ${janela}` : "—"}</td>
        </tr>`);
      }
      const desmarcadas = junto ? [] : this.etapas.map((e, i) => ({ e, i })).filter(o => !o.e.fabricar);
      for (const o of desmarcadas) linhasTab.push(`<tr class="rdur-desmarcada"><td colspan="7"><label class="rdur-marca"><input type="checkbox" data-etapa="${o.i}" data-campo="fabricar"> ${esc(o.e.nome)}</label> <span class="rdp-de">(fora do projeto)</span></td></tr>`);
      this.resumoChat = { linhas: linhasChat, diasFinais, diasExatos, perdaMin, perdaMax, janelaTot, extrasTot, saldoTot, todosRolados,
        valor: ativos.reduce((s, o) => s + o.r.valor, 0), insumos: ativos.reduce((s, o) => s + o.r.insumos, 0) };
      const perdaTxt = perdaMax ? (perdaMin === perdaMax ? po(perdaMin) : `${po(perdaMin)} a ${po(perdaMax)}`) : "";
      const valorTot = ativos.reduce((s, o) => s + o.r.valor, 0);
      const cds = [...new Set(base.map(b => b.r.cd))];
      if (ativos.length) faixa = `<div class="rdur-forja-faixa"><span><i class="fa-solid fa-bullseye"></i> CD <b>${cds.join(" / ")}</b></span><span><i class="fa-regular fa-clock"></i> <b>${dias(totalDias([diasFinais]), diasExatos)}</b></span><span><i class="fa-solid fa-coins"></i> <b>${po(ativos.reduce((s, o) => s + o.r.insumos, 0))}</b> para começar</span><span><i class="fa-solid fa-flag-checkered"></i> <b>${po(saldoTot || 0)}</b> no fim${janelaTot ? `, ou até ${dias(janelaTot)} a mais de trabalho` : ""}</span>${ativos.some(o => !o.e.formula) ? `<span class="rdp-aviso"><i class="fa-solid fa-scroll"></i> sem a fórmula: demora mais</span>` : ""}${base.some(b => !b.r.pode) ? `<span class="rdp-trava"><i class="fa-solid fa-ban"></i> ${esc([...new Set(base.flatMap(b => b.r.impedimentos ?? []))].join("; "))}</span>` : ""}</div>`;
      resumo = ativos.length || desmarcadas.length ? `<div class="rdur-forja-total">
        <strong><i class="fa-solid fa-list-check"></i> Etapas do projeto</strong>
        <table class="rdur-forja-lista"><thead><tr><th>Etapa</th><th>CD</th><th></th><th>Resultado</th><th>Trabalho</th><th>Abate por dia</th><th>Dias extras</th></tr></thead>
          <tbody>${linhasTab.join("")}</tbody></table>
        ${ativos.length ? `<div class="rdur-forja-somas">
          <div>T<sub>mín</sub> ${junto ? "(rolagem única)" : "somado"}: <b>${dias(totalDias([somaExata]), somaExata)}</b> · valor ${po(valorTot)} · insumos ${po(ativos.reduce((s, o) => s + o.r.insumos, 0))}</div>
          <div><i class="fa-solid fa-hammer"></i> ${todosRolados ? "Com os resultados" : "Até agora"}: <b>${dias(totalDias([diasFinais]), diasExatos)}</b> de trabalho${todosRolados ? "" : " <span class=\"rdp-de\">(sem resultado conta o T<sub>mín</sub>)</span>"}${perdaTxt ? ` · perda de <b>${perdaTxt}</b> em insumos` : ""}</div>
          ${janelaTot ? `<div><label data-tooltip="Distribui os dias extras primeiro nas etapas que abatem mais ouro por dia. Deixe 0 para preencher etapa por etapa."><i class="fa-solid fa-sort-amount-down"></i> Dias extras no geral <input type="number" data-extra-geral value="${Number(this.extraGeral) || 0}" min="0" max="${janelaTot}" step="1"> / ${janelaTot}</label></div>` : ""}
          ${janelaTot ? `<div><i class="fa-solid fa-coins"></i> Terminar <b>abatendo todos os 50%</b> com trabalho: <b>${dias(totalDias([diasFinais + janelaTot]), diasExatos + janelaTot)}</b> no total (${dias(janelaTot)} extras).</div>` : ""}
          ${extrasTot ? `<div><i class="fa-solid fa-scale-balanced"></i> Com os dias extras escolhidos: <b>${dias(totalDias([diasFinais + extrasTot]), diasExatos + extrasTot)}</b> · falta pagar <b>${po(saldoTot)}</b> em ouro ou Pedras.</div>` : ""}

        </div>` : ""}
        ${precisaPedir() ? `<div class="rdur-forja-chat"><button type="button" data-acao="pedir"><i class="fa-solid fa-hand"></i> Pedir ao Mestre para fabricar</button> <span class="rdp-de">o Mestre confere tudo isto e libera o teste no chat</span></div>` : `<div class="rdur-forja-chat"><button type="button" data-acao="chat-resultado" data-tooltip="Manda ao chat o fechamento: resultado de cada etapa, dias, perdas, abatimento e saldo"><i class="fa-solid fa-flag-checkered"></i> Enviar o resultado ao chat</button>
          <button type="button" data-acao="chat"><i class="fa-solid fa-comment-dots"></i> Enviar o teste ao chat</button>
          <span class="rdp-de">os jogadores clicam para rolar (artesão e ajudante); só o Mestre vê os resultados</span></div>`}
      </div>` : "";
    }

    return `<div class="rdur-forja-corpo">
      <div class="rdur-forja-artesao">
        <label><i class="fa-solid fa-user-gear"></i> <strong>Artesão</strong> <select data-pc="artesao"><option value="">— manual —</option>${CalculadoraForja.pcs().map(p => `<option value="${p.uuid}" ${p.uuid === a.uuid ? "selected" : ""}>${esc(p.name)}</option>`).join("")}${a.uuid && !CalculadoraForja.pcs().some(p => p.uuid === a.uuid) ? `<option value="${a.uuid}" selected>${esc(a.nome)}</option>` : ""}</select></label>
        ${Array.from({ length: this.vagas }, (_, k) => `<label><i class="fa-solid fa-handshake-angle"></i> <strong>${a.dupla ? "Parceiro" : `Ajudante ${this.vagas > 1 ? k + 1 : ""}`}</strong> <select data-pc="ajudante" data-vaga="${k}"><option value="">— escolher —</option>${CalculadoraForja.pcs().filter(p => p.uuid !== a.uuid).map(p => `<option value="${p.uuid}" ${p.uuid === this.ajudantesPC[k] ? "selected" : ""}>${esc(p.name)} (Artesanato +${p.skills?.crafting?.mod ?? 0})</option>`).join("")}</select></label>`).join("")}
        ${this.vagas ? "" : `<span class="rdp-de">Para escolher quem ajuda: informe ajudantes, marque Forja em Dupla ou "Aid avulso" abaixo.</span>`}
        <label>Nível <input type="number" data-artesao="nivel" value="${a.nivel}" min="1" max="20"></label>
        <label>Artesanato <select data-artesao="rank">${optRank}</select></label>
        ${a.criacaoMagica != null ? `<span class="rdp-de">${a.criacaoMagica ? "tem" : "não tem"} Criação Mágica</span>` : ""}
        ${a.totalFicha != null ? `<span class="rdp-de" data-tooltip="Bônus total de Artesanato da ficha. O extra é o que passa de nível + proficiência (Int, item, talentos, circunstância); cada ponto tira ${pctN(R.porPontoPericia)} do tempo (negativo atrasa o mesmo tanto), até ${pctN(R.limitePericia)}.">Artesanato na forja +${a.totalFicha}${a.fichaSemForja != null && a.fichaSemForja !== a.totalFicha ? ` (ficha +${a.fichaSemForja})` : ""} · extra ${a.extraFicha >= 0 ? "+" : ""}${a.extraFicha}</span>` : `<label data-tooltip="Sem personagem: digite o extra (o que passa de nível + proficiência)">Extra <input type="number" data-artesao-livre="extraFicha" value="${a.extraFicha ?? 0}" step="1"></label>`}
      </div>
      ${a.modsFicha?.length ? `<div class="rdur-forja-artesao rdur-forja-mods"><span class="rdp-de"><i class="fa-solid fa-list-check"></i> Bônus da ficha na forja (desmarque o que não vale para este item):</span>
        ${a.modsFicha.map(m => { const on = a.modsMarcados?.[m.slug] ?? m.ativo; return `<label data-tooltip="${esc(m.tipo)}${m.ativo ? "" : " — a condição não bateu sozinha; marque se valer"}"><input type="checkbox" data-mod-ficha="${esc(m.slug)}" ${on ? "checked" : ""}> ${esc(m.rotulo)} ${m.valor > 0 ? "+" : ""}${m.valor}</label>`; }).join("")}
      </div>` : ""}
      <div class="rdur-forja-artesao rdur-forja-bonus">
        <label data-tooltip="Aid de outro personagem (o ajudante rola antes, contra a CD do teste; o parceiro da Forja em Dupla, contra a CD ${R.aidCdDupla}). Regra da casa: na forja o Aid soma com Specialty Crafting. Conta no teste e no tempo (3% por ponto; −1 atrasa).">Aid <select data-artesao-livre="aid">${opcoesAid(regraAid(R, a.dupla)).map(([k, t]) => `<option value="${k}" ${String(a.aid ?? "") === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label data-tooltip="Ajudantes trabalhando junto o projeto inteiro (Communal/Cooperative Crafting ou decisão do Mestre): −${pctN(R.porAjudante)} do tempo cada, até −${pctN(R.limiteGrupo)}">Ajudantes <input type="number" data-artesao-livre="ajudantes" value="${a.dupla ? 0 : a.ajudantes ?? 0}" min="0" max="2" step="1" ${a.dupla ? "disabled" : ""}></label>
        ${!a.dupla && !(Number(a.ajudantes) > 0) ? `<label data-tooltip="Alguém ajuda só no teste, sem talento: rola o Aid (mesma CD do teste) e o resultado conta no teste e no tempo, mas não dá o desconto de grupo."><input type="checkbox" data-artesao-livre="aidAvulso" ${a.aidAvulso ? "checked" : ""}> Aid avulso</label>` : ""}
        <label data-tooltip="Talento da casa Forja em Dupla (Cooperative Crafting): o parceiro trabalha junto o projeto todo e conta como 2 ajudantes; o principal conta como 1 nível acima para alcance e tempo. O Aid do parceiro é mais forte.${R.compassoDupla !== false ? " Se for crítico, um sucesso vira sucesso crítico; falha crítica no Aid piora o resultado em um grau." : ""}"><input type="checkbox" data-artesao-livre="dupla" ${a.dupla ? "checked" : ""}> Forja em Dupla</label>
        ${a.temImpecavel ? `<label data-tooltip="Impeccable Crafting: um sucesso ao fabricar item da sua especialidade (Specialty Crafting) vira sucesso crítico. Marque se este item é da especialidade."><input type="checkbox" data-artesao-livre="impecavel" ${a.impecavel ? "checked" : ""}> Impeccable (especialidade)</label>` : ""}
        <label data-tooltip="Bônus que só vale na rolagem: Heroism, Guidance, bônus de momento">Bônus no teste <input type="number" data-artesao-livre="bonusTeste" value="${a.bonusTeste ?? 0}" step="1"></label>
        <label data-tooltip="Bônus que vale o projeto inteiro e não está na ficha (ex.: Specialty Crafting para esta especialidade, decisão do Mestre)">Bônus no tempo <input type="number" data-artesao-livre="bonusTempo" value="${a.bonusTempo ?? 0}" step="1"></label>
        <span class="rdp-de">pode tentar até ${R.ranksAcima} grau acima do seu e até o nível ${a.nivel + Number(R.alcanceNivel[String(a.rank)] ?? 0)}</span>
      </div>
      ${this.titulo ? `<h3>${esc(this.titulo)}</h3>` : ""}
      ${faixa}
      ${this.itemRef && melhoriasDeRunas(this.itemRef).length ? `<div class="rdur-forja-melhorar"><i class="fa-solid fa-wand-magic-sparkles"></i> <label>Melhorar runa <select data-melhorar-runa>${melhoriasDeRunas(this.itemRef).map(o => `<option value="${o.id}">${esc(o.nome)} (nv ${o.nivel}, ${po(o.valor)})</option>`).join("")}</select></label>
        <button type="button" data-acao="melhorar-runa" data-tooltip="Paga a diferença de preço; ${pctN(R.melhorarRuna)} do tempo; nível e CD da runa nova.">Montar a melhoria</button></div>` : ""}
      ${this.itemRef && grausAcima(this.itemRef).length ? `<div class="rdur-forja-melhorar"><i class="fa-solid fa-arrow-up-right-dots"></i> O item já existe? <label>Melhorar o grau para <select data-melhorar>${grausAcima(this.itemRef).map(x => `<option value="${x.id}">${esc(x.base)} ${NOME_GRAU[x.grau]}</option>`).join("")}</select></label>
        <button type="button" data-acao="melhorar" data-tooltip="Paga a diferença de preço e a matéria-prima do grau novo; ${pctN(R.melhorarGrau)} do tempo. As runas ficam no item.">Montar a melhoria</button></div>` : ""}
      <div class="rdur-forja-drop"><i class="fa-solid fa-hand-pointer"></i> <span>Arraste um item ou uma <b>fórmula</b> da aba Fabricação para cá: arma, armadura ou escudo (chassi + cada runa), ou qualquer outro item (consumíveis em lote de até 4). Uma runa solta em cima de uma arma ou armadura entra como mais uma etapa.</span>
        <button type="button" data-acao="manual"><i class="fa-solid fa-plus"></i> Etapa manual</button></div>
      ${ativos.length > 1 ? `<div class="rdur-forja-modo">
        <label><input type="radio" name="rdur-modo" value="separado" ${junto ? "" : "checked"}> Um teste por etapa (cada uma com a própria CD)</label>
        <label><input type="radio" name="rdur-modo" value="junto" ${junto ? "checked" : ""}> Rolagem única: um teste com a CD mais alta, tempo sem os +2 dias-base de cada etapa</label>
      </div>` : ""}
      ${cards || `<p class="rdp-de">Nenhuma etapa ainda.</p>`}
      ${junto ? this.#cartaoConjunto(conj) : ""}
      ${resumo}
    </div>`;
  }

  #ultimaTentativa(it) {
    const b = it.retry ? it.base : it.chave;
    const n = this.tentativas?.[b] ?? 0;
    return it.retry ? it.chave === `${b}~${n}` : n === 0;
  }

  /** Aviso quando algum Aid saiu falha crítica. */
  #avisoAid(chave) {
    const brutos = Object.values(this.aidsBrutos?.[chave] ?? {}).map(Number);
    if (!brutos.includes(-1)) return "";
    return `<br><span class="rdp-aviso"><i class="fa-solid fa-triangle-exclamation"></i> Aid com falha crítica: −1 no teste${this.artesao.dupla && regras().compassoDupla !== false ? "; na Forja em Dupla o resultado do artesão cai um grau" : ""}.</span>`;
  }

  /** O que o crítico dá, conforme a etapa (chassi, runa, consumível). */
  #bonusCritico(chave, junto, ativos) {
    const etapas = junto ? ativos.map(o => o.e) : [this.etapas[baseDaChave(chave)]].filter(Boolean);
    const partes = [];
    for (const e of etapas) {
      if (e.chassi) partes.push(`<b>Encaixe Sublime</b> (CD −2 em Reparar e Bem cuidado)`);
      else if (e.propriedade) partes.push(`<b>Inscrição Perfeita</b> em ${esc(e.nome.replace(/^Runa: /, ""))} (funciona com o item Quebrado)`);
      else if (e.fundamental) partes.push(`<b>Runa Assentada</b> (${esc(e.nome.replace(/^Runa (de )?/, ""))}: transferir sem custo e sem teste)`);
      else if (e.consumivel) partes.push(`<b>Lote Generoso</b>: +1 ${e.porUnidades > 1 ? `pacote (${e.porUnidades} un.)` : "unidade"} de graça`);
    }
    if (!partes.length) return "";
    const aplicavel = this.itemRef && game.user.isGM && etapas.some(e => e.chassi || e.propriedade || e.fundamental);
    return `<br><span class="rdp-de"><i class="fa-solid fa-star"></i> ${partes.join(" · ")}</span>
      ${aplicavel ? `<button type="button" data-acao="aplicar-critico" data-chave="${chave}" data-tooltip="Marcar no item"><i class="fa-solid fa-stamp"></i></button>` : ""}`;
  }

  #linhasTeste(r, chave, rotuloCd = "") {
    return `
        <tr><th>CD do teste</th><td><b>${r.cd}</b> <span class="rdp-de">— CD do nível ${r.nivel} (${r.cdNivel})${r.cdRar ? ` +${r.cdRar} pela raridade` : ""}${rotuloCd}. Tentar acima do alcance já fica difícil pela diferença de nível.</span></td></tr>
        <tr><th>CD do Aid</th><td><b>${r.cd + cdAidMod(regras(), this.artesao)}</b> <span class="rdp-de">— ${this.artesao.dupla ? "parceiro da Forja em Dupla: CD do teste −5" : "ajudante: a mesma CD do teste"} (editável em Regras de forja).</span></td></tr>
        <tr><th>Insumos (50%)</th><td><b>${po(r.insumos)}</b> antes de começar${r.metal != null ? `<span class="rdp-de">${r.mp ? `${po(r.metal)} em matéria-prima: ${fmtN(r.mp.volume)} Volume de ${r.mp.nome} ${r.mp.grauAdj} de ${esc(r.mp.material)} = ${[r.mp.inteiros ? `${r.mp.inteiros} × Volume 1` : "", r.mp.pedacos ? `${r.mp.pedacos} ${r.mp.nomePedaco}(s) de L` : ""].filter(Boolean).join(" + ")} (${po(r.mp.porVolume)} por Volume)` : po(r.metal)} + ${po(r.reagentes)} em reagentes ou Pedras Mágicas</span>` : ""}</td></tr>
        <tr><th>Os outros 50%</th><td>pagar ${po(r.insumos)} ao fim do T<sub>mín</sub>, ou abater com até ${dias(r.janela)} extras (${po(r.porDia)} por dia)</td></tr>
        <tr class="rdur-crit"><th>Sucesso crítico</th><td>T<sub>mín</sub> ${dias(r.tCrit, r.tCritExato)} (abatimento até ${dias(r.janelaCrit)}, ${po(r.porDiaCrit)}/dia). Encaixe Sublime: CD −2 em manutenção e reparo.</td></tr>
        <tr><th>Falha</th><td>aparece no dia ${r.falhaEm}: ${r.perdaFalha ? `perde ${po(r.perdaFalha)} dos insumos; o resto volta` : "perde só o tempo; os insumos voltam"}.</td></tr>
        <tr class="rdur-falha"><th>Falha crítica</th><td>acidente no dia ${r.falhaEm}: perde de ${po(r.perdaCritMin)} a ${po(r.perdaCritMax)} dos insumos (pela margem do teste).</td></tr>`;
  }

  #avisos(r) {
    return `${r.pode ? "" : `<br><span class="rdp-trava"><i class="fa-solid fa-ban"></i> Não pode tentar: ${r.impedimentos.map(esc).join("; ")}.</span>`}
      ${r.avisos?.length ? `<br><span class="rdp-aviso"><i class="fa-solid fa-triangle-exclamation"></i> ${r.avisos.map(esc).join("; ")}.</span>` : ""}`;
  }

  #botaoRolar(chave, r, nome) {
    const rolar = r.pode && this.artesao.uuid && !precisaPedir()
      ? `<button type="button" data-acao="rolar" data-chave="${chave}"><i class="fa-solid fa-eye-slash"></i> Rolar o teste (às cegas, CD ${r.cd})</button>` : "";
    return `<div class="rdur-etapa-botoes">${this.#seletorResultado(chave)}${rolar}</div>`;
  }

  #cartao(e, i, r, noConjunto) {
    const campoNum = (c, v, attrs = "") => e.manual ? `<input type="number" data-etapa="${i}" data-campo="${c}" value="${v}" ${attrs}>` : `<b>${v}</b>`;
    const sel = (c, v, op) => e.manual ? `<select data-etapa="${i}" data-campo="${c}">${Object.entries(op).map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${t}</option>`).join("")}</select>` : `<b>${op[v] ?? v}</b>`;
    const base = r.semBase ? `${r.dBase} (nível ${r.nivel}, sem os +2)` : `${r.dBase} dias-base (nível ${r.nivel} + 2)`;
    const explic = `${base} ${x(r.mNivel)} nível${r.delta < 0 ? ` (${-r.delta} abaixo)` : r.delta > 0 ? ` (${r.delta} acima)` : ""}
      ${x(r.mRank)} grau${r.difRank ? ` (${r.difRank > 0 ? "+" : ""}${r.difRank})` : ""} ${x(r.mVol)} volume ${x(r.mRar)} raridade ${x(r.mForm)} fórmula
      ${r.mPericia !== 1 ? `${x(r.mPericia)} perícia (extra ${r.extraTempo >= 0 ? "+" : ""}${r.extraTempo})` : ""} ${r.mGrupo !== 1 ? `${x(r.mGrupo)} grupo (${r.ajudantes} ajudante${r.ajudantes > 1 ? "s" : ""})` : ""} ${r.mObra !== 1 ? `${x(r.mObra)} melhoria` : ""} = ${dias(r.tMin, r.tMinExato)} (mínimo 1 dia; o arredondamento é feito no total)`;
    return `<section class="rdur-etapa ${e.fabricar ? "" : "rdur-desmarcada"} ${r.pode ? "" : "rdur-impedida"}">
      <header>
        <label class="rdur-marca"><input type="checkbox" data-etapa="${i}" data-campo="fabricar" ${e.fabricar ? "checked" : ""}> ${e.manual ? `<input type="text" data-etapa="${i}" data-campo="nome" value="${esc(e.nome)}">` : esc(e.nome)}</label>
        ${e.manual ? `<button type="button" data-acao="remover" data-etapa="${i}" data-tooltip="Remover"><i class="fa-solid fa-trash"></i></button>` : ""}
      </header>
      <div class="rdur-etapa-dados">
        <span>Nível ${campoNum("nivel", e.nivel, 'min="0" max="25"')}</span>
        <span>Valor ${campoNum("valor", e.valor, 'min="0" step="1"')} po</span>
        <span>Raridade ${sel("raridade", e.raridade, NOME_RAR)}</span>
        <span>Volume ${sel("volume", e.volume, { 0.1: "L", 0: "N", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 8: "8" })}</span>
        ${e.consumivel ? `<span data-tooltip="Consumíveis iguais podem ser feitos em lote de até 4 no mesmo tempo; o valor (e os insumos) multiplicam">Lote <select data-etapa="${i}" data-campo="lote">${[1, 2, 3, 4].map(n => `<option value="${n}" ${Number(e.lote) === n ? "selected" : ""}>${n}${e.porUnidades > 1 ? ` (${n * e.porUnidades} un.)` : ""}</option>`).join("")}</select> · valor do lote <b>${r.valor} po</b></span>` : ""}
        ${e.manual ? `<span>${sel("magico", e.magico ? "1" : "0", { 0: "Mundano", 1: "Mágico" })}</span>
          <span>Material ${sel("grau", e.grau ?? "", { "": "comum", baixo: "Baixo", padrao: "Padrão", alto: "Alto" })}</span>` : ""}
        <label class="rdur-marca"><input type="checkbox" data-etapa="${i}" data-campo="formula" ${e.formula ? "checked" : ""}> tem a fórmula</label>
      </div>
      <table class="rdur-forja-res">
        ${e.melhoria ? `<tr class="rdur-melhoria"><th>Melhoria</th><td><b>${esc(e.melhoria.de)}</b> (${po(e.melhoria.precoDe)}${e.melhoria.nivelDe != null ? `, nv ${e.melhoria.nivelDe}` : ""}) → <b>${esc(e.melhoria.para)}</b> (${po(e.melhoria.precoPara)}, nv ${e.nivel})
          <br><span class="rdp-de">paga só a diferença: ${po(e.melhoria.precoPara)} − ${po(e.melhoria.precoDe)} = <b>${po(e.valor)}</b> · nível, CD e grau exigido do novo · ${pctN(e.fatorTempo ?? 1)} do tempo${e.mp ? ` · matéria-prima do grau novo` : ""}</span></td></tr>` : ""}
        <tr><th>Grau exigido</th><td><b>${NOME_RANK[r.exigido]}</b> <span class="rdp-de">(${esc(r.motivoRank)})</span>${this.#avisos(r)}</td></tr>
        <tr><th>Tempo${noConjunto ? " (parte)" : " mínimo"}</th><td><b>${dias(r.tMin, r.tMinExato)}</b><span class="rdp-de">${explic}</span></td></tr>
        ${noConjunto ? `<tr><th>CD</th><td>${r.cd} <span class="rdp-de">(no modo rolagem única vale a CD mais alta do conjunto)</span></td></tr>` : this.#linhasTeste(r, i)}
      </table>
    </section>`;
  }

  #cartaoConjunto(c) {
    return `<section class="rdur-etapa rdur-conjunto ${c.pode ? "" : "rdur-impedida"}">
      <header><i class="fa-solid fa-layer-group"></i> Rolagem única — ${c.partes.length} etapas num teste só</header>
      <table class="rdur-forja-res">
        <tr><th>Grau exigido</th><td><b>${NOME_RANK[c.exigido]}</b> <span class="rdp-de">(o mais alto das etapas)</span>${this.#avisos(c)}</td></tr>
        <tr><th>Tempo mínimo</th><td><b>${dias(c.tMin, c.tMinExato)}</b><span class="rdp-de">soma das etapas sem os +2 dias-base de cada uma (mínimo 1 dia)</span></td></tr>
        ${this.#linhasTeste(c, "junto", `, vinda de "${esc(c.origemCd)}" (a mais alta do conjunto)`)}
      </table>
    </section>`;
  }

  _replaceHTML(resultado, conteudo) {
    conteudo.innerHTML = resultado;
    const redesenhar = () => this.render();
    conteudo.querySelectorAll("[data-artesao-livre]").forEach(el => el.addEventListener("change", () => {
      const c = el.dataset.artesaoLivre;
      this.artesao[c] = c === "aid" ? el.value : (c === "dupla" || c === "impecavel" || c === "aidAvulso") ? el.checked : Math.round(Number(el.value) || 0);
      if (c === "ajudantes") this.artesao[c] = Math.max(0, Math.min(2, this.artesao[c]));
      if (c === "dupla") this.artesao.aid = converterAid(this.artesao.aid, el.checked, regras().aidExtraDupla);
      if (c === "dupla" && this.artesao.dupla) this.artesao.ajudantes = 0;   // a dupla já ocupa o limite de −30%
      redesenhar();
    }));
    conteudo.querySelector("[data-extra-geral]")?.addEventListener("change", (ev) => {
      this.extraGeral = Math.max(0, Number(ev.target.value) || 0); redesenhar();
    });
    conteudo.querySelectorAll("[data-acao='retentar'], [data-acao='tirar-tentativa']").forEach(b => b.addEventListener("click", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const k = b.dataset.base;
      this.tentativas ??= {};
      this.tentativas[k] = Math.max(0, (this.tentativas[k] ?? 0) + (b.dataset.acao === "retentar" ? 1 : -1));
      redesenhar();
    }));
    conteudo.querySelectorAll("[data-mod-ficha]").forEach(el => el.addEventListener("change", () => {
      this.artesao.modsMarcados ??= {};
      this.artesao.modsMarcados[el.dataset.modFicha] = el.checked;
      const ator = this.artesao.uuid ? fromUuidSync(this.artesao.uuid) : null;
      const t = bonusDeForja(ator, this.itemRef ?? null, this.artesao.modsMarcados);
      if (t != null) { const base = this.artesao.rank > 0 ? this.artesao.nivel + 2 * this.artesao.rank : 0; Object.assign(this.artesao, { totalFicha: t, extraFicha: t - base }); }
      redesenhar();
    }));
    conteudo.querySelectorAll("[data-total]").forEach(el => el.addEventListener("change", () => {
      this.totais ??= {};
      this.totais[el.dataset.total] = el.value === "" ? null : Number(el.value);
      redesenhar();
    }));
    conteudo.querySelectorAll("[data-pc]").forEach(el => el.addEventListener("change", () => {
      const uuid = el.value || null;
      if (el.dataset.pc === "ajudante") { this.ajudantesPC[Number(el.dataset.vaga)] = uuid; return redesenhar(); }
      const ator = uuid ? fromUuidSync(uuid) : null;
      const manter = { bonusTeste: this.artesao.bonusTeste, bonusTempo: this.artesao.bonusTempo, aid: this.artesao.aid, ajudantes: this.artesao.ajudantes, dupla: this.artesao.dupla };
      this.artesao = { ...artesaoDe(ator, this.itemRef ?? null), ...manter };
      this.ajudantesPC = this.ajudantesPC.map(u => (u === uuid ? null : u));
      redesenhar();
    }));
    conteudo.querySelector("[data-acao='melhorar-runa']")?.addEventListener("click", () => {
      const id = conteudo.querySelector("[data-melhorar-runa]")?.value;
      const o = melhoriasDeRunas(this.itemRef).find(x => x.id === id);
      if (!o) return;
      this.etapas = [{ nome: `Melhorar runa: ${o.nome}`, nivel: o.nivel, valor: o.valor, raridade: o.raridade, volume: 0.1, magico: true, grau: null,
        precioso: false, formula: true, fabricar: true, fundamental: o.fundamental, propriedade: o.propriedade, melhoria: o.melhoria,
        fatorTempo: Number(regras().melhorarRuna) || 0.5 }];
      this.titulo = `${this.itemRef.name} (melhoria de runa)`;
      this.extras = {}; this.resultados = {};
      redesenhar();
    });
    conteudo.querySelector("[data-acao='melhorar']")?.addEventListener("click", () => {
      const id = conteudo.querySelector("[data-melhorar]")?.value;
      const novo = tabela().find(x => x.id === id);
      if (!this.itemRef || !novo) return;
      this.etapas = [etapaMelhoria(this.itemRef, novo)];
      this.titulo = `${this.itemRef.name} (melhoria de grau)`;
      this.extras = {}; this.resultados = {};
      redesenhar();
    });
    conteudo.querySelectorAll("[data-artesao]").forEach(el => el.addEventListener("change", () => {
      this.artesao[el.dataset.artesao] = Math.max(1, Number(el.value) || 1); redesenhar();
    }));
    conteudo.querySelectorAll("[data-extra]").forEach(el => el.addEventListener("change", () => {
      this.extras[el.dataset.extra] = Math.max(0, Number(el.value) || 0); redesenhar();
    }));
    conteudo.querySelectorAll("[data-resultado]").forEach(el => el.addEventListener("change", () => {
      this.resultados[el.dataset.resultado] = el.value || undefined; redesenhar();
    }));
    conteudo.querySelectorAll('input[name="rdur-modo"]').forEach(el => el.addEventListener("change", () => {
      this.modo = el.value; redesenhar();
    }));
    conteudo.querySelectorAll("[data-etapa][data-campo]").forEach(el => el.addEventListener("change", () => {
      const e = this.etapas[Number(el.dataset.etapa)], c = el.dataset.campo;
      if (el.type === "checkbox") e[c] = el.checked;
      else if (c === "nome" || c === "raridade") e[c] = el.value;
      else if (c === "magico") e.magico = el.value === "1";
      else if (c === "grau") { e.grau = el.value || null; e.precioso = !!el.value; }
      else e[c] = Math.max(0, Number(el.value) || 0);
      redesenhar();
    }));
    conteudo.querySelectorAll("[data-acao]").forEach(b => b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (b.dataset.acao === "manual") { this.etapas.push(etapaManual()); redesenhar(); }
      else if (b.dataset.acao === "remover") { this.etapas.splice(Number(b.dataset.etapa), 1); redesenhar(); }
      else if (b.dataset.acao === "rolar") await this.#rolar(b.dataset.chave);
      else if (b.dataset.acao === "aplicar-critico" && this.itemRef) {
        const ch = b.dataset.chave;
        const etapas = baseDaChave(ch) === "junto" ? this.etapas.filter(e => e.fabricar) : [this.etapas[baseDaChave(ch)]];
        const it = this.itemRef, feito = [];
        for (const e of etapas) {
          if (e.chassi) { await it.setFlag(MOD, "sublime", true); feito.push("Encaixe Sublime"); }
          if (e.propriedade) { const l = new Set(it.getFlag(MOD, "runasPerfeitas") ?? []); l.add(e.propriedade); await it.setFlag(MOD, "runasPerfeitas", [...l]); feito.push(`Inscrição Perfeita (${e.propriedade})`); }
          if (e.fundamental) { const l = new Set(it.getFlag(MOD, "runasAssentadas") ?? []); l.add(e.fundamental); await it.setFlag(MOD, "runasAssentadas", [...l]); feito.push("Runa Assentada"); }
        }
        if (feito.length) ui.notifications.info(`${it.name}: ${feito.join(", ")}.`);
      }
      else if (b.dataset.acao === "pedir") await this.#pedir();
      else if (b.dataset.acao === "chat") await this.#enviarAoChat();
      else if (b.dataset.acao === "chat-resultado") await this.#enviarResultado();
    }));
    // arrastar item para montar as etapas
    const alvo = conteudo.querySelector(".rdur-forja-corpo");
    alvo.addEventListener("dragover", (ev) => ev.preventDefault());
    alvo.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      let dados;
      try { dados = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      const uuid = uuidDoArraste(dados); if (!uuid) return;
      const item = await fromUuid(uuid);
      const fisico = item && (typeof item.isOfType === "function" ? item.isOfType("physical") : !!item.system?.price);
      if (!fisico) return ui.notifications.warn("Arraste um item físico (arma, armadura, escudo, consumível, equipamento…).");
      const quem = this.artesao.uuid ? fromUuidSync(this.artesao.uuid) : dados.actorUUID ? fromUuidSync(dados.actorUUID) : dados.actorId ? game.actors.get(dados.actorId) : item.actor;
      if (ehRuna(item) && this.etapas.some(e => e.chassi)) { const [e] = etapasDoItem(item); this.etapas.push({ ...e, nome: `Runa: ${item.name}`, volume: 0.1, magico: true, formula: temFormula(quem, item) }); return redesenhar(); }
      this.#montar(item, quem);
      if (!this.artesao.uuid && quem?.type === "character") this.artesao = artesaoDe(quem, item);
      else if (!this.artesao.uuid && item.actor?.type === "character") this.artesao = artesaoDe(item.actor, item);
      else if (this.artesao.uuid) {
        const ator = fromUuidSync(this.artesao.uuid);
        const t = bonusDeForja(ator, item);
        if (t != null) { const base = this.artesao.rank > 0 ? this.artesao.nivel + 2 * this.artesao.rank : 0; Object.assign(this.artesao, { totalFicha: t, extraFicha: t - base, modsFicha: bonusDaFicha(ator, item), modsMarcados: {} }); }
      }
      redesenhar();
    });
  }

  /** Fechamento no chat: resultados, dias, perdas e saldo. */
  async #enviarResultado() {
    const z = this.resumoChat;
    if (!z?.linhas?.length) return ui.notifications.warn("Nada para fechar ainda.");
    const a = this.artesao;
    const perda = z.perdaMax ? (z.perdaMin === z.perdaMax ? po(z.perdaMin) : `${po(z.perdaMin)} a ${po(z.perdaMax)}`) : po(0);
    const linha = (rot, val) => `<div class="rdur-cf-l"><span>${rot}</span><b>${val}</b></div>`;
    let pagar = "";
    if (z.janelaTot) {
      const tot = z.diasFinais + z.extrasTot, exato = z.diasExatos + z.extrasTot;
      pagar = `<div class="rdur-cf-bloco rdur-cf-pagar"><div class="rdur-cf-tit"><i class="fa-solid fa-scale-balanced"></i> Restante (50%)</div>
        ${z.extrasTot ? linha(`Dias de abatimento`, `${z.extrasTot}`) : ""}
        ${linha("Falta pagar", `${po(z.saldoTot)}`)}
        ${z.extrasTot ? linha("Prazo total", dias(totalDias([tot]), exato)) : ""}
        ${z.saldoTot > 0 ? `<div class="rdur-cf-nota">em ouro ou Pedras, ou com mais ${dias(z.janelaTot - z.extrasTot)} de trabalho (até ${dias(totalDias([z.diasFinais + z.janelaTot]), z.diasExatos + z.janelaTot)} no total).</div>` : `<div class="rdur-cf-nota">quitado só com trabalho.</div>`}
      </div>`;
    }
    await ChatMessage.create({
      speaker: a.uuid ? ChatMessage.getSpeaker({ actor: fromUuidSync(a.uuid) }) : ChatMessage.getSpeaker(),
      content: `<div class="rdur-chat rdur-chat-forja rdur-cf"><h3><i class="fa-solid fa-flag-checkered"></i> Forja concluída</h3>
        <div class="rdur-cf-item">${esc(this.titulo || "projeto")}</div>
        <div class="rdur-cf-bloco">
          ${linha("Artesão", esc(a.nome || "—"))}
          ${linha("Valor", po(z.valor))}
          ${linha("Insumos pagos (50%)", po(z.insumos))}
        </div>
        <div class="rdur-cf-tit"><i class="fa-solid fa-list-check"></i> Etapas</div>
        ${z.linhas.join("")}
        <div class="rdur-cf-bloco">
          ${linha("Trabalho", dias(totalDias([z.diasFinais]), z.diasExatos))}
          ${linha("Perda", perda)}
          ${z.todosRolados ? "" : `<div class="rdur-cf-nota">Etapas sem resultado contam o T<sub>mín</sub>.</div>`}
        </div>
        ${pagar}
      </div>`
    });
  }

  /** Cartão no chat: os jogadores rolam o teste (artesão) e o Aid (ajudante), às cegas. */
  async #enviarAoChat() {
    const R = regras(), a = this.artesao;
    const ativos = this.etapas.map((e, i) => ({ e, i })).filter(o => o.e.fabricar);
    if (!ativos.length) return ui.notifications.warn("Nenhuma etapa marcada.");
    const junto = this.modo === "junto" && ativos.length > 1;
    const testes = (this.itensLista ?? []).filter(it => !this.resultados[it.chave]).map(it => ({ chave: it.chave, nome: it.chave === "junto" ? `${this.titulo || "Projeto"} (rolagem única)` : it.nome, cd: it.r.cd }));
    if (!testes.length) return ui.notifications.warn("Todas as etapas já têm resultado. Use Retentar para uma nova tentativa.");
    for (const t of testes) t.cdAid = t.cd + cdAidMod(R, a);
    const id = foundry.utils.randomID().toLowerCase();
    this.cartaoId = id;
    const ajud = Array.from({ length: this.vagas }, (_, k) => {
      const at = this.ajudantesPC[k] ? fromUuidSync(this.ajudantesPC[k]) : null;
      return { uuid: at?.uuid ?? null, nome: at?.name ?? (a.dupla ? "parceiro" : `ajudante ${k + 1}`) };
    });
    const linhas = testes.map((t, i) => `<li><b>${esc(t.nome)}</b> — CD ${t.cd} · Aid CD ${t.cdAid}
      <div class="rdur-chat-botoes">
        <button type="button" data-rdur-forja="principal" data-i="${i}"><i class="fa-solid fa-hammer"></i> Rolar (artesão)</button>
        ${ajud.map((h, k) => `<button type="button" data-rdur-forja="aid" data-i="${i}" data-vaga="${k}"><i class="fa-solid fa-handshake-angle"></i> Aid: ${esc(h.nome)}</button>`).join("")}
      </div></li>`).join("");
    await ChatMessage.create({
      speaker: a.uuid ? ChatMessage.getSpeaker({ actor: fromUuidSync(a.uuid) }) : ChatMessage.getSpeaker(),
      content: `<div class="rdur-chat rdur-chat-forja"><h3><i class="fa-solid fa-fire-burner"></i> Forja: ${esc(this.titulo || "projeto")}</h3>
        <p>Artesão: <b>${esc(a.nome || "—")}</b>${ajud.length ? ` · ${a.dupla ? "Parceiro" : "Ajudantes"}: <b>${ajud.map(h => esc(h.nome)).join(", ")}</b>` : ""}. ${a.dupla ? `<b>Forja em Dupla</b>${R.compassoDupla !== false ? " (Aid crítico leva o sucesso a crítico)" : ""}. ` : ""}Primeiro o ajudante rola o <b>Aid</b>, depois o artesão rola o teste. As rolagens são <b>às cegas</b>: só o Mestre vê o resultado.</p>
        <ol>${linhas}</ol></div>`,
      flags: { [MOD]: { forja: { id, artesao: a.uuid, nome: a.nome, ajudantes: ajud,
        dupla: !!a.dupla, bonusTeste: Number(a.bonusTeste) || 0, testes, aids: {} } } }
    });
  }

  async #rolar(chave) {
    const ator = this.artesao.uuid ? await fromUuid(this.artesao.uuid) : null;
    const pericia = ator?.skills?.crafting;
    if (!pericia) return ui.notifications.warn("Este personagem não tem Artesanato.");
    const R = regras();
    let nome, r;
    if (baseDaChave(chave) === "junto") {
      r = calcularConjunto(this.etapas.filter(e => e.fabricar), this.artesao, R);
      nome = `${this.titulo || "Conjunto"} (rolagem única)`;
    } else {
      const e = this.etapas[baseDaChave(chave)];
      r = calcularEtapa(e, this.artesao, R);
      nome = e.nome;
    }
    const ok = await DialogV2.confirm({
      window: { title: "Teste de abertura da forja" },
      content: `<p><strong>${esc(nome)}</strong> — Artesanato contra CD ${r.cd}.</p><p>O teste é <strong>às cegas</strong>: só o Mestre vê o resultado. Depois o Mestre informa o resultado aqui na calculadora para fechar o tempo e as perdas.</p>`
    });
    if (!ok) return;
    const Mod = game.pf2e?.Modifier;
    const mods = [];
    const aid = Number(this.artesao.aid);
    if (Mod && this.artesao.aid !== "" && aid) mods.push(new Mod({ slug: "rdur-aid", label: "Aid (soma com Specialty Crafting — regra da casa)", modifier: aid, type: "untyped" }));
    if (Mod && Number(this.artesao.bonusTeste)) mods.push(new Mod({ slug: "rdur-bonus-teste", label: "Bônus da forja (manual)", modifier: Number(this.artesao.bonusTeste), type: "untyped" }));
    await pericia.roll({
      dc: { value: r.cd },
      modifiers: mods,
      label: `Forja (abertura): ${nome}`,
      extraRollOptions: ["action:craft", "rdur:forja"],
      messageMode: game.user.isGM ? "gm" : "blind"
    });
  }
}

// ---- Janela de regras ---------------------------------------------------------------------

const CAMPOS_REGRAS = [
  ["diasBase", "Dias somados ao nível do item (e mínimo de dias-base)"],
  ["horasDia", "Horas de trabalho por dia (para mostrar o tempo exato em horas)"],
  ["porNivelAcima", "Redução por nível do artesão acima do item"],
  ["porNivelAbaixo", "Aumento por nível do artesão abaixo do item"],
  ["mRank.-1", "M_Rank: 1 grau abaixo do exigido"], ["mRank.0", "M_Rank: no grau exigido"],
  ["mRank.1", "M_Rank: 1 acima"], ["mRank.2", "M_Rank: 2 acima"], ["mRank.3", "M_Rank: 3 acima"],
  ["mVolume.N", "Volume N (desprezível)"], ["mVolume.L", "Volume L"], ["mVolume.1", "Volume 1"], ["mVolume.2", "Volume 2"], ["mVolume.3", "Volume 3"], ["mVolume.4", "Volume 4"],
  ["mVolume.porVolume5", "Volume 5+: 1 + Volume × este valor"],
  ["mRaridade.common", "Raridade: comum"], ["mRaridade.uncommon", "Raridade: incomum"], ["mRaridade.rare", "Raridade: raro"], ["mRaridade.unique", "Raridade: único"],
  ["mSemFormula.common", "Sem fórmula: comum"], ["mSemFormula.uncommon", "Sem fórmula: incomum"], ["mSemFormula.rare", "Sem fórmula: raro"], ["mSemFormula.unique", "Sem fórmula: único"],
  ["ranksAcima", "Quantos graus acima do seu dá para tentar"],
  ["porPontoPericia", "Tempo: redução por ponto de bônus extra de Artesanato (0,03 = 3%)"], ["limitePericia", "Tempo: redução máxima pelo bônus extra"],
  ["porAjudante", "Tempo: redução por ajudante trabalhando junto"], ["limiteGrupo", "Tempo: redução máxima pelo grupo"],
  ["melhorarGrau", "Melhorar o grau do material: fração do tempo"],
  ["melhorarRuna", "Melhorar uma runa fundamental (+1 → +2…): fração do tempo"],
  ["aidCd", "CD do Aid de ajudante comum: CD do teste + (padrão 0)"],
  ["aidCdDupla", "CD do Aid do parceiro na Forja em Dupla: CD do teste + (padrão −5)"],
  ["aidExtraDupla", "Aid do parceiro na Forja em Dupla: quanto soma no sucesso e no crítico (padrão +1)"],
  ["compassoDupla", "Forja em Dupla: usar “No mesmo compasso” (Aid crítico leva o sucesso a crítico; Aid com falha crítica piora um grau)"],
  ["perdaPorPontoIns", "Falha crítica: perda a mais por ponto abaixo de (CD − 10), em fração dos insumos"],
  ["rankPorGrau.baixo", "Grau mínimo pelo material baixo (1 treinado … 4 lendário)"], ["rankPorGrau.padrao", "Grau mínimo pelo material padrão"], ["rankPorGrau.alto", "Grau mínimo pelo material alto"],
  ["cdRaridade.uncommon", "CD: + se incomum"], ["cdRaridade.rare", "CD: + se raro"], ["cdRaridade.unique", "CD: + se único"],
  ["alcanceNivel.1", "Alcance de nível: treinado (+)"], ["alcanceNivel.2", "Alcance de nível: especialista (+)"],
  ["alcanceNivel.3", "Alcance de nível: mestre (+)"], ["alcanceNivel.4", "Alcance de nível: lendário (+)"],
  ["critReducao", "Sucesso crítico: redução do T_mín"], ["janela", "Janela de abatimento (× T_mín)"],
  ["falhaEm", "Falha aparece em (× T_mín)"], ["falhaMinDias", "…mas não antes do dia"],
  ["perdaFalhaIns", "Perda na falha (fração dos insumos; 0 = só o tempo)"], ["perdaCritMinIns", "Perda mínima na falha crítica (fração dos insumos)"], ["perdaCritMaxIns", "Perda máxima na falha crítica (fração dos insumos)"]
];

export class JanelaRegrasForja extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "rdur-regras-forja",
    classes: ["rotr-cartao", "rdur-janela", "rdur-forja"],
    window: { title: "Regras de forja", icon: "fa-solid fa-sliders", resizable: true },
    position: { width: 520, height: 680 }
  };

  async _renderHTML() {
    const R = regras(), P = REGRAS_PADRAO, g = foundry.utils.getProperty;
    const linhas = CAMPOS_REGRAS.map(([k, rot]) => {
      const v = g(R, k), p = g(P, k);
      if (typeof p === "boolean") return `<tr><th>${esc(rot)}</th><td><input type="checkbox" data-regra="${k}" ${v !== false ? "checked" : ""}></td><td class="rdp-de">${v !== p ? `padrão ${p ? "ligado" : "desligado"}` : ""}</td></tr>`;
      return `<tr><th>${esc(rot)}</th><td><input type="number" step="0.01" data-regra="${k}" value="${v}"></td><td class="rdp-de">${v !== p ? `padrão ${p}` : ""}</td></tr>`;
    }).join("");
    return `<div class="rdur-forja-corpo">
      <p class="rdp-de">Os números do documento de crafting. Percentuais em fração (0,15 = 15%).</p>
      <table class="rdur-forja-res">${linhas}</table>
      <footer class="rdur-rodape">
        <button type="button" data-acao="padrao"><i class="fa-solid fa-rotate-left"></i> Restaurar padrão</button>
        <span class="rdur-esp"></span>
        <button type="button" data-acao="salvar" class="rdur-principal"><i class="fa-solid fa-floppy-disk"></i> Salvar</button>
      </footer>
    </div>`;
  }

  _replaceHTML(resultado, conteudo) {
    conteudo.innerHTML = resultado;
    conteudo.querySelector('[data-acao="salvar"]').addEventListener("click", async () => {
      const novo = {};
      conteudo.querySelectorAll("[data-regra]").forEach(el => foundry.utils.setProperty(novo, el.dataset.regra, el.type === "checkbox" ? el.checked : Number(el.value)));
      await game.settings.set(MOD, "regrasForja", novo);
      ui.notifications.info("Regras de forja salvas.");
      this.render();
    });
    conteudo.querySelector('[data-acao="padrao"]').addEventListener("click", async () => {
      await game.settings.set(MOD, "regrasForja", {});
      this.render();
    });
  }
}


// ---- Cartão de forja no chat ----------------------------------------------------------------

async function rolarDoChat(msg, tipo, i, vaga = 0) {
  const dados = msg.getFlag(MOD, "forja");
  const t = dados?.testes?.[i];
  if (!t) return;
  const modo = game.user.isGM ? "gm" : "blind";
  if (tipo === "aid") {
    const h = dados.ajudantes?.[vaga] ?? {};
    let ator = h.uuid ? fromUuidSync(h.uuid) : (game.user.character ?? canvas.tokens?.controlled?.[0]?.actor);
    if (h.uuid && !(ator?.isOwner || game.user.isGM)) return ui.notifications.warn(`Só ${h.nome} (ou o Mestre) rola este Aid.`);
    if (!ator?.skills) return ui.notifications.warn("Escolha o seu personagem (ou selecione o token) para ajudar.");
    const opcoes = Object.entries(ator.skills).filter(([k, st]) => st?.rank > 0 || k === "crafting")
      .map(([k, st]) => `<option value="${k}" ${k === "crafting" ? "selected" : ""}>${esc(st.label ?? k)} (${st.mod >= 0 ? "+" : ""}${st.mod})</option>`).join("");
    const pericia = await DialogV2.prompt({
      window: { title: `Aid na forja — ${ator.name}` },
      content: `<p>Ajudando em <b>${esc(t.nome)}</b> (CD ${t.cdAid}). Normalmente é Artesanato; outra perícia só se o Mestre aceitar (Communal Crafting).</p><select name="pericia">${opcoes}</select>`,
      ok: { label: "Rolar Aid", callback: (ev, b) => b.form.elements.pericia.value }
    }).catch(() => null);
    if (!pericia) return;
    const st = ator.skills[pericia];
    await st.roll({ dc: { value: t.cdAid }, label: `Aid na forja: ${t.nome}`, messageMode: modo,
      extraRollOptions: ["action:aid", "rdur:forja", `rdur-forja:${dados.id}:${i}:aid:${st.rank ?? 0}:${vaga}`] });
    return;
  }
  // artesão principal
  const ator = dados.artesao ? fromUuidSync(dados.artesao) : null;
  if (!ator || !(ator.isOwner || game.user.isGM)) return ui.notifications.warn(`Só ${dados.nome || "o artesão"} (ou o Mestre) rola este teste.`);
  const pericia = ator.skills?.crafting;
  if (!pericia) return;
  const aid = somarAids(dados.aids?.[i]);
  const Mod = game.pf2e?.Modifier;
  const mods = [];
  if (Mod && aid) mods.push(new Mod({ slug: "rdur-aid", label: "Aid (soma com Specialty Crafting — regra da casa)", modifier: aid, type: "untyped" }));
  if (Mod && dados.bonusTeste) mods.push(new Mod({ slug: "rdur-bonus-teste", label: "Bônus da forja (manual)", modifier: dados.bonusTeste, type: "untyped" }));
  await pericia.roll({ dc: { value: t.cd }, label: `Forja (abertura): ${t.nome}`, modifiers: mods, messageMode: modo,
    extraRollOptions: ["action:craft", "rdur:forja", `rdur-forja:${dados.id}:${i}:principal`] });
}

const GRAU_DE = { criticalSuccess: 3, success: 2, failure: 1, criticalFailure: 0 };
const RESULTADO_DE = ["falhaCritica", "falha", "sucesso", "critico"];

/** No cliente do Mestre: lê as rolagens do cartão e preenche o cartão e a calculadora. */
async function lerRolagemDaForja(msg) {
  if (!game.user.isGM || game.users.activeGM?.id !== game.user.id) return;
  const ctx = msg.flags?.pf2e?.context;
  const op = (ctx?.options ?? []).find(o => typeof o === "string" && o.startsWith("rdur-forja:"));
  if (!op) return;
  const [, id, iTxt, tipo, rankTxt, vagaTxt] = op.split(":");
  const i = Number(iTxt);
  let grau = GRAU_DE[ctx.outcome];
  if (grau == null) return;
  const cartao = game.messages.contents.findLast(m => m.getFlag(MOD, "forja")?.id === id);
  const dados = cartao?.getFlag(MOD, "forja");
  const t = dados?.testes?.[i];
  if (!t) return;
  const calc = calcAberta?.cartaoId === id ? calcAberta : null;
  if (tipo === "aid") {
    const bonus = bonusAid(grau, Number(rankTxt) || 0, regraAid(regras(), dados.dupla));
    const vaga = Number(vagaTxt) || 0;
    await cartao.update({ [`flags.${MOD}.forja.aids.${i}.${vaga}`]: bonus });
    const todos = { ...(dados.aids?.[i] ?? {}), [vaga]: bonus };
    if (calc) { calc.aids[t.chave] = somarAids(todos); calc.aidsBrutos ??= {}; calc.aidsBrutos[t.chave] = todos; calc.render(); }
    if (bonus === -1) await ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
      content: `<div class="rdur-chat"><i class="fa-solid fa-triangle-exclamation"></i> <b>Aid com falha crítica</b> em ${esc(t.nome)} (${esc(dados.ajudantes?.[vaga]?.nome ?? "ajudante")}): −1 no teste do artesão${dados.dupla && regras().compassoDupla !== false ? ", e na <b>Forja em Dupla</b> o resultado do artesão cai um grau" : ""}.</div>`
    });
    return;
  }
  // principal: Forja em Dupla — Aid crítico leva o sucesso a crítico; Aid com falha crítica piora um grau
  if (dados.dupla) grau = grauNaDupla(grau, dados.aids?.[i]?.[0], regraAid(regras(), true));
  if (calc) {
    calc.resultados[t.chave] = RESULTADO_DE[grau];
    calc.totais ??= {};
    calc.totais[t.chave] = msg.rolls?.[0]?.total ?? null;
    calc.render();
  }
}

/** O Mestre responde ao pedido: libera (o teste vai ao chat e a calculadora abre), confere antes ou recusa. */
async function responderPedido(msg, acao) {
  const p = msg.getFlag(MOD, "forjaPedido"); if (!p || p.feito || !game.user.isGM) return; const c = acao === "nao" ? null : await CalculadoraForja.deEstado(p.estado); if (acao === "abrir") return c.render(true);
  await msg.setFlag(MOD, "forjaPedido.feito", acao); if (acao === "nao") return ChatMessage.create({ whisper: [p.uid], content: `<div class="rdur-chat"><i class="fa-solid fa-hand"></i> O Mestre disse que agora não dá para fabricar <b>${esc(p.estado.titulo || "isso")}</b>.</div>` });
  await c.render({ force: true }); await c.enviarTeste();
}
export function registrarChatForja() {
  Hooks.on("renderChatMessageHTML", (msg, html) => {
    const cx = html.querySelector("[data-rdur-pedido]"), p = cx && msg.getFlag?.(MOD, "forjaPedido"); if (!p) return;
    if (p.feito || !game.user.isGM) { cx.innerHTML = p.feito ? `<em>${p.feito === "nao" ? "Recusado" : "Liberado"}</em>` : "<em>Esperando o Mestre</em>"; return; }
    cx.innerHTML = `<button type="button" data-r="sim"><i class="fa-solid fa-check"></i> Liberar o teste</button><button type="button" data-r="abrir"><i class="fa-solid fa-calculator"></i> Conferir na calculadora</button><button type="button" data-r="nao"><i class="fa-solid fa-xmark"></i> Agora não</button>`;
    cx.addEventListener("click", (ev) => { const b = ev.target.closest("[data-r]"); if (!b) return; ev.preventDefault(); responderPedido(msg, b.dataset.r).catch(e => { console.error(`${MOD} | pedido de forja`, e); ui.notifications.error(e.message); }); });
  });
  Hooks.on("createChatMessage", (msg) => { lerRolagemDaForja(msg).catch(e => console.error(`${MOD} | forja`, e)); });
  Hooks.on("renderChatMessageHTML", (msg, html) => {
    if (!msg.getFlag?.(MOD, "forja")) return;
    html.querySelectorAll("[data-rdur-forja]").forEach(b => b.addEventListener("click", (ev) => {
      ev.preventDefault();
      rolarDoChat(msg, b.dataset.rdurForja, Number(b.dataset.i), Number(b.dataset.vaga) || 0).catch(e => console.error(`${MOD} | forja no chat`, e));
    }));
  });
}
