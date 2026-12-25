// =============================================================================
// D4 — Efeitos dos materiais (spec v10 §5), editáveis pelo Mestre
// Viram um efeito no personagem enquanto o item está equipado (arma empunhada,
// armadura vestida) e inteiro (quebrado desliga os efeitos especiais).
// O que não dá para automatizar aparece só como texto no painel do item.
//
// As regras são Rule Elements do PF2e em JSON, com marcadores:
//   {id}       id do item (ex.: "{id}-damage" = dano desta arma)
//   {escolha}  o que foi escolhido no painel do item (ex.: fire / cold)
//   {oposto}   o elemento oposto da escolha (fogo ↔ frio)
//   {elemento} o elemento do Couro de Dragão
// Uma regra que fica com marcador sem valor é ignorada.
// =============================================================================

import { MOD, config } from "./constantes.js";

export const ESCOLHAS = {
  siccatite: { rotulo: "Forja", opcoes: { fire: "Quente (fogo)", cold: "Fria (frio)" } },
  ancestral: { rotulo: "Resistência a", opcoes: { slashing: "Corte", piercing: "Perfuração", bludgeoning: "Concussão" } },
  planar: { rotulo: "Resistência a", opcoes: { force: "Força", spirit: "Espiritual" } }
};
const OPOSTO = { fire: "cold", cold: "fire" };

const mod = (selector, value, label, extra = {}) => ({ key: "FlatModifier", selector, type: "circumstance", value, label, ...extra });
const resist = (type, value) => ({ key: "Resistance", type, value });
const dados = (dieSize, damageType, label, extra = {}) =>
  ({ key: "DamageDice", selector: "{id}-damage", diceNumber: 1, dieSize, damageType, label, ...extra });
const PENUMBRA = { key: "RollOption", domain: "all", option: "rdur-penumbra", toggleable: true, label: "Na penumbra ou escuridão (Seda Sombria)" };
const furtividade = (v) => ({ key: "FlatModifier", selector: "stealth", type: "circumstance", value: v, label: "Seda Sombria", predicate: ["rdur-penumbra"] });
const contraVeneno = { key: "FlatModifier", selector: "saving-throw", type: "status", value: 1, label: "Seda Sombria", predicate: ["item:trait:poison"] };
const cdMagia = (v) => ({ key: "FlatModifier", selector: "spell-dc", type: "item", value: v, label: "Djezet" });

/** Padrão do módulo, por id do material: { escolha?, texto: {arma, armadura}, regras: {arma: [], armadura: []} } */
export const EFEITOS_PADRAO = {
  "adamante-baixo": {
    texto: { arma: "Ignora 3 de Dureza do alvo, do escudo que bloqueia e dos itens que atinge.", armadura: "Resistência física 1." },
    regras: { armadura: [resist("physical", 1)] }
  },
  "adamante-padrao": {
    texto: { arma: "Ignora 6 de Dureza do alvo, do escudo que bloqueia e dos itens que atinge.", armadura: "Resistência física 2." },
    regras: { armadura: [resist("physical", 2)] }
  },
  "adamante-alto": {
    texto: { arma: "Ignora 9 de Dureza do alvo, do escudo que bloqueia e dos itens que atinge.", armadura: "Resistência física 3." },
    regras: { armadura: [resist("physical", 3)] }
  },
  "mitril-baixo": { texto: { arma: "Volume −1 (1 vira L).", armadura: "Volume −1, penalidade de teste 1 menor e Força requerida −1." } },
  "mitril-padrao": { texto: { arma: "Volume −1 (1 vira L).", armadura: "Volume −1, penalidade de teste 1 menor, Força requerida −1 e penalidade de Deslocamento 1,5 m menor." } },
  "mitril-alto": { texto: { arma: "Volume −1 (1 vira L).", armadura: "Volume −1, penalidade de teste 1 menor, Força requerida −1 e penalidade de Deslocamento 1,5 m menor." } },
  "ferro-frio-baixo": {
    texto: { armadura: "+1 de circunstância nos salvamentos contra fadas e demônios." },
    regras: { armadura: [mod("saving-throw", 1, "Ferro Frio", { predicate: [{ or: ["origin:trait:fey", "origin:trait:demon"] }] })] }
  },
  "ferro-frio-alto": { texto: { armadura: "Fadas e demônios que tocam ou atacam desarmados a armadura ficam Enjoados 1 (aplicar à mão)." } },
  "prata-alto": { texto: { armadura: "Criaturas com fraqueza a prata que atacam desarmadas ficam Enjoadas 1 (aplicar à mão)." } },
  "aco-soberano-padrao": {
    texto: { armadura: "+1 de circunstância em Vontade contra efeitos mentais e ilusões." },
    regras: { armadura: [mod("will", 1, "Aço Soberano", { predicate: [{ or: ["item:trait:mental", "item:trait:illusion"] }] })] }
  },
  "aco-soberano-alto": {
    texto: { armadura: "+2 de circunstância contra controle mental, possessão e ilusões; bloqueia telepatia hostil (à mão)." },
    regras: { armadura: [mod("will", 2, "Aço Soberano", { predicate: [{ or: ["item:trait:mental", "item:trait:illusion", "item:trait:possession"] }] })] }
  },
  "siccatite-padrao": {
    escolha: "siccatite",
    texto: { arma: "+1d4 de fogo ou frio (pela forja).", armadura: "Resistência 5 ao elemento oposto ao da forja." },
    regras: { arma: [dados("d4", "{escolha}", "Siccatite")], armadura: [resist("{oposto}", 5)] }
  },
  "siccatite-alto": {
    escolha: "siccatite",
    texto: { arma: "+1d6 de fogo ou frio (pela forja).", armadura: "Resistência 10 ao elemento oposto ao da forja." },
    regras: { arma: [dados("d6", "{escolha}", "Siccatite")], armadura: [resist("{oposto}", 10)] }
  },
  "inubrix-padrao": { texto: { arma: "Alvos com armadura ou escudo de metal ficam Desprevenidos contra ela (aplicar à mão)." } },
  "inubrix-alto": { texto: { arma: "Ignora até 2 pontos do bônus de item na CA de armaduras/escudos de metal (aplicar à mão)." } },
  "djezet-padrao": {
    texto: { arma: "+1 de item na CD das magias do portador.", armadura: "+1 de item na CD das magias do portador." },
    regras: { arma: [cdMagia(1)], armadura: [cdMagia(1)] }
  },
  "djezet-alto": {
    texto: { arma: "+2 de item na CD das magias; recupera 1 espaço de nível 4 ou menor por dia (à mão).", armadura: "+2 de item na CD das magias; recupera 1 espaço de nível 4 ou menor por dia (à mão)." },
    regras: { arma: [cdMagia(2)], armadura: [cdMagia(2)] }
  },
  "noqual-padrao": { texto: { arma: "Dano extra a criaturas invocadas (à mão).", armadura: "+1 de circunstância na CA contra magias (à mão); teste simples CD 5 ao conjurar." } },
  "noqual-alto": { texto: { arma: "Bônus contra criaturas invocadas (à mão).", armadura: "+1 de circunstância na CA contra magias (à mão); teste simples CD 5 ao conjurar." } },
  "oricalco": {
    texto: { arma: "Saque como ação rápida; aceita 4 runas de propriedade (à mão).", armadura: "+1 de item na Iniciativa; aceita 4 runas de propriedade (à mão)." },
    regras: { armadura: [{ key: "FlatModifier", selector: "initiative", type: "item", value: 1, label: "Oricalco" }] }
  },
  "oricalco-padrao": {
    texto: { arma: "Saque como ação rápida; aceita 4 runas de propriedade (à mão).", armadura: "+1 de item na Iniciativa; aceita 4 runas de propriedade (à mão)." },
    regras: { armadura: [{ key: "FlatModifier", selector: "initiative", type: "item", value: 1, label: "Oricalco" }] }
  },
  "seda-sombria-baixo": {
    texto: { armadura: "Volume −1 (mínimo L) e penalidade de teste 1 menor. +1 de circunstância em Furtividade na penumbra ou escuridão (ligue a opção na ficha)." },
    regras: { armadura: [PENUMBRA, furtividade(1)] }
  },
  "seda-sombria-padrao": {
    texto: { armadura: "Volume −1 (mínimo L) e penalidade de teste 1 menor. +1 de circunstância em Furtividade na penumbra ou escuridão (ligue a opção na ficha); +1 de status nos salvamentos contra veneno." },
    regras: { armadura: [PENUMBRA, furtividade(1), contraVeneno] }
  },
  "seda-sombria-alto": {
    texto: { armadura: "Volume −1 (mínimo L) e penalidade de teste 1 menor. +2 de circunstância em Furtividade na penumbra ou escuridão (ligue a opção na ficha); +1 de status contra veneno, Resistência 5 a veneno, e sucesso em salvamento contra veneno vira sucesso crítico." },
    regras: { armadura: [PENUMBRA, furtividade(2), contraVeneno, resist("poison", 5),
      { key: "AdjustDegreeOfSuccess", selector: "saving-throw", predicate: ["item:trait:poison"], adjustment: { success: "one-degree-better" } }] }
  },
  "pessego-padrao": {
    texto: { arma: "+1d4 de vitalidade contra mortos-vivos; dano pleno a incorpóreos." },
    regras: { arma: [dados("d4", "vitality", "Madeira de Pêssego", { predicate: ["target:trait:undead"] })] }
  },
  "pessego-alto": {
    texto: { arma: "+1d6 de vitalidade contra mortos-vivos; Resistência 5 a vazio.", armadura: "Resistência 5 a vazio; imune a dreno de nível (à mão)." },
    regras: { arma: [dados("d6", "vitality", "Madeira de Pêssego", { predicate: ["target:trait:undead"] }), resist("void", 5)], armadura: [resist("void", 5)] }
  },
  "couro-monstro": {
    texto: { armadura: "+1 de circunstância nos salvamentos contra veneno e doença." },
    regras: { armadura: [mod("saving-throw", 1, "Couro de Monstro", { predicate: [{ or: ["item:trait:poison", "item:trait:disease"] }] })] }
  },
  "couro-dragao-padrao": {
    texto: { armadura: "+1 de circunstância na CA e nos salvamentos contra o elemento do dragão." },
    regras: { armadura: [mod(["ac", "saving-throw"], 1, "Couro de Dragão", { predicate: ["item:trait:{elemento}"] })] }
  },
  "couro-dragao-alto": {
    texto: { armadura: "+1 de circunstância na CA e nos salvamentos contra o elemento do dragão." },
    regras: { armadura: [mod(["ac", "saving-throw"], 1, "Couro de Dragão", { predicate: ["item:trait:{elemento}"] })] }
  },
  "couro-ancestral": {
    escolha: "ancestral",
    texto: { armadura: "Resistência 3 a um tipo de dano físico; ignora clima severo (à mão)." },
    regras: { armadura: [resist("{escolha}", 3)] }
  },
  "seda-aranha": { texto: { armadura: "Seda: +1 para Escapar de agarrões e teias. Lã: conforto contra calor e frio severos (à mão)." } },
  "seda-planar": {
    escolha: "planar",
    texto: { armadura: "Resistência 5 a força ou espiritual; +1 contra teleporte e banimento (à mão)." },
    regras: { armadura: [resist("{escolha}", 5)] }
  },
  "fio-fenix": {
    texto: { armadura: "Resistência 5 a fogo; recupera PV do tecido no descanso longo (à mão)." },
    regras: { armadura: [resist("fire", 5)] }
  }
};

/** Efeito em uso para o material: o editado pelo Mestre ou o padrão. */
export function defEfeito(id) {
  if (!id) return null;
  const editados = config("efeitosMateriais", {}) ?? {};
  return editados[id] ?? EFEITOS_PADRAO[id] ?? null;
}
export const defMaterial = (material) => defEfeito(material?.id);
export const editadoPeloMestre = (id) => !!(config("efeitosMateriais", {}) ?? {})[id];

const lado = (item) => item.type === "weapon" ? "arma" : item.type === "armor" ? "armadura" : null;

/** Escolha que o material pede (ex.: Siccatite quente/fria), com o valor atual do item. */
export function escolhaDoItem(item, material) {
  const def = defMaterial(material);
  const e = def?.escolha ? ESCOLHAS[def.escolha] : null;
  if (!e) return null;
  const atual = item.getFlag(MOD, "escolhaMaterial");
  const valor = atual in e.opcoes ? atual : Object.keys(e.opcoes)[0];
  return { ...e, valor };
}

/** Texto do efeito do material para este tipo de item (ou null). */
export function textoMaterial(item, material) {
  const def = defMaterial(material);
  const l = lado(item);
  return (def && l && def.texto?.[l]) || null;
}

/** Regras prontas para o efeito no personagem (marcadores trocados; regras sem valor descartadas). */
export function regrasMaterial(item, material) {
  const def = defMaterial(material);
  const l = lado(item);
  const brutas = def?.regras?.[l];
  if (!Array.isArray(brutas) || !brutas.length) return [];
  const escolha = escolhaDoItem(item, material)?.valor ?? null;
  const valores = { id: item.id, escolha, oposto: OPOSTO[escolha] ?? null, elemento: item.getFlag(MOD, "elementoDragao") || null };
  const saida = [];
  for (const regra of brutas) {
    let falta = false;
    const texto = JSON.stringify(regra).replace(/\{(id|escolha|oposto|elemento)\}/g, (_, k) => {
      if (valores[k] == null) { falta = true; return ""; }
      return valores[k];
    });
    if (!falta) saida.push(JSON.parse(texto));
  }
  return saida;
}
