// =============================================================================
// Bestiário — estimativas (sem Foundry, testável): o que se sabe "por alto"
// Estado entre "?" e o revelado: faixas em vez de números, tipos sem valor, e as
// pistas de uma criatura para as versões mais velhas dela (dragão jovem → ancião).
// =============================================================================

const semAc = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Número fixo a partir de um texto: a mesma criatura dá sempre a mesma faixa. */
export function semente(texto) {
  let n = 2166136261;
  for (const c of String(texto)) { n ^= c.codePointAt(0); n = Math.imul(n, 16777619) >>> 0; }
  return n >>> 0;
}
/** Faixa que contém o valor, sem que ele fique sempre no meio. */
export function faixa(valor, largura, texto = "") {
  const min = valor - (semente(texto) % (largura + 1));
  return [min, min + largura];
}
export function faixaPV(pv, texto = "", parte = 0.35) {
  let [a, b] = faixa(pv, Math.max(4, Math.round(pv * parte)), texto);
  if (pv >= 20) { a = Math.floor(a / 5) * 5; b = Math.ceil(b / 5) * 5; }
  return [Math.max(1, a), b];
}

// CA "alta" de cada nível (tabela de criação de criaturas do PF2e), do nível -1 ao 24
const CA_ALTA = [15, 16, 16, 18, 19, 21, 22, 24, 25, 27, 28, 30, 31, 33, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51];
export function qualidadeCA(ca, nivel) {
  const alta = CA_ALTA[Math.max(0, Math.min(CA_ALTA.length - 1, (Number(nivel) || 0) + 1))];
  return ca >= alta + 2 ? "muito alta" : ca >= alta ? "alta" : ca >= alta - 2 ? "média" : "baixa";
}

const semValor = (txt) => String(txt ?? "").replace(/\s+\d+\b/, "").trim();
const num = (txt) => { const m = String(txt ?? "").match(/-?\d+/); return m ? Number(m[0]) : NaN; };

// ---- Quanto se escreveu sobre a criatura -----------------------------------------
/** 3 bem conhecida … 0 só lendas: cai com o nível e com a raridade. */
export function relato(nivel, raridade = "common") {
  const n = Number(nivel) || 0, base = n <= 4 ? 3 : n <= 9 ? 2 : n <= 14 ? 1 : 0;
  return Math.max(0, base - (["rare", "unique"].includes(raridade) || (raridade === "uncommon" && n >= 5) ? 1 : 0));
}
export const RELATOS = ["Só lendas", "Relatos escassos", "Bons relatos", "Bem conhecida"];
export const relatoDaFicha = (itens) => relato(itens.find(i => i.k === "nivel")?.valor, itens.find(i => i.k === "raridade")?.slug);
const LARGURA = [null, [8, 0.6], [4, 0.35], [3, 0.25]];
/** Nas criaturas pouco conhecidas, o livro só fala de uma parte (sempre a mesma). */
const fala = (r, texto) => r >= 2 || semente(texto) % (r === 1 ? 3 : 2) !== 0;

/** Lista de estimativas a partir dos itens da ficha. `quem` fixa as faixas (chave da criatura). */
export function estimar(itens, { quem = "", origem = "" } = {}) {
  const nivel = itens.find(i => i.k === "nivel")?.valor ?? 0, r = relatoDaFicha(itens), larg = LARGURA[r];
  const out = [], por = (i, txt, mais = {}) => out.push({ ...i, txt, origem, ...mais });
  const salv = itens.filter(i => i.salv).map(i => ({ i, v: num(i.txt.replace("+", "")) })).sort((a, b) => b.v - a.v);
  for (const i of itens) {
    const chave = `${quem}${i.k}`;
    if (i.k === "nivel") { if (r) { const [a, b] = faixa(i.valor, r === 1 ? 4 : 2, chave); por(i, `Nível ${a} a ${b}`, { valor: Math.round((a + b) / 2) }); } }
    else if (i.k === "ca") { const v = num(i.txt); if (Number.isFinite(v)) { const [a, b] = larg ? faixa(v, larg[0], chave) : []; por(i, larg ? `${qualidadeCA(v, nivel)}, ${a} a ${b}` : v >= 30 ? "altíssima" : qualidadeCA(v, nivel)); } }
    else if (i.k === "pv") { const v = num(i.txt); if (Number.isFinite(v)) { const [a, b] = larg ? faixaPV(v, chave, larg[1]) : []; por(i, larg ? `${a} a ${b}` : v >= 150 ? "centenas" : "muitos"); } }
    else if (i.salv) {
      const p = salv.findIndex(x => x.i === i), v = salv[p].v, forte = v === salv[0].v && v > salv[2]?.v, fraco = v === salv[2]?.v && v < salv[0].v;
      if (r >= 2) por(i, forte ? "forte" : fraco ? "fraco" : "médio"); else if (r === 1 && forte) por(i, "forte");
    }
    else if (["imu", "fraq", "res"].includes(i.bloco)) {
      const nenhuma = i.k.endsWith("_nenhuma");
      if (nenhuma ? r >= 2 : fala(r, chave)) por(i, nenhuma ? "Nenhuma conhecida" : i.bloco === "imu" ? i.txt : `${semValor(i.txt)} (quanto?)`);
    }
    else if (i.bloco === "desl") {
      const v = num(i.txt), a = Math.max(5, Math.floor(v / 10) * 10 - (v % 10 ? 0 : 5)), tipo = semValor(i.txt).replace(/\s*pés$/, "");
      por(i, r >= 2 && Number.isFinite(v) ? `${tipo}, uns ${a} a ${a + 10} pés` : tipo);
    }
    else if (i.bloco === "sent" && i.k !== "percepcao" && r >= 2) por(i, i.txt);
  }
  return out;
}

/** O que a leitura mostra sem dúvida: nas lendas não há retrato, e só parte dos traços. */
export function ensinaDoLivro(chaves, itens, tipos = [], quem = "") {
  const r = relatoDaFicha(itens);
  return r ? chaves : chaves.filter(k => k !== "img" && (!k.startsWith("traco:") || tipos.includes(k.slice(6)) || fala(0, `${quem}${k}`)));
}

/** O que o teste de estudo confirma: o que o livro conta por alto e, conforme o relato, ataques e habilidades. */
export function chavesDoEstudo(itens, estimado = {}, grau = 2) {
  if (grau < 2) return [];
  const r = relatoDaFicha(itens), mais = grau >= 3 ? (r >= 2 ? ["atq", "acao", "pass"] : r === 1 ? ["atq", "acao"] : ["atq"]) : r === 3 ? ["atq"] : [];
  return itens.filter(i => i.k in estimado || mais.includes(i.bloco)).map(i => i.k);
}

// ---- Famílias: filhote, jovem, adulto, ancião ----------------------------------
const IDADES = [
  ["wyrmling", 0], ["hatchling", 0], ["filhote", 0], ["young", 1], ["jovem", 1], ["adult", 2], ["adulto", 2], ["adulta", 2],
  ["ancient", 3], ["anciao", 3], ["ancia", 3], ["archdragon", 4], ["arquidragao", 4]
];
export const NOME_IDADE = ["Filhote", "Jovem", "Adulto", "Ancião", "Arquidragão"];
/** "Horned Dragon (Young, Spellcaster)" → { base: "horned dragon", idade: 1, conjurador: true }; sem idade, null. */
export function familiaDoNome(nome) {
  const t = semAc(nome);
  const achou = IDADES.find(([p]) => new RegExp(`(^|[^a-z])${p}([^a-z]|$)`).test(t));
  if (!achou) return null;
  if (achou[1] === 4) return { base: t.replace(/archdragon|arquidragao/, " dragon").replace(/spellcaster|conjurador[a]?/g, "").replace(/[^a-z]+/g, " ").trim(), idade: 4, conjurador: /spellcaster|conjurador/.test(t) };
  const base = t.replace(new RegExp(`(^|[^a-z])${achou[0]}(?=[^a-z]|$)`), "$1").replace(/spellcaster|conjurador[a]?/g, "").replace(/[^a-z]+/g, " ").trim();
  return base ? { base, idade: achou[1], conjurador: /spellcaster|conjurador/.test(t) } : null;
}
/** Dos nomes dados, os parentes mais velhos (mesma família, um por idade, do mais novo ao mais velho). */
export function maisVelhos(nome, lista) {
  const f = familiaDoNome(nome);
  if (!f) return [];
  const out = new Map();
  for (const x of lista) {
    const g = familiaDoNome(x.nome);
    if (g && g.base === f.base && g.idade > f.idade && g.conjurador === f.conjurador && !out.has(g.idade)) out.set(g.idade, { ...x, idade: g.idade });
  }
  return [...out.values()].sort((a, b) => a.idade - b.idade);
}
/** Texto com as pistas de um parente mais velho. */
export function pistasDoVelho(idade, itens, quem = "") {
  const e = estimar(itens, { quem }), t = (k) => e.find(i => i.k === k)?.txt;
  const nomes = (b) => e.filter(i => i.bloco === b && !i.k.endsWith("_nenhuma")).map(i => i.txt.replace(" (quanto?)", "")).join(", ");
  const partes = [`${NOME_IDADE[idade] ?? "Mais velho"}: defesa ${t("ca") ?? "?"}; PV ${t("pv") ?? "?"}`];
  for (const [b, r] of [["fraq", "fraqueza"], ["res", "resistência"], ["imu", "imunidade"]]) if (nomes(b)) partes.push(`${r} provável: ${nomes(b)}`);
  return partes.join("; ");
}
/** Ao encontrar o mais velho: o que o grupo já sabe do mais novo vira "provavelmente" (só o que a ficha tem mesmo). */
export function herdar(nome, itens, entradas) {
  const f = familiaDoNome(nome);
  if (!f) return [];
  const novos = entradas.map(e => ({ e, g: familiaDoNome(e.revelado?.nome?.txt) })).filter(x => x.g && x.g.base === f.base && x.g.idade < f.idade);
  const out = new Map();
  for (const { e } of novos) {
    const sabe = { ...(e.estimado ?? {}), ...(e.revelado ?? {}) };
    for (const i of itens) {
      if (!["imu", "fraq", "res"].includes(i.bloco) || i.k.endsWith("_nenhuma") || !(i.k in sabe) || out.has(i.k)) continue;
      out.set(i.k, { ...i, txt: `provavelmente ${semValor(i.txt)}`, origem: e.revelado?.nome?.txt ?? "" });
    }
  }
  return [...out.values()];
}
