// =============================================================================
// Rios do mapa de viagem (contas puras): separar mar e lago de rio, tirar as linhas
// que só acompanham a margem, e descobrir para que lado a água corre.
// =============================================================================
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Água larga do mapa: { L: por quadradinho, 0 = não é, n = número do corpo d'água; corpos: [{ n, mar }] }. Rio pintado de água é fino e não conta. */
export function aguaLarga(m) {
  if (m.larga) return m.larga; const { W, H, g, nomes } = m, A = nomes.indexOf("agua"), n = W * H, L = new Uint16Array(n), miolo = new Uint8Array(n), corpos = [null];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let ok = 1; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && g[b * W + a] !== A) { ok = 0; break; } } miolo[y * W + x] = ok; }
  for (let s = 0; s < n; s++) {
    if (!miolo[s] || L[s]) continue; const id = corpos.length, f = [s]; L[s] = id; let borda = false;
    for (let k = 0; k < f.length; k++) { const i = f[k], x = i % W, y = (i / W) | 0; if (!x || !y || x === W - 1 || y === H - 1) borda = true; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !L[j] && miolo[j]) { L[j] = id; f.push(j); } }
    if (f.length < 4) { for (const i of f) L[i] = 0; continue; } corpos.push({ n: f.length, mar: borda || f.length > n * 0.02 });
    for (const i of f) { const x = i % W, y = (i / W) | 0; for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) if (g[b * W + a] === A && !L[b * W + a]) L[b * W + a] = id; }
  }
  return m.larga = { L, corpos };
}
/** O corpo d'água largo a até r quadradinhos deste ponto (0 = nenhum). */
export function aguaPerto(m, [x, y], r) {
  const { L } = aguaLarga(m), a = (x - m.area.x) / m.cel, b = (y - m.area.y) / m.cel; let melhor = 0, d = r + 0.5;
  for (let j = Math.max(0, Math.floor(b - r)); j <= Math.min(m.H - 1, Math.floor(b + r)); j++) for (let i = Math.max(0, Math.floor(a - r)); i <= Math.min(m.W - 1, Math.floor(a + r)); i++) { const k = L[j * m.W + i]; if (!k) continue; const e = Math.hypot(i + 0.5 - a, j + 0.5 - b); if (e < d) { d = e; melhor = k; } } return melhor;
}
/** A linha em pontos a cada `passo`. */
function miudo(pts, passo) { const o = [pts[0]]; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], n = Math.max(1, Math.ceil(dist(a, b) / passo)); for (let t = 1; t <= n; t++) o.push([a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n]); } return o; }
const comprido = (l) => { let s = 0; for (let k = 1; k < l.length; k++) s += dist(l[k - 1], l[k]); return s; };
/** Reparte a linha tirando os trechos ruins compridos; os curtos (a foz, o encontro de dois rios) ficam. */
function semTrechos(pts, ruim, passo, tolera) {
  const o = []; let peca = [], k = 0; const fecha = () => { if (peca.length > 1) o.push(peca); peca = []; };
  while (k < pts.length) { let j = k; while (j < pts.length && ruim[j] === ruim[k]) j++; if (ruim[k] && (j - k) * passo > tolera) fecha(); else peca.push(...pts.slice(k, j)); k = j; } fecha(); return o;
}
/**
 * Limpa os rios reconhecidos: sai o que só acompanha a costa do mar ou a beira de um lago, e a segunda margem
 * de um rio largo (duas linhas lado a lado viram uma). Devolve só { ...c, pts }.
 */
export function limparRios(caminhos, m, simplificar = (p) => p) {
  const passo = m.cel * 0.4, o = [], cx = m.cel * 1.5, malha = new Map(), chave = (x, y) => `${Math.floor(x / cx)}|${Math.floor(y / cx)}`;
  const perto = ([x, y]) => { const a = Math.floor(x / cx), b = Math.floor(y / cx); for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) for (const p of malha.get(`${i}|${j}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y) < cx) return true; return false; };
  const pecas = []; for (const c of caminhos) { const l = miudo(c.pts, passo), r = l.map(p => aguaPerto(m, p, 1.8) > 0); for (const p of semTrechos(l, r, passo, m.cel * 5)) pecas.push({ c, pts: p }); }
  for (const { c, pts } of pecas.sort((a, b) => b.pts.length - a.pts.length)) for (const p of semTrechos(pts, pts.map(perto), passo, m.cel * 5)) { if (comprido(p) < m.cel * 2.5) continue; for (const q of p) { const k = chave(...q); if (!malha.has(k)) malha.set(k, []); malha.get(k).push(q); } o.push({ ...c, pts: simplificar(p, m.cel * 0.06).map(q => q.map(v => Math.round(v * 10) / 10)) }); }
  return o;
}
/**
 * Para que lado cada rio corre: a água desce até o mar pela rede. Devolve uma função (índice do caminho, distância ao longo dele) → altura;
 * a água vai da altura maior para a menor. sentido: 1 ou -1 num caminho é a palavra do Mestre. null: não dá para saber.
 */
export function correnteza(m) {
  if (m.corre) return m.corre; const passo = m.cel * 1.5, nos = [], viz = [], rios = new Map(), cx = m.cel * 2.2, malha = new Map(), { corpos } = aguaLarga(m);
  const liga = (a, b, d) => { viz[a].push([b, d]); viz[b].push([a, d]); };
  m.caminhos.forEach((c, i) => { if (c.tipo !== "rio" || c.pts.length < 2) return; const l = [], s = [0]; let ant = -1, tot = 0; for (const p of miudo(c.pts, passo)) { const id = nos.push(p) - 1; viz.push([]); if (ant >= 0) { const d = dist(nos[ant], p); tot += d; s.push(tot); liga(ant, id, d); } l.push(id); ant = id; } rios.set(i, { l, s }); });
  nos.forEach((p, i) => { const k = `${Math.floor(p[0] / cx)}|${Math.floor(p[1] / cx)}`; if (!malha.has(k)) malha.set(k, []); malha.get(k).push(i); });
  const pontas = new Set([...rios.values()].flatMap(r => [r.l[0], r.l.at(-1)])); for (const i of pontas) { const [x, y] = nos[i], a = Math.floor(x / cx), b = Math.floor(y / cx); let q = -1, d = cx; const meu = [...rios.values()].find(r => r.l[0] === i || r.l.at(-1) === i); for (let v = b - 1; v <= b + 1; v++) for (let u = a - 1; u <= a + 1; u++) for (const j of malha.get(`${u}|${v}`) ?? []) { if (meu.l.includes(j)) continue; const e = dist(nos[i], nos[j]); if (e < d) { d = e; q = j; } } if (q >= 0) liga(i, q, d); }
  const lagos = new Map(), foz = []; nos.forEach((p, i) => { const k = aguaPerto(m, p, 2.4); if (!k) return; if (corpos[k].mar) foz.push(i); else { if (!lagos.has(k)) lagos.set(k, []); lagos.get(k).push(i); } });
  for (const l of lagos.values()) for (const i of l.slice(1)) liga(l[0], i, m.cel);
  const alt = new Float64Array(nos.length).fill(Infinity);
  const encher = (ini) => { const h = [...ini]; for (const i of h) alt[i] = 0; let f = h; while (f.length) { const n = new Set(); for (const i of f) for (const [j, d] of viz[i]) if (alt[i] + d < alt[j] - 1e-9) { alt[j] = alt[i] + d; n.add(j); } f = [...n]; } };
  encher(foz); encher([...lagos.values()].flat().filter(i => alt[i] === Infinity)); // bacia fechada: corre para o lago
  // rede solta: desce para a ponta mais perto do mar; sem mar no mapa, não dá para saber
  const mar = []; const { L } = aguaLarga(m); for (let i = 0; i < L.length; i += 3) if (L[i] && corpos[L[i]].mar) mar.push([m.area.x + (i % m.W + 0.5) * m.cel, m.area.y + (((i / m.W) | 0) + 0.5) * m.cel]);
  if (mar.length) for (let s = 0; s < nos.length; s++) { if (alt[s] !== Infinity) continue; const f = [s], v = new Set(f); for (let k = 0; k < f.length; k++) for (const [j] of viz[f[k]]) if (!v.has(j)) { v.add(j); f.push(j); } const p = f.filter(i => pontas.has(i)); let q = p[0] ?? s, d = Infinity; for (const i of p.length ? p : [s]) for (const w of mar) { const e = dist(nos[i], w); if (e < d) { d = e; q = i; } } encher([q]); }
  const altura = (i, s) => { const r = rios.get(i), c = m.caminhos[i]; if (!r) return null; if (c.sentido) return -s * c.sentido; let a = 0, b = r.s.length - 1; while (b - a > 1) { const q = (a + b) >> 1; if (r.s[q] <= s) a = q; else b = q; } const x = alt[r.l[a]], y = alt[r.l[b]]; if (x === Infinity) return null; const t = r.s[b] > r.s[a] ? Math.min(1, Math.max(0, (s - r.s[a]) / (r.s[b] - r.s[a]))) : 0; return x + (y - x) * t; };
  /** 1: corre na ordem dos pontos; -1: ao contrário; 0: não se sabe. */
  const sentido = (i) => { const r = rios.get(i); if (!r) return 0; if (m.caminhos[i].sentido) return m.caminhos[i].sentido; const a = altura(i, 0), b = altura(i, r.s.at(-1)); return a === null || b === null || a === b ? 0 : a > b ? 1 : -1; };
  return m.corre = { altura, sentido };
}
/** Correnteza em km/h. */
export const CORRENTES = { nenhuma: ["Sem correnteza", 0], fraca: ["Fraca (1,5 km/h)", 1.5], media: ["Média (3 km/h)", 3], forte: ["Forte (5 km/h)", 5] };
const PISO = 0.5; // milhas por hora: contra uma água mais forte que o barco, ele é puxado da margem ou empurrado com vara
/** Fator de velocidade no rio, em relação ao mar parado. mph: do barco; kmh: da água. noite: quanto do dia de viagem vale (quem navega 24 h atraca à noite). */
export function fatoresDoRio(mph, kmh, noite = 1) { const c = kmh / 1.609, v = Math.max(0.1, mph); return { abaixo: (v + c) / v * noite, acima: Math.max(Math.min(PISO, v), v - c) / v * noite, parado: noite, puxado: v - c < Math.min(PISO, v) }; }
