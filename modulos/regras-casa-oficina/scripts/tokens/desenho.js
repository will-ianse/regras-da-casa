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

/** Prepara a arte: reduz (para a prévia) e mede a parte com conteúdo. */
export function preparar(img, maximo = 0) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const r = maximo ? Math.min(1, maximo / Math.min(W, H)) : 1;
  const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(W * r)), height: Math.max(1, Math.round(H * r)) });
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height);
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
  return { img: c, w: c.width, h: c.height, area, vazada: claros / (p.width * p.height) > 0.08 };
}

/** Desenha o token inteiro. `arte` vem de preparar(); `borda` = { src?, zoom, x, y, corte, cor, largura }. */
export function desenhar(canvas, arte, borda, imgBorda, ajuste) {
  const aj = { ...AJUSTE_PADRAO, ...ajuste }, S = canvas.width, c = S / 2, k = S / 1024, raio = c - 6 * k;
  const ctx = canvas.getContext("2d");
  const circulo = (r) => { ctx.beginPath(); ctx.arc(c, c, Math.max(0, r), 0, Math.PI * 2); };
  ctx.clearRect(0, 0, S, S); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.save(); circulo(raio); ctx.clip();
  const simples = !imgBorda && borda?.cor && borda?.largura > 0;
  ctx.save();
  circulo(simples ? raio - borda.largura * k : raio * (borda?.corte ?? 98) / 100); ctx.clip();
  if (aj.fundo) { ctx.fillStyle = aj.fundo; ctx.fillRect(0, 0, S, S); }
  if (arte) {
    ctx.filter = `brightness(${aj.brilho}%) contrast(${aj.contraste}%)`;
    const e = encaixe(arte.w, arte.h, arte.area, arte.vazada, aj);
    if (aj.espelhar) { const meio = e.x + (arte.area.x + arte.area.w / 2) / arte.w * e.w; ctx.translate(2 * meio * S, 0); ctx.scale(-1, 1); }
    ctx.drawImage(arte.img, e.x * S, e.y * S, e.w * S, e.h * S);
  }
  ctx.restore();
  if (simples) { circulo(raio - borda.largura * k); ctx.strokeStyle = borda.cor; ctx.lineWidth = borda.largura * 2 * k; ctx.stroke(); }
  else if (imgBorda) {
    const l = S * (borda.zoom ?? 1);
    ctx.drawImage(imgBorda, c - l / 2 + (borda.x ?? 0) * 2 * k, c - l / 2 + (borda.y ?? 0) * 2 * k, l, l);
  }
  ctx.restore();
}

export const paraArquivo = (canvas, nome) => new Promise((ok, erro) => {
  const tipo = /\.png$/i.test(nome) ? "image/png" : /\.jpe?g$/i.test(nome) ? "image/jpeg" : "image/webp";
  canvas.toBlob(b => b ? ok(new File([b], nome, { type: tipo })) : erro(new Error("O navegador não gerou a imagem.")), tipo, 0.93);
});
