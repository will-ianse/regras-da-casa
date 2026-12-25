// Construtor de encontros — o mapa: lê paredes e visão, desenha a sugestão e deixa arrastar.
import { inundar, estreita, posicionar, chave } from "./posicoes.js";
import { PAPEIS } from "./papeis.js";
const meio = (x, y, t = 1) => ({ x: (x + t / 2) * canvas.grid.size, y: (y + t / 2) * canvas.grid.size, elevation: canvas.level?.elevation?.base ?? 0 });
const bate = (tipo, a, b) => CONFIG.Canvas.polygonBackends[tipo].testCollision(a, b, { type: tipo, mode: "any", ...(canvas.level ? { level: canvas.level } : {}) });
export const podeUsar = () => !!canvas.ready && canvas.grid.isSquare;
export const naCelula = (p) => [Math.floor(p.x / canvas.grid.size), Math.floor(p.y / canvas.grid.size)];

/** Lê o mapa em volta da entrada, em pedaços para não travar. */
async function ler(entrada, area, limite) {
  const r = canvas.dimensions.sceneRect, s = canvas.grid.size, feito = new Map(), dentro = ([x, y]) => r.contains((x + 0.5) * s, (y + 0.5) * s);
  const passa = (a, b) => { const k = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${a}|${b}` : `${b}|${a}`; let v = feito.get(k); if (v === undefined) { v = dentro(b) && dentro(a) && !bate("move", meio(...a), meio(...b)); feito.set(k, v); } return v; };
  const respira = () => new Promise(ok => setTimeout(ok, 0)); let t = performance.now(); const vez = async () => { if (performance.now() - t > 25) { await respira(); t = performance.now(); } };
  const g = inundar(entrada, passa, limite, canvas.scene.grid.distance || 5); let n = g.next(); while (!n.done) { await vez(); n = g.next(); }
  const cels = new Map(), de = meio(...entrada);
  for (const [k, c] of n.value) { if (area && (c.x < area[0] || c.y < area[1] || c.x > area[2] || c.y > area[3])) continue; await vez(); const e = 0.42; let ve = 0; for (const [i, j] of [[-e, -e], [e, -e], [-e, e], [e, e]]) if (!bate("sight", de, { x: (c.x + 0.5 + i) * s, y: (c.y + 0.5 + j) * s, elevation: de.elevation })) ve++; cels.set(k, { ...c, ve, estreita: estreita(c, passa) }); }
  return { cels, passa };
}
/** → { pos, avisos }. ignorar: ids de tokens que vão mudar de lugar. */
export async function sugerir(e, us, { semente = 1, ignorar = new Set() } = {}) {
  const longe = e.area ? 400 : 120, { cels, passa } = await ler(e.entrada, e.area, longe), s = canvas.grid.size, ocupadas = new Set();
  for (const t of canvas.scene.tokens) { if (ignorar.has(t.id) || ["party", "loot"].includes(t.actor?.type)) continue; const [x, y] = naCelula({ x: t._source.x + 1, y: t._source.y + 1 }); for (let i = 0; i < Math.ceil(t.width); i++) for (let j = 0; j < Math.ceil(t.height); j++) ocupadas.add(chave(x + i, y + j)); }
  const r = posicionar(cels, us, { entrada: e.entrada, modo: e.modo, min: e.min, semente, ocupadas, passa });
  if (!canvas.walls.placeables.length) r.avisos.unshift("Esta cena não tem paredes: a cobertura e os cantos escondidos não entram na conta."); if (!cels.size) r.avisos.push("A área marcada não tem ligação com a entrada."); return r;
}

// ---- Desenho e mouse ---------------------------------------------------------------------------
const EV = ["pointerdown", "pointermove", "pointerup"];
export class Mapa {
  constructor(ao) { this.ao = ao; this.modo = null; for (const n of EV) window.addEventListener(n, this.#ev, true); window.addEventListener("keydown", this.#tecla, true); }
  fechar() { for (const n of EV) window.removeEventListener(n, this.#ev, true); window.removeEventListener("keydown", this.#tecla, true); this.limpar(); if (canvas.app?.view) canvas.app.view.style.cursor = ""; }
  limpar() { if (this.c && !this.c.destroyed) this.c.destroy({ children: true }); this.c = null; }
  pedir(modo) { this.modo = modo; this.de = null; if (canvas.app?.view) canvas.app.view.style.cursor = modo ? "crosshair" : ""; }
  #tecla = (ev) => { if (ev.key === "Escape" && this.modo) { ev.stopPropagation(); ev.preventDefault(); this.pedir(null); this.ao.mudou(); } };
  #ev = (ev) => {
    if (!podeUsar()) return; if (ev.target !== canvas.app.view && !(this.de || this.pega)) return; const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }), c = naCelula(p), parar = () => { ev.stopPropagation(); ev.preventDefault(); };
    if (ev.type === "pointerdown") {
      if (ev.button !== 0) return; if (this.modo === "entrada") { parar(); this.soltar = true; this.pedir(null); return this.ao.entrada(c); } if (this.modo === "area") { parar(); this.de = c; this.ate = c; return; }
      const f = this.fantasmas?.findLast(f => c[0] >= f.x && c[1] >= f.y && c[0] < f.x + f.t && c[1] < f.y + f.t); if (f) { parar(); this.pega = { f, dx: c[0] - f.x, dy: c[1] - f.y }; } return;
    }
    if (ev.type === "pointermove") { if (this.de) { parar(); this.ate = c; return this.pintar(); } if (this.pega) { parar(); const { f, dx, dy } = this.pega; if (f.x !== c[0] - dx || f.y !== c[1] - dy) { f.x = c[0] - dx; f.y = c[1] - dy; this.#lugar(f); } } return; }
    if (this.soltar) { this.soltar = false; return parar(); }
    if (this.de) { parar(); const a = this.de; this.de = null; this.pedir(null); return this.ao.area([Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]); }
    if (this.pega) { parar(); const { f } = this.pega; this.pega = null; this.ao.moveu(f.id, [f.x, f.y]); }
  };
  #lugar(f) { const s = canvas.grid.size; f.s.position.set((f.x + f.t / 2) * s, (f.y + f.t / 2) * s); }
  /** e: encontro; us: unidades com posição. */
  async mostrar(e, us) { this.e = e; this.us = us; if (!podeUsar()) return; const vez = this.vez = (this.vez ?? 0) + 1, tex = new Map(); for (const src of new Set(us.map(u => u.item.img))) try { tex.set(src, await foundry.canvas.loadTexture(src)); } catch { /* sem imagem, fica o círculo */ } if (vez === this.vez && canvas.ready) this.pintar(tex); }
  pintar(tex) {
    if (tex) this.tex = tex; const { e, us } = this; if (!e || !canvas.ready) return; this.limpar(); const s = canvas.grid.size, c = this.c = canvas.interface.addChild(new PIXI.Container()); c.eventMode = "none"; c.zIndex = 9997; const g = c.addChild(new PIXI.Graphics());
    const ar = this.de ? [Math.min(this.de[0], this.ate[0]), Math.min(this.de[1], this.ate[1]), Math.max(this.de[0], this.ate[0]), Math.max(this.de[1], this.ate[1])] : e.area; if (ar) g.lineStyle(Math.max(2, s / 25), 0xffc861, 0.9).beginFill(0xffc861, 0.08).drawRect(ar[0] * s, ar[1] * s, (ar[2] - ar[0] + 1) * s, (ar[3] - ar[1] + 1) * s).endFill();
    if (e.entrada) { const m = meio(...e.entrada); g.lineStyle(s / 16, 0xffffff, 1).beginFill(0x2f8fd8, 0.75).drawCircle(m.x, m.y, s * 0.42).endFill(); this.#texto(c, "Grupo", m.x, m.y, s * 0.24); }
    this.fantasmas = us.filter(u => e.pos[u.id]).map(u => {
      const [x, y] = e.pos[u.id], t = u.tam, k = c.addChild(new PIXI.Container()), cor = Number.parseInt((PAPEIS[u.papel]?.cor ?? "#b58a2a").slice(1), 16), r = t * s / 2, b = k.addChild(new PIXI.Graphics()); b.beginFill(cor, 0.35).drawCircle(0, 0, r * 0.96).endFill();
      const tx = this.tex?.get(u.item.img); if (tx) { const sp = k.addChild(new PIXI.Sprite(tx)); sp.anchor.set(0.5); const z = r * 1.7 / Math.max(tx.width, tx.height); sp.scale.set(z); sp.alpha = 0.8; } const an = k.addChild(new PIXI.Graphics()); an.lineStyle(Math.max(3, s / 16), cor, 1).drawCircle(0, 0, r * 0.94); if (u.marca === "chefe") an.lineStyle(Math.max(2, s / 30), 0xffd75e, 1).drawCircle(0, 0, r * 1.04);
      this.#texto(k, `${u.nome}${u.item.qtd > 1 ? ` ${u.n + 1}` : ""}`, 0, r * 1.05, Math.min(s * 0.3, Math.max(s * 0.17, 10 / canvas.stage.scale.x))); const f = { id: u.id, x, y, t, s: k }; this.#lugar(f); return f;
    });
  }
  #texto(c, t, x, y, tam) { const o = c.addChild(new PIXI.Text(t, { fontFamily: "Signika, sans-serif", fontSize: tam * 2, fontWeight: "700", fill: 0xffffff, stroke: 0x14110a, strokeThickness: 7, lineJoin: "round" })); o.anchor.set(0.5); o.scale.set(0.5); o.position.set(x, y); }
}
