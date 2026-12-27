// =============================================================================
// Contagem de perícias — contas puras, sem Foundry.
//  pericias: [{ k, nome, grau, auto, lore }]  auto = o que classe, antecedente e talentos já dão
//  registro: { [nível]: k }  em que nível cada aumento foi gasto
// =============================================================================
/** Nível mínimo de um aumento para chegar no grau. */
export const MINIMO = { 1: 0, 2: 0, 3: 7, 4: 15 };
const base = (p) => Math.max(1, p.auto ?? 0);
/** Graus acima de Treinado que não vieram prontos: cada um custa um aumento. */
export const degraus = (p) => Math.max(0, p.grau - base(p));
const escolhida = (p) => !(p.auto > 0) && p.grau >= 1;

export function calcular({ nivel = 1, adicionais = 0, niveis = [], int = 0, dobradas = 0, extras = 0, pericias = [], registro = {} } = {}) {
  const livres = Math.max(0, adicionais + Math.max(0, int) + dobradas + extras), escolhidas = pericias.filter(escolhida).length, usadas = Math.min(escolhidas, livres), alem = escolhidas - usadas;
  const abertos = niveis.filter(n => n <= nivel).sort((a, b) => a - b), gastos = pericias.reduce((s, p) => s + degraus(p), 0) + alem;
  // Um registro só vale se a perícia tem mesmo tantos graus comprados. A folga é das treinadas além das livres.
  let folga = alem; const conta = {}, linhas = abertos.map(n => {
    const p = pericias.find(x => x.k === registro[n]); if (!p) return { nivel: n, k: null };
    conta[p.k] = (conta[p.k] ?? 0) + 1; const cabe = degraus(p); let vale = conta[p.k] <= cabe; if (!vale && escolhida(p) && folga > 0 && conta[p.k] === cabe + 1) { folga--; vale = true; }
    return vale ? { nivel: n, k: p.k } : { nivel: n, k: null };
  });
  for (const l of linhas) if (l.k) { const p = pericias.find(x => x.k === l.k), n = linhas.filter(x => x.k === l.k).indexOf(l), tot = linhas.filter(x => x.k === l.k).length; l.grau = Math.max(1, tot > degraus(p) ? n + 1 : base(p) + n + 1); l.cedo = l.nivel < (MINIMO[l.grau] ?? 0); }
  const anotados = linhas.filter(l => l.k).length;
  return { livres, escolhidas, usadas, faltamTreinar: livres - usadas, alem, aumentos: abertos.length, gastos, faltamAumentar: Math.max(0, abertos.length - gastos), passou: Math.max(0, gastos - abertos.length), linhas, semNivel: Math.max(0, gastos - anotados), proximo: niveis.filter(n => n > nivel).sort((a, b) => a - b)[0] ?? null };
}
/** Os aumentos comprados que ainda não têm nível (preferida: a treinada que acabou de subir): [{ k, grau, min }], cada perícia em ordem de grau. */
export function semAnotar(d, preferida = null) {
  const c = calcular(d), tem = {}; for (const l of c.linhas) if (l.k) tem[l.k] = (tem[l.k] ?? 0) + 1; const out = [];
  let alem = c.alem; for (const p of d.pericias) { const n = degraus(p), t = tem[p.k] ?? 0; if (t > n) { alem--; continue; } for (let i = t; i < n; i++) out.push({ k: p.k, grau: base(p) + i + 1, min: MINIMO[base(p) + i + 1] ?? 0 }); }
  if (alem > 0) for (const p of d.pericias.filter(x => escolhida(x) && !degraus(x) && !tem[x.k]).sort((a, b) => (a.k === preferida) - (b.k === preferida)).slice(-alem)) out.push({ k: p.k, grau: 1, min: 0 });
  return out;
}
/** Um palpite de quando cada um foi gasto: os graus altos primeiro, sem furar o nível mínimo. Só preenche os vazios. */
export function palpite(d) {
  const out = { ...d.registro }, c = calcular(d); for (const l of c.linhas) if (!l.k) delete out[l.nivel]; const resta = semAnotar(d);
  for (const l of c.linhas) { if (l.k) continue; const prontos = resta.filter((x, i) => x.min <= l.nivel && resta.findIndex(y => y.k === x.k) === i); if (!prontos.length) continue; const quantos = (k) => resta.filter(x => x.k === k).length, m = prontos.sort((a, b) => quantos(b.k) - quantos(a.k))[0]; out[l.nivel] = m.k; resta.splice(resta.indexOf(m), 1); }
  return out;
}
/** A perícia k acabou de subir: em que nível anotar (null = era treinamento livre, ou não sobrou nível). */
export function nivelPara(d, k) { const s = semAnotar(d, k).find(x => x.k === k); if (!s) return null; const c = calcular(d), v = c.linhas.filter(l => !l.k).map(l => l.nivel); return v.find(n => n >= s.min) ?? null; }
/** Perícias dadas duas vezes (classe e antecedente, por exemplo): cada repetição vale outra à escolha. */
export const repetidas = (listas) => { const l = listas.flatMap(x => [...new Set(x)]); return l.length - new Set(l).size; };
/** Quantas perícias à escolha o texto promete de uma vez (1 a 3). */
export const quantasDa = (html) => { const t = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), m = t.match(/\b(two|three|2|3)\b[^.]{0,40}\bskills? of your choice/i) ?? t.match(/choose (two|three|2|3)\b[^.]{0,30}\bskills/i); return m ? (/three|3/i.test(m[1]) ? 3 : 2) : 1; };
/** De onde vêm as perícias a mais. candidatos: [{ id, nome, sugere, n }]; dar: { [id]: quantas }; extras: número solto de antes das caixinhas.
 *  O número antigo entra sozinho nos candidatos sugeridos; o que sobra fica em "solto". */
export function fontesExtras(candidatos, dar = null, extras = 0) {
  const d = {}; let solto = Math.max(0, extras); for (const c of candidatos) if (dar?.[c.id] > 0) d[c.id] = Math.min(4, dar[c.id]);
  if (!dar) for (const c of candidatos) if (c.sugere && solto > 0) { d[c.id] = Math.min(solto, c.n); solto -= d[c.id]; }
  return { dar: d, solto, total: solto + Object.values(d).reduce((a, b) => a + b, 0) };
}
/** O texto dá uma perícia à escolha? (só para avisar o jogador de onde pode vir uma a mais) */
export const daPericia = (html) => { const t = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); return /(trained|expert) in[^.]{0,90}skills? of your choice|skills? of your choice[^.]{0,40}trained|instead become trained|already trained[^.]{0,80}(become|choose|select)/i.test(t); };
