// Trabalhador: as contas pesadas do reconhecimento, fora da tela para o Foundry não travar.
import { medir, agrupar, retrato, acharCaminhos } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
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
/** Fecha falhas de 1 px (pontilhado da impressão). */
function fechar({ M, W, H }) { const A = M.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (A[i]) continue; let n = 0; for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) n += A[j]; if (n >= 4) M[i] = 1; } }
self.onmessage = ({ data: { op, img, rio = false, GW = 500, K = 20, cor = [60, 56, 58], tol = 95 } }) => {
  try {
    if (op === "cores") { const q = 4, GH = Math.round(GW * img.height / img.width), g = tela(GW * q, GH * q); g.drawImage(img, 0, 0, GW * q, GH * q); const F = medir(g.getImageData(0, 0, GW * q, GH * q), GW, GH, q), { grupos, centros } = agrupar(F, K); const mil = centros.map(() => [0, 0, 0, 0]), d = g.getImageData(0, 0, GW * q, GH * q).data; for (let i = 0; i < GW * GH; i++) { const k = ((((i / GW) | 0) * q + 2) * GW * q + (i % GW) * q + 2) * 4, m = mil[grupos[i]]; m[0] += d[k]; m[1] += d[k + 1]; m[2] += d[k + 2]; m[3]++; } self.postMessage({ GW, GH, grupos, info: retrato(grupos, GW, GH, centros.length).map((r, i) => ({ ...r, cor: mil[i].slice(0, 3).map(v => Math.round(v / Math.max(1, mil[i][3]))), aspera: centros[i][3] })) }, [grupos.buffer]); }
    else { const m = mascara(img, cor, tol); if (op === "mascara") return self.postMessage(m, [m.M.buffer]); if (rio) { fechar(m); soFino(m, Math.max(9, Math.round(m.W / 330))); } self.postMessage({ caminhos: acharCaminhos(m.M, m.W, m.H), W: m.W, H: m.H, M: m.M }, [m.M.buffer]); }
  } catch (e) { self.postMessage({ erro: e.message }); } finally { img?.close?.(); }
};
