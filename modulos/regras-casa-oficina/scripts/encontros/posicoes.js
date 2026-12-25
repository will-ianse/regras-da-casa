// Construtor de encontros — onde cada criatura começa (puro). Célula = [coluna, linha]; distâncias em pés.
export const chave = (x, y) => `${x},${y}`;
const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Até onde se chega andando a partir de "ini". passa(a, b): dá para ir de a até b (vizinhas)? Cede a vez de tempos em tempos (generator). → Map chave → { x, y, dist } */
export function* inundar(ini, passa, limite = 120, passo = 5) {
  const feito = new Map(), baldes = [[]], por = (d, c) => { const i = Math.round(d / 2.5); (baldes[i] ??= []).push(c); }; por(0, ini); let n = 0;
  for (let i = 0; i < baldes.length; i++) for (const c of baldes[i] ?? []) {
    const k = chave(c[0], c[1]); if (feito.has(k)) continue; const d = i * 2.5; feito.set(k, { x: c[0], y: c[1], dist: d }); if (++n % 40 === 0) yield n;
    for (const [dx, dy] of VIZ) { const v = [c[0] + dx, c[1] + dy], nd = d + (dx && dy ? passo * 1.5 : passo); if (nd <= limite && !feito.has(chave(...v)) && passa(c, v)) por(nd, v); }
  }
  return feito;
}
/** Passagem estreita: fechada dos dois lados, em pé ou deitada. */
export const estreita = (c, passa) => { const f = (dx, dy) => !passa([c.x, c.y], [c.x + dx, c.y + dy]); return (f(1, 0) && f(-1, 0)) || (f(0, 1) && f(0, -1)); };
const sorte = (s, x, y) => { let h = (s * 374761393 + x * 668265263 + y * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const longeDe = (a, b) => 5 * Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * cels: Map chave → { x, y, dist, ve (0 a 4 cantos à vista da entrada), estreita }.
 * itens: [{ id, papel, marca, tam (quadrados), alcance, perigo }]. modo: guarda | emboscada | distraidos.
 * ocupadas: Set de chaves. passa: para criatura grande não atravessar parede. → { pos: { id: [x, y] }, avisos: [] }
 */
export function posicionar(cels, itens, { entrada, modo = "guarda", min = 30, semente = 1, ocupadas = new Set(), passa = () => true } = {}) {
  const pos = {}, avisos = [], postos = [], todas = [...cels.values()], maxD = Math.max(0, ...todas.map(c => c.dist));
  let m = min; if (todas.filter(c => c.dist >= m).length < itens.reduce((s, i) => s + (i.tam ?? 1) ** 2, 0)) { m = Math.min(min, Math.max(5, Math.floor(maxD * 0.5 / 5) * 5)); if (m < min) avisos.push(`Pouco espaço: a distância da entrada caiu para ${m} pés.`); }
  if (modo === "emboscada" && !todas.some(c => c.dist >= m && !c.ve)) avisos.push("Não há canto escondido da entrada nesta área.");
  const usadas = new Set(ocupadas), fundo = Math.max(m, maxD), livres = todas.filter(c => c.dist >= m), eixo = (() => { let x = 0, y = 0; for (const c of livres) { x += c.x - entrada[0]; y += c.y - entrada[1]; } const l = Math.hypot(x, y) || 1; return [x / l, y / l]; })();
  const lado = (c) => { const dx = c.x - entrada[0], dy = c.y - entrada[1], l = Math.hypot(dx, dy) || 1; return Math.abs(dx * eixo[1] - dy * eixo[0]) / l; };
  const sementes = []; if (modo === "distraidos") { const quer = Math.max(1, Math.ceil(itens.length / 3)); for (const c of [...livres].sort((a, b) => sorte(semente, a.x, a.y) - sorte(semente, b.x, b.y))) { if (sementes.length >= quer) break; if (sementes.every(s => longeDe(s, c) >= 25) || !sementes.length) sementes.push(c); } }
  const cabe = (c, t) => { const l = []; for (let i = 0; i < t; i++) for (let j = 0; j < t; j++) { const x = c.x + i, y = c.y + j, q = cels.get(chave(x, y)); if (!q || usadas.has(chave(x, y))) return null; if (i && !passa([x - 1, y], [x, y])) return null; if (j && !passa([x, y - 1], [x, y])) return null; l.push(q); } return l; };
  const perto = (v, ideal, k) => -Math.abs(v - ideal) / k;
  function nota(it, l) {
    const c = l[0], d = Math.min(...l.map(q => q.dist)), ve = Math.max(...l.map(q => q.ve)), frentes = postos.filter(p => p.it.papel === "frente" && !p.it.marca), dF = frentes.length ? frentes.reduce((s, p) => s + p.d, 0) / frentes.length : m + 10;
    if (d < m && !it.perigo) return -Infinity; let n = sorte(semente, c.x, c.y) * 1.2; const chefe = it.marca === "chefe", lacaio = it.marca === "lacaio", vizinhos = postos.filter(p => longeDe(p.c, c) <= 5 * Math.max(1, p.it.tam ?? 1)).length;
    if (modo === "distraidos") { n -= Math.min(...sementes.map(s => longeDe(s, c))) / 5; if (chefe) n += d / 20; return n; }
    if (it.perigo) return n + (l.some(q => q.estreita) ? 4 : 0) + perto(d, m, 10) - lado(c) * 2;
    if (modo === "emboscada") n += ve ? -2 - ve * 1.5 : 6;
    if (chefe) { n += perto(d, Math.min(fundo, Math.max(dF + 25, fundo * 0.75)), 12); if (vizinhos) n += 1.5; if (modo !== "emboscada" && ve) n += 0.5; return n; }
    if (it.papel === "frente") { n += perto(d, m + 10, 8); if (modo === "guarda") { if (l.some(q => q.estreita)) n += 2.5; n += ve ? 1.5 : -2; n -= lado(c) * 2; } }
    else if (it.papel === "flanqueador") { n += perto(d, Math.min(fundo, m + 15), 12) + lado(c) * 3; if (modo === "guarda") n += ve ? -ve * 0.8 : 3; }
    else { const alvo = Math.min(fundo, Math.max(dF + 15, Math.min((it.alcance || (it.papel === "conjurador" ? 30 : 60)), 60))); n += perto(d, alvo, 10) + (d <= dF ? -3 : 0); if (modo === "guarda") n += (ve ? 3 : -4) + (ve && ve < 4 ? 2 : 0) + (it.papel === "conjurador" && ve < 4 && ve ? 0.5 : 0); if (it.alcance && d > it.alcance) n -= 2; }
    if (lacaio) n -= vizinhos * 2; else if (it.papel !== "frente") n -= vizinhos * 0.7;
    return n;
  }
  const ordem = (i) => i.perigo ? 0 : i.marca === "chefe" ? 3 : i.papel === "frente" ? 1 : i.papel === "flanqueador" ? 5 : 4;
  for (const it of [...itens].sort((a, b) => (b.tam ?? 1) - (a.tam ?? 1) && ((b.tam ?? 1) > 1 || (a.tam ?? 1) > 1) ? (b.tam ?? 1) - (a.tam ?? 1) || ordem(a) - ordem(b) : ordem(a) - ordem(b))) {
    let bom = null; for (const c of todas) { const l = cabe(c, Math.max(1, Math.ceil(it.tam ?? 1))); if (!l) continue; const n = nota(it, l); if (n > -Infinity && (!bom || n > bom.n)) bom = { n, c, l }; }
    if (!bom) { pos[it.id] = null; avisos.push(`${it.nome ?? "Uma criatura"} não coube na área.`); continue; }
    pos[it.id] = [bom.c.x, bom.c.y]; for (const q of bom.l) usadas.add(chave(q.x, q.y)); postos.push({ it, c: bom.c, d: Math.min(...bom.l.map(q => q.dist)) });
  }
  return { pos, avisos: [...new Set(avisos)] };
}
/** Nível com o ajuste do PF2e: elite soma 1 (2 se era −1 ou 0); fraco tira 1 (2 se era 1). */
export const nivelAjustado = (n, a) => a > 0 ? n + (n <= 0 ? 2 : 1) : a < 0 ? n - (n === 1 ? 2 : 1) : n;
