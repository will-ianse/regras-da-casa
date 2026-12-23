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
self.onmessage = ({ data: { op, img, GW = 500, K = 20, cor = [60, 56, 58], tol = 95 } }) => {
  try {
    if (op === "cores") { const q = 4, GH = Math.round(GW * img.height / img.width), g = tela(GW * q, GH * q); g.drawImage(img, 0, 0, GW * q, GH * q); const F = medir(g.getImageData(0, 0, GW * q, GH * q), GW, GH, q), { grupos, centros } = agrupar(F, K); const mil = centros.map(() => [0, 0, 0, 0]), d = g.getImageData(0, 0, GW * q, GH * q).data; for (let i = 0; i < GW * GH; i++) { const k = ((((i / GW) | 0) * q + 2) * GW * q + (i % GW) * q + 2) * 4, m = mil[grupos[i]]; m[0] += d[k]; m[1] += d[k + 1]; m[2] += d[k + 2]; m[3]++; } self.postMessage({ GW, GH, grupos, info: retrato(grupos, GW, GH, centros.length).map((r, i) => ({ ...r, cor: mil[i].slice(0, 3).map(v => Math.round(v / Math.max(1, mil[i][3]))), aspera: centros[i][3] })) }, [grupos.buffer]); }
    else { const m = mascara(img, cor, tol); if (op === "mascara") return self.postMessage(m, [m.M.buffer]); self.postMessage({ caminhos: acharCaminhos(m.M, m.W, m.H), W: m.W, H: m.H, M: m.M }, [m.M.buffer]); }
  } catch (e) { self.postMessage({ erro: e.message }); } finally { img?.close?.(); }
};
