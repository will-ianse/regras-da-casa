// =============================================================================
// Estabelecimentos — modelo editável das casas
//
//  • A casa de exemplo vem do código: casa-modelo.js
//  • O Editor salva casas inteiras no mundo (setting "casasEditadas")
//  • Cada serviço/bênção tem uma lista de "efeitos" fácil de editar, que é
//    compilada para o que o sistema usa (rules, aoAplicar, acao, pv, bonusTeste)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { CASA_MODELO, SATISFACAO } from "./casa-modelo.js";

/** Registro vivo das casas (o mesmo objeto é usado em todo o módulo). */
export const CASAS = {};

const clone = (o) => JSON.parse(JSON.stringify(o));

/** Casas que vêm prontas: a de exemplo e as que um módulo de campanha trouxer. */
const bases = () => ({ ...(campanha.casas ?? { [CASA_MODELO.id]: () => clone(CASA_MODELO) }) });
export const temBase = (id) => id in bases();

// ---- Efeitos: listas para o Editor ------------------------------------------
export const ALVOS = {
  "saving-throw": "Todos os salvamentos", fortitude: "Fortitude", reflex: "Reflexos", will: "Vontade",
  perception: "Percepção", initiative: "Iniciativa", attack: "Jogadas de ataque", ac: "CA",
  "land-speed": "Deslocamento (em pés)", "skill-check": "Todos os testes de perícia",
  acrobatics: "Acrobacia", arcana: "Arcanismo", athletics: "Atletismo", crafting: "Artesanato",
  deception: "Enganação", diplomacy: "Diplomacia", intimidation: "Intimidação", medicine: "Medicina",
  nature: "Natureza", occultism: "Ocultismo", performance: "Atuação", religion: "Religião",
  society: "Sociedade", stealth: "Furtividade", survival: "Sobrevivência", thievery: "Ladinagem"
};
export const MODOS_BONUS = { status: "de status", circumstance: "de circunstância", item: "de item" };
export const TRACOS_SUGERIDOS = { fear: "medo", emotion: "emoção", mental: "mental", poison: "veneno", disease: "doença", illusion: "ilusão", sleep: "sono", divination: "adivinhação", detection: "detecção", scrying: "vidência", trap: "armadilha", curse: "maldição", death: "morte", fire: "fogo", cold: "frio" };
export const ACOES_SUGERIDAS = { "treat-wounds": "Tratar Ferimentos", "recall-knowledge": "Recordar Conhecimento", demoralize: "Desmoralizar", "tumble-through": "Atravessar Acrobaticamente", "sense-motive": "Sentir Motivação", "identify-magic": "Identificar Magia", "decipher-writing": "Decifrar Escrita", "gather-information": "Obter Informações", "make-an-impression": "Causar Impressão", impersonate: "Disfarçar-se", request: "Pedir", feint: "Fintar", "create-a-diversion": "Criar Distração", hide: "Esconder-se", sneak: "Esgueirar-se", "seek": "Buscar" };
export const DANOS = { cold: "Frio", fire: "Fogo", electricity: "Eletricidade", acid: "Ácido", sonic: "Sônico", poison: "Veneno", mental: "Mental", physical: "Físico (todos)", bludgeoning: "Concussão", piercing: "Perfuração", slashing: "Corte", vitality: "Vitalidade", void: "Vazio", spirit: "Espírito", "all-damage": "Todo dano" };
export const IMUNIDADES = { "fear-effects": "Efeitos de medo", sleep: "Sono", poison: "Veneno", disease: "Doença", "emotion": "Emoção", confused: "Confuso", paralyzed: "Paralisado" };
export const CONDICOES = { fatigued: "Fatigado", drained: "Drenado", frightened: "Amedrontado", stupefied: "Estupefato", clumsy: "Desajeitado", enfeebled: "Debilitado", sickened: "Enjoado", doomed: "Condenado" };
export const TIPOS_EFEITO = {
  bonus: "Bônus em teste/defesa", pv: "PV temporários", resistencia: "Resistência a dano", imunidade: "Imunidade",
  acao: "Ação na ficha (1/dia)", heroi: "+1 Ponto de Herói", condicao: "Reduzir/remover condição",
  nota: "Nota na rolagem (Mestre aplica)", bonusTeste: "Bônus no teste da noite", avancado: "Avançado (JSON)"
};

// ---- Compilar: efeitos → formato usado pelo sistema --------------------------
function predicadoDe(cond) {
  if (!cond || cond.tipo === "sempre") return null;
  if (cond.tipo === "rodada1") return ["encounter:round:1"];
  const lista = String(cond.valor ?? "").split(",").map(s => s.trim()).filter(Boolean);
  if (!lista.length) return null;
  const termos = cond.tipo === "acao"
    ? lista.map(a => `action:${a}`)
    : lista.flatMap(t => t === "trap" ? ["origin:trait:trap", "item:trait:trap"] : [`item:trait:${t}`]);
  return termos.length === 1 ? termos : [{ or: termos }];
}

export function compilarEfeitos(item) {
  const out = { rules: [], aoAplicar: [], acao: null, pv: 0, bonusTeste: 0 };
  for (const e of item.efeitos ?? []) {
    switch (e.tipo) {
      case "bonus": {
        const r = { key: "FlatModifier", selector: e.alvo, type: e.modo || "status", value: Number(e.valor) || 0, label: e.rotulo || item.nome };
        const p = predicadoDe(e.condicao);
        if (p) r.predicate = p;
        out.rules.push(r); break;
      }
      case "pv": out.pv += Number(e.valor) || 0; break;
      case "resistencia": out.rules.push({ key: "Resistance", type: e.dano, value: Number(e.valor) || 0 }); break;
      case "imunidade": out.rules.push({ key: "Immunity", type: e.alvo }); break;
      case "acao": out.acao = { nome: e.nome || item.nome, tipo: e.acaoTipo || "free", tracos: e.tracos ?? [], descricao: e.descricao || "", ...(e.efeitoAoUsar ? { efeitoAoUsar: e.efeitoAoUsar } : {}) }; break;
      case "heroi": out.aoAplicar.push({ tipo: "pontoDeHeroi" }); break;
      case "condicao": out.aoAplicar.push({ tipo: e.modo === "remover" ? "removerCondicao" : "reduzirCondicao", slug: e.slug }); break;
      case "nota": out.rules.push({ key: "Note", selector: e.alvo || "skill-check", title: e.rotulo || item.nome, text: e.texto || "" }); break;
      case "bonusTeste": out.bonusTeste += Number(e.valor) || 0; break;
      case "avancado": {
        try {
          const j = typeof e.json === "string" ? JSON.parse(e.json) : e.json;
          (e.onde === "aoAplicar" ? out.aoAplicar : out.rules).push(j);
        } catch { console.warn(`${MODULO} | JSON inválido em "${item.nome}"`, e.json); }
        break;
      }
    }
  }
  return out;
}

// ---- Decompilar: formato do código → efeitos (para editar) -------------------
function condicaoDe(pred) {
  if (!pred?.length) return { tipo: "sempre", valor: "" };
  const termos = pred.length === 1 && pred[0]?.or ? pred[0].or : pred;
  if (!termos.every(t => typeof t === "string")) return null;
  if (termos.length === 1 && termos[0] === "encounter:round:1") return { tipo: "rodada1", valor: "" };
  if (termos.every(t => t.startsWith("action:"))) return { tipo: "acao", valor: termos.map(t => t.slice(7)).join(", ") };
  if (termos.every(t => /^(item|origin):trait:/.test(t))) {
    return { tipo: "traco", valor: [...new Set(termos.map(t => t.split(":").pop()))].join(", ") };
  }
  return null;
}

export function decompilarItem(item) {
  if (item.efeitos) return item.efeitos;
  const ef = [];
  for (const r of item.rules ?? []) {
    if (r.key === "FlatModifier") {
      const cond = condicaoDe(r.predicate);
      if (cond) { ef.push({ tipo: "bonus", alvo: r.selector, modo: r.type, valor: r.value, condicao: cond, rotulo: r.label }); continue; }
    }
    if (r.key === "Note") { ef.push({ tipo: "nota", alvo: r.selector, texto: r.text, rotulo: r.title }); continue; }
    if (r.key === "Resistance") { ef.push({ tipo: "resistencia", dano: r.type, valor: r.value }); continue; }
    if (r.key === "Immunity") { ef.push({ tipo: "imunidade", alvo: r.type }); continue; }
    ef.push({ tipo: "avancado", onde: "regra", json: JSON.stringify(r) });
  }
  for (const a of item.aoAplicar ?? []) {
    if (a.tipo === "pontoDeHeroi") ef.push({ tipo: "heroi" });
    else if (a.tipo === "removerCondicao" || a.tipo === "reduzirCondicao") ef.push({ tipo: "condicao", modo: a.tipo === "removerCondicao" ? "remover" : "reduzir", slug: a.slug });
    else ef.push({ tipo: "avancado", onde: "aoAplicar", json: JSON.stringify(a) });
  }
  if (item.pv) ef.push({ tipo: "pv", valor: item.pv });
  if (item.acao) ef.push({ tipo: "acao", nome: item.acao.nome, acaoTipo: item.acao.tipo, tracos: item.acao.tracos ?? [], descricao: item.acao.descricao, ...(item.acao.efeitoAoUsar ? { efeitoAoUsar: item.acao.efeitoAoUsar } : {}) });
  if (item.bonusTeste) ef.push({ tipo: "bonusTeste", valor: item.bonusTeste });
  return ef;
}

const LISTAS_COM_EFEITOS = (casa) => [
  ...casa.cortesas.flatMap(c => c.bencaos ?? []),
  ...casa.especialidades, ...casa.gerais, ...casa.pacotes
];

/** Casa → formato do Editor (tudo com "efeitos"). */
export function paraEditor(casa) {
  const c = clone(casa);
  for (const item of LISTAS_COM_EFEITOS(c)) {
    item.efeitos = decompilarItem(item);
    delete item.rules; delete item.aoAplicar; delete item.acao; delete item.pv; delete item.bonusTeste;
  }
  return c;
}

/** Formato do Editor → casa pronta para o sistema. */
export function compilarCasa(casaEditada) {
  const c = clone(casaEditada);
  for (const item of LISTAS_COM_EFEITOS(c)) {
    if (!item.efeitos) continue;
    const comp = compilarEfeitos(item);
    item.rules = comp.rules;
    item.aoAplicar = comp.aoAplicar;
    if (comp.acao) item.acao = comp.acao; else delete item.acao;
    item.pv = comp.pv;
    item.bonusTeste = comp.bonusTeste;
  }
  c.satisfacao ??= clone(SATISFACAO);
  return c;
}

// ---- Carregar / salvar ------------------------------------------------------
export function carregarCasas() {
  for (const k of Object.keys(CASAS)) delete CASAS[k];
  for (const [id, criar] of Object.entries(bases())) CASAS[id] = criar();
  let editadas = {};
  try { editadas = game.settings.get(MODULO, "casasEditadas") ?? {}; } catch { /* antes do registro */ }
  for (const [id, casa] of Object.entries(editadas)) {
    if (!casa) continue;
    try { CASAS[id] = compilarCasa(casa); }
    catch (err) { console.error(`${MODULO} | casa "${id}" inválida, usando a original`, err); }
  }
}

export async function salvarCasa(casaEditada) {
  const todas = foundry.utils.deepClone(game.settings.get(MODULO, "casasEditadas") ?? {});
  todas[casaEditada.id] = casaEditada;
  await game.settings.set(MODULO, "casasEditadas", todas);
}

export async function removerCasaEditada(id) {
  const todas = foundry.utils.deepClone(game.settings.get(MODULO, "casasEditadas") ?? {});
  delete todas[id];
  await game.settings.set(MODULO, "casasEditadas", todas);
}

export function casaAtiva() {
  let id = "";
  try { id = game.settings.get(MODULO, "casaAtiva"); } catch { /* cedo demais */ }
  return CASAS[id] ? id : Object.keys(CASAS)[0];
}

// Carrega já a base, para funcionar mesmo antes do "ready"
carregarCasas();
