// =============================================================================
// Mapa de viagem — mouse no mapa.
//  rota: clique nos pontos da viagem        lugar: marca um lugar
//  estrada, trilha, rio: ponto a ponto (duplo clique ou Enter termina), seguindo a linha do desenho
//  terreno: contorno ponto a ponto          balde: pinta a mancha de mesma cor
//  escala: arraste entre dois pontos        ajustar: arrasta lugares e pontos    apagar: clica no que sai
// =============================================================================
import { balde, projetar, dentro, simplificar as enxugar } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
import { pixels, recorte, novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { seguirLinha, CAMINHOS, TERRENOS } from "./regras.js";
import { dadosDe, visiveis } from "./dados.js";
import { naVista } from "./desenho.js";
const EVENTOS = ["pointerdown", "pointermove", "pointerup", "dblclick"];

export class Ferramenta {
  modo = null; pontos = []; cantos = []; de = null; ate = null; alvo = null; #solta = null;
  constructor(ao) { this.ao = ao; }
  usar(modo) {
    this.modo = modo; this.pontos = []; this.cantos = []; this.de = this.ate = this.alvo = null; this.#solta?.(); this.#solta = null;
    if (modo) {
      const f = (ev) => this.#evento(ev), t = (ev) => this.#tecla(ev), o = { capture: true, passive: false }; for (const n of EVENTOS) window.addEventListener(n, f, o); window.addEventListener("keydown", t, o);
      this.#solta = () => { for (const n of EVENTOS) window.removeEventListener(n, f, o); window.removeEventListener("keydown", t, o); };
    }
    canvas.app.view.style.cursor = modo ? "crosshair" : ""; this.ao.pintar();
  }
  get #linha() { return this.modo in CAMINHOS; }
  #tecla(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName)) return; const parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.key === "Escape") { parar(); if (this.pontos.length) { this.pontos = []; this.cantos = []; this.ao.pintar(); } else this.ao.saiu(); }
    else if (ev.key === "Enter" && (this.#linha || this.modo === "terreno")) { parar(); this.#terminar(); }
    else if (ev.key === "Backspace") { parar(); if (this.modo === "rota") this.ao.voltarPonto(); else if (this.cantos.length) { this.cantos.pop(); this.pontos.length = this.cantos.at(-1) ?? 0; this.ao.pintar(); } }
  }
  #evento(ev) {
    if (ev.target !== canvas.app.view && !(this.de && ev.type !== "pointerdown")) return;
    const q = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }), p = [q.x, q.y], parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.type === "pointermove") { this.ate = p; if (["apagar", "ajustar"].includes(this.modo) && !this.de) this.alvo = this.#perto(p); if (this.de) parar(); return this.ao.pintar(); }
    if (ev.button !== 0) return; parar();
    if (ev.type === "dblclick") return this.#linha || this.modo === "terreno" ? this.#terminar() : undefined;
    if (ev.type === "pointerdown") return this.#desce(p, ev);
    const { de } = this; this.de = null; if (!de) return; const andou = Math.hypot(p[0] - de[0], p[1] - de[1]) * canvas.stage.scale.x > 5;
    if (this.modo === "escala" && andou) this.ao.escala(Math.hypot(p[0] - de[0], p[1] - de[1]));
    if (this.modo === "ajustar" && this.alvo && andou) this.ao.mover(this.alvo, p); this.ao.pintar();
  }
  #desce(p, ev) {
    const e = 1 / canvas.stage.scale.x;
    if (this.modo === "rota") { const l = this.#lugar(p); return this.ao.ponto(l ? [l.x, l.y] : p, l?.nome); }
    if (this.modo === "lugar") return this.ao.lugar(p);
    if (this.modo === "apagar") { const a = this.#perto(p); return a && this.ao.apagar(a); }
    if (this.modo === "amostra") return this.ao.amostra(p);
    if (this.modo === "balde") return this.#balde(p);
    if (this.modo === "escala") { this.de = p; return; }
    if (this.modo === "ajustar") { this.alvo = this.#perto(p); if (this.alvo && this.alvo.tipo !== "regioes") this.de = p; return; }
    const u = this.pontos.at(-1); if (u && Math.hypot(u[0] - p[0], u[1] - p[1]) < 4 * e) return; // segundo clique do duplo clique
    if (this.modo === "terreno") { this.pontos.push(p); this.cantos.push(this.pontos.length); return this.ao.pintar(); }
    const fim = ev.shiftKey ? p : this.#gruda(p), meio = u && this.ao.op.seguir && !ev.altKey ? this.#seguir(u, fim) : null;
    this.pontos.push(...(meio ?? []), fim); this.cantos.push(this.pontos.length); this.ao.pintar();
  }
  #terminar() { const l = this.pontos; this.pontos = []; this.cantos = []; if (this.modo === "terreno" ? l.length > 2 : l.length > 1) this.ao.fez(this.modo, l); this.ao.pintar(); }
  #lugar(p, r = 16) { return visiveis(dadosDe(canvas.scene).lugares).map(l => ({ l, d: Math.hypot(l.x - p[0], l.y - p[1]) * canvas.stage.scale.x })).filter(x => x.d < r).sort((a, b) => a.d - b.d)[0]?.l; }
  /** Gruda num lugar ou num ponto/linha de caminho que já existe (encruzilhada). */
  #gruda(p) {
    const l = this.#lugar(p, 12); if (l) return [l.x, l.y]; const e = 1 / canvas.stage.scale.x; let m = null;
    for (const c of dadosDe(canvas.scene).caminhos) for (let i = 1; i < c.pts.length; i++) { const a = projetar(p, [...c.pts[i - 1], ...c.pts[i]]); if (a.d < 9 * e && (!m || a.d < m.d)) m = a; }
    return m ? m.q : p;
  }
  #perto(p) {
    const e = 1 / canvas.stage.scale.x, d = dadosDe(canvas.scene), l = this.#lugar(p, 12); if (l) return { tipo: "lugares", id: l.id }; let m = null;
    for (const c of d.caminhos) for (let i = 0; i < c.pts.length; i++) {
      if (this.modo === "ajustar") { const a = Math.hypot(c.pts[i][0] - p[0], c.pts[i][1] - p[1]); if (a < 11 * e && (!m || a < m.a)) m = { a, tipo: "caminhos", id: c.id, i }; }
      else if (i) { const a = projetar(p, [...c.pts[i - 1], ...c.pts[i]]).d; if (a < 9 * e && (!m || a < m.a)) m = { a, tipo: "caminhos", id: c.id }; }
    }
    if (m || this.modo === "ajustar") return m; const r = this.ao.op.terrenos ? d.regioes.findLast(r => dentro(p, r.pts)) : null; return r ? { tipo: "regioes", id: r.id } : null;
  }
  /** Entre dois cliques, segue a linha desenhada no mapa; devolve os pontos do meio. */
  #seguir(a, b) {
    try {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), folga = Math.max(L * 0.4, 40 / canvas.stage.scale.x), dm = canvas.scene.dimensions;
      const x = Math.max(dm.sceneX, Math.min(a[0], b[0]) - folga), y = Math.max(dm.sceneY, Math.min(a[1], b[1]) - folga), r = { x, y, w: Math.min(dm.sceneX + dm.sceneWidth, Math.max(a[0], b[0]) + folga) - x, h: Math.min(dm.sceneY + dm.sceneHeight, Math.max(a[1], b[1]) + folga) - y };
      let c = recorte(r); if (!c) return null; const k = Math.min(1, 800 / Math.max(c.width, c.height));
      if (k < 1) { const n = novoCanvas(c.width * k, c.height * k), g = n.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, n.width, n.height); c = n; }
      const kx = c.width / r.w, ky = c.height / r.h, img = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
      return seguirLinha(img, [(a[0] - x) * kx, (a[1] - y) * ky], [(b[0] - x) * kx, (b[1] - y) * ky]).slice(1, -1).map(([u, v]) => [u / kx + x, v / ky + y]);
    } catch (e) { console.warn("rotr | viagem", e); return null; }
  }
  #balde(p) {
    let i; try { i = pixels(); } catch { i = null; } if (!i) return ui.notifications.warn("Não consigo ler a imagem desta cena. Use o contorno.");
    const c = balde(i, (p[0] - i.x) * i.k, (p[1] - i.y) * i.k, this.ao.op.tolerancia, 1); if (!c || c.length < 4) return ui.notifications.warn("Não consegui separar essa mancha. Mude a tolerância ou use o contorno.");
    this.ao.fez("terreno", enxugar(c, 1.5).map(([x, y]) => [x / i.k + i.x, y / i.k + i.y]));
  }
  pintar(l, e, textos, texto, tracado) {
    const cor = Number(`0x${(CAMINHOS[this.modo]?.cor ?? TERRENOS[this.ao.op.terreno].cor).slice(1)}`);
    if (this.pontos.length) { const pts = this.ate ? [...this.pontos, this.ate] : this.pontos; if (this.modo === "terreno" && pts.length > 2) l.lineStyle(0).beginFill(cor, 0.35).drawPolygon(pts.flat()).endFill(); if (pts.length > 1) { tracado(l, pts, 6, 0x14110a, e); tracado(l, pts, 3.5, cor, e); } }
    if (this.modo === "escala" && this.de && this.ate) { tracado(l, [this.de, this.ate], 6, 0x14110a, e); tracado(l, [this.de, this.ate], 3, 0xffffff, e); }
    if (this.modo === "ajustar") { for (const c of dadosDe(canvas.scene).caminhos) for (const [i, q] of c.pts.entries()) if (naVista.ponto(q)) l.lineStyle(1.5 * e, 0x14110a, 1).beginFill(this.alvo?.id === c.id && this.alvo.i === i ? 0x35d0ba : 0xffffff).drawCircle(...q, 4 * e).endFill(); if (this.de && this.ate) l.lineStyle(2 * e, 0x14110a, 1).beginFill(0x35d0ba).drawCircle(...this.ate, 7 * e).endFill(); }
  }
}
