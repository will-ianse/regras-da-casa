// Remendo: um pedaço do mapa copiado vira um bloco (tile) que se põe por cima do que se quer esconder.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { recorte, fundo, novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { OPC } from "./grossas.js";
import { pesadoDe } from "./pesado.js";
import { abrirImagem } from "./estoque.js";
const FP = () => foundry.applications.apps.FilePicker.implementation;
export const remendosDe = (cena) => cena.tiles.filter(t => t.getFlag(MODULO, "remendo"));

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
  const src = await gravar(p), n = remendosDe(cena).length + 1;
  const [t] = await cena.createEmbeddedDocuments("Tile", [{
    x: Math.round(x), y: Math.round(y), width: Math.round(p.w * tamanho), height: Math.round(p.h * tamanho), rotation: ((giro % 360) + 360) % 360,
    texture: { src, anchorX: 0.5, anchorY: 0.5, scaleX: espelho ? -1 : 1 }, elevation: 0, sort: 1000 + n, locked: true, flags: { [MODULO]: { remendo: p.nome || `Remendo ${n}` } }
  }], OPC);
  return t;
}
