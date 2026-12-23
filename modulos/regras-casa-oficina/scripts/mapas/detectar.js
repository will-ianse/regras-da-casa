// =============================================================================
// Detectar paredes pela amostra: o Mestre clica em cima de paredes ("é isto") e, se preciso,
// em coisas parecidas que não são ("isto não"). Puro, sem Foundry.
//  1. cores da amostra (Lab) e do que está ao lado   2. quanto cada pixel parece parede
//  3. anda pela parede a partir do clique   4. emenda e endireita
// img: { data (RGBA), width, height }; T: espessura da parede em pixels da imagem
// =============================================================================
import { projetar } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";

const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const f = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
export function lab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b], x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Reduz a imagem para a parede ter ~`alvo` px de largura (média de blocos): { img, k }. */
export function reduzir(img, T, alvo = 7) {
  const k = Math.min(1, alvo / T); if (k > 0.95) return { img, k: 1 };
  const W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k)), d = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.floor(x / W * img.width), x1 = Math.max(x0 + 1, Math.floor((x + 1) / W * img.width)), y0 = Math.floor(y / H * img.height), y1 = Math.max(y0 + 1, Math.floor((y + 1) / H * img.height));
    let r = 0, g = 0, b = 0, n = 0; for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * img.width + u) * 4; r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++; }
    const o = (y * W + x) * 4; d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n; d[o + 3] = 255;
  }
  return { img: { data: d, width: W, height: H }, k };
}

/** Cores típicas em volta dos pontos (entre r0 e r). `serve` filtra; grupos com pouca gente caem fora. */
function paleta(L, W, H, pontos, r, n, { r0 = 0, serve = null, minimo = 0.12 } = {}) {
  const p = [];
  for (const [cx, cy] of pontos) for (let y = Math.max(0, Math.round(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.round(cx - r)); x <= Math.min(W - 1, cx + r); x++) { const i = (y * W + x) * 3, q = [L[i], L[i + 1], L[i + 2]], d = Math.hypot(x - cx, y - cy); if (d <= r + 0.5 && d >= r0 && (!serve || serve(q))) p.push(q); }
  if (!p.length) return [];
  p.sort((a, b) => a[0] - b[0]); const c = Array.from({ length: Math.min(n, p.length) }, (_, i) => [...p[Math.floor((i + 0.5) / Math.min(n, p.length) * p.length)]]);
  let peso = [];
  for (let it = 0; it < 8; it++) { const s = c.map(() => [0, 0, 0, 0]); for (const q of p) { let m = 0, md = Infinity; c.forEach((z, i) => { const d = (z[0] - q[0]) ** 2 + (z[1] - q[1]) ** 2 + (z[2] - q[2]) ** 2; if (d < md) { md = d; m = i; } }); s[m][0] += q[0]; s[m][1] += q[1]; s[m][2] += q[2]; s[m][3]++; } s.forEach((z, i) => { if (z[3]) c[i] = [z[0] / z[3], z[1] / z[3], z[2] / z[3]]; }); peso = s.map(z => z[3] / p.length); }
  return c.filter((_, i) => peso[i] >= minimo);
}

/**
 * Segue as paredes a partir das amostras. Parede = faixa de largura T com a cor da amostra no miolo e
 * outra coisa dos lados. Anda em linha reta, pula vãos (porta, janela) até `vao`, vira nas quinas e
 * entra nas paredes que saem dela.
 * sim / nao: pontos [x, y] na imagem; tol: 5–40; vao: px da imagem. Devolve segmentos [x0,y0,x1,y1].
 */
export function detectar(img0, T0, sim, nao, tol, vao = T0 * 4) {
  if (!sim.length) return [];
  const { img, k } = reduzir(img0, T0, 6), W = img.width, H = img.height, T = T0 * k, L = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { const c = lab(img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]); L[i * 3] = c[0]; L[i * 3 + 1] = c[1]; L[i * 3 + 2] = c[2]; }
  const esc = (l) => l.map(([x, y]) => [x * k, y * k]), longe = (a, b) => Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1], a[2] - b[2]);
  // Aprende pelo caminho: a parede já seguida (e o que está ao lado dela) vira amostra da rodada seguinte
  let achadas = [];
  for (let rodada = 0; rodada < 5; rodada++) {
    const meio = [...esc(sim)], lado = [];
    for (const [x0, y0, x1, y1] of achadas) { const l = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (let d = T; d < l - T; d += T * 1.5) { const x = x0 + ux * d, y = y0 + uy * d; meio.push([x, y]); for (const o of [1.2, -1.2]) lado.push([x - uy * o * T, y + ux * o * T]); } }
    const novas = seguir(meio, lado), tam = (l) => l.reduce((t, c) => t + Math.hypot(c[2] - c[0], c[3] - c[1]), 0);
    if (rodada && tam(novas) < tam(achadas) * 1.03) { if (tam(novas) > tam(achadas)) achadas = novas; break; }
    achadas = novas; if (!achadas.length) break;
  }
  return arrumar(achadas, T).map(c => c.map(v => v / k + (k < 1 ? 0.5 / k : 0)));

  function seguir(meio, lado) {
  const muitas = meio.length > sim.length;
  const bons = paleta(L, W, H, meio, T * 0.3, muitas ? 8 : Math.min(6, 1 + sim.length), { minimo: muitas ? 0.05 : 0.1 });
  // o que está logo ao lado da parede e não se parece com ela (chão, grama) serve de "isto não"
  const outro = (q) => bons.every(b => longe(b, q) > Math.max(5, tol * 0.6));
  const maus = [...paleta(L, W, H, esc(nao), T * 0.4, Math.min(6, 1 + nao.length)), ...paleta(L, W, H, esc(sim), T * 2.6, 8, { r0: T * 0.95, minimo: 0.04, serve: outro }), ...paleta(L, W, H, lado, T * 0.35, 10, { minimo: 0.03, serve: outro })];
  // quanto cada pixel parece parede (0–1)
  const P = new Float32Array(W * H), perto = (c, q) => { let d = 60; for (const z of c) d = Math.min(d, longe(z, q)); return d; };
  for (let i = 0; i < W * H; i++) { const q = [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]], a = perto(bons, q), b = perto(maus, q); P[i] = (1 / (1 + Math.exp((a - b) / 3))) * (1 / (1 + Math.exp((a - tol * 1.2) / 3))); }
  const val = (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= W || y >= H ? 0 : P[y * W + x]; };
  const MIOLO = [-0.4, -0.2, 0, 0.2, 0.4].map(v => v * T), LADO = [0.75, 1, 1.3].map(v => v * T);
  /** Nota da faixa que começa em p, na direção a, de d0 a d1. */
  const faixa = (x, y, a, d0, d1) => {
    const ux = Math.cos(a), uy = Math.sin(a), n = Math.max(3, Math.round((d1 - d0) / 1.2)); let c = 0, s1 = 0, s2 = 0;
    for (let i = 0; i <= n; i++) { const d = d0 + (d1 - d0) * i / n, px = x + ux * d, py = y + uy * d; for (const o of MIOLO) c += val(px - uy * o, py + ux * o); for (const o of LADO) { s1 += val(px - uy * o, py + ux * o); s2 += val(px + uy * o, py - ux * o); } }
    c /= (n + 1) * MIOLO.length; s1 /= (n + 1) * LADO.length; s2 /= (n + 1) * LADO.length;
    return c < 0.42 ? 0 : c - 0.5 * (s1 + s2) - 0.25 * Math.max(0, Math.min(s1, s2) - 0.3);
  };
  const LIM = 0.3, G = Math.PI / 180;
  /** Acerta ângulo e posição da faixa em volta do palpite. */
  const afinar = (x, y, a, d0, d1, ga = 6, passo = 2, go = 0.5) => { let m = { n: -1 }; for (let g = -ga; g <= ga; g += passo) for (let o = -go; o <= go + 1e-6; o += 0.125) { const b = a + g * G, px = x - Math.sin(a) * o * T, py = y + Math.cos(a) * o * T, n = faixa(px, py, b, d0, d1) - Math.abs(o) * 0.04 - Math.abs(g) * 0.002; if (n > m.n) m = { n, a: b, x: px, y: py }; } return m; };
  const feito = new Uint8Array(W * H), marcar = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, r = T * 0.45; for (let d = 0; d <= l; d += 0.7) { const x = x0 + (x1 - x0) * d / l, y = y0 + (y1 - y0) * d / l; for (let v = Math.ceil(y - r); v <= y + r; v++) for (let u = Math.ceil(x - r); u <= x + r; u++) if (u >= 0 && v >= 0 && u < W && v < H) feito[v * W + u] = 1; } };
  const ja = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && feito[y * W + x]; };
  const segs = [], fila = [], MAX = 700;
  /** Anda de (x, y) na direção a; devolve até onde a parede vai. */
  const andar = (x, y, a) => {
    const ux = Math.cos(a), uy = Math.sin(a), p = T * 0.5, salto = Math.max(vao * k, T * 2); let bom = 0, encontrou = false;
    for (let d = 0; d - bom <= salto; d += p) {
      const px = x + ux * d, py = y + uy * d; if (px < 0 || py < 0 || px >= W || py >= H) break;
      if (d > T * 1.2 && ja(px, py)) { if (d - bom <= T * 1.6) { bom = d; encontrou = true; } break; }
      // depois de um vão, pede um trecho maior para voltar a acreditar
      if (faixa(px, py, a, 0, d - bom > T * 1.5 ? T * 2.5 : T) > LIM) bom = d + (d - bom > T * 1.5 ? T * 2.5 : T);
    }
    return { x: x + ux * bom, y: y + uy * bom, l: bom, encontrou };
  };
  /** Direções em que sai parede de um ponto (fora as proibidas). */
  const saidas = (x, y, proibidas, lim = LIM) => {
    const n = []; for (let g = 0; g < 360; g += 6) n.push(faixa(x, y, g * G, T * 0.75, T * 3.4));
    const r = []; n.forEach((v, i) => { if (v > lim && v >= n[(i + 1) % 60] && v > n[(i + 59) % 60] && !proibidas.some((a, j) => Math.cos(a - i * 6 * G) > (j ? 0.985 : 0.8))) r.push({ v, a: i * 6 * G }); });
    return r.sort((a, b) => b.v - a.v).filter((s, i, l) => !l.slice(0, i).some(o => Math.cos(o.a - s.a) > 0.8)).slice(0, 3);
  };
  const ladoDe = (x, y, a, pai) => { // paredes que saem no meio desta
    for (const s of [Math.PI / 2, -Math.PI / 2]) { const b = a + s, px = x + Math.cos(b) * T * 0.2, py = y + Math.sin(b) * T * 0.2; if (ja(px + Math.cos(b) * T * 1.5, py + Math.sin(b) * T * 1.5)) continue; if (faixa(px, py, b, T * 0.8, T * 4) > LIM + 0.12) fila.push({ x, y, a: b, pai }); }
  };
  const cruza = (a, b) => { // encontro das retas de dois segmentos
    const d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]), la = Math.hypot(a[2] - a[0], a[3] - a[1]), lb = Math.hypot(b[2] - b[0], b[3] - b[1]);
    if (Math.abs(d) < 0.3 * la * lb) return null; const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d; return [a[0] + (a[2] - a[0]) * t, a[1] + (a[3] - a[1]) * t];
  };
  /** Mede a parede inteira e acerta a reta; depois anda de novo para os dois lados. */
  const assentar = (x, y, a, l) => {
    const cx = x + Math.cos(a) * l / 2, cy = y + Math.sin(a) * l / 2, h = Math.max(T * 1.5, l / 2 - T * 0.8), grau = Math.min(5, Math.max(1, Math.atan2(T * 0.7, h) / G)), m = afinar(cx, cy, a, -h, h, grau, grau / 5, 0.5);
    return m.n > 0 ? m : { x: cx, y: cy, a };
  };
  for (const [sx, sy] of esc(sim)) {
    let m = { n: 0 }; for (let g = 0; g < 180; g += 5) { const r = afinar(sx, sy, g * G, -T * 2.5, T * 2.5, 0, 1); if (r.n > m.n) m = r; }
    if (m.n < LIM * 0.6 || ja(m.x, m.y)) continue; m = afinar(m.x, m.y, m.a, -T * 3, T * 3, 4, 1, 0.25);
    const v0 = andar(m.x, m.y, m.a + Math.PI), i0 = andar(m.x, m.y, m.a); if (i0.l + v0.l < T * 2) continue;
    const c = assentar(v0.x, v0.y, m.a, i0.l + v0.l), ida = andar(c.x, c.y, c.a), volta = andar(c.x, c.y, c.a + Math.PI); guardar(volta, ida, c.a);
    while (fila.length && segs.length < MAX) {
      const { x, y, a, pai, ponta } = fila.shift(); let q = afinar(x, y, a, T * 0.8, T * 4, 6, 2, 0.5); if (q.n < LIM) continue;
      if (ja(q.x + Math.cos(q.a) * T * 1.5, q.y + Math.sin(q.a) * T * 1.5)) continue;
      let f = andar(q.x, q.y, q.a); if (f.l < T * 2.2) continue;
      const c = assentar(q.x, q.y, q.a, f.l), e = andar(c.x, c.y, c.a); // reta firme
      let ini = [c.x - Math.cos(c.a) * f.l / 2, c.y - Math.sin(c.a) * f.l / 2]; const enc = cruza(segs[pai], [...ini, e.x, e.y]);
      if (enc && Math.hypot(enc[0] - x, enc[1] - y) < T * 2) { ini = enc; if (ponta !== undefined) { segs[pai][ponta] = enc[0]; segs[pai][ponta + 1] = enc[1]; } }
      guardar({ x: ini[0], y: ini[1], encontrou: true }, e, c.a);
    }
  }
  function guardar(i, f, a) {
    const pai = segs.push([i.x, i.y, f.x, f.y]) - 1; marcar(i.x, i.y, f.x, f.y);
    const l = Math.hypot(f.x - i.x, f.y - i.y), ux = Math.cos(a), uy = Math.sin(a);
    for (const [p, dir, ponta] of [[i, a + Math.PI, 0], [f, a, 2]]) if (!p.encontrou) { // quina: olha um pouco antes e um pouco depois do fim
      const todas = []; for (let r = -1.5; r <= 0.75; r += 0.25) { const x = p.x + Math.cos(dir) * r * T, y = p.y + Math.sin(dir) * r * T; for (const q of saidas(x, y, [dir + Math.PI, dir])) todas.push({ ...q, x, y }); }
      todas.sort((m, n) => n.v - m.v).filter((q, j, t) => !t.slice(0, j).some(o => Math.cos(o.a - q.a) > 0.7)).slice(0, 3).forEach(q => fila.push({ x: q.x, y: q.y, a: q.a, pai, ponta }));
    }
    for (let d = T * 1.7; d < l - T * 1.7; d += T * 0.4) ladoDe(i.x + ux * d, i.y + uy * d, a, pai);
  }
  return segs;
  }
}

/** Endireita, junta pontas próximas, some com pedacinhos e une trechos em linha. */
export function arrumar(segs, T) {
  const nos = [], no = (x, y, tol) => { let m = null; for (const n of nos) { const d = Math.hypot(n.x - x, n.y - y); if (d <= tol && (!m || d < m.d)) m = { d, n }; } if (m) return m.n; const n = { x, y }; nos.push(n); return n; };
  let es = segs.map(c => [no(c[0], c[1], T * 0.75), no(c[2], c[3], T * 0.75)]).filter(([a, b]) => a !== b);
  const unicos = () => { const v = new Set(); es = es.filter(([a, b]) => { if (a === b) return false; const i = nos.indexOf(a), j = nos.indexOf(b), h = i < j ? `${i},${j}` : `${j},${i}`; if (v.has(h)) return false; v.add(h); return true; }); }; unicos();
  for (const n of nos) { // ponta solta que chega no meio de outra parede: encosta nela
    const l = es.filter(e => e.includes(n)); if (l.length !== 1) continue;
    let m = null; for (const e of es) if (e !== l[0]) { const q = projetar([n.x, n.y], [e[0].x, e[0].y, e[1].x, e[1].y]); if (q.d <= T * 1.1 && (!m || q.d < m.q.d)) m = { q, e }; }
    if (!m) continue; const [a, b] = m.e; if (Math.hypot(a.x - m.q.q[0], a.y - m.q.q[1]) < T * 0.8 || Math.hypot(b.x - m.q.q[0], b.y - m.q.q[1]) < T * 0.8) { const v = Math.hypot(a.x - m.q.q[0], a.y - m.q.q[1]) < T * 0.8 ? a : b; es = es.map(e => e.map(x => x === n ? v : x)); continue; }
    [n.x, n.y] = m.q.q; es = es.filter(e => e !== m.e); es.push([a, n], [n, b]);
  }
  unicos();
  // lados quase na horizontal/vertical: os pontos ligados por eles dividem o mesmo y (ou x)
  for (const [e, o] of [["y", "x"], ["x", "y"]]) {
    const grupo = new Map(nos.map(n => [n, n])), raiz = (n) => { while (grupo.get(n) !== n) n = grupo.get(n); return n; };
    for (const [a, b] of es) if (Math.abs(a[e] - b[e]) <= Math.max(T * 0.35, Math.abs(a[o] - b[o]) * 0.07) && Math.abs(a[o] - b[o]) > T * 1.2) grupo.set(raiz(a), raiz(b));
    const g = new Map(); for (const [a, b] of es) for (const n of [a, b]) { const r = raiz(n); if (!g.has(r)) g.set(r, new Map()); g.get(r).set(n, (g.get(r).get(n) ?? 0) + Math.abs(a[o] - b[o])); }
    for (const l of g.values()) if (l.size > 1) { let s = 0, p = 0; for (const [n, w] of l) { s += n[e] * (w + 1); p += w + 1; } for (const n of l.keys()) n[e] = s / p; }
  }
  // tira pontos do meio de uma reta
  for (let mudou = true; mudou;) { mudou = false; for (const n of nos) { const l = es.filter(e => e.includes(n)); if (l.length !== 2) continue; const [a, b] = l.map(e => e[0] === n ? e[1] : e[0]); if (a === b) continue; if (projetar([n.x, n.y], [a.x, a.y, b.x, b.y]).d < T * 0.18) { es = es.filter(e => !l.includes(e)); es.push([a, b]); mudou = true; } } }
  unicos();
  return es.map(([a, b]) => [a.x, a.y, b.x, b.y]).filter(c => Math.hypot(c[2] - c[0], c[3] - c[1]) > 0.5);
}
