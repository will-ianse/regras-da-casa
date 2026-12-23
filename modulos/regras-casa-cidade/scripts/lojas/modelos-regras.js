// =============================================================================
// Lojas prontas — contas puras (sem Foundry): monta uma loja a partir de um
// modelo, do tamanho do lugar e do índice do compêndio. Testes em tests/lojas/.
// =============================================================================
import { filtrar, sortear, sortearPorCategoria, ordenar } from "./gerador.js";

/** nivel = nível máximo na prateleira (até +2 vira encomenda); caixa em po. */
export const PORTES = {
  aldeia: { nome: "Aldeia (até 400 pessoas)", nivel: 2, caixa: 20, estoque: 0.5, reposicao: 7, dono: "da aldeia" },
  vila: { nome: "Vila (até 2.000)", nivel: 4, caixa: 60, estoque: 1, reposicao: 4, dono: "da vila" },
  cidade: { nome: "Cidade (até 25.000)", nivel: 8, caixa: 250, estoque: 2, reposicao: 2, dono: "da cidade" },
  metropole: { nome: "Metrópole", nivel: 14, caixa: 1000, estoque: 3, reposicao: 1, dono: "da metrópole" }
};
/** Lojas que costumam existir em cada tamanho de lugar. */
export const DE_COSTUME = {
  aldeia: ["taverna", "armazem", "ferreiro", "herbanario"],
  vila: ["taverna", "armazem", "ferreiro", "herbanario", "templo", "estabulo", "arqueiro", "padaria", "acougue", "cervejaria"],
  cidade: ["taverna", "armazem", "ferreiro", "templo", "estabulo", "arqueiro", "alquimista", "alfaiate", "escriba", "joalheiro", "magia", "banhos", "padaria", "acougue", "cervejaria", "livraria", "cartografo"],
  metropole: ["taverna", "armazem", "ferreiro", "templo", "estabulo", "arqueiro", "alquimista", "alfaiate", "escriba", "joalheiro", "magia", "banhos", "herbanario", "mercado-negro", "padaria", "acougue", "cervejaria", "livraria", "cartografo"]
};
const NOMES = "Adran Alda Aurek Bela Berto Brisa Calen Celina Corvo Dalia Dorn Edda Elmo Erna Falco Fiora Gared Gilda Hale Hilda Ivo Isolda Jarek Jorina Kaspar Kira Lem Lucina Marek Mirta Nando Nessa Olin Orla Perrin Petra Quim Rosalva Rurik Sabela Tavin Tilda Ulfe Una Vasco Vera Wendel Yara Zeno Zita".split(" ");
const SOBRENOMES = ["Barrabrasa", "Boaventura", "Brejo", "Caldeira", "Carvalho-Torto", "Cinzafria", "da Ponte", "do Vau", "Dedoleve", "Ferrolho", "Folhasseca", "Fundo-de-Copo", "Lanterna", "Lobato", "Maré", "Meia-Lua", "Moinho", "Mãofirme", "Noitecalma", "Olmo", "Pedralva", "Pescoço-Longo", "Quatroventos", "Queijomofo", "Rabo-de-Raposa", "Ribeira", "Riso", "Salgueiro", "Sete-Sinos", "Silvestre", "Tamanco", "Trigueiro", "Três-Dedos", "Ventania", "Vinhas"];

const MODELO_DO_NOME = [
  ["cervejaria", /cervej|brew|destilari/], ["acougue", /acougue|\bcarnes?\b|butcher|meat/], ["cartografo", /cartograf|\bmapas?\b|caminho (do|para o) norte|rumo ao norte|way north|\bmaps?\b/], ["livraria", /livr|\bsebo\b|book|goblin curioso|curious goblin/], ["padaria", /padari|\bpaes\b|bakery|confeitari/],
  ["arqueiro", /curtume|tanner|\bcouros?\b|arcos|arquei|fletcher/], ["ferreiro", /ferrari|ferreir|serralh|fechadura|chaveir|locksmith|smith|armeir|arsenal|armory|armaria|\barmas\b/], ["alfaiate", /alfaiat|roupas|cloth|tecel|tecid|costur|weaver/], ["joalheiro", /joalh|jewel|penhor|ourives/], ["estabulo", /estabul|stable|cavalaric/],
  ["herbanario", /\bervas?\b|herbal|herban|curandeir|hannah/], ["alquimista", /alquim|botic|apothec|bottled|solucoes engarraf|bicho-bola|tatuzinho|pillbug/], ["templo", /catedral|cathedral|templo|temple|igreja|capela|santuario/], ["taverna", /tavern|estalag|hospedari|peixe-prego|hagfish|white deer|veado branco|\binn\b|taproom|cantina/],
  ["porto", /\bdocas?\b|pesca|\bpeix|fishmarket|nautic|estaleiro|shipyard/], ["banhos", /\bbanhos?\b|barbeir|bathhouse/], ["magia", /\bmagi[ac]|feathered serpent|serpente emplumada|arcano/], ["escriba", /escrib|scribe|tabeli/], ["armazem", /armazem|general store|mercearia|grocer|emporio|loja geral|secos e molhados|mercado/]
];
const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Modelo que combina com o nome do lugar, ou null. */
export const modeloDoNome = (nome) => { const n = semAcento(nome); return MODELO_DO_NOME.find(([, re]) => re.test(n))?.[0] ?? null; };
/** A loja que já existe para este lugar: mesmo nome (com ou sem "de Sandpoint") ou um nome dentro do outro. */
export function lojaDoNome(nome, lojas) {
  const limpa = (t) => semAcento(t).replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\b(o|a|os|as|de|da|do|das|dos|the|of|loja)\b/g, " ").replace(/\s+/g, " ").trim(), n = limpa(nome); if (n.length < 4) return null;
  const l = lojas.map(x => [x, limpa(x.nome)]).filter(([, m]) => m.length >= 4); return (l.find(([, m]) => m === n) ?? l.find(([, m]) => ` ${m} `.includes(` ${n} `) || ` ${n} `.includes(` ${m} `)))?.[0] ?? null;
}

const um = (l, rng) => l[Math.floor(rng() * l.length)];
export const nomeDeDono = (rng = Math.random) => `${um(NOMES, rng)} ${um(SOBRENOMES, rng)}`;
/** Nome de loja que ainda não foi usado (se der). */
export function nomeDeLoja(modelo, usados = [], rng = Math.random) {
  const livres = modelo.nomes.filter(n => !usados.includes(n)); return um(livres.length ? livres : modelo.nomes, rng);
}
/** Frase com maiúscula no começo e ponto no fim. */
const frase = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?”]$/.test(s) ? "" : ".") : "");

/** Runas soltas e cajados não caem no sorteio da prateleira. */
const ehRunaOuCajado = (e) => String(e.system?.usage?.value ?? "").startsWith("etched") || (e.system?.traits?.value ?? []).includes("staff");

/**
 * Monta a loja. indice: entradas do compêndio com system.slug/level/price/traits.
 * Devolve { loja, caixa, faltam: [slugs que o compêndio não tem] }.
 */
export function montarLoja(modelo, { porte = "vila", local = "", nome, dono, id, indice = [], slugDe = (s) => s, rng = Math.random } = {}) {
  const p = PORTES[porte] ?? PORTES.vila, por = new Map(), faltam = [];
  for (const e of indice) { const s = e.system?.slug || slugDe(e.name); if (s && !por.has(s)) por.set(s, e); }
  const nivelDe = (i) => i.nv ?? Number(por.get(i.item?.slug)?.system?.level?.value ?? 0);
  const secoes = [], itens = [], encomenda = [], querLivros = [];
  for (const { sorteia, achados, livros, ...sec } of modelo.secoes) {
    let l = modelo.itens.filter(i => i.secao === sec.id);
    if (sorteia) { const s = new Set(sortear(l, sorteia, rng)); l = l.filter(i => s.has(i) || i.preco?.cp === 0); }
    let n = 0;
    for (const { nv, ...i } of l) {
      if (i.item?.slug && !por.has(i.item.slug)) { faltam.push(i.item.slug); continue; }
      const nivel = nivelDe({ nv, ...i }), porEncomenda = !!i.item && !!i.estoque;
      if (nivel > p.nivel + (porEncomenda ? 2 : 0)) continue;
      const novo = structuredClone(i);
      if (i.item?.slug) novo.item.nome = por.get(i.item.slug).name;
      if (nivel > p.nivel) { delete novo.estoque; encomenda.push({ ...novo, secao: "encomenda", dias: 5 + nivel * 2 }); continue; }
      if (novo.estoque) { novo.estoque = Math.max(1, Math.round(novo.estoque * p.estoque)); novo.reposicao = p.reposicao + (nivel >= 3 ? 5 : 0); }
      itens.push(novo); n++;
    }
    if (achados) {
      const ja = new Set([...itens, ...encomenda].map(i => i.item?.slug)), cats = achados.categorias;
      const base = filtrar(indice, { categorias: cats, nivelMin: Math.max(0, p.nivel - 5), nivelMax: p.nivel }).filter(e => !ja.has(e.system?.slug || slugDe(e.name)) && !ehRunaOuCajado(e));
      for (const e of ordenar(sortearPorCategoria(base, achados.n + (p.estoque > 1 ? 2 : 0), cats, rng))) {
        const slug = e.system?.slug || slugDe(e.name);
        itens.push({ id: `a-${slug}`, secao: sec.id, nome: e.name, tipo: "item", item: { slug, nome: e.name }, estoque: 1, desc: "" }); n++;
      }
    }
    if (livros) querLivros.push({ secao: sec.id, n: Math.max(3, Math.round(livros * Math.min(2, p.estoque))), nivel: p.nivel });
    if (n) secoes.push(sec);
  }
  if (encomenda.length) { secoes.push({ id: "encomenda", nome: "Por encomenda", icone: "fa-hourglass-half", ...(modelo.secoes.every(s => s.secreta) ? { secreta: true } : {}) }); itens.push(...encomenda); }
  const po = Math.round(p.caixa * modelo.caixa);
  return {
    faltam, querLivros,
    caixa: { usar: true, somarVendas: true, valor: po * 100, max: Math.round(po * 1.25) * 100, porDia: Math.max(50, Math.round(po * 5)) },
    loja: {
      id, nome: nome || nomeDeLoja(modelo, [], rng), dono: dono || nomeDeDono(rng), verbo: modelo.verbo, categoria: modelo.categoria, local, frase: um(modelo.frases, rng), modelo: modelo.id,
      mostrarEfeitos: true, compra: modelo.pctCompra > 0, ...(modelo.pctCompra ? { pctCompra: modelo.pctCompra } : {}),
      notasMestre: `Jeito: ${frase(um(modelo.jeitos, rng))} Gancho: ${frase(um(modelo.ganchos, rng))}`, secoes, itens
    }
  };
}
