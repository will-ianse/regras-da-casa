// =============================================================================
// Livros — regras sem Foundry (testáveis): escolher o conteúdo pelo compêndio,
// perícia de estudo pelos traços, talento para fabricar, preço e limite por dia
// =============================================================================

// Perícias de Recordar Conhecimento por traço de criatura (Player Core)
const PERICIA_TRACO = {
  aberration: ["occultism"], animal: ["nature"], astral: ["occultism"], beast: ["arcana", "nature"], celestial: ["religion"],
  construct: ["arcana", "crafting"], dragon: ["arcana"], dream: ["occultism"], elemental: ["arcana", "nature"], ethereal: ["occultism"],
  fey: ["nature"], fiend: ["religion"], fungus: ["nature"], giant: ["society"], humanoid: ["society"], monitor: ["religion"],
  ooze: ["occultism"], plant: ["nature"], spirit: ["occultism"], undead: ["religion"]
};
/** Perícias que servem para estudar um capítulo: as que cobrem pelo menos metade das criaturas (ou a mais comum). */
export function periciasDoCapitulo(listasDeTracos) {
  const n = {};
  for (const tracos of listasDeTracos) for (const p of new Set((tracos ?? []).flatMap(t => PERICIA_TRACO[t] ?? []))) n[p] = (n[p] ?? 0) + 1;
  const ordem = Object.entries(n).sort((a, b) => b[1] - a[1]);
  const boas = ordem.filter(([, q]) => q >= listasDeTracos.length / 2).map(([p]) => p);
  return boas.length ? boas.slice(0, 3) : ordem.slice(0, 1).map(([p]) => p);
}

/** Talento de Manufatura que a maioria das receitas pede (ou null). */
export const TALENTOS = {
  "alchemical-crafting": "Fabricação Alquímica (Alchemical Crafting)",
  "magical-crafting": "Fabricação Mágica (Magical Crafting)",
  "snare-crafting": "Fabricação de Armadilhas (Snare Crafting)"
};
export function talentoDoCapitulo(listasDeTracos) {
  const conta = { "snare-crafting": 0, "alchemical-crafting": 0, "magical-crafting": 0 };
  for (const t of listasDeTracos) {
    if (t?.includes("snare")) conta["snare-crafting"]++;
    else if (t?.includes("alchemical")) conta["alchemical-crafting"]++;
    else if (t?.includes("magical") || t?.includes("invested")) conta["magical-crafting"]++;
  }
  const [k, q] = Object.entries(conta).sort((a, b) => b[1] - a[1])[0];
  return q > listasDeTracos.length / 2 ? k : null;
}

const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);
/**
 * Filtra entradas do índice de um compêndio (itens ou criaturas).
 * regra: { tipos, categorias, tracos (algum), todos, sem, nivel:[a,b], raridades, uso, nome, semNome, ou, unico }
 */
export function filtrarIndice(indice, regra = {}) {
  const [a, b] = regra.nivel ?? [-1, 30];
  const nome = regra.nome ? new RegExp(regra.nome, "i") : null, semNome = regra.semNome ? new RegExp(regra.semNome, "i") : null;
  const rar = lista(regra.raridades).length ? regra.raridades : ["common", "uncommon"];
  let r = indice.filter(e => {
    const s = e.system ?? {}, tr = lista(s.traits?.value), nv = Number(s.details?.level?.value ?? s.level?.value ?? 0);
    if (nv < a || nv > b) return false;
    if (!rar.includes(s.traits?.rarity ?? "common")) return false;
    if (lista(regra.tipos).length && !regra.tipos.includes(e.type)) return false;
    if (lista(regra.categorias).length && !regra.categorias.includes(s.category)) return false;
    if (regra.especifico && !(s.specific && (s.specific.runes || s.specific.material))) return false; // arma, armadura ou escudo mágico com nome próprio
    if (lista(regra.grupos).length && !regra.grupos.includes(s.group)) return false;
    const temTraco = !lista(regra.tracos).length || regra.tracos.some(t => tr.includes(t)), temNome = !nome || nome.test(e.name);
    if (regra.ou ? !(regra.tracos.some(t => tr.includes(t)) || nome?.test(e.name)) : !(temTraco && temNome)) return false; // `ou`: basta o traço ou o nome
    if (lista(regra.todos).some(t => !tr.includes(t))) return false;
    if (lista(regra.sem).some(t => tr.includes(t))) return false;
    const uso = String(s.usage?.value ?? "");
    if (regra.uso && !new RegExp(regra.uso, "i").test(uso)) return false;
    if (regra.semUso && new RegExp(regra.semUso, "i").test(uso)) return false;
    return !semNome?.test(e.name);
  }).sort((x, y) => (nivelDe(x) - nivelDe(y)) || x.name.localeCompare(y.name));
  const iguais = new Set(); // o mesmo nome em dois livros do PF2e: fica o primeiro
  r = r.filter(e => { const k = e.name.toLowerCase(); return !iguais.has(k) && iguais.add(k); });
  if (regra.unico) { // uma só de cada "Nome (variante)"
    const vistos = new Set();
    r = r.filter(e => { const k = e.name.replace(/\s*\(.*$/, "").toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; });
  }
  return r;
}
export const nivelDe = (e) => Number(e?.system?.details?.level?.value ?? e?.system?.level?.value ?? 0);

/** Preço sugerido (po). Receitas: 80% da soma das fórmulas; bestiário: pelo nível médio das criaturas (o que é raro de ver é caro de ler). */
const PRECO_FORMULA = [0.5, 1, 2, 3, 5, 8, 13, 18, 25, 35, 50, 70, 100, 150, 225, 325, 500, 750, 1200, 2000, 3500];
export function precoSugerido(tipo, niveis) {
  if (!niveis.length) return 1;
  if (tipo === "receitas") return Math.max(1, Math.round(niveis.reduce((s, n) => s + PRECO_FORMULA[Math.max(0, Math.min(20, n))], 0) * 0.8));
  if (tipo === "culinaria") return Math.max(1, Math.round(PRECO_FORMULA[Math.min(20, nivelSugerido(tipo, niveis))] * 1.5)); // livro de cozinha é barato
  return Math.max(5, Math.round(PRECO_FORMULA[Math.min(20, nivelSugerido(tipo, niveis))] * 5));
}
export const nivelSugerido = (tipo, niveis) => (niveis.length ? Math.max(0, Math.round(niveis.reduce((a, b) => a + b, 0) / niveis.length)) : 0);

/** Capítulo comprido demais para um dia de estudo: reparte por nível em capítulos de até `max` fórmulas. */
export function repartir(cap, max = 14) {
  if (cap.itens.length <= max + 2) return [cap]; const l = [...cap.itens].sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)), n = Math.ceil(l.length / max), o = [];
  for (let i = 0; i < n; i++) { const p = l.slice(Math.round(i * l.length / n), Math.round((i + 1) * l.length / n)), a = p[0].l, b = p.at(-1).l; o.push({ ...cap, nome: `${cap.nome}, parte ${i + 1} (nível ${a === b ? a : `${a} a ${b}`})`, itens: p }); } return o;
}
/** Pasta do livro dentro do compêndio, pelo começo do id. */
const PASTAS = [[/^(runas-|armas-anas-2)/, "Runas"], [/^bombas/, "Bombas"], [/^(boticario|mutagenicos)/, "Elixires e mutagênicos"], [/^venenos/, "Venenos"], [/^pocoes/, "Poções"], [/^(talismas|fulus)/, "Talismãs e fulus"], [/^armadilhas/, "Armadilhas"], [/^municao/, "Munição"], [/^cajados/, "Cajados"], [/^instrumentos/, "Instrumentos"], [/^(vestir|mao-)/, "Roupas e acessórios"], [/^(engenhocas|bancada)/, "Engenhocas"], [/^arreios/, "Arreios e bardas"], [/^esp-armas/, "Armas mágicas com nome"], [/^esp-/, "Armaduras e escudos com nome"], [/^armas-/, "Armas dos povos"],
  [/^b-(goblins|hobgoblins|orcs|gnolls|kobolds|elfos|harpias|mar|brejo|estrada)/, "Povos"], [/^b-(esqueletos|carnicais|fantasmas|vampiros|necrologium)/, "Mortos-vivos"], [/^b-(animais|predadores|dinossauros|insetos)/, "Animais"], [/^b-(feras|licantropos)/, "Feras encantadas"], [/^b-aberracoes/, "Aberrações"], [/^b-(trolls|gigantes)/, "Gigantes"], [/^b-(dragoes|draco)/, "Dragões"], [/^b-(fadas|plantas|megeras)/, "Fadas e plantas"], [/^b-(infernais|celestiais|genios|guias)/, "Outros planos"], [/^b-(construtos|elementais)/, "Construtos e elementais"]];
export const pastaDoLivro = (l) => l?.pasta || PASTAS.find(([r]) => r.test(l?.id ?? ""))?.[1] || "";

/** Dia do jogo (o relógio pode ser negativo). */
export const diaDoJogo = (segundos) => Math.floor(Number(segundos || 0) / 86400);
export const chaveEstudo = (livro, cap) => `${livro}-${cap}`.replace(/[^\w-]+/g, "_");
/** Já tentou hoje? */
export const tentouHoje = (estudos, chave, dia) => estudos?.[chave] === dia;
/** Fórmulas do capítulo que o personagem ainda não tem. */
export function faltam(uuids, conhecidas) { const s = new Set((conhecidas ?? []).map(f => f.uuid)); return [...new Set(uuids)].filter(u => !s.has(u)); }

// ---- Cenário -------------------------------------------------------------------
export const CENARIOS = { golarion: "Golarion (Pathfinder)", faerun: "Forgotten Realms (Faerûn)" };
const LETRA = { golarion: "G", faerun: "F" };
/** Livro (ou regra) com os ajustes do cenário por cima. */
export const noCenario = (d, cen) => { const { cen: por, ...resto } = d ?? {}; return { ...resto, ...(por?.[cen] ?? {}) }; };

// Povos que o PF2e chama por outro nome nos Reinos (só o nome mostrado; a ficha é a mesma)
const NOMES_FAERUN = [
  [/\bKholo\b/g, "Gnoll"], [/\bSedacthy\b/g, "Sahuagin"], [/\bAlghollthu Master\b/g, "Aboleth"], [/\bBoggard\b/g, "Bullywug"], [/\bSerpentfolk\b/g, "Yuan-ti"],
  [/\bAiuvarin\b/g, "Half-Elf"], [/\bDromaar\b/g, "Half-Orc"], [/\bTengu\b/g, "Kenku"], [/\bCatfolk\b/g, "Tabaxi"], [/\bCave Worm\b/g, "Purple Worm"], [/\bAnkhrav\b/g, "Ankheg"],
  [/\bJaathoom Shuyookh\b/g, "Noble Djinni"], [/\bZuhra Shuyookh\b/g, "Noble Efreeti"], [/\bFaydhaan Shuyookh\b/g, "Noble Marid"], [/\bJabali Shuyookh\b/g, "Noble Dao"], [/^Shaitan$/g, "Dao"]
];
export const nomeNoCenario = (nome, cen) => (cen === "faerun" ? NOMES_FAERUN.reduce((n, [r, p]) => n.replace(r, p), String(nome ?? "")) : String(nome ?? ""));

// ---- Textos (lore) ---------------------------------------------------------------
// Seção: { t: parágrafos, r: relatos [mundo, texto, quem], a: acontecimentos [mundo, texto, data], n: notas para o jogador }
/** Só o que vale no cenário. Mundo: "" (os dois), "G" ou "F". */
export function secaoDoCenario(sec, cen) {
  const ok = (x) => !x[0] || x[0] === LETRA[cen], out = {};
  for (const k of ["t", "r", "a", "n"]) { const l = (sec?.[k] ?? []).filter(ok); if (l.length) out[k] = l; }
  return out;
}
export const secaoVazia = (sec) => !["t", "r", "a", "n"].some(k => sec?.[k]?.length);
/** Texto simples do criador → seção. "> relato — quem", "! data | o que houve", "? nota para o jogador", o resto é parágrafo. */
export function lerTexto(bruto) {
  const sec = { t: [], r: [], a: [], n: [] };
  for (const linha of String(bruto ?? "").split("\n").map(l => l.trim()).filter(Boolean)) {
    const m = linha.match(/^([>!?])\s*(.+)$/);
    if (!m) sec.t.push(["", linha]);
    else if (m[1] === ">") { const p = m[2].lastIndexOf(" — "); sec.r.push(p > 0 ? ["", m[2].slice(0, p), m[2].slice(p + 3)] : ["", m[2]]); }
    else if (m[1] === "!") { const [d, ...x] = m[2].split("|"); sec.a.push(x.length ? ["", x.join("|").trim(), d.trim()] : ["", m[2]]); }
    else sec.n.push(["", m[2]]);
  }
  return Object.fromEntries(Object.entries(sec).filter(([, v]) => v.length));
}
export function escreverTexto(sec) {
  return [...(sec?.t ?? []).map(x => x[1]), ...(sec?.a ?? []).map(x => `! ${x[2] ? `${x[2]} | ` : ""}${x[1]}`), ...(sec?.r ?? []).map(x => `> ${x[1]}${x[2] ? ` — ${x[2]}` : ""}`), ...(sec?.n ?? []).map(x => `? ${x[1]}`)].join("\n");
}
