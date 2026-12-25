// Oficina de tokens — desenho no canvas (a mesma conta do "RPG Token Studio Master" do Mestre).
import { encaixe, AJUSTE_PADRAO } from "./regras.js";

const imagens = new Map();
/** Carrega uma imagem (as bordas ficam guardadas; as artes não). */
export function carregar(src, guardar = false) {
  if (imagens.has(src)) return imagens.get(src);
  const p = new Promise((ok, erro) => {
    const i = new Image(); i.decoding = "async";
    i.onload = () => ok(i); i.onerror = () => { imagens.delete(src); erro(new Error(`Não abriu: ${src}`)); };
    i.src = src;
  });
  if (guardar) imagens.set(src, p);
  return p;
}

/** A arte pronta para desenhar, já com a edição do Mestre (fundo limpo e o que sai da borda). */
export async function arteDe(url, ajuste, maximo = 0) {
  const m = ajuste?.mascara?.src; let mascara = null; if (m) mascara = await carregar(foundry.utils.getRoute(m)).catch(e => { console.warn("rotr | tokens: a edição desta arte sumiu", e); return null; });
  return preparar(await carregar(url), maximo, mascara, ajuste?.mascara?.sai);
}

/** Prepara a arte: reduz (para a prévia) e mede a parte com conteúdo. */
export function preparar(img, maximo = 0, mascara = null, comSai = true) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const r = maximo ? Math.min(1, maximo / Math.min(W, H)) : 1;
  const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(W * r)), height: Math.max(1, Math.round(H * r)) });
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height);
  let sai = null;
  if (mascara) { // vermelho = quanto da arte fica; verde = o que passa por cima da borda
    const t = Object.assign(document.createElement("canvas"), { width: c.width, height: c.height }), y = t.getContext("2d", { willReadFrequently: true }); y.imageSmoothingQuality = "high"; y.drawImage(mascara, 0, 0, t.width, t.height);
    const v = y.getImageData(0, 0, t.width, t.height), o = x.getImageData(0, 0, c.width, c.height); let tem = false;
    for (let i = 0; i < o.data.length; i += 4) { o.data[i + 3] = o.data[i + 3] * v.data[i] / 255; const s = v.data[i + 1]; if (s > 5) tem = true; v.data[i] = v.data[i + 1] = v.data[i + 2] = 0; v.data[i + 3] = s; }
    x.putImageData(o, 0, 0); if (tem && comSai !== false) { y.putImageData(v, 0, 0); sai = t; }
  }
  // mede numa cópia pequena
  const m = Math.min(1, 160 / Math.max(c.width, c.height));
  const p = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(c.width * m)), height: Math.max(1, Math.round(c.height * m)) });
  const px = p.getContext("2d", { willReadFrequently: true }); px.drawImage(c, 0, 0, p.width, p.height);
  const d = px.getImageData(0, 0, p.width, p.height).data;
  let x0 = p.width, y0 = p.height, x1 = -1, y1 = -1, claros = 0;
  for (let j = 0; j < p.height; j++) for (let i = 0; i < p.width; i++) {
    if (d[(j * p.width + i) * 4 + 3] < 40) { claros++; continue; }
    if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
  }
  const kx = c.width / p.width, ky = c.height / p.height;
  const area = x1 < 0 ? { x: 0, y: 0, w: c.width, h: c.height } : { x: x0 * kx, y: y0 * ky, w: (x1 - x0 + 1) * kx, h: (y1 - y0 + 1) * ky };
  return { img: c, sai, w: c.width, h: c.height, area, vazada: claros / (p.width * p.height) > 0.08 };
}

/**
 * Desenha o token inteiro. `arte` vem de preparar(); `borda` = { src?, zoom, x, y, corte, cor, largura, anel? }.
 * fator: quanto o desenho é maior que o quadrado do token (a figura que sai da borda precisa de espaço em volta).
 * previa: desenha também o anel do Foundry, que no jogo é ele quem põe.
 */
export function desenhar(canvas, arte, borda, imgBorda, ajuste, { fator = 1, previa = false } = {}) {
  const aj = { ...AJUSTE_PADRAO, ...ajuste }, total = canvas.width, S = total / fator, folga = (total - S) / 2, c = S / 2, k = S / 1024, raio = c - 6 * k;
  const ctx = canvas.getContext("2d");
  const circulo = (r) => { ctx.beginPath(); ctx.arc(c, c, Math.max(0, r), 0, Math.PI * 2); };
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, total, total); ctx.setTransform(1, 0, 0, 1, folga, folga); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  const e = arte && encaixe(arte.w, arte.h, arte.area, arte.vazada, aj);
  const porArte = (x) => { if (aj.espelhar) { const meio = e.x + (arte.area.x + arte.area.w / 2) / arte.w * e.w; x.translate(2 * meio * S, 0); x.scale(-1, 1); } };
  const pintarArte = (x) => { x.save(); x.imageSmoothingQuality = "high"; x.filter = `brightness(${aj.brilho}%) contrast(${aj.contraste}%)`; porArte(x); x.drawImage(arte.img, e.x * S, e.y * S, e.w * S, e.h * S); x.restore(); };
  const larg = borda?.largura ?? 40, simples = !imgBorda && borda?.cor && larg > 0 && (!borda.anel || previa);
  ctx.save(); circulo(raio); ctx.clip();
  ctx.save();
  circulo(borda?.anel ? raio - larg * k * 0.5 : simples ? raio - larg * k : raio * (borda?.corte ?? 98) / 100); ctx.clip();
  if (aj.fundo) { ctx.fillStyle = aj.fundo; ctx.fillRect(0, 0, S, S); }
  if (arte) pintarArte(ctx);
  ctx.restore();
  if (simples) { circulo(raio - larg * k); ctx.strokeStyle = borda.cor; ctx.lineWidth = larg * 2 * k; ctx.stroke(); }
  else if (imgBorda) {
    const l = S * (borda.zoom ?? 1);
    ctx.drawImage(imgBorda, c - l / 2 + (borda.x ?? 0) * 2 * k, c - l / 2 + (borda.y ?? 0) * 2 * k, l, l);
  }
  ctx.restore();
  if (!arte || !aj.sai || !(arte.vazada || arte.sai || aj.tracos?.length)) return;
  // a parte da figura que passa por cima da borda: a de cima (recorte transparente) e o que o Mestre pintou
  const nova = () => { const o = Object.assign(document.createElement("canvas"), { width: total, height: total }), x = o.getContext("2d"); x.setTransform(1, 0, 0, 1, folga, folga); return x; };
  const M = nova(), F = nova(); if (arte.sai) { M.save(); porArte(M); M.imageSmoothingQuality = "high"; M.drawImage(arte.sai, e.x * S, e.y * S, e.w * S, e.h * S); M.restore(); } else if (arte.vazada) { const y = aj.saiDe * S, d = 0.05 * S, g = M.createLinearGradient(0, y - d, 0, y + d); g.addColorStop(0, "#000"); g.addColorStop(1, "#0000"); M.fillStyle = g; M.fillRect(-folga, -folga, total, folga + y + d); }
  M.save(); porArte(M); M.lineCap = M.lineJoin = "round"; for (const t of aj.tracos ?? []) { M.globalCompositeOperation = t.menos ? "destination-out" : "source-over"; M.filter = `blur(${Math.max(0.4, t.r * e.w * S * 0.12)}px)`; M.lineWidth = t.r * 2 * e.w * S; M.strokeStyle = "#000"; M.beginPath(); t.pts.forEach(([u, v], n) => { const X = (e.x + u * e.w) * S, Y = (e.y + v * e.h) * S; n ? M.lineTo(X, Y) : M.moveTo(X, Y); }); if (t.pts.length === 1) { const [u, v] = t.pts[0]; M.lineTo((e.x + u * e.w) * S + 0.01, (e.y + v * e.h) * S); } M.stroke(); } M.restore();
  pintarArte(F); F.setTransform(1, 0, 0, 1, 0, 0); F.globalCompositeOperation = "destination-in"; F.drawImage(M.canvas, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(F.canvas, 0, 0);
}
/** Ponto do quadrado do token (0 a 1) → ponto da arte (0 a 1), para as pinceladas acompanharem a arte. */
export function naArte(arte, ajuste, x, y) { const aj = { ...AJUSTE_PADRAO, ...ajuste }, e = encaixe(arte.w, arte.h, arte.area, arte.vazada, aj); if (aj.espelhar) x = 2 * (e.x + (arte.area.x + arte.area.w / 2) / arte.w * e.w) - x; return { u: (x - e.x) / e.w, v: (y - e.y) / e.h, w: e.w }; }

export const paraArquivo = (canvas, nome) => new Promise((ok, erro) => {
  const tipo = /\.png$/i.test(nome) ? "image/png" : /\.jpe?g$/i.test(nome) ? "image/jpeg" : "image/webp";
  canvas.toBlob(b => b ? ok(new File([b], nome, { type: tipo })) : erro(new Error("O navegador não gerou a imagem.")), tipo, 0.93);
});
