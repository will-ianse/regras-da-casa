// =============================================================================
// Mapa de viagem — lugares com descrição: tipos de pino, casar nomes e montar o
// texto de cada página. Lógica pura (testes em tests/viagem/lugares.test.mjs).
// =============================================================================
export const PINOS = {
  capital: { nome: "Capitais", icone: "fa-crown", cor: "#c2453a" },
  cidade: { nome: "Cidades e vilas", icone: "fa-city", cor: "#d99a2b" },
  porto: { nome: "Portos", icone: "fa-anchor", cor: "#3f8fbf" },
  forte: { nome: "Fortalezas", icone: "fa-chess-rook", cor: "#7d8f4a" },
  templo: { nome: "Templos", icone: "fa-place-of-worship", cor: "#8a62b8" },
  ruina: { nome: "Ruínas", icone: "fa-monument", cor: "#97786a" },
  local: { nome: "Pontos de interesse", icone: "fa-star", cor: "#c56aa0" },
  area: { nome: "Regiões e matas", icone: "fa-tree", cor: "#3f7d58" },
  passagem: { nome: "Passagens para outros mapas", icone: "fa-diamond-turn-right", cor: "#35b8a6", interno: true }
};
/** Setas das passagens: giro em graus a partir de "para cima", e onde a volta fica no outro mapa (0 a 1). */
export const SETAS = { n: ["Para cima (norte)", 0, [.5, .94]], ne: ["Cima e direita", 45, [.06, .94]], l: ["Para a direita (leste)", 90, [.05, .5]], se: ["Baixo e direita", 135, [.06, .08]], s: ["Para baixo (sul)", 180, [.5, .08]], so: ["Baixo e esquerda", 225, [.94, .08]], o: ["Para a esquerda (oeste)", 270, [.95, .5]], no: ["Cima e esquerda", 315, [.94, .94]] };
export const OPOSTA = { n: "s", s: "n", l: "o", o: "l", ne: "so", so: "ne", se: "no", no: "se" };
/** De que lado do mapa está o ponto: a seta que a passagem deve ter. fx, fy de 0 a 1. */
export function setaDoLado(fx, fy) { const dx = fx - .5, dy = fy - .5; if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "l" : "o"; return dy > 0 ? "s" : "n"; }
export const norma = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Tipo do pino quando ninguém escolheu: pelo nome. */
export function tipoDoNome(nome) {
  const n = norma(nome);
  if (/\b(floresta|mata|bosque|pantanos?|charcos?|brejo|charneca|montanhas?|montes|picos?|colinas|deserto|vale|lago|rio|ilhas?|geleira|selvas?|planicies?|forest|moor|marsh|mountains|hills|desert)\b/.test(n)) return "area";
  if (/\b(forte|fortaleza|cidadela|castelo|torres?|muralha|portao|keep|citadel|castle|tower)\b/.test(n)) return "forte";
  if (/\b(ruinas?|cripta|cidade dos mortos|masmorra|minas?|crypt|ruins)\b/.test(n)) return "ruina";
  if (/\b(templo|abadia|santuario|mosteiro|temple|abbey)\b/.test(n)) return "templo"; if (/\b(porto|baia|port)\b/.test(n)) return "porto";
  if (/\b(arvore|ponte|poco|pedras?|ninho)\b/.test(n)) return "local"; return "cidade";
}
export const tipoDoPino = (l) => l.cena ? "passagem" : l.tipo in PINOS && l.tipo !== "passagem" ? l.tipo : tipoDoNome(l.nome);
/** Liga cada entrada do arquivo ao pino do mapa pelo nome (ou outro nome). Devolve [{ entrada, pino | null }]. */
export function casar(pinos, entradas) {
  const por = new Map(); for (const p of pinos) if (!por.has(norma(p.nome))) por.set(norma(p.nome), p); const usados = new Set();
  return entradas.map(e => { const pino = [e.nome, ...(e.outros ?? [])].map(n => por.get(norma(n))).find(p => p && !usados.has(p.id)) ?? null; if (pino) usados.add(pino.id); return { entrada: e, pino }; });
}
/** Confere o arquivo. Devolve { ok, erros: [texto], lugares }. */
export function conferir(j) {
  const l = Array.isArray(j) ? j : j?.lugares, erros = []; if (!Array.isArray(l) || !l.length) return { ok: false, erros: ["Não achei a lista \"lugares\"."], lugares: [] };
  const vistos = new Set(), bons = []; l.forEach((x, i) => {
    const q = `Lugar ${i + 1}${x?.nome ? ` (${x.nome})` : ""}`; if (!x || typeof x.nome !== "string" || !x.nome.trim()) return erros.push(`${q}: falta o nome.`); if (vistos.has(norma(x.nome))) return erros.push(`${q}: nome repetido.`); vistos.add(norma(x.nome));
    if (x.tipo && (!(x.tipo in PINOS) || PINOS[x.tipo].interno)) { erros.push(`${q}: tipo "${x.tipo}" não existe; usei o palpite pelo nome.`); x = { ...x, tipo: undefined }; } if (x.pos && !(Array.isArray(x.pos) && x.pos.length === 2 && x.pos.every(v => v >= 0 && v <= 1))) { erros.push(`${q}: "pos" tem de ser dois números de 0 a 1.`); x = { ...x, pos: undefined }; } bons.push(x);
  }); return { ok: bons.length > 0, erros, lugares: bons };
}
const escapar = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Texto simples → HTML. "## " subtítulo, "- " lista, **negrito**, *itálico*, [[Lugar]] vira link. */
export function formatar(t, link = () => null) {
  const dentro = (s) => escapar(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => { const u = link(a.replaceAll("&amp;", "&")); return u ? `@UUID[${u}]{${b ?? a}}` : b ?? a; });
  const o = []; let lista = null; const fecha = () => { if (lista) { o.push(`<ul>${lista.map(x => `<li>${x}</li>`).join("")}</ul>`); lista = null; } };
  for (const cru of (Array.isArray(t) ? t : String(t ?? "").split(/\n+/))) { const l = String(cru).trim(); if (!l) continue; if (l.startsWith("- ")) { (lista ??= []).push(dentro(l.slice(2))); continue; } fecha(); if (l.startsWith("## ")) o.push(`<h3>${dentro(l.slice(3))}</h3>`); else o.push(`<p>${dentro(l)}</p>`); } fecha(); return o.join("");
}
/** O HTML da página de um lugar. segredo: id do bloco que só o Mestre vê. */
export function pagina(e, { link, segredo = "mestre" } = {}) {
  const d = Object.entries({ ...(e.regiao ? { Região: e.regiao } : {}), ...(e.dados ?? {}) }).filter(([, v]) => v);
  return [e.resumo ? `<p class="rotr-lugar-resumo"><em>${formatar(e.resumo, link).replace(/^<p>|<\/p>$/g, "")}</em></p>` : "", d.length ? `<table class="rotr-lugar-dados"><tbody>${d.map(([k, v]) => `<tr><th>${escapar(k)}</th><td>${formatar(v, link).replace(/^<p>|<\/p>$/g, "")}</td></tr>`).join("")}</tbody></table>` : "", formatar(e.texto, link),
    e.mestre ? `<section class="secret" id="secret-${segredo}">${formatar(e.mestre, link)}</section>` : "", /^https:\/\//.test(e.link ?? "") ? `<p class="rotr-lugar-fonte"><a href="${escapar(e.link)}" target="_blank" rel="noopener">Ler mais (site, em inglês)</a></p>` : ""].join("");
}
