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
import { recortarGuiado, Q } from "./guiado.js";
const EVENTOS = ["pointerdown", "pointermove", "pointerup", "dblclick"], PAUSA = 700; // ms de descanso depois de terminar um desenho
const AREAS = ["terreno", "area"];

/** A borda desenhada no mapa perto deste contorno, ou null. */
export function acharBorda(l) {
  try {
    const xs = l.map(p => p[0]), ys = l.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w0 = Math.max(...xs) - x0, h0 = Math.max(...ys) - y0, dm = canvas.scene.dimensions, x = Math.max(dm.sceneX, x0 - w0 * 0.3), y = Math.max(dm.sceneY, y0 - h0 * 0.3), r = { x, y, w: Math.min(dm.sceneX + dm.sceneWidth, x0 + w0 * 1.3) - x, h: Math.min(dm.sceneY + dm.sceneHeight, y0 + h0 * 1.3) - y };
    const c = recorte(r); if (!c) return null; const cel = Math.min(200, Math.max(r.w, r.h) / 2), k = cel * Q / Math.max(r.w, r.h), n = novoCanvas(Math.max(Q, Math.round(r.w * k / Q) * Q), Math.max(Q, Math.round(r.h * k / Q) * Q)), g = n.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, n.width, n.height);
    const kx = n.width / Q / r.w, ky = n.height / Q / r.h, a = recortarGuiado(g.getImageData(0, 0, n.width, n.height), l.map(p => [(p[0] - x) * kx, (p[1] - y) * ky]));
    if (!a || a.parte < 0.25) return null; return a.pts.map(([u, v]) => [u / kx + x, v / ky + y]);
  } catch (e) { console.warn("rotr | viagem", e); return null; }
}

export class Ferramenta {
  modo = null; pontos = []; cantos = []; de = null; ate = null; alvo = null; #solta = null; #direito = null; #descanso = 0;
  constructor(ao) { this.ao = ao; }
  usar(modo) {
    this.modo = modo; this.pontos = []; this.cantos = []; this.de = this.ate = this.alvo = null; this.#solta?.(); this.#solta = null;
    if (modo) {
      const f = (ev) => this.#evento(ev), t = (ev) => this.#tecla(ev), o = { capture: true, passive: false }; for (const n of EVENTOS) window.addEventListener(n, f, o); window.addEventListener("keydown", t, o);
      this.#solta = () => { for (const n of EVENTOS) window.removeEventListener(n, f, o); window.removeEventListener("keydown", t, o); };
    }
    canvas.app.view.style.cursor = modo ? "crosshair" : ""; this.ao.pintar();
  }
  get #area() { return AREAS.includes(this.modo); }
  #largar() { this.pontos = []; this.cantos = []; this.ao.pintar(); }
  get #linha() { return this.modo in CAMINHOS; }
  #tecla(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName)) return; const parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.key === "Escape") { parar(); if (this.pontos.length) this.#largar(); else this.ao.saiu(); }
    else if (ev.key === "Enter" && (this.#linha || this.#area)) { parar(); this.#terminar(); }
    else if (ev.key === "Backspace") { parar(); if (this.modo === "rota") this.ao.voltarPonto(); else if (this.cantos.length) { this.cantos.pop(); this.pontos.length = this.cantos.at(-1) ?? 0; this.ao.pintar(); } }
  }
  #evento(ev) {
    if (ev.target !== canvas.app.view && !(this.de && ev.type !== "pointerdown")) return;
    const q = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }), p = [q.x, q.y], parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.type === "pointermove") { this.ate = p; if (["apagar", "ajustar", "corrente"].includes(this.modo) && !this.de) this.alvo = this.#perto(p); if (this.modo === "mover" && this.de) { const { l } = this.alvo; this.ao.levar(l.id, l.x + p[0] - this.de[0], l.y + p[1] - this.de[1]); } if (this.modo === "rota" || this.modo === "mover" && !this.de) { const l = this.#noPino(p); this.alvo = l ? { tipo: "lugares", id: l.id } : null; } if (this.de) parar(); return this.ao.pintar(); }
    if (ev.button === 2) { // clique direito parado cancela o desenho; arrastar com ele continua movendo o mapa
      if (ev.type === "pointerdown") this.#direito = [ev.clientX, ev.clientY];
      else if (ev.type === "pointerup" && this.#direito) { const [x, y] = this.#direito; this.#direito = null; if (Math.hypot(ev.clientX - x, ev.clientY - y) < 6 && this.pontos.length) { this.#largar(); ui.notifications.info("Desenho cancelado."); } }
      return;
    }
    if (ev.button !== 0) return; parar();
    if (ev.type === "dblclick") return this.#linha || this.#area ? this.#terminar() : undefined;
    if (ev.type === "pointerdown") return this.#desce(p, ev);
    const { de } = this; this.de = null; if (!de) return; const andou = Math.hypot(p[0] - de[0], p[1] - de[1]) * canvas.stage.scale.x > 5;
    if (this.modo === "escala" && andou) this.ao.escala(Math.hypot(p[0] - de[0], p[1] - de[1]));
    if (this.modo === "mover" && this.alvo?.l) { const { l } = this.alvo; this.alvo = null; if (andou) this.ao.porPino(l.id, [l.x + p[0] - de[0], l.y + p[1] - de[1]]); else this.ao.levar(l.id, l.x, l.y); return this.ao.pintar(); }
    if (this.modo === "ajustar" && this.alvo && andou) this.ao.mover(this.alvo, p); this.ao.pintar();
  }
  #desce(p, ev) {
    const e = 1 / canvas.stage.scale.x;
    if (this.modo === "rota") { const l = this.#noPino(p); return this.ao.ponto(l ? [l.x, l.y] : p, l?.nome); }
    if (this.modo === "lugar") return this.ao.lugar(p); if (this.modo === "passagem") return this.ao.passagem(p);
    if (this.modo === "mover") { const l = this.#noPino(p); if (l) { this.alvo = { tipo: "lugares", id: l.id, l }; this.de = p; } return; }
    if (this.modo === "apagar") { const a = this.#perto(p); return a && this.ao.apagar(a); }
    if (this.modo === "corrente") { const a = this.#perto(p); return a && this.ao.corrente(a.id); }
    if (this.modo === "amostra") return this.ao.amostra(p); if (this.modo === "amostraRio") return this.ao.amostraRio(p);
    if (this.modo === "balde") return this.#balde(p);
    if (this.modo === "escala") { this.de = p; return; }
    if (this.modo === "ajustar") { this.alvo = this.#perto(p); if (this.alvo && this.alvo.tipo !== "regioes") this.de = p; return; }
    if (!this.pontos.length && performance.now() < this.#descanso) return; // acabou de terminar: ainda não começa outro
    const u = this.pontos.at(-1); if (u && Math.hypot(u[0] - p[0], u[1] - p[1]) < 4 * e) return; // segundo clique do duplo clique
    if (this.#area) { this.pontos.push(p); this.cantos.push(this.pontos.length); return this.ao.pintar(); }
    const fim = ev.shiftKey ? p : this.#gruda(p), meio = u && this.ao.op.seguir && !ev.altKey ? this.#seguir(u, fim) : null;
    this.pontos.push(...(meio ?? []), fim); this.cantos.push(this.pontos.length); this.ao.pintar();
  }
  #terminar() {
    const l = this.pontos; this.pontos = []; this.cantos = []; if (l.length > (this.#area ? 2 : 1)) { this.#descanso = performance.now() + PAUSA; this.ao.fez(this.modo, this.modo === "terreno" && this.ao.op.borda ? this.#borda(l) : l); } this.ao.pintar();
  }
  /** O contorno foi por alto: acha a borda desenhada no mapa. Sem achar, fica o contorno como está. */
  #borda(l) { const b = acharBorda(l); if (!b) ui.notifications.info("Não achei uma borda clara aí; ficou o contorno como você desenhou."); return b ?? l; }
  #lugar(p, r = 16) { return visiveis(dadosDe(canvas.scene).lugares).map(l => ({ l, d: Math.hypot(l.x - p[0], l.y - p[1]) * canvas.stage.scale.x })).filter(x => x.d < r).sort((a, b) => a.d - b.d)[0]?.l; }
  /** O lugar no ponto ou na cabeça do pino, que fica acima dele. */
  #noPino(p) { const z = canvas.stage.scale.x, seta = visiveis(dadosDe(canvas.scene).lugares).find(l => l.cena && Math.hypot(l.x - p[0], l.y - p[1]) * z < 19); return seta ?? this.#lugar(p) ?? this.#lugar([p[0], p[1] + 24 / canvas.stage.scale.x], 16); }
  /** Gruda num lugar ou num ponto/linha de caminho que já existe (encruzilhada). */
  #gruda(p) {
    const l = this.#lugar(p, 12); if (l) return [l.x, l.y]; const e = 1 / canvas.stage.scale.x; let m = null;
    for (const c of dadosDe(canvas.scene).caminhos) for (let i = 1; i < c.pts.length; i++) { const a = projetar(p, [...c.pts[i - 1], ...c.pts[i]]); if (a.d < 9 * e && (!m || a.d < m.d)) m = a; }
    return m ? m.q : p;
  }
  #perto(p) {
    const e = 1 / canvas.stage.scale.x, d = dadosDe(canvas.scene), soRio = this.modo === "corrente", l = soRio ? null : this.#lugar(p, 12); if (l) return { tipo: "lugares", id: l.id }; let m = null;
    for (const c of d.caminhos) if (!soRio || c.tipo === "rio") for (let i = 0; i < c.pts.length; i++) {
      if (this.modo === "ajustar") { const a = Math.hypot(c.pts[i][0] - p[0], c.pts[i][1] - p[1]); if (a < 11 * e && (!m || a < m.a)) m = { a, tipo: "caminhos", id: c.id, i }; }
      else if (i) { const a = projetar(p, [...c.pts[i - 1], ...c.pts[i]]).d; if (a < 9 * e && (!m || a < m.a)) m = { a, tipo: "caminhos", id: c.id }; }
    }
    if (m || soRio || this.modo === "ajustar") return m; const r = this.ao.op.terrenos ? d.regioes.findLast(r => dentro(p, r.pts)) : null; return r ? { tipo: "regioes", id: r.id } : null;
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
    if (this.pontos.length) { const pts = this.ate ? [...this.pontos, this.ate] : this.pontos; if (this.#area && pts.length > 2) l.lineStyle(0).beginFill(cor, 0.35).drawPolygon(pts.flat()).endFill(); if (pts.length > 1) { tracado(l, pts, 6, 0x14110a, e); tracado(l, pts, 3.5, cor, e); } }
    if (this.modo === "escala" && this.de && this.ate) { tracado(l, [this.de, this.ate], 6, 0x14110a, e); tracado(l, [this.de, this.ate], 3, 0xffffff, e); }
    if (this.modo === "mover" && this.de && this.ate && this.alvo?.l) { const { l: k } = this.alvo; tracado(l, [[k.x, k.y], [k.x + this.ate[0] - this.de[0], k.y + this.ate[1] - this.de[1]]], 3, 0xffffff, e, 6); }
    if (this.modo === "ajustar") { for (const c of dadosDe(canvas.scene).caminhos) for (const [i, q] of c.pts.entries()) if (naVista.ponto(q)) l.lineStyle(1.5 * e, 0x14110a, 1).beginFill(this.alvo?.id === c.id && this.alvo.i === i ? 0x35d0ba : 0xffffff).drawCircle(...q, 4 * e).endFill(); if (this.de && this.ate) l.lineStyle(2 * e, 0x14110a, 1).beginFill(0x35d0ba).drawCircle(...this.ate, 7 * e).endFill(); }
  }
}
