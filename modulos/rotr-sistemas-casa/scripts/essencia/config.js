// =============================================================================
// Pedras de Essência — Tabelas e regras (sem dependência do Foundry)
// Valores idênticos aos da Calculadora de Pedras (app HTML) para manter os
// preços que a mesa já usa.
// =============================================================================

export const MODULO = "rotr-sistemas-casa";

// Valor-base (gp) por nível efetivo
export const VALOR_POR_NIVEL = {
  "-1": 1, "0": 2, "1": 4, "2": 7, "3": 12, "4": 20,
  "5": 32, "6": 48, "7": 70, "8": 100, "9": 140, "10": 200,
  "11": 280, "12": 400, "13": 600, "14": 900, "15": 1350,
  "16": 2000, "17": 3100, "18": 5000, "19": 8500, "20": 12000
};

// CD por nível (GM Core)
export const CD_POR_NIVEL = {
  "-1": 13, "0": 14, "1": 15, "2": 16, "3": 18, "4": 19,
  "5": 20, "6": 22, "7": 23, "8": 24, "9": 26, "10": 27,
  "11": 28, "12": 30, "13": 31, "14": 32, "15": 34,
  "16": 35, "17": 36, "18": 38, "19": 39, "20": 40
};

export const COR_POR_NIVEL = {
  "-1": { cor: "Cinza", intensidade: "Opaca", key: "cinza" },
  "0": { cor: "Cinza", intensidade: "Cintilante", key: "cinza" },
  "1": { cor: "Cinza", intensidade: "Brilhante", key: "cinza" },
  "2": { cor: "Ciana", intensidade: "Opaca", key: "ciana" },
  "3": { cor: "Ciana", intensidade: "Cintilante", key: "ciana" },
  "4": { cor: "Ciana", intensidade: "Brilhante", key: "ciana" },
  "5": { cor: "Verde", intensidade: "Opaca", key: "verde" },
  "6": { cor: "Verde", intensidade: "Cintilante", key: "verde" },
  "7": { cor: "Verde", intensidade: "Brilhante", key: "verde" },
  "8": { cor: "Roxa", intensidade: "Opaca", key: "roxa" },
  "9": { cor: "Roxa", intensidade: "Cintilante", key: "roxa" },
  "10": { cor: "Roxa", intensidade: "Brilhante", key: "roxa" },
  "11": { cor: "Âmbar", intensidade: "Opaca", key: "ambar" },
  "12": { cor: "Âmbar", intensidade: "Cintilante", key: "ambar" },
  "13": { cor: "Âmbar", intensidade: "Brilhante", key: "ambar" },
  "14": { cor: "Dourada", intensidade: "Opaca", key: "dourada" },
  "15": { cor: "Dourada", intensidade: "Cintilante", key: "dourada" },
  "16": { cor: "Dourada", intensidade: "Brilhante", key: "dourada" },
  "17": { cor: "Preta Estelar", intensidade: "Opaca", key: "preta" },
  "18": { cor: "Preta Estelar", intensidade: "Cintilante", key: "preta" },
  "19": { cor: "Preta Estelar", intensidade: "Brilhante", key: "preta" },
  "20": { cor: "Prisma", intensidade: "Iridescente", key: "prisma" }
};

// Imagens por cor (Parte 3: passam para dentro do módulo, em assets/)
export const IMAGEM_POR_COR = {
  cinza: "https://i.imgur.com/YimhqWI.png",
  ciana: "https://i.imgur.com/c8aGagi.png",
  verde: "https://i.imgur.com/SpBtOrH.png",
  roxa: "https://i.imgur.com/AbOwsUI.png",
  ambar: "https://i.imgur.com/2L62blu.png",
  dourada: "https://i.imgur.com/nQbhXIN.png",
  preta: "https://i.imgur.com/jATkSpZ.png",
  prisma: "https://i.imgur.com/MID89H8.png"
};

// Densidade da essência
//  mult        = multiplicador de valor
//  cdMod       = ajuste na CD da perícia principal
//  cdSecundaria = acréscimo na CD quando se usa a perícia secundária
export const DENSIDADES = {
  lacaio:   { label: "Lacaio / Incidental",   mult: 0.5, cdMod: -1, cdSecundaria: 2 },
  padrao:   { label: "Criatura Padrão",        mult: 1.0, cdMod: 0,  cdSecundaria: 2 },
  subchefe: { label: "Sub-Chefe / Guardião",   mult: 1.5, cdMod: 1,  cdSecundaria: 3 },
  tenente:  { label: "Tenente / Mini-Chefe",   mult: 2.0, cdMod: 1,  cdSecundaria: 4 },
  chefe:    { label: "Chefe de Masmorra",      mult: 3.0, cdMod: 2,  cdSecundaria: 5 }
};

// Sugestão de densidade pela raridade da ficha
// (Lacaio e Chefe de Masmorra só manualmente)
export const DENSIDADE_POR_RARIDADE = {
  common: "padrao",
  uncommon: "subchefe",
  rare: "tenente",
  unique: "tenente"
};

export const RARIDADE_LABEL = {
  common: "Comum", uncommon: "Incomum", rare: "Raro", unique: "Único"
};

export const AFINIDADES = {
  nenhuma: { label: "Nenhuma / Mundana", valor: 0 },
  media:   { label: "Média (Conjurador Secundário / Inato)", valor: 0.2 },
  alta:    { label: "Alta (Conjurador Pleno)", valor: 0.5 }
};

export const MATRIZES = [
  "Neutra",
  "Ígnea (Fogo)",
  "Aquática (Água/Frio)",
  "Aérea (Ar/Eletricidade)",
  "Telúrica (Terra/Ácido)",
  "Espiritual (Espírito/Força)",
  "Vitalidade (Vida/Cura)",
  "Vazio (Morte/Trevas)"
];

export const PECADOS = ["Cobiça", "Ira", "Orgulho", "Inveja", "Luxúria", "Gula", "Preguiça"];

export const PROPRIEDADES = {
  OlharPetrificante:   { nome: "Olhar Petrificante / Paralisia", bonus: 0.35 },
  DrenarVitalidade:    { nome: "Dreno Vital", bonus: 0.30 },
  Incorporeo:          { nome: "Natureza Incorpórea", bonus: 0.30 },
  Regeneracao:         { nome: "Regeneração Ativa", bonus: 0.25 },
  ResistenciasFisicas: { nome: "Resistências Físicas", bonus: 0.25 },
  Invisibilidade:      { nome: "Invisibilidade Inata", bonus: 0.25 },
  CuraRapida:          { nome: "Cura Rápida", bonus: 0.20 },
  SoproArea:           { nome: "Arma de Sopro / Área", bonus: 0.20 },
  BonusSalvaMagia:     { nome: "Resiliência Antimagia", bonus: 0.20 },
  Enxame:              { nome: "Dispersão em Enxame", bonus: 0.20 },
  AflicaoSevera:       { nome: "Aflição Virulenta", bonus: 0.15 },
  AgarrarEngolir:      { nome: "Agarrar / Constrição", bonus: 0.15 },
  ReacaoAtaque:        { nome: "Ataque Reativo", bonus: 0.15 }
};

export const PERICIAS = {
  medicine:  "Medicina",
  survival:  "Sobrevivência",
  crafting:  "Artesanato",
  nature:    "Natureza",
  arcana:    "Arcanismo",
  religion:  "Religião",
  occultism: "Ocultismo"
};

// Modo de coleta
export const MODOS = {
  pericia: "Teste de perícia (extração)",
  golpe:   "Golpe final (sem corpo: usa o resultado do ataque que matou)",
  nenhum:  "Sem coleta"
};

// Qualidades da pedra por grau de sucesso
export const QUALIDADES = {
  pristina:    { label: "Pristina",    mult: 1.5, modNivel: 1 },
  padrao:      { label: "Padrão",      mult: 1.0, modNivel: 0 },
  trincada:    { label: "Trincada",    mult: 0.5, modNivel: -1 },
  estilhacada: { label: "Estilhaçada", mult: 0,   modNivel: 0 }
};

// -----------------------------------------------------------------------------
// Cálculo
// -----------------------------------------------------------------------------

export function bonusDasPropriedades(chaves = [], bonusManual = 0) {
  const valores = chaves
    .map(k => PROPRIEDADES[k]?.bonus ?? 0)
    .filter(v => v > 0)
    .sort((a, b) => b - a);
  let total = 0;
  valores.forEach((v, i) => { total += i === 0 ? v : v / 2; });
  return total + (Number(bonusManual) || 0) / 100;
}

/**
 * Calcula a pedra a partir dos dados efetivos da criatura.
 * @param {object} d
 * @param {number} d.nivelBase  nível sem template
 * @param {"normal"|"elite"|"weak"} d.ajuste
 * @param {string} d.densidade  chave de DENSIDADES
 * @param {string} d.afinidade  chave de AFINIDADES
 * @param {string[]} d.propriedades chaves de PROPRIEDADES
 * @param {number} d.bonusManual em %
 * @param {boolean} d.pecado
 */
export function calcularPedra(d) {
  const mod = d.ajuste === "elite" ? 1 : d.ajuste === "weak" ? -1 : 0;
  const nivelBase = Number(d.nivelBase) || 0;
  const nivel = Math.max(-1, Math.min(20, nivelBase + mod));
  const abaixoMinimo = nivelBase === -1 && d.ajuste === "weak";

  const dens = DENSIDADES[d.densidade] ?? DENSIDADES.padrao;
  const afin = AFINIDADES[d.afinidade] ?? AFINIDADES.nenhuma;
  const info = COR_POR_NIVEL[String(nivel)] ?? COR_POR_NIVEL["-1"];

  const cdNivel = (CD_POR_NIVEL[String(nivel)] ?? 15) + (abaixoMinimo ? -2 : 0);
  const cd = cdNivel + dens.cdMod;
  const cdSecundaria = cd + dens.cdSecundaria;

  let valorTabela = VALOR_POR_NIVEL[String(nivel)] ?? 1;
  if (abaixoMinimo) valorTabela = 0.5;

  const bonusProps = bonusDasPropriedades(d.propriedades, d.bonusManual);
  const intermediario = valorTabela * dens.mult;
  let valor = intermediario * (1 + afin.valor + Math.max(0, bonusProps));
  if (d.pecado) valor *= 1.5;

  return {
    nivel, cor: info.cor, intensidade: info.intensidade, corKey: info.key,
    cdNivel, cd, cdSecundaria, valorTabela, bonusProps, valor
  };
}

export function formatarMoeda(val) {
  const totalSp = Math.round(val * 10);
  const gp = Math.floor(totalSp / 10);
  const sp = totalSp % 10;
  if (gp > 0 && sp > 0) return `${gp} gp, ${sp} sp`;
  if (gp > 0) return `${gp} gp`;
  return `${sp} sp`;
}
