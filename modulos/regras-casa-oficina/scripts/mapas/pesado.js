// =============================================================================
// Mapa pesado. Aliviar: a cena abre com uma versão leve do desenho e os pedaços
// nítidos carregam só onde a pessoa olha de perto. Dividir: cenas separadas com
// paredes, luzes, tokens e o resto em seus lugares. A imagem original nunca muda.
//  cena.flags.pesado = { [nívelId]: { original, leve, w, h, pedacos: [{ x, y, w, h, src }] } }
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { tamanhoLeve, pedacos, partes, dentroDe, encosta, aparar, deslocar, caixa } from "./pesado-regras.js";
import { refazer, paredesDoMestre, natureza, confDe } from "./grossas.js";
import { novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { recortar } from "../../../rotr-sistemas-casa/scripts/viagem/recorte.js";
const FP = () => foundry.applications.apps.FilePicker.implementation;
const VIDEO = /\.(mp4|webm|m4v|ogv)(\?|$)/i;

export const pesadoDe = (s) => s?.getFlag(MODULO, "pesado") ?? null;
/** O mapa trazido de outra mesa pode vir sem a imagem original. */
export const temOriginal = (s) => Object.values(pesadoDe(s) ?? {}).some(x => x.original);
const url = (src) => /^(https?:|data:|blob:)/.test(src) ? src : foundry.utils.getRoute(src);
async function abrir(src) {
  if (VIDEO.test(src)) throw new Error("mapa em vídeo não dá para cortar.");
  const r = await fetch(url(src)).catch(() => null); if (!r?.ok) throw new Error("não consegui abrir a imagem do mapa (se ela vem de um site, baixe e use o arquivo).");
  const b = await r.blob(); return { img: await createImageBitmap(b), bytes: b.size };
}
async function pasta() { const alvo = `worlds/${game.world.id}/mapas-leves`; try { await FP().browse("data", alvo); } catch { await FP().createDirectory("data", alvo); } return alvo; }
async function guardar(c, nome, dir, q = 0.9) {
  const b = await new Promise(r => c.toBlob(r, "image/webp", q)); if (!b) throw new Error("o navegador não conseguiu gravar a imagem.");
  const r = await FP().upload("data", dir, new File([b], `${nome}.webp`, { type: "image/webp" }), {}, { notify: false }); if (!r?.path) throw new Error("o Foundry não aceitou o arquivo."); return { src: r.path, bytes: b.size };
}
const corte = (img, r, w = r.w, h = r.h) => { const c = novoCanvas(w, h), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); return c; };
const limpo = (t) => t.slugify?.({ strict: true }) || "mapa";
export const mb = (b) => b >= 1048576 ? `${(b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.round(b / 1024)} KB`;

const medidas = new Map();
/** { w, h, bytes } da imagem de fundo da cena (sem baixar de novo). */
export async function medir(s) {
  const n = s.levels.contents.find(l => l.background.src), src = n && (pesadoDe(s)?.[n.id]?.original ?? n.background.src); if (!src || VIDEO.test(src)) return null;
  if (!medidas.has(src)) { const f = pesadoDe(s)?.[n.id]; let w = f?.w, h = f?.h; if (!w) { const t = await foundry.canvas.loadTexture(src).catch(() => null); w = t?.baseTexture?.realWidth; h = t?.baseTexture?.realHeight; } const r = await fetch(url(src), { method: "HEAD" }).catch(() => null); medidas.set(src, w ? { w, h, bytes: Number(r?.headers.get("content-length")) || 0 } : null); }
  return medidas.get(src);
}

/** Sem a imagem original, remonta o mapa nítido com os pedaços. */
async function inteiro(x) { const c = novoCanvas(x.w, x.h), g = c.getContext("2d"); for (const p of x.pedacos) { const { img } = await abrir(p.src); g.drawImage(img, p.x, p.y, p.w, p.h); img.close(); } return c; }

// ---- aliviar --------------------------------------------------------------------------
export async function aliviar(s, avisar = () => {}) {
  const novo = {}, ups = [], dir = await pasta(); let antes = 0, depois = 0;
  for (const l of s.levels) {
    const src = l.background.src; if (!src || VIDEO.test(src) || pesadoDe(s)?.[l.id]) continue;
    avisar("abrindo a imagem…"); const { img, bytes } = await abrir(src), t = tamanhoLeve(img.width, img.height); if (t.k === 1) { img.close(); continue; }
    const nome = `${limpo(s.name)}-${s.id.slice(0, 5)}-${l.id.slice(-4)}`, ps = pedacos(img.width, img.height), out = [];
    const leve = await guardar(corte(img, { x: 0, y: 0, w: img.width, h: img.height }, t.w, t.h), `${nome}-leve`, dir, 0.86); antes += bytes; depois += leve.bytes;
    for (const [i, p] of ps.entries()) { avisar(`pedaço ${i + 1} de ${ps.length}`); out.push({ ...p, src: (await guardar(corte(img, p), `${nome}-${i + 1}`, dir)).src }); }
    novo[l.id] = { original: src, leve: leve.src, w: img.width, h: img.height, pedacos: out }; ups.push({ _id: l.id, "background.src": leve.src }); img.close();
  }
  if (!ups.length) return null;
  await s.setFlag(MODULO, "pesado", novo); await s.updateEmbeddedDocuments("Level", ups); return { antes, depois };
}
export async function voltarOriginal(s) {
  const f = pesadoDe(s); if (!temOriginal(s)) return; const ups = Object.entries(f).filter(([id, x]) => s.levels.has(id) && x.original).map(([_id, x]) => ({ _id, "background.src": x.original }));
  if (ups.length) await s.updateEmbeddedDocuments("Level", ups); await s.unsetFlag(MODULO, "pesado");
}

// ---- pedaços nítidos na tela ------------------------------------------------------------------
let vivos = new Map(); // src → { sprite, usado }
const MAXIMO = 30;
function limparPedacos() { for (const v of vivos.values()) soltar(v); vivos = new Map(); }
function soltar(v) { if (v.sprite && !v.sprite.destroyed) { const t = v.sprite.texture; v.sprite.destroy(); t.destroy(true); } v.morto = true; }
function olhar() {
  const f = pesadoDe(canvas.scene); if (!canvas.ready || !f) return;
  const z = canvas.stage.scale.x * (canvas.app.renderer.resolution || 1), tela = canvas.app.renderer.screen, a = canvas.stage.toLocal({ x: 0, y: 0 }), b = canvas.stage.toLocal({ x: tela.width, y: tela.height }), agora = Date.now(), quer = new Set();
  for (const x of Object.values(f)) {
    const m = canvas.primary.children.find(c => c.texture?.baseTexture?.textureCacheIds?.some(i => i === x.leve || i.endsWith(`/${x.leve}`))); if (!m?.visible) continue;
    const k = m.width / x.w, x0 = m.x - m.width * m.anchor.x, y0 = m.y - m.height * m.anchor.y; if (m.rotation || m.scale.x < 0 || m.scale.y < 0) continue; // fundo girado ou espelhado: fica a leve
    if (z * m.width < m.texture.baseTexture.realWidth * 1.05) continue; // de longe a versão leve já basta
    const mx = (b.x - a.x) * 0.15, my = (b.y - a.y) * 0.15;
    for (const p of x.pedacos) {
      const r = { x: x0 + p.x * k, y: y0 + p.y * k, w: p.w * k, h: p.h * k }; if (!encosta({ x: a.x - mx, y: a.y - my, w: b.x - a.x + 2 * mx, h: b.y - a.y + 2 * my }, r.x, r.y, r.w, r.h)) continue;
      quer.add(p.src); const v = vivos.get(p.src); if (v) { v.usado = agora; continue; } const novo = { usado: agora }; vivos.set(p.src, novo); carregar(novo, p.src, r, m);
    }
  }
  if (vivos.size > MAXIMO) for (const [src, v] of [...vivos].sort((p, q) => p[1].usado - q[1].usado)) { if (vivos.size <= MAXIMO) break; if (!quer.has(src)) { soltar(v); vivos.delete(src); } }
}
async function carregar(v, src, r, m) {
  try {
    const resp = await fetch(url(src)); if (!resp.ok) throw new Error(resp.status); const img = await createImageBitmap(await resp.blob(), { premultiplyAlpha: "premultiply" }); if (v.morto || m.destroyed || !m.parent) return img.close();
    const bt = new PIXI.BaseTexture(img, { mipmap: PIXI.MIPMAP_MODES.ON, scaleMode: PIXI.SCALE_MODES.LINEAR, alphaMode: PIXI.ALPHA_MODES.PMA }), s = new PIXI.Sprite(new PIXI.Texture(bt));
    Object.assign(s, { elevation: m.elevation, sortLayer: m.sortLayer, sort: m.sort, zIndex: m.zIndex + 0.5, eventMode: "none", tint: m.tint, name: "rotr-pedaco" }); s.position.set(r.x, r.y); s.width = r.w; s.height = r.h; v.sprite = canvas.primary.addChild(s); canvas.primary.sortDirty = true;
  } catch (e) { console.warn("rotr | pedaço do mapa", src, e); vivos.delete(src); }
}
export function registrarPesado() {
  const ver = foundry.utils.debounce(olhar, 120);
  Hooks.on("canvasTearDown", limparPedacos); Hooks.on("canvasReady", () => { limparPedacos(); ver(); }); Hooks.on("canvasPan", ver); Hooks.on("updateScene", (s, d) => { if (s.id === canvas.scene?.id && d.flags?.[MODULO] && Object.keys(d.flags[MODULO]).some(k => k.includes("pesado"))) { limparPedacos(); ver(); } });
}
export const pedacosNaTela = () => [...vivos.values()].filter(v => v.sprite).length;

// ---- dividir em cenas ---------------------------------------------------------------------------
const passos = (g) => { // de quanto em quanto dá para cortar sem desalinhar a grade
  const T = CONST.GRID_TYPES; if (g.type === T.GRIDLESS) return [1, 1]; if (g.type === T.SQUARE) return [g.size, g.size];
  return [T.HEXODDR, T.HEXEVENR].includes(g.type) ? [g.sizeX, g.sizeY * 1.5] : [g.sizeX * 1.5, g.sizeY];
};
export async function dividir(s, cols, lins, sobra = 1, avisar = () => {}) {
  const d = s.dimensions, rect = { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }, [px, py] = passos(s.grid); return criarPartes(s, partes(rect, cols, lins, px, py, sobra), `${cols}x${lins}`, avisar);
}
/** Uma cena só com a área pedida (em coordenadas da cena), em cima da grade. */
export async function recortarCena(s, area, nome, avisar = () => {}) {
  const d = s.dimensions, [px, py] = passos(s.grid), x = Math.max(0, Math.floor((area.x - d.sceneX) / px) * px), y = Math.max(0, Math.floor((area.y - d.sceneY) / py) * py), x2 = Math.min(d.sceneWidth, Math.ceil((area.x + area.w - d.sceneX) / px) * px), y2 = Math.min(d.sceneHeight, Math.ceil((area.y + area.h - d.sceneY) / py) * py);
  if (x2 - x < 50 || y2 - y < 50) throw new Error("essa parte está fora do mapa."); const a = { x: d.sceneX + x, y: d.sceneY + y, w: x2 - x, h: y2 - y }; return criarPartes(s, [{ nome: nome || "recorte", miolo: a, area: a, sozinha: true }], `r${Date.now().toString(36)}`, avisar);
}
async function criarPartes(s, ps, marca, avisar) {
  const d = s.dimensions, rect = { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }, f = pesadoDe(s), base = s.toObject(), viagem = s.getFlag(MODULO, "viagem"), dir = await pasta(), imgs = new Map(), criadas = [];
  // paredes grossas: guarda a parede como ela é; as bordas são refeitas em cada parte
  base.walls = paredesDoMestre(s).map(w => { const o = w.toObject(), n = natureza(w); o.sight = n.sight; o.light = n.light; if (o.flags?.[MODULO]) delete o.flags[MODULO].antes; return o; });
  const da = async (src) => { if (!imgs.has(src)) { const x = Object.values(f ?? {}).find(z => !z.original && z.leve === src); imgs.set(src, x ? await inteiro(x) : (await abrir(src)).img); } return imgs.get(src); };
  try {
    for (const [n, p] of ps.entries()) {
      avisar(`cena ${n + 1} de ${ps.length}`); const o = foundry.utils.deepClone(base), a = p.area, dx = -a.x, dy = -a.y, meio = (x, y) => dentroDe(a, x, y);
      delete o._id; delete o._stats; Object.assign(o, { name: p.sozinha ? p.nome : `${s.name} (${p.nome})`, width: a.w, height: a.h, padding: 0, active: false, navigation: false, thumb: null, initial: null, shiftX: 0, shiftY: 0 });
      if (o.flags?.[MODULO]) for (const k of ["pesado", "viagem", "rota"]) delete o.flags[MODULO][k];
      o.flags[MODULO] = { ...(o.flags[MODULO] ?? {}), paredes: confDe(s), parteDe: s.id, ...(viagem ? { viagem: recortar(viagem, rect, a) } : {}) };
      for (const l of o.levels) for (const lado of ["background", "foreground", "fog"]) {
        const src = lado === "background" && f?.[l._id]?.original || l[lado]?.src; if (!src || VIDEO.test(src)) continue; const img = await da(src), kx = img.width / rect.w, ky = img.height / rect.h;
        l[lado].src = (await guardar(corte(img, { x: (a.x - rect.x) * kx, y: (a.y - rect.y) * ky, w: a.w * kx, h: a.h * ky }), `${limpo(s.name)}-${s.id.slice(0, 5)}-${l._id.slice(-4)}-${lado.slice(0, 2)}-${marca}-${limpo(p.nome)}`, dir)).src;
      }
      o.walls = o.walls.map(w => { const c = aparar(w.c, a); return c && { ...w, c }; }).filter(Boolean);
      const levar = (l) => l.map(x => ({ ...x, x: x.x + dx, y: x.y + dy }));
      const [tx, ty] = [s.grid.sizeX, s.grid.sizeY]; o.tokens = levar(o.tokens.filter(t => dentroDe(p.miolo, t.x + t.width * tx / 2, t.y + t.height * ty / 2)));
      for (const k of ["lights", "sounds", "notes"]) o[k] = levar(o[k].filter(x => meio(x.x, x.y)));
      o.tiles = levar(o.tiles.filter(t => { const ax = t.texture?.anchorX ?? 0, ay = t.texture?.anchorY ?? 0; return encosta(a, t.x - t.width * ax, t.y - t.height * ay, t.width, t.height); })); o.drawings = levar(o.drawings.filter(t => encosta(a, t.x, t.y, t.shape?.width ?? 1, t.shape?.height ?? 1)));
      o.regions = o.regions.map(r => ({ ...r, shapes: r.shapes.filter(x => encosta(a, ...caixa(x))).map(x => deslocar(x, dx, dy)).filter(Boolean) })).filter(r => r.shapes.length);
      const nova = await Scene.create(o, { keepEmbeddedIds: true }); criadas.push(nova); if (confDe(nova).grossas) await refazer(nova);
      const t = await nova.createThumbnail().catch(() => null); if (t?.thumb) await nova.update({ thumb: t.thumb });
    }
  } finally { for (const i of imgs.values()) i.close?.(); }
  return criadas;
}
