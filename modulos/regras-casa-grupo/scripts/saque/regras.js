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
export const QUANTO = { nada: { nome: "Só o que está na ficha", moedas: 0, chance: 0, max: 0, couro: 1 }, pouco: { nome: "Pouco", moedas: 10, chance: 30, max: 2, couro: 1 }, medio: { nome: "Médio", moedas: 25, chance: 60, max: 4, couro: 1 }, muito: { nome: "Muito", moedas: 50, chance: 100, max: 99, couro: 1.5 } };

/** XP da criatura para o grupo: é a fatia do nível que ela representa. */
export function xpDe(nivel, grupo) { const d = nivel - grupo; return d < -4 ? 0 : [10, 15, 20, 30, 40, 60, 80, 120, 160][Math.min(8, d + 4)]; }
/** Moedas que um corpo leva, em peças de cobre. pct = quanto do dinheiro do nível vem dos corpos. */
export function moedasDe(tipo, nivel, grupo, pct = 10, sorte = 0.5) {
  const fator = tipo === "gente" ? 1 : tipo === "dragao" ? 3 : tipo === "morto" ? 0.4 : 0; if (!fator) return 0;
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
export function bugigangasDe(tipo, nivel, lugar, minhas = {}, rnd = Math.random, ja = new Set(), chance = 100, notavel = false) {
  const base = [...(BUGIGANGAS[tipo] ?? []), ...(minhas[tipo] ?? []), ...(minhas.todos ?? []), ...(["gente", "morto"].includes(tipo) ? [...(DO_LUGAR[lugar] ?? []), ...(minhas[lugar] ?? [])] : [])].filter(x => !ja.has(x[0]));
  const n = notavel ? 1 : rnd() * 100 >= chance ? 0 : tipo === "gente" ? (chance >= 100 && rnd() < 0.35 ? 2 : 1) : rnd() < 0.6 ? 1 : 0, r = [];
  for (let i = 0; i < n && base.length; i++) { const [nome, desc, img, valor] = base.splice(Math.floor(rnd() * base.length), 1)[0]; ja.add(nome); r.push({ nome, desc, img, valor: valor || Math.max(0.1, Math.round((0.1 + rnd() * 0.4) * (Math.max(0, nivel) + 1) * (notavel ? 4 : 1) * 10) / 10) }); }
  return r;
}

// ---- Couro ------------------------------------------------------------------------------
const RETALHOS = { tiny: 0, sm: 2, med: 4, lg: 10, huge: 25, grg: 50 }, COM_PELE = ["fera", "reptil", "dragao"];
export const temPele = (b, classe) => (classe ? COM_PELE.includes(classe) : b.tracos.includes("dragon")) && RETALHOS[b.tamanho] > 0;
/** Material da tabela de Materiais que a pele vira (null = pele comum, só para vender). */
export function materialDaPele(b) {
  if (b.tracos.includes("dragon")) return b.nivel >= 13 ? "couro-dragao-alto" : b.nivel >= 7 ? "couro-dragao-padrao" : null;
  return b.nivel >= 14 && ["huge", "grg"].includes(b.tamanho) ? "couro-ancestral" : b.nivel >= 6 ? "couro-monstro" : null;
}
/** Quanto rende: { pele, retalho }. Dez retalhos são uma pele (1 de Volume). grau 3..0. */
export function couroDe(tamanho, grau, fator = 1) { const n = Math.floor((RETALHOS[tamanho] ?? 0) * [0, 0.5, 1, 1.5][grau] * fator) || (grau >= 1 && RETALHOS[tamanho] ? 1 : 0); return { pele: Math.floor(n / 10), retalho: n % 10 }; }
/** Preço de uma pele comum, em po. */
export const precoPele = (nivel, tamanho) => Math.max(0.2, Math.round((Math.max(0, nivel) + 1) * (RETALHOS[tamanho] ?? 1) * 0.1 * 10) / 10);


// ---- Glândulas: veneno e sopro ------------------------------------------------------------
/** Venenos do PF2e que servem de molde: [nome no compêndio, nível, quem dá]. */
const VENENOS = [["Spear Frog Poison", 1, /frog|toad|sapo|\brã\b/i], ["Giant Centipede Venom", 1, /centipede|centopeia/i], ["Black Adder Venom", 2, /snake|serpent|viper|adder|cobra|naga|serpente/i], ["Spider Venom", 5, /spider|aranha/i], ["Giant Scorpion Venom", 6, /scorpion|escorpi/i], ["Giant Wasp Venom", 7, /wasp|\bbee|hornet|vespa|abelha/i], ["Wyvern Poison", 8, /wyvern|drake/i], ["Cave Worm Venom", 12, /worm|verme/i]];
const BOMBAS = { acid: "Acid Flask", fire: "Alchemist's Fire", cold: "Frost Vial", electricity: "Bottled Lightning", sonic: "Blasting Stone" }, FORCA = [["Major", 17], ["Greater", 11], ["Moderate", 3], ["Lesser", 1]];
export const GLANDULAS = { poison: { nome: "veneno", item: "Veneno de", curto: "Recolher veneno" }, acid: { nome: "ácido", item: "Glândula de ácido de", curto: "Recolher ácido" }, fire: { nome: "fogo", item: "Bolsa de fogo de", curto: "Recolher bolsa de fogo" }, cold: { nome: "gelo", item: "Glândula de gelo de", curto: "Recolher glândula de gelo" }, electricity: { nome: "eletricidade", item: "Órgão elétrico de", curto: "Recolher órgão elétrico" }, sonic: { nome: "som", item: "Bolsa sônica de", curto: "Recolher bolsa sônica" } };
/** Item do PF2e que a glândula imita, sem passar do nível da criatura. */
export function moldeDe(tipo, nivel, nome = "") {
  if (tipo === "poison") { const serve = VENENOS.filter(v => v[1] <= Math.max(1, nivel)), dele = serve.filter(v => v[2].test(nome)).at(-1); return dele && nivel - dele[1] < 6 ? dele[0] : serve.at(-1)[0]; }
  return BOMBAS[tipo] ? `${BOMBAS[tipo]} (${FORCA.find(([, n]) => n <= Math.max(1, nivel))[0]})` : null;
}
/** Doses pelo grau (3..0) e tamanho. */
export const dosesDe = (tamanho, grau) => grau < 1 ? 0 : grau === 1 ? 1 : (grau === 3 ? 2 : 1) * (["huge", "grg"].includes(tamanho) ? 2 : 1) + (grau === 2 && tamanho === "lg" ? 1 : grau === 3 && tamanho === "lg" ? 1 : 0);
