// Remendo: um pedaço do mapa copiado vira um bloco (tile) que se põe por cima do que se quer esconder.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { recorte, fundo, novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { OPC } from "./grossas.js";
import { pesadoDe } from "./pesado.js";
import { abrirImagem } from "./estoque.js";
import { numerar } from "./pecas-regras.js";
import { comoTeto } from "./pecas.js";
const FP = () => foundry.applications.apps.FilePicker.implementation;
export const remendosDe = (cena) => cena.tiles.filter(t => t.getFlag(MODULO, "remendo"));

/** Número de cada remendo da cena (Map id → número). */
export const numerosDe = (cena) => numerar(remendosDe(cena).map(t => ({ id: t.id, num: t.getFlag(MODULO, "num"), sort: t.sort })));

/** O retângulo da cena na melhor qualidade: num mapa aliviado, junta os pedaços nítidos do original. */
export async function bruto(r) {
  const f = fundo(); if (!f) throw new Error("Esta cena não tem imagem de fundo.");
  const ids = canvas.primary.background.texture.baseTexture.textureCacheIds ?? [], x = Object.values(pesadoDe(canvas.scene) ?? {}).find(v => ids.some(i => i === v.leve || i.endsWith(`/${v.leve}`))); if (!x) return recorte(r);
  const kx = x.w / f.larg, ky = x.h / f.alt, q = { x: (r.x - f.x) * kx, y: (r.y - f.y) * ky, w: r.w * kx, h: r.h * ky }; if (Math.max(q.w, q.h) > 4096) return recorte(r); // área enorme: a leve basta
  const c = novoCanvas(q.w, q.h), g = c.getContext("2d");
  try { for (const p of x.pedacos) if (p.x < q.x + q.w && p.x + p.w > q.x && p.y < q.y + q.h && p.y + p.h > q.y) g.drawImage(await abrirImagem(p.src), p.x - q.x, p.y - q.y, p.w, p.h); } catch (e) { console.warn("rotr | remendo: pedaço nítido", e); return recorte(r); }
  return c;
}
/** O recorte com a borda suave (0–50%). */
export function copiar(c, r, suave) {
  const m = novoCanvas(c.width, c.height), g = m.getContext("2d"), s = Math.min(c.width, c.height) * suave / 100;
  if (s >= 1) { // máscara: retângulo que some nas beiradas
    g.fillStyle = "#000"; g.filter = `blur(${s / 2.2}px)`; const q = Math.min(s, c.width / 2 - 1), z = Math.min(s, c.height / 2 - 1); g.beginPath(); g.roundRect(q, z, c.width - 2 * q, c.height - 2 * z, s * 0.8); g.fill(); g.filter = "none";
    g.globalCompositeOperation = "source-in";
  }
  g.drawImage(c, 0, 0); g.getImageData(0, 0, 1, 1); // acusa logo se a imagem não deixa copiar
  return { canvas: m, w: r.w, h: r.h, src: null };
}

async function gravar(p) {
  if (p.src) return p.src;
  const pasta = `worlds/${game.world.id}/remendos`;
  try { await FP().browse("data", pasta); } catch { await FP().createDirectory("data", pasta); }
  const b = await new Promise((ok, no) => p.canvas.toBlob(x => x ? ok(x) : no(new Error("O navegador não gerou a imagem.")), "image/webp", 0.95));
  const r = await FP().upload("data", pasta, new File([b], `remendo-${foundry.utils.randomID(8)}.webp`, { type: "image/webp" }), {}, { notify: false });
  if (!r?.path) throw new Error("O Foundry não gravou o remendo.");
  return p.src = r.path;
}

/** Põe o remendo com o centro em (x, y). */
export async function aplicar(cena, p, { x, y, giro = 0, espelho = false, tamanho = 1 }) {
  const src = await gravar(p), n = Math.max(0, ...numerosDe(cena).values()) + 1, x9 = p.extras ?? {};
  const [t] = await cena.createEmbeddedDocuments("Tile", [{
    x: Math.round(x), y: Math.round(y), width: Math.round(p.w * tamanho), height: Math.round(p.h * tamanho), rotation: ((giro % 360) + 360) % 360,
    texture: { src, anchorX: 0.5, anchorY: 0.5, scaleX: espelho ? -1 : 1 }, elevation: 0, ...(x9.teto ? comoTeto(true) : {}), sort: 1000 + n, locked: true, flags: { [MODULO]: { remendo: p.nome || "Remendo", num: n, ...x9 } }
  }], OPC);
  return t;
}

/** Apaga (ou devolve) um traço de um remendo já posto. pts em px da cena, raio também. A imagem de antes continua na pasta, para o desfazer. */
export async function apagarParte(t, pts, raio, devolver) {
  const orig = t.getFlag(MODULO, "orig") ?? t.texture.src, c = await abrirImagem(t.texture.src), g = c.getContext("2d"), a = -t.rotation * Math.PI / 180, kx = c.width / t.width, ky = c.height / t.height, lado = t.texture.scaleX < 0 ? -1 : 1;
  const m = novoCanvas(c.width, c.height), q = m.getContext("2d"), r = raio * (kx + ky) / 2, macio = Math.max(0.5, r * 0.18); q.filter = `blur(${macio}px)`; q.lineCap = q.lineJoin = "round"; q.lineWidth = 2 * Math.max(0.5, r - macio); q.strokeStyle = "#000"; q.beginPath();
  for (const [i, [x, y]] of pts.entries()) { const dx = x - t.x, dy = y - t.y, u = ((dx * Math.cos(a) - dy * Math.sin(a)) * lado / t.width + 0.5) * c.width, v = ((dx * Math.sin(a) + dy * Math.cos(a)) / t.height + 0.5) * c.height; q[i ? "lineTo" : "moveTo"](u, v); if (pts.length === 1) q.lineTo(u + 0.01, v); } q.stroke();
  g.globalCompositeOperation = "destination-out"; g.drawImage(m, 0, 0); if (devolver) { g.globalCompositeOperation = "lighter"; q.filter = "none"; q.globalCompositeOperation = "source-in"; q.drawImage(await abrirImagem(orig), 0, 0, c.width, c.height); g.drawImage(m, 0, 0); }
  return gravarCena(t.parent, [{ _id: t.id, "texture.src": await gravar({ canvas: c }), [`flags.${MODULO}.orig`]: orig }]);
}
const gravarCena = (cena, l) => cena.updateEmbeddedDocuments("Tile", l, OPC);
