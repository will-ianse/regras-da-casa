// Oficina de tokens — acha a figura da arte com uma rede pequena (U²-Net), no próprio navegador. A imagem não sai do computador.
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/", MODELO = "modules/regras-casa-oficina/modelos/u2netp.onnx", N = 320, M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225];
let pronto = null, ort = null;
async function abrir() {
  return pronto ??= (async () => {
    ort = await import(`${ORT}ort.wasm.min.mjs`); ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
    const r = await fetch(foundry.utils.getRoute(MODELO)); if (!r.ok) throw new Error("o arquivo da rede não abriu"); return ort.InferenceSession.create(await r.arrayBuffer(), { executionProviders: ["wasm"] });
  })().catch(e => { pronto = null; throw e; });
}
const tela = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
/** Um retângulo da arte → tela com a figura em branco (tamanho N). */
async function olhar(s, img, r) {
  const c = tela(N, N), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#808080"; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = "high"; g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, N, N); const d = g.getImageData(0, 0, N, N), f = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) for (let q = 0; q < 3; q++) f[q * N * N + i] = (d.data[i * 4 + q] / 255 - M[q]) / S[q];
  const o = (await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", f, [1, 3, N, N]) }))[s.outputNames[0]].data; for (let i = 0; i < N * N; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 * o[i]; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c;
}
/** Acha a figura (dentro de `so`, se vier). Olha duas vezes: a imagem toda e, de perto, só onde achou. Devolve máscara W × H. */
export async function acharFigura(img, W, H, so = null) {
  const s = await abrir(), r0 = so ?? { x: 0, y: 0, w: W, h: H }, a = tela(W, H), g = a.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(await olhar(s, img, r0), r0.x, r0.y, r0.w, r0.h);
  const le = () => { const d = g.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] ? d[i * 4] : 0; return o; }, m = le();
  let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let i = 0; i < m.length; i++) if (m[i] > 100) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null;
  const fx = (x1 - x0) * 0.12 + 8, fy = (y1 - y0) * 0.12 + 8, p = { x: Math.max(r0.x, x0 - fx), y: Math.max(r0.y, y0 - fy) }; p.w = Math.min(r0.x + r0.w, x1 + fx) - p.x; p.h = Math.min(r0.y + r0.h, y1 + fy) - p.y; if (p.w * p.h > r0.w * r0.h * 0.8) return m;
  g.clearRect(0, 0, W, H); g.drawImage(await olhar(s, img, p), p.x, p.y, p.w, p.h); const z = le(); for (let i = 0; i < z.length; i++) z[i] = Math.max(z[i], m[i] > 200 ? m[i] : 0); return z;
}
