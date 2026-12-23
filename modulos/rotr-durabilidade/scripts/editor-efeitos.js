// =============================================================================
// Editor de efeitos em modo tabela: cada regra vira uma linha com listas.
//   Resistência · Bônus/penalidade · Dado de dano extra
// O que não couber nesses três tipos aparece como "regra avançada" (só JSON).
// =============================================================================

import { esc } from "./constantes.js";

export const ONDE = {
  "ac": "CA",
  "saving-throw": "Todos os salvamentos",
  "fortitude": "Fortitude",
  "reflex": "Reflexos",
  "will": "Vontade",
  "ac,saving-throw": "CA e salvamentos",
  "perception": "Percepção",
  "stealth": "Furtividade",
  "initiative": "Iniciativa",
  "spell-dc": "CD de magias",
  "spell-attack-roll": "Ataque de magia",
  "{id}-attack": "Ataque desta arma",
  "{id}-damage": "Dano desta arma",
  "skill-check": "Todas as perícias"
};
export const TIPO_BONUS = { circumstance: "circunstância", item: "item", status: "status", untyped: "sem tipo" };
export const DANOS = {
  "physical": "físico (corte, perfuração e concussão)", "slashing": "corte", "piercing": "perfuração", "bludgeoning": "concussão",
  "fire": "fogo", "cold": "frio", "electricity": "eletricidade", "acid": "ácido", "sonic": "sônico",
  "force": "força", "spirit": "espiritual", "vitality": "vitalidade", "void": "vazio", "mental": "mental", "poison": "veneno",
  "all-damage": "todo dano",
  "{escolha}": "o escolhido no painel do item", "{oposto}": "o oposto do escolhido (fogo↔frio)", "{elemento}": "o elemento do dragão"
};
export const DADOS = ["d4", "d6", "d8", "d10", "d12"];

/** Condições prontas (predicate do PF2e). "" = sempre. */
export const CONDICOES = {
  "": { rotulo: "sempre", p: null },
  "fada-demonio": { rotulo: "contra fadas e demônios", p: [{ or: ["origin:trait:fey", "origin:trait:demon"] }] },
  "morto-vivo": { rotulo: "contra mortos-vivos (alvo)", p: ["target:trait:undead"] },
  "invocado": { rotulo: "contra criaturas invocadas (alvo)", p: ["target:trait:summoned"] },
  "mental-ilusao": { rotulo: "contra efeitos mentais e ilusões", p: [{ or: ["item:trait:mental", "item:trait:illusion"] }] },
  "mental-ilusao-possessao": { rotulo: "contra mental, ilusão e possessão", p: [{ or: ["item:trait:mental", "item:trait:illusion", "item:trait:possession"] }] },
  "veneno": { rotulo: "contra veneno", p: ["item:trait:poison"] },
  "penumbra": { rotulo: "na penumbra (opção ligável na ficha)", p: ["rdur-penumbra"] },
  "veneno-doenca": { rotulo: "contra veneno e doença", p: [{ or: ["item:trait:poison", "item:trait:disease"] }] },
  "elemento": { rotulo: "contra o elemento do dragão", p: ["item:trait:{elemento}"] },
  "escolha": { rotulo: "contra o escolhido no painel", p: ["item:trait:{escolha}"] },
  "traco": { rotulo: "contra o traço…", p: null }
};

function condicaoDe(predicate) {
  if (!predicate || (Array.isArray(predicate) && !predicate.length)) return { cond: "", traco: "" };
  const s = JSON.stringify(predicate);
  for (const [k, c] of Object.entries(CONDICOES)) if (c.p && JSON.stringify(c.p) === s) return { cond: k, traco: "" };
  if (Array.isArray(predicate) && predicate.length === 1 && typeof predicate[0] === "string" && predicate[0].startsWith("item:trait:"))
    return { cond: "traco", traco: predicate[0].slice(11) };
  return null;   // condição que o modo tabela não sabe mostrar
}
function predicateDe(l) {
  if (!l.cond) return undefined;
  if (l.cond === "traco") return l.traco ? [`item:trait:${l.traco.trim().toLowerCase()}`] : undefined;
  return CONDICOES[l.cond]?.p ?? undefined;
}

/** Regras (JSON) → linhas da tabela. */
export function paraLinhas(regras = []) {
  return (regras ?? []).map((r) => {
    const c = condicaoDe(r.predicate);
    const extras = Object.keys(r).filter(k => !["key", "type", "value", "selector", "predicate", "label", "diceNumber", "dieSize", "damageType"].includes(k));
    if (!c || extras.length) return { tipo: "avancada", json: r };
    if (r.key === "Resistance" && typeof r.value === "number") return { tipo: "resist", dano: r.type, valor: r.value, ...c };
    if (r.key === "FlatModifier" && typeof r.value === "number") {
      const onde = Array.isArray(r.selector) ? r.selector.join(",") : r.selector;
      if (onde in ONDE) return { tipo: "bonus", onde, bonus: r.type ?? "untyped", valor: r.value, ...c };
    }
    if (r.key === "DamageDice" && r.selector === "{id}-damage" && DADOS.includes(r.dieSize))
      return { tipo: "dados", qtd: r.diceNumber ?? 1, dado: r.dieSize, dano: r.damageType, ...c };
    return { tipo: "avancada", json: r };
  });
}

/** Linhas → regras (JSON). rotulo = nome que aparece no modificador. */
export function paraRegras(linhas = [], rotulo = "Material") {
  const saida = [];
  for (const l of linhas) {
    const predicate = predicateDe(l);
    const p = predicate ? { predicate } : {};
    if (l.tipo === "avancada") saida.push(l.json);
    else if (l.tipo === "resist") saida.push({ key: "Resistance", type: l.dano, value: Number(l.valor) || 0, ...p });
    else if (l.tipo === "bonus") {
      const sel = l.onde.includes(",") ? l.onde.split(",") : l.onde;
      saida.push({ key: "FlatModifier", selector: sel, type: l.bonus, value: Number(l.valor) || 0, label: rotulo, ...p });
    } else if (l.tipo === "dados")
      saida.push({ key: "DamageDice", selector: "{id}-damage", diceNumber: Number(l.qtd) || 1, dieSize: l.dado, damageType: l.dano, label: rotulo, ...p });
  }
  return saida;
}

export const NOVA = {
  resist: () => ({ tipo: "resist", dano: "physical", valor: 1, cond: "", traco: "" }),
  bonus: () => ({ tipo: "bonus", onde: "ac", bonus: "circumstance", valor: 1, cond: "", traco: "" }),
  dados: () => ({ tipo: "dados", qtd: 1, dado: "d4", dano: "fire", cond: "", traco: "" })
};

const sel = (campo, opcoes, atual) =>
  `<select data-lc="${campo}">${Object.entries(opcoes).map(([k, v]) => `<option value="${esc(k)}" ${k === String(atual) ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`;

function htmlCond(l) {
  const ops = Object.fromEntries(Object.entries(CONDICOES).map(([k, c]) => [k, c.rotulo]));
  return `${sel("cond", ops, l.cond ?? "")}${l.cond === "traco" ? `<input type="text" data-lc="traco" value="${esc(l.traco ?? "")}" placeholder="ex.: fire, undead" style="width:90px">` : ""}`;
}

/** Tabela de um lado (arma ou armadura). */
export function htmlLinhas(linhas, lado, ehArma) {
  const corpo = linhas.map((l, i) => {
    let campos;
    if (l.tipo === "resist") campos = `<td>Resistência</td><td>${sel("dano", DANOS, l.dano)}</td><td><input type="number" data-lc="valor" value="${l.valor}" step="1"></td><td>${htmlCond(l)}</td>`;
    else if (l.tipo === "bonus") campos = `<td>Bônus ${sel("bonus", TIPO_BONUS, l.bonus)}</td><td>${sel("onde", ehArma ? ONDE : Object.fromEntries(Object.entries(ONDE).filter(([k]) => !k.startsWith("{id}"))), l.onde)}</td><td><input type="number" data-lc="valor" value="${l.valor}" step="1" data-tooltip="Negativo = penalidade"></td><td>${htmlCond(l)}</td>`;
    else if (l.tipo === "dados") campos = `<td>Dano extra</td><td><input type="number" data-lc="qtd" value="${l.qtd}" min="1" step="1" style="width:42px">${sel("dado", Object.fromEntries(DADOS.map(d => [d, d])), l.dado)} ${sel("dano", DANOS, l.dano)}</td><td>—</td><td>${htmlCond(l)}</td>`;
    else campos = `<td>Avançada</td><td colspan="3"><code>${esc(JSON.stringify(l.json))}</code> <span class="rdp-de">(edite no modo avançado)</span></td>`;
    return `<tr data-lado="${lado}" data-li="${i}">${campos}<td><button type="button" data-acao="linha-apagar" data-tooltip="Remover"><i class="fa-solid fa-trash"></i></button></td></tr>`;
  }).join("");
  const botoes = `<button type="button" data-acao="linha-nova" data-tipo="resist" data-lado="${lado}"><i class="fa-solid fa-shield-halved"></i> Resistência</button>
    <button type="button" data-acao="linha-nova" data-tipo="bonus" data-lado="${lado}"><i class="fa-solid fa-plus-minus"></i> Bônus</button>
    ${ehArma ? `<button type="button" data-acao="linha-nova" data-tipo="dados" data-lado="${lado}"><i class="fa-solid fa-dice"></i> Dano extra</button>` : ""}`;
  return `<table class="rdur-linhas-ef"><thead><tr><th>Tipo</th><th>Em / de</th><th>Valor</th><th>Quando</th><th></th></tr></thead>
    <tbody>${corpo || `<tr><td colspan="5" class="rdp-de">nenhum efeito automático</td></tr>`}</tbody></table>
    <div class="rdur-linhas-botoes">${botoes}</div>`;
}
