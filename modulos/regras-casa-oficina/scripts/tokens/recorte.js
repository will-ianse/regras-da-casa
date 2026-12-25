// =============================================================================
// Oficina de tokens — contas do recorte (puras). Máscaras são Uint8Array, 255 = fica / marcado.
// =============================================================================
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** As cores como o olho vê (OKLab × 100), três números por ponto. */
export function cores({ data: d, width: W, height: H }) {
  const o = new Float32Array(W * H * 3);
  for (let i = 0, p = 0; p < o.length; i += 4, p += 3) { const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); o[p] = 60 * (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s); o[p + 1] = 150 * (1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s); o[p + 2] = 150 * (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s); }
  return o;
}
const d2 = (c, i, a, b, z) => (c[i * 3] - a) ** 2 + (c[i * 3 + 1] - b) ** 2 + (c[i * 3 + 2] - z) ** 2;
/** Varinha: os pontos de cor parecida com a do ponto clicado. ligados: só a mancha onde clicou. Devolve máscara. */
export function varinha(c, W, H, x, y, tol, ligados = true, pode = null) {
  const n = W * H, o = new Uint8Array(n), s = y * W + x; let a = 0, b = 0, z = 0, q = 0;
  for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) { const k = (j * W + i) * 3; a += c[k]; b += c[k + 1]; z += c[k + 2]; q++; } a /= q; b /= q; z /= q; const t = tol * tol;
  if (!ligados) { for (let i = 0; i < n; i++) if (d2(c, i, a, b, z) <= t && (!pode || pode[i])) o[i] = 255; return o; }
  const f = new Int32Array(n); let k = 0, m = 0; f[m++] = s; o[s] = 255;
  while (k < m) { const i = f[k++], u = i % W; const vai = (j) => { if (!o[j] && (!pode || pode[j]) && d2(c, j, a, b, z) <= t) { o[j] = 255; f[m++] = j; } }; if (u) vai(i - 1); if (u < W - 1) vai(i + 1); if (i >= W) vai(i - W); if (i < n - W) vai(i + W); } return o;
}
/** Tira o fundo a partir das beiradas: as cores que aparecem na borda da imagem, entrando enquanto a cor continuar parecida. Devolve o que é fundo. */
export function fundoDaBorda(c, W, H, tol, alfa = null) {
  const n = W * H, beira = []; for (let x = 0; x < W; x++) beira.push(x, n - W + x); for (let y = 1; y < H - 1; y++) beira.push(y * W, y * W + W - 1);
  const g = []; for (const i of beira) { if (alfa && alfa[i] < 128) continue; const a = c[i * 3], b = c[i * 3 + 1], z = c[i * 3 + 2]; const p = g.find(q => (q[0] - a) ** 2 + (q[1] - b) ** 2 + (q[2] - z) ** 2 < 16); if (p) { p[3]++; for (const [k, v] of [a, b, z].entries()) p[k] += (v - p[k]) / p[3]; } else g.push([a, b, z, 1]); }
  const pal = g.filter(q => q[3] > beira.length * 0.012), o = new Uint8Array(n), f = new Int32Array(n), t = tol * tol, t2 = t * 2.6; let k = 0, m = 0;
  const longe = (i) => { let d = Infinity; for (const q of pal) { const e = d2(c, i, q[0], q[1], q[2]); if (e < d) d = e; } return d; };
  const entra = (j, de) => { if (o[j]) return; const vazio = alfa && alfa[j] < 128; if (!vazio) { const d = longe(j); if (d > t && !(de >= 0 && d < t2 && d2(c, j, c[de * 3], c[de * 3 + 1], c[de * 3 + 2]) < 2.2)) return; } o[j] = 255; f[m++] = j; };
  for (const i of beira) entra(i, -1); while (k < m) { const i = f[k++], u = i % W; if (u) entra(i - 1, i); if (u < W - 1) entra(i + 1, i); if (i >= W) entra(i - W, i); if (i < n - W) entra(i + W, i); } return o;
}
/** Média numa caixa de raio r (soma corrida), em ponto flutuante. */
function media(v, W, H, r) {
  const t = new Float32Array(v.length), o = new Float32Array(v.length);
  for (let y = 0; y < H; y++) { let s = 0, q = 0; const b = y * W; for (let x = 0; x <= Math.min(r, W - 1); x++) { s += v[b + x]; q++; } for (let x = 0; x < W; x++) { t[b + x] = s / q; if (x + r + 1 < W) { s += v[b + x + r + 1]; q++; } if (x - r >= 0) { s -= v[b + x - r]; q--; } } }
  for (let x = 0; x < W; x++) { let s = 0, q = 0; for (let y = 0; y <= Math.min(r, H - 1); y++) { s += t[y * W + x]; q++; } for (let y = 0; y < H; y++) { o[y * W + x] = s / q; if (y + r + 1 < H) { s += t[(y + r + 1) * W + x]; q++; } if (y - r >= 0) { s -= t[(y - r) * W + x]; q--; } } } return o;
}
export function suavizar(m, W, H, r = 1) { return Uint8Array.from(media(m, W, H, r), v => v + 0.5); }
/** Come (n > 0) ou devolve (n < 0) uma beirada de 1 ponto em volta. */
export function encolher(m, W, H, n = 1) { const o = m.slice(), f = n > 0 ? Math.min : Math.max; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; o[i] = f(m[i], x ? m[i - 1] : m[i], x < W - 1 ? m[i + 1] : m[i], y ? m[i - W] : m[i], y < H - 1 ? m[i + W] : m[i]); } return o; }
/** Encosta uma máscara grossa nas bordas que se veem na imagem (filtro guiado pela luz). */
export function encostar(m, c, W, H, r, e = 6) {
  const I = new Float32Array(W * H), p = new Float32Array(W * H); for (let i = 0; i < I.length; i++) { I[i] = c[i * 3]; p[i] = m[i] / 255; } const mult = (a, b) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] * b[i]; return o; };
  const mI = media(I, W, H, r), mp = media(p, W, H, r), II = media(mult(I, I), W, H, r), Ip = media(mult(I, p), W, H, r), a = new Float32Array(I.length), b = new Float32Array(I.length); for (let i = 0; i < I.length; i++) { a[i] = (Ip[i] - mI[i] * mp[i]) / (II[i] - mI[i] ** 2 + e); b[i] = mp[i] - a[i] * mI[i]; }
  const A = media(a, W, H, r), B = media(b, W, H, r), o = new Uint8Array(I.length); for (let i = 0; i < o.length; i++) { const v = A[i] * I[i] + B[i]; o[i] = Math.max(0, Math.min(255, (v - 0.12) / 0.76 * 255)); } return o;
}
/** Tira as sobras soltas: pedaços ligados menores que uma parte do maior. Também tapa furinhos. */
export function semSobras(m, W, H, parte = 0.03) {
  const o = m.slice(), n = W * H, f = new Int32Array(n);
  for (const alto of [true, false]) { const id = new Int32Array(n), tam = [0], borda = [false]; for (let s = 0; s < n; s++) { if (id[s] || (o[s] >= 100) !== alto) continue; const g = tam.length; let k = 0, q = 0, toca = false; f[q++] = s; id[s] = g; const vai = (j) => { if (!id[j] && (o[j] >= 100) === alto) { id[j] = g; f[q++] = j; } }; while (k < q) { const i = f[k++], x = i % W; if (!x || x === W - 1 || i < W || i >= n - W) toca = true; if (x) vai(i - 1); if (x < W - 1) vai(i + 1); if (i >= W) vai(i - W); if (i < n - W) vai(i + W); } tam.push(q); borda.push(toca); }
    const max = tam.reduce((a, b) => Math.max(a, b), 0), corte = alto ? max * parte : n * 0.0004; for (let i = 0; i < n; i++) { const g = id[i]; if (g && tam[g] < corte && (alto || !borda[g])) o[i] = alto ? 0 : 255; } } return o;
}
/** Pinta (ou apaga) um traço redondo na máscara. fofo: parte do raio que esmaece. soSe: função(índice) → pode? Devolve a caixa mexida. */
export function pintar(m, W, H, a, b, r, valor, fofo = 0.25, soSe = null) {
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + r)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + r)), dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, macio = Math.max(0.75, r * fofo);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - a[0], py = y + 0.5 - a[1], t = L ? Math.max(0, Math.min(1, (px * dx + py * dy) / L)) : 0, d = Math.hypot(px - dx * t, py - dy * t); if (d >= r) continue; const i = y * W + x; if (soSe && !soSe(i)) continue; const f = Math.min(1, (r - d) / macio), alvo = valor ? Math.max(m[i], 255 * f) : Math.min(m[i], 255 * (1 - f)); m[i] = alvo; }
  return x1 < x0 || y1 < y0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
