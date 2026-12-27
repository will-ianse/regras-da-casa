// Mapa de viagem — o que aparece por cima do mapa: caminhos, terrenos, lugares e a rota.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { CAMINHOS, TERRENOS, pontoEm } from "./regras.js";
import { correnteza } from "./rios.js";
import { mapaPronto, dadosDe, rotaDe, visiveis, areaDa } from "./dados.js";
import { pinosLigados } from "./pinos.js";
import { abrir as abrirGrade } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
const hex = (c) => Number(`0x${c.slice(1)}`);

let g = null;
function camada() {
  if (g && !g.destroyed && g.parent) return g;
  g = canvas.interface.addChild(new PIXI.Container()); g.eventMode = "none"; g.zIndex = 9998; g.fundo = g.addChild(new PIXI.Container()); g.linhas = g.addChild(new PIXI.Graphics()); g.textos = g.addChild(new PIXI.Container()); return g;
}
function texto(c, t, p, e, cor = 0xffffff, tam = 15) {
  const s = c.addChild(new PIXI.Text(t, { fontFamily: "Signika, sans-serif", fontSize: tam * 2, fontWeight: "700", fill: cor, stroke: 0x14110a, strokeThickness: 8, lineJoin: "round" })); s.scale.set(e / 2); s.anchor.set(0.5, 1); s.position.set(...p);
}
function tracado(l, pts, larg, cor, e, traco = 0) {
  l.lineStyle({ width: larg * e, color: cor, alpha: 1, cap: "round", join: "round" });
  if (!traco) { l.moveTo(...pts[0]); for (const p of pts.slice(1)) l.lineTo(...p); return; }
  let falta = traco * e, liga = true; l.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) { let [x, y] = pts[i - 1]; const [a, b] = pts[i]; let d = Math.hypot(a - x, b - y); while (d > falta) { x += (a - x) * falta / d; y += (b - y) * falta / d; if (liga) l.lineTo(x, y); else l.moveTo(x, y); d -= falta; falta = traco * e; liga = !liga; } falta -= d; if (liga) l.lineTo(a, b); else l.moveTo(a, b); }
}

/** Os terrenos reconhecidos, como uma película colorida (refeita só quando mudam). */
let pelicula = null;
function terrenos(c, gr, s, onde) {
  if (!gr?.d) { c.fundo.visible = false; return; } c.fundo.visible = true;
  if (pelicula?.d !== gr.d || pelicula.sprite.destroyed || pelicula.sprite.parent !== c.fundo) {
    for (const x of c.fundo.removeChildren()) x.destroy({ texture: true, baseTexture: true }); const T = abrirGrade(gr.d, gr.w * gr.h), cv = document.createElement("canvas"); cv.width = gr.w; cv.height = gr.h; const x = cv.getContext("2d"), im = x.createImageData(gr.w, gr.h), cor = gr.nomes.map(n => hex(TERRENOS[n]?.cor ?? "#000000"));
    for (let i = 0; i < T.length; i++) { const k = cor[T[i]] ?? 0; im.data.set([k >> 16, (k >> 8) & 255, k & 255, 150], i * 4); } x.putImageData(im, 0, 0); const sp = new PIXI.Sprite(PIXI.Texture.from(cv, { scaleMode: PIXI.SCALE_MODES.NEAREST })), a = onde ?? areaDa(s); sp.position.set(a.x, a.y); sp.width = a.w; sp.height = a.h; pelicula = { d: gr.d, sprite: c.fundo.addChild(sp) };
  }
}
const naVista = (() => { let r = null; return { ver: () => { const t = canvas.app.renderer.screen, a = canvas.stage.toLocal({ x: 0, y: 0 }), b = canvas.stage.toLocal({ x: t.width, y: t.height }); r = [a.x - 60, a.y - 60, b.x + 60, b.y + 60]; }, ponto: ([x, y]) => x > r[0] && y > r[1] && x < r[2] && y < r[3], linha: (p) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return a < r[2] && b < r[3] && c > r[0] && d > r[1]; } }; })();
export { naVista };

/** p: o painel aberto (ou null: só a rota que o Mestre mostrou). */
export function pintar(p) {
  if (!canvas.ready) return;
  const c = camada(), l = c.linhas.clear(), e = 1 / canvas.stage.scale.x, s = canvas.scene; for (const t of c.textos.removeChildren()) t.destroy();
  naVista.ver(); const d = dadosDe(s), mestre = game.user.isGM, f = p?.f;
  terrenos(c, p && mestre && p.aba === "marcar" && p.op.terrenos ? p.cores?.grade ?? d.grade : null, s, p?.cores?.area);
  if (p && p.aba !== "lugares") {
    if (mestre && p.aba === "marcar" && p.op.terrenos) for (const r of d.regioes) { const t = TERRENOS[r.terreno] ?? TERRENOS.planicie; l.lineStyle(1.5 * e, hex(t.cor), 0.9).beginFill(hex(t.cor), f?.alvo?.tipo === "regioes" && f.alvo.id === r.id ? 0.6 : 0.28).drawPolygon(r.pts.flat()).endFill(); }
    if (mestre || p.op.caminhos) for (const k of visiveis(d.caminhos)) { if (!naVista.linha(k.pts)) continue; const cor = hex(CAMINHOS[k.tipo]?.cor ?? "#ffffff"), aceso = f?.alvo?.tipo === "caminhos" && f.alvo.id === k.id; tracado(l, k.pts, aceso ? 9 : 6, 0x14110a, e); tracado(l, k.pts, aceso ? 6 : 3.5, aceso ? 0xffffff : cor, e, k.tipo === "trilha" && canvas.stage.scale.x < 1.2 ? 7 : 0); }
    if (f?.modo === "corrente") setas(l, mapaPronto(s), e);
    const pinos = pinosLigados(s) && game.settings.get(MODULO, "viagemPinos"), ls = visiveis(d.lugares).filter(x => (!pinos || f?.alvo?.id === x.id || canvas.stage.scale.x > 0.6) && naVista.ponto([x.x, x.y])), nomes = ls.length < 70 && canvas.stage.scale.x > 0.15; for (const x of ls) { const aceso = f?.alvo?.tipo === "lugares" && f.alvo.id === x.id; l.lineStyle(2 * e, 0x14110a, 1).beginFill(aceso ? 0xffffff : x.oculto ? 0x8a8f9c : 0xf0c96a).drawCircle(x.x, x.y, 6 * e).endFill(); if (nomes || aceso) texto(c.textos, x.nome, [x.x, x.y - 8 * e], e, x.oculto ? 0xb0b5c2 : 0xffffff, 14); }
  }
  const na = rotaDe(s), r = p?.rota ?? (na && { ...na, naMesa: true }); if (r?.pts?.length > 1) pintarRota(l, c.textos, r, e);
  if (p?.pontos?.length) for (const [i, q] of p.pontos.entries()) { l.lineStyle(2 * e, 0x14110a, 1).beginFill(0x35d0ba).drawCircle(...q.p, 8 * e).endFill(); texto(c.textos, String.fromCharCode(65 + i % 26), [q.p[0], q.p[1] + 7 * e], e, 0xffffff, 12); }
  if (f?.modo) f.pintar(l, e, c.textos, texto, tracado);
}
/** Setas para onde cada rio corre. Sem seta: não deu para saber. */
function setas(l, m, e) {
  const { sentido } = correnteza(m); m.caminhos.forEach((c, i) => { if (c.tipo !== "rio" || !naVista.linha(c.pts)) return; const v = sentido(i); if (!v) return; const vao = 60 * e; let falta = vao / 2;
    for (let k = 1; k < c.pts.length; k++) { const a = c.pts[k - 1], b = c.pts[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!d) continue; const ux = (b[0] - a[0]) / d * v, uy = (b[1] - a[1]) / d * v; let t = falta; for (; t <= d; t += vao) { const x = a[0] + (b[0] - a[0]) * t / d, y = a[1] + (b[1] - a[1]) * t / d; if (!naVista.ponto([x, y])) continue; const T = 8 * e; l.lineStyle(1.5 * e, 0x14110a, 1).beginFill(0xffffff).drawPolygon([x + ux * T, y + uy * T, x - ux * T * 0.6 - uy * T * 0.75, y - uy * T * 0.6 + ux * T * 0.75, x - ux * T * 0.6 + uy * T * 0.75, y - uy * T * 0.6 - ux * T * 0.75]).endFill(); } falta = t - d; } });
}
function pintarRota(l, textos, r, e) {
  tracado(l, r.pts, 8, 0x14110a, e); tracado(l, r.pts, 4.5, 0x35d0ba, e);
  const onde = r.andou > 0 && r.segs?.length ? pontoEm(r, r.escala, r.mph, r.andou) : null; if (onde) tracado(l, [...r.pts.slice(0, onde.i + 1), onde.p], 4.5, 0x8d97a6, e); // o que já foi andado
  // os números dos dias só aparecem onde cabem
  const vao = r.camp.length > 1 ? Math.hypot(r.camp[1].p[0] - r.camp[0].p[0], r.camp[1].p[1] - r.camp[0].p[1]) / e : 99, pula = Math.max(1, Math.ceil(48 / Math.max(vao, 1)));
  for (const a of r.camp) { l.lineStyle(2 * e, 0x14110a, 1).beginFill(0xffffff).drawCircle(...a.p, 5 * e).endFill(); if (a.dia % pula === 0) texto(textos, `dia ${a.dia}`, [a.p[0], a.p[1] - 7 * e], e, 0xd9fff7, 12); }
  const [x, y] = r.pts.at(-1); l.lineStyle(2.5 * e, 0x14110a, 1).beginFill(0xe9453a).drawPolygon([x, y, x - 8 * e, y - 16 * e, x + 8 * e, y - 16 * e]).endFill().beginFill(0xe9453a).drawCircle(x, y - 18 * e, 9 * e).endFill();
  if (r.naMesa) { const [a, b] = onde?.p ?? r.pts[0]; l.lineStyle(3 * e, 0x14110a, 1).beginFill(0xf0c96a).drawCircle(a, b, 9 * e).endFill().lineStyle(0).beginFill(0x14110a).drawCircle(a, b, 3 * e).endFill(); texto(textos, "o grupo", [a, b - 11 * e], e, 0xf0c96a, 13); }
}
export const apagarDesenho = () => { g?.destroy({ children: true }); g = null; };
export { MODULO };
