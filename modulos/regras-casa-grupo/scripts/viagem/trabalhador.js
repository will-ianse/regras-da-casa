// Trabalhador: as contas pesadas do reconhecimento, fora da tela para o Foundry não travar.
import { lab, medir, agrupar, retrato, acharCaminhos } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
const tela = (w, h) => { const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; return g; };
/** 1 onde a cor é a da estrada, em meia resolução (basta um dos 4 px). */
function mascara(img, cor, tol) {
  const W = img.width >> 1, H = img.height >> 1, M = new Uint8Array(W * H), F = 256, t2 = tol * tol, cinza = Math.max(...cor) - Math.min(...cor) < 22;
  for (let y0 = 0; y0 < H; y0 += F) { const h = Math.min(F, H - y0), g = tela(W * 2, h * 2); g.drawImage(img, 0, y0 * 2, W * 2, h * 2, 0, 0, W * 2, h * 2); const d = g.getImageData(0, 0, W * 2, h * 2).data;
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < W * 2; x++) { const k = (y * W * 2 + x) * 4, r = d[k], v = d[k + 1], b = d[k + 2], e = (r - cor[0]) ** 2 + (v - cor[1]) ** 2 + (b - cor[2]) ** 2; if (e < t2 && (!cinza || Math.max(r, v, b) - Math.min(r, v, b) < 30)) M[(y0 + (y >> 1)) * W + (x >> 1)] = 1; } }
  return { M, W, H };
}
/** Tira da máscara o que é largo (mar, lago): sobra só o que é fino. */
function soFino({ M, W, H }, meia) {
  const D = new Uint8Array(W * H), topo = meia + 1; for (let i = 0; i < W * H; i++) if (M[i]) { const x = i % W; D[i] = !x || i < W ? 1 : Math.min(topo, 1 + Math.min(D[i - 1], D[i - W], D[i - W - 1])); }
  for (let i = W * H - 1; i >= 0; i--) if (M[i]) { const x = i % W; D[i] = x === W - 1 || i >= W * H - W ? 1 : Math.min(D[i], 1 + Math.min(D[i + 1], D[i + W], D[i + W + 1])); }
  const G = new Uint8Array(W * H).fill(255); let f = []; for (let i = 0; i < W * H; i++) if (D[i] >= topo) { G[i] = 0; f.push(i); } // do miolo largo para fora, até a beira
  for (let k = 1; k <= meia + 3 && f.length; k++) { const n = []; for (const i of f) { const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && M[j] && G[j] === 255) { G[j] = k; n.push(j); } } f = n; }
  for (let i = 0; i < W * H; i++) if (G[i] !== 255) M[i] = 0;
}
/** Rios: em meia resolução e suavizado (some o pontilhado da impressão). Onde a cor é forte vale; onde é fraca, só se estiver ligada a uma forte. */
function mascaraRio(img, cor, forte, fraco) {
  const c0 = lab(...cor), W = img.width >> 1, H = img.height >> 1, N = new Uint8Array(W * H), F = 256, B = 4; for (let y0 = 0; y0 < H; y0 += F) {
    const a = Math.max(0, y0 - B), h = Math.min(H, y0 + F + B) - a, g = tela(W, h); g.drawImage(img, 0, a * 2, W * 2, h * 2, 0, 0, W, h); const d = g.getImageData(0, 0, W, h).data; let A = new Float32Array(W * h * 3); for (let i = 0; i < W * h; i++) for (let k = 0; k < 3; k++) A[i * 3 + k] = d[i * 4 + k];
    for (const s of [1, W]) { const o = new Float32Array(A.length); for (let i = 0; i < W * h; i++) { const x = i % W, m = s === 1 ? (x ? i - 1 : i) : (i >= W ? i - W : i), p = s === 1 ? (x < W - 1 ? i + 1 : i) : (i < W * h - W ? i + W : i); for (let k = 0; k < 3; k++) o[i * 3 + k] = (A[m * 3 + k] + 2 * A[i * 3 + k] + A[p * 3 + k]) / 4; } A = o; }
    for (let y = y0; y < Math.min(H, y0 + F); y++) for (let x = 0; x < W; x++) { const i = ((y - a) * W + x) * 3, l = lab(Math.round(A[i]), Math.round(A[i + 1]), Math.round(A[i + 2])), e = Math.hypot((l[0] - c0[0]) * 0.4, l[1] - c0[1], l[2] - c0[2]); N[y * W + x] = e < forte ? 2 : e < fraco ? 1 : 0; }
  }
  const M = new Uint8Array(W * H), f = []; for (let i = 0; i < W * H; i++) if (N[i] === 2) { M[i] = 1; f.push(i); } while (f.length) { const i = f.pop(), x = i % W; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const j = i + q * W + p; if (x + p < 0 || x + p >= W || j < 0 || j >= W * H || M[j] || !N[j]) continue; M[j] = 1; f.push(j); } } return { M, W, H };
}
/** Engorda e emagrece: fecha falhas pequenas. */
function fechar(m, r) { const { W, H } = m, passa = (A, v) => { for (const s of [1, W]) for (let k = 0; k < r; k++) { const O = A; A = O.slice(); for (let i = W; i < W * H - W; i++) if (O[i] === v) { A[i - s] = v; A[i + s] = v; } } return A; }; m.M = passa(passa(m.M, 1), 0); }
self.onmessage = ({ data: { op, img, rio = false, GW = 500, K = 20, cor = [60, 56, 58], tol = 95 } }) => {
  try {
    if (op === "cores") { const q = 4, GH = Math.round(GW * img.height / img.width), g = tela(GW * q, GH * q); g.drawImage(img, 0, 0, GW * q, GH * q); const F = medir(g.getImageData(0, 0, GW * q, GH * q), GW, GH, q), { grupos, centros } = agrupar(F, K); const mil = centros.map(() => [0, 0, 0, 0]), d = g.getImageData(0, 0, GW * q, GH * q).data; for (let i = 0; i < GW * GH; i++) { const k = ((((i / GW) | 0) * q + 2) * GW * q + (i % GW) * q + 2) * 4, m = mil[grupos[i]]; m[0] += d[k]; m[1] += d[k + 1]; m[2] += d[k + 2]; m[3]++; } self.postMessage({ GW, GH, grupos, info: retrato(grupos, GW, GH, centros.length).map((r, i) => ({ ...r, cor: mil[i].slice(0, 3).map(v => Math.round(v / Math.max(1, mil[i][3]))), aspera: centros[i][3] })) }, [grupos.buffer]); }
    else { const m = rio ? mascaraRio(img, cor, rio.forte ?? 9, rio.fraco ?? 14) : mascara(img, cor, tol); if (op === "mascara") return self.postMessage(m, [m.M.buffer]); if (rio) { fechar(m, rio.fecha ?? 2); soFino(m, rio.meia ?? Math.max(9, Math.round(m.W / 330))); } self.postMessage({ caminhos: acharCaminhos(m.M, m.W, m.H, rio?.op ?? {}), W: m.W, H: m.H, M: m.M }, [m.M.buffer]); }
  } catch (e) { self.postMessage({ erro: e.message }); } finally { img?.close?.(); }
};
