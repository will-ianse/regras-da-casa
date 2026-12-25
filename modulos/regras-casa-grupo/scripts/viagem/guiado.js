// =============================================================================
// Reconhecer com guia: o Mestre contorna por alto uma área (pântano, floresta, lago),
// e o módulo compara as cores de dentro com as de fora e acha a borda de verdade.
// Nomes escritos, rios finos e símbolos no meio da área não furam o resultado.
// =============================================================================
import { medir } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
import { balde, dentro, simplificar } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
export const Q = 4; // px da imagem recebida por quadradinho
const PESO = [0.7, 2.4, 2.4, 0.8];
function borrar(F, W, H, r, C) { // média em caixa, por canal
  const pos = (h) => { const A = F, B = new Float32Array(F.length); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < C; k++) { let s = 0, n = 0; for (let j = -r; j <= r; j++) { const u = h ? x + j : x, v = h ? y : y + j; if (u < 0 || v < 0 || u >= W || v >= H) continue; s += A[(v * W + u) * C + k]; n++; } B[(y * W + x) * C + k] = s / n; } F = B; }; pos(true); pos(false); return F;
}
/** Distância (em quadradinhos) até o que é 0. */
function fundo(M, W, H) { const D = new Float32Array(W * H), em = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : D[y * W + x]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) D[y * W + x] = M[y * W + x] ? Math.min(em(x - 1, y), em(x, y - 1), em(x - 1, y - 1) + 0.4, em(x + 1, y - 1) + 0.4) + 1 : 0; for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) if (D[y * W + x]) D[y * W + x] = Math.min(D[y * W + x], Math.min(em(x + 1, y), em(x, y + 1), em(x + 1, y + 1) + 0.4, em(x - 1, y + 1) + 0.4) + 1); return D; }
function cores(X, quais, K) { // k-médias pequena sobre os quadradinhos escolhidos
  let s = 7; const ale = () => (s = s * 16807 % 2147483647) / 2147483647, p = quais.length > 1500 ? quais.filter((_, i) => i % Math.ceil(quais.length / 1500) === 0) : quais, d2 = (i, c) => { let t = 0; for (let k = 0; k < 4; k++) t += (X[i * 4 + k] - c[k]) ** 2; return t; }; if (!p.length) return [];
  let C = [[...X.slice(p[0] * 4, p[0] * 4 + 4)]]; while (C.length < K) { const D = p.map(i => Math.min(...C.map(c => d2(i, c)))), t = D.reduce((a, b) => a + b, 0); if (t < 1e-6) break; let r = t * ale(), i = 0; while (i < p.length - 1 && (r -= D[i]) > 0) i++; C.push([...X.slice(p[i] * 4, p[i] * 4 + 4)]); }
  let n = []; for (let v = 0; v < 12; v++) { const S = C.map(() => [0, 0, 0, 0, 0]); for (const i of p) { let b = 0, m = Infinity; C.forEach((c, j) => { const e = d2(i, c); if (e < m) { m = e; b = j; } }); for (let k = 0; k < 4; k++) S[b][k] += X[i * 4 + k]; S[b][4]++; } n = S.map(x => x[4] / p.length); C = C.map((c, j) => S[j][4] ? S[j].slice(0, 4).map(x => x / S[j][4]) : c); }
  return C.map((c, j) => ({ c, n: n[j] })).filter(x => x.n > 0.06); // cor rara lá dentro é letra ou rio
}
/** img: { data, width, height } com Q px por quadradinho; poli: contorno por alto, em quadradinhos. Devolve { pts (em quadradinhos), parte } ou null. */
export function recortarGuiado(img, poli) {
  const W = Math.floor(img.width / Q), H = Math.floor(img.height / Q), n = W * H, F = medir({ data: img.data, width: img.width, height: img.height }, W, H, Q), X = borrar(borrar(F, W, H, 1, 4), W, H, 2, 4); for (let i = 0; i < X.length; i++) X[i] *= PESO[i & 3];
  const P = new Uint8Array(n); let den = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dentro([x + 0.5, y + 0.5], poli)) { P[y * W + x] = 1; den++; } if (den < 30) return null;
  const D = fundo(P, W, H), maior = D.reduce((a, b) => Math.max(a, b), 0), fora = fundo(P.map(v => v ? 0 : 1), W, H), folga = Math.max(2, maior * 0.18), pode = (i) => P[i] || fora[i] <= folga;
  let miolo = [], beira = []; for (let i = 0; i < n; i++) { if (D[i] > maior * 0.42) miolo.push(i); else if (!P[i] && fora[i] > folga * 0.5 && fora[i] < maior * 0.9 + 4) beira.push(i); } if (beira.length < 20) for (let i = 0; i < n; i++) if (!P[i]) beira.push(i); if (beira.length < 20) return null;
  const nucleo = miolo.slice(); let T = new Uint8Array(n);
  for (let v = 0; v < 4; v++) {
    const A = cores(X, miolo, 4), B = cores(X, beira, 6), perto = (i, l) => { let m = Infinity; for (const { c } of l) { let t = 0; for (let k = 0; k < 4; k++) t += (X[i * 4 + k] - c[k]) ** 2; if (t < m) m = t; } return Math.sqrt(m); };
    let S = new Float32Array(n); for (let i = 0; i < n; i++) { const a = perto(i, A), b = perto(i, B); S[i] = (b - a) / (a + b + 1.5) + (P[i] ? Math.min(0.22, D[i] / maior * 0.3) : -Math.min(0.5, fora[i] / folga * 0.3)); } S = borrar(S, W, H, 2, 1);
    T = new Uint8Array(n); for (let i = 0; i < n; i++) T[i] = S[i] > 0 && pode(i) ? 1 : 0; miolo = []; beira = []; for (let i = 0; i < n; i++) if (T[i] && D[i] > 2) miolo.push(i); else if (!T[i] && fora[i] < maior && S[i] < -0.02) beira.push(i); if (miolo.length < 20) return null;
  }
  const passa = (M, r, v) => { for (const h of [1, 0]) { const O = M; M = new Uint8Array(O); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (O[y * W + x] === v) for (let j = -r; j <= r; j++) { const a = h ? x + j : x, b = h ? y : y + j; if (a >= 0 && b >= 0 && a < W && b < H) M[b * W + a] = v; } } return M; }, r = Math.max(1, Math.round(maior / 14));
  T = passa(passa(T, r + 1, 1), r + 1, 0); T = passa(passa(T, r, 0), r, 1);
  // só a mancha do miolo, sem furos
  const enche = (vale, ini) => { const M = new Uint8Array(n), f = []; for (const i of ini) if (vale(i) && !M[i]) { M[i] = 1; f.push(i); } while (f.length) { const i = f.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !M[j] && vale(j)) { M[j] = 1; f.push(j); } } return M; };
  T = enche(i => T[i] === 1, nucleo); const borda = []; for (let i = 0; i < n; i++) { const x = i % W; if (!x || x === W - 1 || i < W || i >= n - W) borda.push(i); } const ar = enche(i => !T[i], borda); let c = 0, px = -1, mx = 0; for (let i = 0; i < n; i++) T[i] = ar[i] ? 0 : 1; const E = fundo(T, W, H); for (let i = 0; i < n; i++) { c += T[i]; if (E[i] > mx) { mx = E[i]; px = i; } } if (c < 25) return null;
  const tela = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { tela[i * 4] = tela[i * 4 + 1] = tela[i * 4 + 2] = T[i] ? 255 : 0; tela[i * 4 + 3] = 255; } const pts = balde({ data: tela, width: W, height: H }, px % W, (px / W) | 0, 20, 0); return pts && pts.length > 3 ? { pts: simplificar(pts, 0.8), parte: c / den } : null;
}
