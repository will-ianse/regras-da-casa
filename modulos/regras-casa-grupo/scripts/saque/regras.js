// =============================================================================
// Saque — contas puras: que tipo de corpo é, quanto dinheiro leva, que bugiganga
// aparece e quanto couro rende.
// =============================================================================
import { BUGIGANGAS, DO_LUGAR, TIPOS } from "./tabelas.js";

const TRACOS = [["morto", ["undead"]], ["dragao", ["dragon"]], ["constructo", ["construct"]], ["gosma", ["ooze"]], ["elemental", ["elemental"]], ["planta", ["plant", "fungus"]], ["infero", ["fiend", "celestial", "demon", "devil", "daemon", "angel", "monitor"]], ["fada", ["fey"]], ["estranho", ["aberration"]], ["gente", ["humanoid", "giant"]]];
/** b vem de bichoDe(ator); classe vem da Cozinha (fera, inseto, casca…). */
export function tipoDe(b, classe = null) { for (const [t, l] of TRACOS) if (l.some(x => b.tracos.includes(x))) return t; return ["inseto", "casca"].includes(classe) ? "bicho" : "fera"; }

/** Moedas esperadas de um nível inteiro, para 4 personagens (tabela de tesouro do PF2e), e o tesouro total. */
export const MOEDAS_NIVEL = [0, 40, 70, 120, 200, 320, 500, 720, 1000, 1400, 2000, 2800, 4000, 6000, 9000, 13000, 20000, 30000, 48000, 80000, 140000];
export const TESOURO_NIVEL = [0, 175, 300, 500, 850, 1350, 2000, 2900, 4000, 5700, 8000, 11500, 16500, 25000, 36500, 54500, 82500, 128000, 208000, 355000, 490000];
const nv = (n) => Math.min(20, Math.max(1, Math.round(Number(n) || 1)));
/** Quanto sai dos corpos. As Pedras de Essência já são tesouro, por isso o padrão é pouco.
 *  moedas: % do dinheiro do nível; chance: % de cada corpo ter bugiganga; max: bugigangas por leva; couro: rendimento. */
export const QUANTO = { nada: { nome: "Só o que está na ficha", moedas: 0, chance: 0, max: 0, couro: 0.5 }, pouco: { nome: "Pouco", moedas: 10, chance: 30, max: 2, couro: 0.5 }, medio: { nome: "Médio", moedas: 25, chance: 60, max: 4, couro: 1 }, muito: { nome: "Muito", moedas: 50, chance: 100, max: 99, couro: 1.5 } };

/** XP da criatura para o grupo: é a fatia do nível que ela representa. */
export function xpDe(nivel, grupo) { const d = nivel - grupo; return d < -4 ? 0 : [10, 15, 20, 30, 40, 60, 80, 120, 160][Math.min(8, d + 4)]; }
/** Moedas que um corpo leva, em peças de cobre. pct = quanto do dinheiro do nível vem dos corpos. */
export function moedasDe(tipo, nivel, grupo, pct = 10, sorte = 0.5) {
  const fator = tipo === "gente" ? 1 : tipo === "morto" ? 0.4 : 0; if (!fator) return 0;
  return Math.round(MOEDAS_NIVEL[nv(grupo)] * 100 * xpDe(nivel, nv(grupo)) / 1000 * pct / 100 * fator * (0.7 + 0.6 * sorte));
}
/** Cobre → { gp, sp, cp }. */
export const trocar = (cp) => { const n = Math.max(0, Math.round(cp)); return { gp: Math.floor(n / 100), sp: Math.floor(n % 100 / 10), cp: n % 10 }; };
export const emCobre = (m) => (Number(m?.pp) || 0) * 1000 + (Number(m?.gp) || 0) * 100 + (Number(m?.sp) || 0) * 10 + (Number(m?.cp) || 0);
export const textoMoedas = (m) => [["pp", "pl"], ["gp", "po"], ["sp", "pp"], ["cp", "pc"]].filter(([k]) => m?.[k] > 0).map(([k, n]) => `${m[k]} ${n}`).join(", ");
/** Divide em partes iguais; o cobre que sobra vai para os primeiros. */
export function dividir(moedas, n) { const t = emCobre(moedas); return n < 1 ? [] : Array.from({ length: n }, (_, i) => trocar(Math.floor(t / n) + (i < t % n ? 1 : 0))); }

/** Lista do Mestre: "# gente" abre um grupo; cada linha é "Nome | descrição | valor em po". Sem grupo, vale para todos. */
export function lerLista(texto) {
  const r = {}; let g = "todos"; const chave = (s) => { const x = s.toLowerCase().trim(); return x in TIPOS || x in DO_LUGAR ? x : Object.keys(TIPOS).find(k => TIPOS[k].toLowerCase().startsWith(x)) ?? "todos"; };
  for (const l of String(texto ?? "").split("\n").map(x => x.trim()).filter(Boolean)) { if (l[0] === "#") { g = chave(l.slice(1)); continue; } const [n, d = "", v = ""] = l.split("|").map(x => x.trim()); if (n) (r[g] ??= []).push([n, d, null, Number(v.replace(",", ".")) || 0]); }
  return r;
}
/** Bugigangas de um corpo. rnd: função 0..1. Não repete o que está em "ja" (nomes). */
export function bugigangasDe(tipo, nivel, lugar, minhas = {}, rnd = Math.random, ja = new Set(), chance = 100) {
  const base = [...(BUGIGANGAS[tipo] ?? []), ...(minhas[tipo] ?? []), ...(minhas.todos ?? []), ...(["gente", "morto"].includes(tipo) ? [...(DO_LUGAR[lugar] ?? []), ...(minhas[lugar] ?? [])] : [])].filter(x => !ja.has(x[0]));
  const n = rnd() * 100 >= chance ? 0 : tipo === "gente" ? (chance >= 100 && rnd() < 0.35 ? 2 : 1) : rnd() < 0.6 ? 1 : 0, r = [];
  for (let i = 0; i < n && base.length; i++) { const [nome, desc, img, valor] = base.splice(Math.floor(rnd() * base.length), 1)[0]; ja.add(nome); r.push({ nome, desc, img, valor: valor || Math.max(0.1, Math.round((0.1 + rnd() * 0.4) * (Math.max(0, nivel) + 1) * 10) / 10) }); }
  return r;
}

// ---- Couro ------------------------------------------------------------------------------
const RETALHOS = { tiny: 0, sm: 1, med: 2, lg: 5, huge: 10, grg: 20 }, COM_PELE = ["fera", "reptil", "dragao"];
export const temPele = (b, classe) => (classe ? COM_PELE.includes(classe) : b.tracos.includes("dragon")) && RETALHOS[b.tamanho] > 0;
/** Material da tabela de Materiais que a pele vira (null = pele comum, só para vender). */
export function materialDaPele(b) {
  if (b.tracos.includes("dragon")) return b.nivel >= 13 ? "couro-dragao-alto" : b.nivel >= 7 ? "couro-dragao-padrao" : null;
  return b.nivel >= 14 && ["huge", "grg"].includes(b.tamanho) ? "couro-ancestral" : b.nivel >= 6 ? "couro-monstro" : null;
}
/** Quanto rende: { pele, retalho }. Dez retalhos são uma pele (1 de Volume). grau 3..0. */
export function couroDe(tamanho, grau, fator = 1) { const n = Math.floor((RETALHOS[tamanho] ?? 0) * [0, 0.5, 1, 1.5][grau] * fator) || (grau >= 1 && RETALHOS[tamanho] ? 1 : 0); return { pele: Math.floor(n / 10), retalho: n % 10 }; }
/** Preço de uma pele comum, em po. */
export const precoPele = (nivel, tamanho) => Math.max(0.2, Math.round((Math.max(0, nivel) + 1) * (RETALHOS[tamanho] ?? 1) * 0.2 * 10) / 10);
