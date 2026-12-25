// =============================================================================
// Mapa de viagem — reconhecer o desenho (contas puras, rodam num trabalhador):
// agrupar as cores do mapa, limpar letras e linhas, achar estradas e trilhas.
// =============================================================================
const linear = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const raiz = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
export function lab(r, g, b) { r = linear[r]; g = linear[g]; b = linear[b]; const x = raiz((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = raiz(0.2126 * r + 0.7152 * g + 0.0722 * b), z = raiz((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }

// ---- cores ------------------------------------------------------------------------------------
/** Cor do meio (mediana) e aspereza de cada quadradinho. img: { data, width, height } com q px por quadradinho. */
export function medir(img, GW, GH, q) {
  const { data: d, width: W, height: H } = img, F = new Float32Array(GW * GH * 4), P = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) { const l = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); P[i * 3] = l[0]; P[i * 3 + 1] = l[1]; P[i * 3 + 2] = l[2]; }
  const L = [], A = [], B = [], meio = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    L.length = A.length = B.length = 0; let s = 0, s2 = 0; for (let j = -1; j <= q; j++) for (let i = -1; i <= q; i++) { const k = (Math.min(H - 1, Math.max(0, y * q + j)) * W + Math.min(W - 1, Math.max(0, x * q + i))) * 3; L.push(P[k]); A.push(P[k + 1]); B.push(P[k + 2]); s += P[k]; s2 += P[k] * P[k]; }
    const n = L.length, o = (y * GW + x) * 4; F[o + 3] = Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)); F[o] = meio(L); F[o + 1] = meio(A); F[o + 2] = meio(B);
  }
  const S = new Float32Array(F.length); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) for (let k = 0; k < 4; k++) { L.length = 0; for (let j = Math.max(0, y - 1); j <= Math.min(GH - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(GW - 1, x + 1); i++) L.push(F[(j * GW + i) * 4 + k]); S[(y * GW + x) * 4 + k] = meio(L); } return S; // mediana dos vizinhos: letras e riscos finos somem
}
const PESO = [1, 2.2, 2.2, 1.2];
/** Agrupa os quadradinhos em K cores. Devolve { grupos: Uint8Array, centros: [[L, a, b, aspereza]] }. */
export function agrupar(F, K = 16, voltas = 25) {
  const n = F.length / 4, X = new Float32Array(F.length); for (let i = 0; i < F.length; i++) X[i] = F[i] * PESO[i & 3]; let s = 9; const ale = () => (s = s * 16807 % 2147483647) / 2147483647;
  const am = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 25000))) am.push(i * 4); const d2 = (i, c) => (X[i] - c[0]) ** 2 + (X[i + 1] - c[1]) ** 2 + (X[i + 2] - c[2]) ** 2 + (X[i + 3] - c[3]) ** 2, pto = (i) => [X[i], X[i + 1], X[i + 2], X[i + 3]];
  const C = [pto(am[am.length >> 1])], D = am.map(i => d2(i, C[0])); while (C.length < K) { let r = D.reduce((a, b) => a + b, 0) * ale(), i = 0; if (!(r > 0)) break; while (i < am.length - 1 && (r -= D[i]) > 0) i++; const c = pto(am[i]); C.push(c); am.forEach((p, j) => { D[j] = Math.min(D[j], d2(p, c)); }); }
  const perto = (i) => { let m = Infinity, k = 0; for (let j = 0; j < C.length; j++) { const e = d2(i, C[j]); if (e < m) { m = e; k = j; } } return k; };
  for (let v = 0; v < voltas; v++) { const S = C.map(() => [0, 0, 0, 0, 0]); for (const i of am) { const t = S[perto(i)]; t[0] += X[i]; t[1] += X[i + 1]; t[2] += X[i + 2]; t[3] += X[i + 3]; t[4]++; } S.forEach((t, j) => { if (t[4]) C[j] = t.slice(0, 4).map(x => x / t[4]); }); }
  const G = new Uint8Array(n); for (let i = 0; i < n; i++) G[i] = perto(i * 4); return { grupos: G, centros: C.map(c => c.map((x, i) => x / PESO[i])) };
}
/** Para cada grupo: quantos quadradinhos, quão "grosso" ele é (0 = só linhas) e os pontos mais no miolo, espalhados. */
export function retrato(G, W, H, K, quantos = 4) {
  const D = new Uint16Array(W * H), o = Array.from({ length: K }, () => ({ n: 0, miolo: 0, pontos: [] })); // distância até outro grupo
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; D[i] = !x || !y ? 1 : 1 + Math.min(G[i - 1] === G[i] ? D[i - 1] : 0, G[i - W] === G[i] ? D[i - W] : 0, G[i - W - 1] === G[i] ? D[i - W - 1] : 0); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; D[i] = x === W - 1 || y === H - 1 ? 1 : Math.min(D[i], 1 + Math.min(G[i + 1] === G[i] ? D[i + 1] : 0, G[i + W] === G[i] ? D[i + W] : 0, G[i + W + 1] === G[i] ? D[i + W + 1] : 0)); }
  const ord = Array.from({ length: K }, () => []); for (let i = 0; i < W * H; i++) { const g = o[G[i]]; g.n++; if (D[i] > 1) g.miolo++; ord[G[i]].push(i); }
  ord.forEach((l, k) => { l.sort((a, b) => D[b] - D[a]); const p = o[k].pontos; for (const i of l) { const x = i % W, y = (i / W) | 0; if (p.every(([a, b]) => Math.hypot(a - x, b - y) > W / 12)) p.push([x, y]); if (p.length >= quantos) break; } });
  return o.map(g => ({ n: g.n, grosso: g.n ? g.miolo / g.n : 0, pontos: g.pontos }));
}
/** Grade de terrenos: troca grupo por terreno; o que é letra ou linha (255) toma o vizinho mais perto; alisa e tira ciscos. */
export function limpar(G, W, H, terrenoDe, { ciscos = 14, voltas = 2 } = {}) {
  const n = W * H, T = new Uint8Array(n); for (let i = 0; i < n; i++) T[i] = terrenoDe[G[i]] ?? 255; const viz = (i) => { const x = i % W, o = []; if (x) o.push(i - 1); if (x < W - 1) o.push(i + 1); if (i >= W) o.push(i - W); if (i < n - W) o.push(i + W); return o; };
  const encher = () => { let f = []; for (let i = 0; i < n; i++) if (T[i] !== 255 && viz(i).some(j => T[j] === 255)) f.push(i); while (f.length) { const g = []; for (const i of f) for (const j of viz(i)) if (T[j] === 255) { T[j] = T[i]; g.push(j); } f = g; } };
  encher(); if (T[0] === 255 && T.every(v => v === 255)) return T;
  for (let v = 0; v < voltas; v++) { const A = T.slice(), c = new Uint16Array(256); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const vs = []; for (let j = Math.max(0, y - 2); j <= Math.min(H - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) { const t = A[j * W + i]; if (!c[t]++) vs.push(t); } let m = A[y * W + x]; for (const t of vs) if (c[t] > c[m] + 2) m = t; for (const t of vs) c[t] = 0; T[y * W + x] = m; } }
  const visto = new Uint8Array(n); for (let i = 0; i < n; i++) { if (visto[i]) continue; const l = [i]; visto[i] = 1; for (let k = 0; k < l.length; k++) for (const j of viz(l[k])) if (!visto[j] && T[j] === T[i]) { visto[j] = 1; l.push(j); } if (l.length < ciscos) for (const j of l) T[j] = 255; } encher(); return T;
}
/** Espuma da costa tem cor de gelo: mancha pequena de "neve" encostada na água vira água. */
export function espuma(T, W, H, neve, agua, maximo) {
  const visto = new Uint8Array(W * H); for (let s = 0; s < W * H; s++) { if (visto[s] || T[s] !== neve) continue; const l = [s]; visto[s] = 1; let toca = 0; for (let k = 0; k < l.length; k++) { const i = l[k], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) { if (j < 0 || j >= W * H) continue; if (T[j] === agua) toca++; else if (T[j] === neve && !visto[j]) { visto[j] = 1; l.push(j); } } } if (toca && l.length < maximo) for (const i of l) T[i] = agua; } return T;
}
/** Grade ↔ texto curto (repetições), para guardar na cena. */
export function compactar(T) { let o = "", i = 0; while (i < T.length) { let j = i; while (j < T.length && T[j] === T[i]) j++; o += String.fromCharCode(97 + T[i]) + (j - i > 1 ? (j - i).toString(10) : ""); i = j; } return o; }
export function abrir(t, n) { const T = new Uint8Array(n); let p = 0; for (const m of t.matchAll(/([a-z])(\d*)/g)) { const q = m[2] ? Number(m[2]) : 1; T.fill(m[1].charCodeAt(0) - 97, p, p + q); p += q; } return T; }

// ---- estradas ----------------------------------------------------------------------------------
/** Manchas ligadas da máscara: rótulos e, para cada uma, caixa, tamanho e pixels (só das pequenas). */
export function manchas(M, W, H) {
  const R = new Int32Array(W * H), l = [null], pilha = []; for (let s = 0; s < W * H; s++) {
    if (!M[s] || R[s]) continue; const id = l.length, c = { id, n: 0, x0: W, y0: H, x1: 0, y1: 0, px: [] }; R[s] = id; pilha.push(s);
    while (pilha.length) { const i = pilha.pop(), x = i % W, y = (i / W) | 0; c.n++; if (c.n <= 400) c.px.push(i); if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (M[j] && !R[j]) { R[j] = id; pilha.push(j); } } }
    l.push(c);
  } return { R, l: l.slice(1) };
}
/** Afina uma mancha até ficar com 1 px de largura (Zhang-Suen). B: recorte w × h. */
export function afinar(B, w, h) {
  let mudou = true; const tira = []; while (mudou) { mudou = false; for (let f = 0; f < 2; f++) { tira.length = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!B[i]) continue; const p2 = B[i - w], p3 = B[i - w + 1], p4 = B[i + 1], p5 = B[i + w + 1], p6 = B[i + w], p7 = B[i + w - 1], p8 = B[i - 1], p9 = B[i - w - 1], n = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (n < 2 || n > 6) continue; const t = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (t !== 1) continue; if (f ? p2 * p4 * p8 || p2 * p6 * p8 : p2 * p4 * p6 || p4 * p6 * p8) continue; tira.push(i); }
    for (const i of tira) B[i] = 0; if (tira.length) mudou = true; } } return B;
}
/** Linhas de uma mancha afinada, de ponta ou cruzamento a ponta ou cruzamento; galhos curtos (letras encostadas) saem. */
export function tracar(B, w, h, galho = 12) {
  const N8 = [1, w, -1, -w, w + 1, w - 1, -w + 1, -w - 1], viz = (i) => N8.filter(d => B[i + d]).map(d => i + d); const grau = (i) => { const v = viz(i); return v.filter(a => !v.some(b => b !== a && (Math.abs(a - b) === 1 || Math.abs(a - b) === w) && (Math.abs(b - i) === 1 || Math.abs(b - i) === w) && !(Math.abs(a - i) === 1 || Math.abs(a - i) === w))); };
  const passe = () => {
    const nos = new Set(), usados = new Set(), ls = []; for (let i = w + 1; i < B.length - w - 1; i++) if (B[i] && grau(i).length !== 2) nos.add(i);
    const anda = (ini, prox) => { const l = [ini, prox], fui = new Set(l); let a = ini, i = prox; while (!nos.has(i)) { const v = grau(i).filter(j => j !== a && !(viz(a).includes(j) && nos.has(a) && l.length < 3)); if (!v.length) break; const j = v[0]; if (fui.has(j) && !nos.has(j)) break; fui.add(j); a = i; i = j; l.push(i); } return l; };
    for (const s of nos) for (const p of grau(s)) { if (usados.has(`${s}|${p}`)) continue; const l = anda(s, p); usados.add(`${s}|${p}`); usados.add(`${l.at(-1)}|${l.at(-2)}`); ls.push(l); }
    if (!nos.size) { const i = B.indexOf(1); if (i >= 0 && viz(i).length) { nos.add(i); ls.push(anda(i, grau(i)[0] ?? viz(i)[0])); } } return { nos, ls };
  };
  for (let v = 0; v < 3; v++) { const { ls } = passe(); let tirou = false; for (const l of ls) { const a = grau(l[0]).length, b = grau(l.at(-1)).length; if (l.length < galho && (a === 1) !== (b === 1)) { for (const i of a === 1 ? l.slice(0, -1) : l.slice(1)) B[i] = 0; tirou = true; } } if (!tirou) break; afinar(B, w, h); }
  return passe().ls.filter(l => l.length > 3).map(l => l.map(i => [i % w, (i / w) | 0]));
}
/** Tracinhos em fila viram trilha. Devolve listas de pontos. */
export function trilhas(l, { vao = 20, minimo = 5 } = {}) {
  const T = []; for (const c of l) { if (c.n < 5 || c.n > 90) continue; let sx = 0, sy = 0; for (const i of c.px) { sx += i % c.W; sy += (i / c.W) | 0; } const x = sx / c.n, y = sy / c.n; let a = 0, b = 0, d = 0; for (const i of c.px) { const u = i % c.W - x, v = ((i / c.W) | 0) - y; a += u * u; b += u * v; d += v * v; }
    const tr = (a + d) / 2, de = Math.sqrt(((a - d) / 2) ** 2 + b * b), g = 2 * Math.sqrt((tr + de) / c.n), p = 2 * Math.sqrt(Math.max(0.08, (tr - de) / c.n)); if (g / p < 1.5 || g > 16 || p > 3.8) continue; const an = Math.atan2(2 * b, a - d) / 2; T.push({ x, y, ux: Math.cos(an), uy: Math.sin(an), g, lados: [null, null] }); }
  const balde = new Map(), k = (x, y) => `${Math.floor(x / vao)}|${Math.floor(y / vao)}`; T.forEach((t, i) => { const c = k(t.x, t.y); balde.has(c) ? balde.get(c).push(i) : balde.set(c, [i]); }); const cand = [];
  T.forEach((t, i) => { const a = Math.floor(t.x / vao), b = Math.floor(t.y / vao); for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) for (const j of balde.get(`${p}|${q}`) ?? []) { if (j <= i) continue; const u = T[j], dx = u.x - t.x, dy = u.y - t.y, D = Math.hypot(dx, dy); if (D > vao || D < 3) continue; const c1 = (dx * t.ux + dy * t.uy) / D, c2 = (dx * u.ux + dy * u.uy) / D; if (Math.abs(c1) < 0.8 || Math.abs(c2) < 0.8) continue; cand.push([D * (3 - Math.abs(c1) - Math.abs(c2)), i, j, c1 > 0 ? 1 : 0, c2 > 0 ? 0 : 1]); } });
  for (const [, i, j, a, b] of cand.sort((p, q) => p[0] - q[0])) if (T[i].lados[a] === null && T[j].lados[b] === null) { T[i].lados[a] = j; T[j].lados[b] = i; }
  const visto = new Set(), o = []; const segue = (i, veio) => { const f = []; while (i !== null && !visto.has(i)) { visto.add(i); f.push([T[i].x, T[i].y]); const p = T[i].lados.find(j => j !== null && j !== veio) ?? null; veio = i; i = p; } return f; };
  T.forEach((t, i) => { if (!visto.has(i) && t.lados.filter(j => j !== null).length === 1) { const f = segue(i, null); if (f.length >= minimo) o.push(f); } }); T.forEach((t, i) => { if (!visto.has(i) && t.lados.some(j => j !== null)) { const f = segue(i, null); if (f.length >= minimo) o.push(f); } }); return o;
}
export function enxugar(pts, eps) {
  if (pts.length < 3) return pts; const f = new Uint8Array(pts.length); f[0] = f[pts.length - 1] = 1; const p = [[0, pts.length - 1]]; while (p.length) { const [a, b] = p.pop(), [x0, y0] = pts[a], [x1, y1] = pts[b], L = Math.hypot(x1 - x0, y1 - y0); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = L ? Math.abs((x1 - x0) * (y0 - pts[i][1]) - (x0 - pts[i][0]) * (y1 - y0)) / L : Math.hypot(pts[i][0] - x0, pts[i][1] - y0); if (d > m) { m = d; k = i; } } if (m > eps) { f[k] = 1; p.push([a, k], [k, b]); } } return pts.filter((_, i) => f[i]);
}
/** Junta pontas soltas que continuam na mesma direção (a estrada some debaixo de um nome) e pontas que chegam perto de outra linha. */
export function costurar(ls, { vao = 85, perto = 16 } = {}) {
  const dir = (l, fim) => { const a = fim ? l.pts.at(-1) : l.pts[0], q = l.pts; let b = null, s = 0; for (let k = 1; k < q.length; k++) { b = fim ? q[q.length - 1 - k] : q[k]; s = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s > 12) break; } return s ? [(a[0] - b[0]) / s, (a[1] - b[1]) / s] : [0, 0]; };
  const grade = (C) => { const m = new Map(), k = (x, y) => Math.floor(x / C) * 100003 + Math.floor(y / C); return { por: (x, y, v) => { const c = k(x, y), l = m.get(c); l ? l.push(v) : m.set(c, [v]); }, em: (x, y) => { const o = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const l = m.get(k(x + i * C, y + j * C)); if (l) o.push(...l); } return o; } }; };
  const soltas = () => { const g = grade(4); for (const l of ls) for (const p of l.pts) g.por(p[0], p[1], [p, l]); return (p, eu) => !g.em(p[0], p[1]).some(([q, l]) => l !== eu && Math.hypot(q[0] - p[0], q[1] - p[1]) < 2); };
  for (let v = 0; v < 8; v++) { // de cada vez, costura todos os melhores pares que não se atrapalham
    const solta = soltas(), pontas = ls.flatMap(l => [0, 1].map(f => ({ f, l, p: f ? l.pts.at(-1) : l.pts[0] }))).filter(e => solta(e.p, e.l)), g = grade(vao), pares = []; pontas.forEach((e, i) => { e.i = i; e.d = dir(e.l, e.f); g.por(e.p[0], e.p[1], e); });
    for (const a of pontas) for (const b of g.em(a.p[0], a.p[1])) { if (a.i >= b.i || a.l === b.l || a.l.tipo !== b.l.tipo) continue; const dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], D = Math.hypot(dx, dy); if (D > vao) continue; const c = D < 3 ? 1 : (a.d[0] * dx + a.d[1] * dy) / D, e = D < 3 ? 1 : -(b.d[0] * dx + b.d[1] * dy) / D; const reto = D < 40 ? 0.6 : 0.9; if (c < reto || e < reto) continue; pares.push([D * (3 - c - e), a, b]); }
    if (!pares.length) break; const usadas = new Set(), novas = []; for (const [, a, b] of pares.sort((p, q) => p[0] - q[0])) { if (usadas.has(a.l) || usadas.has(b.l)) continue; usadas.add(a.l); usadas.add(b.l); novas.push({ tipo: a.l.tipo, pts: [...(a.f ? a.l.pts : a.l.pts.toReversed()), ...(b.f ? b.l.pts.toReversed() : b.l.pts)] }); } ls = ls.filter(l => !usadas.has(l)).concat(novas);
  }
  const solta = soltas(), g = grade(64); for (const l of ls) for (let k = 1; k < l.pts.length; k++) { const [x0, y0] = l.pts[k - 1], [x1, y1] = l.pts[k], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 48)); for (let t = 0; t <= n; t++) g.por(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n, [l, x0, y0, x1, y1]); }
  for (const l of ls) for (const f of [0, 1]) { const p = f ? l.pts.at(-1) : l.pts[0]; if (!solta(p, l)) continue; let m = null; for (const [o, x0, y0, x1, y1] of g.em(p[0], p[1])) { if (o === l) continue; const L2 = (x1 - x0) ** 2 + (y1 - y0) ** 2, t = L2 ? Math.min(1, Math.max(0, ((p[0] - x0) * (x1 - x0) + (p[1] - y0) * (y1 - y0)) / L2)) : 0, q = [x0 + t * (x1 - x0), y0 + t * (y1 - y0)], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < perto && (!m || d < m.d)) m = { d, q }; } if (m && m.d > 0.5) f ? l.pts.push(m.q) : l.pts.unshift(m.q); }
  return ls;
}
/** Fica só com as redes compridas: letras e beiradas de desenho formam grupinhos soltos. */
export function soRedes(ls, minimo) { const t = redes(ls); return ls.filter((_, i) => t[i].tam >= minimo); }
/** Junta as linhas que se tocam. Para cada linha, a rede dela: { id, tam } (tam = a diagonal da rede toda). C: distância que conta como toque. */
export function redes(ls, C = 3) {
  const pai = ls.map((_, i) => i), raizDe = (i) => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i; }, m = new Map();
  ls.forEach((l, i) => { for (let k = 0; k < l.pts.length; k++) { const [x1, y1] = l.pts[k], [x0, y0] = l.pts[Math.max(0, k - 1)], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / C * 2)); for (let t = 0; t <= n; t++) { const c = `${Math.floor((x0 + (x1 - x0) * t / n) / C)}|${Math.floor((y0 + (y1 - y0) * t / n) / C)}`, j = m.get(c); if (j === undefined) m.set(c, i); else pai[raizDe(i)] = raizDe(j); } } });
  const q = new Map(); ls.forEach((l, i) => { const r = raizDe(i), t = q.get(r) ?? [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of l.pts) { t[0] = Math.min(t[0], x); t[1] = Math.min(t[1], y); t[2] = Math.max(t[2], x); t[3] = Math.max(t[3], y); } q.set(r, t); });
  return ls.map((_, i) => { const id = raizDe(i), t = q.get(id); return { id, tam: Math.hypot(t[2] - t[0], t[3] - t[1]) }; });
}
/** Pinta manchas ovais de um terreno (ex.: os pântanos lidos pelo nome) numa grade pronta. Água, montanha e moldura ficam como estão. */
export function pintarCaixas(grade, area, caixas, terreno) {
  const T = abrir(grade.d, grade.w * grade.h), nomes = grade.nomes.includes(terreno) ? grade.nomes : [...grade.nomes, terreno], novo = nomes.indexOf(terreno), fixo = new Set(["agua", "montanha", "barreira"].map(n => nomes.indexOf(n))), cw = area.w / grade.w, ch = area.h / grade.h;
  for (const c of caixas) { const X = (c.x0 + c.x1) / 2, Y = (c.y0 + c.y1) / 2, rx = Math.max(cw * 1.5, (c.x1 - c.x0) * 0.6), ry = Math.max(ch * 1.5, (c.y1 - c.y0) * 0.6); for (let j = Math.max(0, Math.floor((Y - ry - area.y) / ch)); j < Math.min(grade.h, (Y + ry - area.y) / ch); j++) for (let i = Math.max(0, Math.floor((X - rx - area.x) / cw)); i < Math.min(grade.w, (X + rx - area.x) / cw); i++) { const k = j * grade.w + i; if (Math.hypot((area.x + (i + 0.5) * cw - X) / rx, (area.y + (j + 0.5) * ch - Y) / ry) <= 1 && !fixo.has(T[k])) T[k] = novo; } }
  return { ...grade, nomes, d: compactar(T) };
}
/** A área foi contornada de novo: a mancha antiga do mesmo terreno que ela cobre sai do que ficou para fora. dentro(x, y) em coordenadas da cena. */
export function trocarMancha(grade, area, terreno, dentro) {
  const W = grade.w, H = grade.h, n = W * H, T = abrir(grade.d, n), v = grade.nomes.indexOf(terreno), cw = area.w / W, ch = area.h / H; if (v < 0) return grade; const R = new Uint8Array(n); let nova = 0; for (let i = 0; i < n; i++) if (dentro(area.x + (i % W + 0.5) * cw, area.y + (((i / W) | 0) + 0.5) * ch)) { R[i] = 1; nova++; }
  const visto = new Uint8Array(n), T2 = T.slice(); let mudou = false; for (let s = 0; s < n; s++) { if (!R[s] || visto[s] || T[s] !== v) continue; const l = [s]; visto[s] = 1; for (let k = 0; k < l.length; k++) { const i = l[k], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !visto[j] && T[j] === v) { visto[j] = 1; l.push(j); } } if (l.length > nova * 1.4) continue; for (const i of l) if (!R[i]) { T2[i] = 255; mudou = true; } }
  if (!mudou) return grade; const A = T2.map((t, i) => t === v && R[i] ? 254 : t); // o vazio toma o vizinho de fora, não a própria mancha
  let f = []; for (let i = 0; i < n; i++) if (A[i] === 255) f.push(i); while (f.length) { const o = [], por = []; for (const i of f) { const x = i % W, q = [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W].find(j => j >= 0 && j < n && A[j] < 254); if (q === undefined) o.push(i); else por.push([i, A[q]]); } if (!por.length) { for (const i of o) A[i] = v; break; } for (const [i, t] of por) A[i] = t; f = o; }
  return { ...grade, d: compactar(A.map(t => t === 254 ? v : t)) };
}
/** Rede pequena de linhas automáticas que não chega a nenhum lugar marcado é sombra de morro ou letra. Só vale com lugares suficientes no mapa. */
export function semDestino(caminhos, lugares, largura) {
  if (lugares.length < 10) return caminhos; const C = Math.max(4, largura / 700), perto = largura / 130, r = redes(caminhos, C), boas = new Set();
  caminhos.forEach((c, i) => { if (!c.auto || c.nome || r[i].tam >= largura / 6) return boas.add(r[i].id); if (boas.has(r[i].id)) return; for (let k = 1; k < c.pts.length; k++) { const [x0, y0] = c.pts[k - 1], [x1, y1] = c.pts[k], dx = x1 - x0, dy = y1 - y0, q = dx * dx + dy * dy || 1; if (lugares.some(l => { const t = Math.max(0, Math.min(1, ((l.x - x0) * dx + (l.y - y0) * dy) / q)); return Math.hypot(l.x - x0 - dx * t, l.y - y0 - dy * t) < perto; })) return boas.add(r[i].id); } });
  return caminhos.filter((_, i) => boas.has(r[i].id));
}
/** Tudo: da máscara às linhas. M: 1 onde a cor é de estrada. */
export function acharCaminhos(M, W, H, { maior = 70 } = {}) {
  const { R, l } = manchas(M, W, H), ls = []; for (const c of l) {
    const w = c.x1 - c.x0 + 3, h = c.y1 - c.y0 + 3; if (Math.hypot(w, h) < maior || c.n > 0.35 * w * h && Math.min(w, h) > 25) continue; const B = new Uint8Array(w * h); for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (R[y * W + x] === c.id) B[(y - c.y0 + 1) * w + x - c.x0 + 1] = 1;
    afinar(B, w, h); for (const p of tracar(B, w, h)) ls.push({ tipo: "estrada", pts: enxugar(p.map(([x, y]) => [x + c.x0 - 1, y + c.y0 - 1]), 0.9) });
  }
  for (const c of l) c.W = W; for (const p of trilhas(l)) ls.push({ tipo: "trilha", pts: enxugar(p, 0.9) }); const compr = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  const cheias = soRedes(costurar(ls.filter(x => x.tipo === "estrada"), { vao: 12 }), Math.max(maior * 1.3, W / 55)); // riscos de sombra e letras saem antes de juntar as pontas
  return soRedes(costurar([...cheias, ...ls.filter(x => x.tipo === "trilha")]), Math.max(maior * 1.6, W / 34)).filter(x => x.pts.length > 1 && compr(x.pts) > (x.tipo === "trilha" ? 45 : 30));
}
/** O símbolo da cidade: o ponto mais cheio da máscara perto de onde a leitura apontou. */
export function simboloPerto(M, W, H, x, y, raio = 22, lado = 4) {
  let m = { n: 0, x, y }; for (let b = Math.max(lado, Math.round(y - raio)); b <= Math.min(H - lado - 1, y + raio); b++) for (let a = Math.max(lado, Math.round(x - raio)); a <= Math.min(W - lado - 1, x + raio); a++) { const d = Math.hypot(a - x, b - y); if (d > raio) continue; let s = 0; for (let j = -lado; j <= lado; j++) for (let i = -lado; i <= lado; i++) s += M[(b + j) * W + a + i]; const n = s - d * 0.9; if (n > m.n) m = { n, s, x: a, y: b }; } return (m.s ?? 0) >= 22 ? [m.x, m.y] : null;
}
