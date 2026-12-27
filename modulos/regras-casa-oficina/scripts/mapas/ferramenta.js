// =============================================================================
// Oficina de mapas — mouse e desenho no mapa. Uma ferramenta por vez:
//  retangulo, poligono, livre, balde → formas de chão   (Alt = tirar)
//  linha → parede avulsa, ponto a ponto (ou arrastando)
//  porta, dupla, secreta, janela, vao, apagar → clique numa parede (arraste = largura)
//  ajustar → arrasta pontos (levam tudo que está grudado) ou o meio de uma linha (cria um ponto)
//  seguir → clique numa parede: o módulo a segue pelo desenho   (Alt + clique tira uma linha achada)
//  mover → arrasta remendos (Alt = duplica; Shift/Ctrl + roda gira e muda o tamanho)
//  copiar → retângulo do mapa;  recLivre, recPontos → contorno de um objeto;  colar → carimbo no cursor;  medir → espessura
// Botão direito e roda continuam movendo o mapa.
// =============================================================================
import { semRepetir, pontosDe, alinhar, area, projetar, simplificar, endireitar, balde, ima, unirFormas } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
import { pixels } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { detectar } from "./detectar.js";
import { pegaDe, puxadores, puxar, prender, entre } from "./moldura.js";
import { corDe, especieDe } from "./especies.js";

export const NAS_PAREDES = ["porta", "dupla", "secreta", "janela", "vao", "apagar", "tipo"];
const SOLTAS = ["porta", "dupla", "secreta", "janela"]; // também se criam fora de uma parede, arrastando
const CURSOR = { no: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", so: "nesw-resize", n: "ns-resize", s: "ns-resize", l: "ew-resize", o: "ew-resize", meio: "move" };
const COR = { chao: 0x35d0ba, menos: 0xff6b5e, parede: 0xffc24a, copia: 0x7ab8ff };

export class Ferramenta {
  modo = null; formas = []; linhas = []; // linhas: paredes achadas, ainda não feitas
  pontos = []; de = null; ate = null; carimbo = null; alvo = null;
  moldura = null; // recortar: { x, y, w, h } em px do mapa, até confirmar
  constructor(ao) { this.ao = ao; } // ao: { chao(), parede(modo, w, p, q), copiou(r), colou(ponto), medir(px), saiu(), paredes(), op }

  get #livre() { return this.modo === "livre" || this.modo === "recLivre"; } get #cantos() { return this.modo === "poligono" || this.modo === "recPontos" || this.modo === "dentroPontos"; }
  usar(modo) {
    this.modo = modo; this.pontos = []; this.de = this.ate = this.alvo = null;
    if (modo) this.#ligar(); else this.#desligar();
    canvas.app.view.style.cursor = modo ? "crosshair" : "";
    this.pintar();
  }
  fechar() { this.formas = []; this.linhas = []; this.ultimo = null; this.usar(null); this.g?.destroy({ children: true }); this.g = null; this.rotulos = null; this.fantasma = null; }

  // ---- escuta ------------------------------------------------------------------
  #on = null; #direito = null; #descanso = 0;
  #ligar() {
    if (this.#on) return;
    const f = (ev) => this.#evento(ev), t = (ev) => this.#tecla(ev), o = { capture: true, passive: false };
    for (const n of ["pointerdown", "pointermove", "pointerup", "dblclick", "wheel"]) window.addEventListener(n, f, o);
    window.addEventListener("keydown", t, o);
    this.#on = () => { for (const n of ["pointerdown", "pointermove", "pointerup", "dblclick", "wheel"]) window.removeEventListener(n, f, o); window.removeEventListener("keydown", t, o); };
  }
  #desligar() { this.#on?.(); this.#on = null; }
  #tecla(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName) && ev.key !== "Escape") return;
    const parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.key === "Alt") { ev.preventDefault(); }
    if (ev.key === "Escape") { parar(); if (this.modo === "moldura") this.moldura = null; if (this.pontos.length || this.de) { this.pontos = []; this.de = null; this.pintar(); } else this.ao.saiu(); }
    else if (ev.key === "Enter" && this.#cantos) { parar(); this.#fecharPoligono(); }
    else if (ev.key === "Enter" && this.modo === "moldura") { parar(); if (this.moldura) this.ao.recortar(); }
    else if (ev.key === "Enter" && this.modo === "linha") { parar(); this.#fecharLinha(); }
    else if (ev.key === "Backspace" && this.pontos.length) { parar(); this.pontos.pop(); this.pintar(); }
    else if (this.modo === "colar" && /^f$/i.test(ev.key)) { parar(); this.carimbo.espelho = !this.carimbo.espelho; this.pintar(); }
  }
  #ponto(ev) { const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }); return [p.x, p.y]; }
  #evento(ev) {
    const arrastando = !!this.de || this.#livre && this.pontos.length;
    if (ev.target !== canvas.app.view && !(arrastando && ev.type !== "pointerdown")) return;
    const p = this.#ponto(ev), parar = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    if (ev.type === "wheel") {
      if (this.modo === "borracha" && (ev.shiftKey || ev.ctrlKey)) { parar(); this.ao.op.borracha = Math.min(2, Math.max(0.05, this.ao.op.borracha * ((ev.deltaY || ev.deltaX) < 0 ? 1.15 : 1 / 1.15))); return this.pintar(); }
      if (!(ev.shiftKey || ev.ctrlKey || ev.altKey)) return; // roda pura: zoom do Foundry
      if (this.modo === "mover" && this.alvo) { parar(); return this.#rodaRemendo(ev); }
      if (this.modo !== "colar") return;
      parar(); const s = Math.sign(ev.deltaY || ev.deltaX);
      if (ev.shiftKey) this.carimbo.giro += 15 * s; else this.carimbo.tamanho = Math.min(4, Math.max(0.25, this.carimbo.tamanho * (s < 0 ? 1.05 : 1 / 1.05)));
      return this.pintar();
    }
    this.shift = ev.shiftKey;
    if (ev.type === "pointermove" && this.modo === "moldura") { this.ate = p; if (this.de) { parar(); this.moldura = this.pega ? puxar(this.antesM, this.pega, this.de, p, this.#limites()) : prender(entre(this.de, p), this.#limites()); } canvas.app.view.style.cursor = CURSOR[this.pega ?? pegaDe(this.moldura, p, 11 / canvas.stage.scale.x)] ?? "crosshair"; return this.pintar(); }
    if (ev.type === "pointermove") { this.ate = p; if (this.#livre && this.pontos.length) { const u = this.pontos.at(-1); if (Math.hypot(p[0] - u[0], p[1] - u[1]) * canvas.stage.scale.x > 4) this.pontos.push(p); } if (NAS_PAREDES.includes(this.modo) && !this.de) this.alvo = this.#paredePerto(p); if (this.modo === "mover") this.#levaRemendo(p, ev.altKey); if (this.modo === "borracha") { this.menos = ev.altKey; if (this.de) this.pontos.push(p); else this.alvo = this.#remendoEm(p); } if (this.modo === "ajustar") { if (!this.de) this.alvo = this.#pegaPerto(p); else this.para = this.#destino(p, ev.shiftKey); } if (arrastando || !ev.buttons && ["mover", "borracha"].includes(this.modo)) parar(); return this.pintar(); }
    if (ev.button === 2) { // clique direito parado cancela o desenho; arrastar com ele continua movendo o mapa
      if (ev.type === "pointerdown") this.#direito = [ev.clientX, ev.clientY];
      else if (ev.type === "pointerup" && this.#direito) { const [x, y] = this.#direito; this.#direito = null; if (Math.hypot(ev.clientX - x, ev.clientY - y) < 6 && (this.pontos.length || this.de)) { this.pontos = []; this.de = null; this.pintar(); ui.notifications.info("Desenho cancelado."); } }
      return;
    }
    if (ev.button !== 0) return;
    parar();
    if (ev.type === "dblclick") return this.#cantos ? this.#fecharPoligono() : this.modo === "linha" ? this.#fecharLinha() : undefined;
    if (ev.type === "pointerdown") return this.#desce(p, ev);
    if (ev.type === "pointerup") return this.#sobe(p, ev);
  }
  #limites() { const d = canvas.scene.dimensions; return { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }; }
  porMoldura(q) { this.moldura = q ? prender(q, this.#limites()) : null; this.usar(q || this.modo === "moldura" ? "moldura" : this.modo); }
  #desce(p, ev) {
    if (this.modo === "moldura") { this.pega = pegaDe(this.moldura, p, 11 / canvas.stage.scale.x); this.antesM = this.moldura; this.de = p; this.ate = p; return this.pintar(); }
    if (!this.pontos.length && (this.#cantos || this.modo === "linha") && performance.now() < this.#descanso) return; // acabou de terminar: ainda não começa outro
    this.menos = ev.altKey;
    if (this.modo === "mover") { this.alvo = this.#remendoEm(p); if (this.alvo) { this.de = p; this.para = null; } return this.pintar(); }
    if (this.modo === "borracha") { this.alvo = this.#remendoEm(p); if (!this.alvo) return ui.notifications.warn("Clique em cima de um remendo."); this.de = p; this.pontos = [p]; return this.pintar(); }
    if (this.modo === "seguir") return ev.altKey ? this.#tiraLinha(p) : this.seguir(p);
    if (this.modo === "ajustar") {
      this.alvo = this.#pegaPerto(p); if (!this.alvo) return;
      if (ev.altKey) { if (this.alvo.no) this.ao.tirarPonto(this.alvo.no); this.alvo = null; return; }
      this.de = p; this.ate = p; this.para = null; return this.pintar();
    }
    if (this.#cantos) { const a = this.pontos[0]; if (a && this.pontos.length > 2 && Math.hypot(a[0] - p[0], a[1] - p[1]) * canvas.stage.scale.x < 12) return this.#fecharPoligono(); const u = this.pontos.at(-1); if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > 2) this.pontos.push(ev.shiftKey && u ? (Math.abs(p[0] - u[0]) > Math.abs(p[1] - u[1]) ? [p[0], u[1]] : [u[0], p[1]]) : p); }
    else if (this.modo === "linha") {
      const q = this.#grudar(p, this.pontos.at(-1)), a = this.pontos[0], u = this.pontos.at(-1), z = canvas.stage.scale.x;
      if (u && Math.hypot(u[0] - q[0], u[1] - q[1]) * z < 3) return; // segundo clique do duplo clique
      this.pontos.push(q); if (a && this.pontos.length > 3 && Math.hypot(a[0] - q[0], a[1] - q[1]) * z < 3) return this.#fecharLinha(); // voltou ao começo
    }
    else if (this.#livre) this.pontos = [p];
    else if (this.modo === "balde") this.#balde(p);
    else if (this.modo === "colar") this.ao.colou(p);
    else { this.de = p; this.ate = p; if (NAS_PAREDES.includes(this.modo)) this.alvo = this.#paredePerto(p); }
    this.pintar();
  }
  #sobe(p) {
    if (this.modo === "moldura") { if (!this.de) return; this.de = null; const q = this.moldura, z = canvas.stage.scale.x; if (!q || q.w * z < 12 || q.h * z < 12) this.moldura = this.antesM; this.pega = null; this.ao.emoldurou(); return this.pintar(); }
    if (this.modo === "mover") { const { alvo, para, copia } = this; this.de = this.para = null; if (alvo && para) this.ao.moverRemendo(alvo, para, copia); return this.pintar(); }
    if (this.modo === "borracha") { const l = this.pontos, t = this.alvo; this.pontos = []; this.de = null; if (t && l.length) this.ao.apagarParte(t, l, this.raio, !!this.menos); return this.pintar(); }
    if (this.#livre && this.pontos.length) { const l = this.pontos; this.pontos = []; if (l.length > 5) this.#forma(simplificar(l, canvas.grid.size * (this.modo === "recLivre" ? 0.012 : 0.05))); return this.pintar(); }
    if (this.modo === "ajustar") {
      const { de, alvo, para } = this; this.de = this.alvo = this.para = null;
      if (de && alvo && para && Math.hypot(p[0] - de[0], p[1] - de[1]) * canvas.stage.scale.x > 3) this.ao.ajustar(alvo, para, de);
      return this.pintar();
    }
    if (this.modo === "linha") { // arrastou: parede simples de um ponto ao outro
      if (this.pontos.length !== 1) return; const u = this.pontos[0];
      if (Math.hypot(u[0] - p[0], u[1] - p[1]) * canvas.stage.scale.x > 8) { this.pontos.push(this.#grudar(p, u)); this.#fecharLinha(); } return;
    }
    if (!this.de) return;
    const solta = this.#portaSolta(p), a = this.de; this.de = null; const larg = Math.abs(p[0] - a[0]), alt = Math.abs(p[1] - a[1]), r = { x: Math.min(a[0], p[0]), y: Math.min(a[1], p[1]), w: larg, h: alt };
    if (this.modo === "retangulo" && larg > 4 && alt > 4) this.#forma(this.#comIma([[r.x, r.y], [r.x + larg, r.y], [r.x + larg, r.y + alt], [r.x, r.y + alt]]));
    else if (this.modo === "dentro" && larg > 8 && alt > 8) this.ao.interior([[r.x, r.y], [r.x + larg, r.y], [r.x + larg, r.y + alt], [r.x, r.y + alt]]);
    else if (this.modo === "grade" && larg > 8 && alt > 8) this.ao.grade(r);
    else if (this.modo === "copiar" && larg > 4 && alt > 4) this.ao.copiou(r);
    else if (this.modo === "medir") { const d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > 1) this.ao.medir(d); }
    else if (NAS_PAREDES.includes(this.modo)) { if (solta) this.ao.nova(this.modo, solta); else if (this.alvo) this.ao.parede(this.modo, this.alvo, a, p); else ui.notifications.warn(SOLTAS.includes(this.modo) ? "Clique numa parede ou, onde não há parede, arraste de uma ponta à outra." : "Clique em cima de uma parede."); this.alvo = null; }
    this.pintar();
  }
  #forma(pts) { if (pts.length < 3) return; if (/^rec/.test(this.modo)) return this.ao.contornou(pts); if (/^dentro/.test(this.modo)) return this.ao.interior(pts); const antes = this.formas; this.formas = [...antes, { pts, menos: !!this.menos }]; this.ao.chao(antes, this.formas); this.pintar(); }
  #fecharPoligono() { this.#descanso = performance.now() + 700; const l = this.pontos; this.pontos = []; this.#forma(l); this.pintar(); }
  #fecharLinha() { this.#descanso = performance.now() + 700; const l = this.pontos; this.pontos = []; if (l.length > 1) this.ao.linhaPronta(l); this.pintar(); }
  /** Gruda numa ponta de parede, ou no meio de uma; senão alinha com o ponto anterior (Shift: livre). */
  #grudar(p, antes) {
    if (this.shift) return p; const e = 1 / canvas.stage.scale.x;
    const ini = this.modo === "linha" && this.pontos.length > 2 ? [{ x: this.pontos[0][0], y: this.pontos[0][1] }] : [];
    const n = [...this.nos, ...ini].map(n => ({ n, d: Math.hypot(n.x - p[0], n.y - p[1]) })).sort((a, b) => a.d - b.d)[0]; if (n?.d < 13 * e) return [n.n.x, n.n.y];
    const reto = antes ? alinhar(p, [antes], 8 * e) : p; let m = null;
    for (const w of this.ao.paredes("ajustar")) { const q = projetar(reto, w.c); if (q.d < 9 * e && (!m || q.d < m.d)) m = q; }
    return m ? m.q : reto;
  }
  /** Porta ou janela arrastada onde não há parede (ou para fora da ponta de uma): [ponta, ponta]; senão null. */
  #portaSolta(p) {
    if (!this.de || !SOLTAS.includes(this.modo)) return null;
    const lim = Math.max(canvas.grid.size * 0.3, 14 / canvas.stage.scale.x), fora = (q) => !this.alvo || projetar(q, this.alvo.c).d > lim;
    if (!fora(this.de) && !fora(p)) return null;
    const a = this.#grudar(this.de), b = this.#grudar(p, a); return Math.hypot(a[0] - b[0], a[1] - b[1]) > canvas.grid.size * 0.2 ? [a, b] : null;
  }

  /** Ctrl+Z no meio de um contorno ou de uma linha tira só o último ponto. */
  voltarPonto() { if (!(this.#cantos || this.modo === "linha") || !this.pontos.length) return false; this.pontos.pop(); this.pintar(); return true; }

  // ---- seguir a parede do desenho ----------------------------------------------------
  ultimo = null; // { p, antes }: o último clique, para refazer quando a folga muda
  seguir(p, antes = this.linhas) {
    const i = this.#ler(); if (!i) return;
    const T = this.ao.espessura() * i.k; if (T < 3) return ui.notifications.warn("As paredes estão finas demais para seguir. Meça a espessura com a régua.");
    const achou = detectar(i, T, [[(p[0] - i.x) * i.k, (p[1] - i.y) * i.k]], [], this.ao.op.folga, canvas.grid.size * 2.6 * i.k).map(c => c.map((v, j) => Math.round(v / i.k + (j % 2 ? i.y : i.x))));
    const agora = this.linhas; if (!achou.length && antes === agora) return ui.notifications.warn("Não consegui seguir a parede dali. Clique bem no meio dela, confira a espessura ou aumente a folga.");
    this.ultimo = { p, antes }; this.linhas = [...antes, ...semRepetir(achou, antes, this.ao.espessura() * 0.75)];
    this.ao.linhas(agora, this.linhas); this.pintar();
  }
  reseguir() { if (this.modo === "seguir" && this.ultimo) this.seguir(this.ultimo.p, this.ultimo.antes); }
  #tiraLinha(p) {
    let m = null; for (const c of this.linhas) { const { d } = projetar(p, c); if (d * canvas.stage.scale.x < 12 && (!m || d < m.d)) m = { d, c }; }
    if (!m) return; const antes = this.linhas; this.linhas = antes.filter(c => c !== m.c); this.ultimo = null; this.ao.linhas(antes, this.linhas); this.pintar();
  }

  // ---- mover remendos --------------------------------------------------------------
  #remendoEm(p) {
    return this.ao.remendos().sort((a, b) => b.sort - a.sort).find(t => { const g = -t.rotation * Math.PI / 180, dx = p[0] - t.x, dy = p[1] - t.y; return Math.abs(dx * Math.cos(g) - dy * Math.sin(g)) <= t.width / 2 && Math.abs(dx * Math.sin(g) + dy * Math.cos(g)) <= t.height / 2; }) ?? null;
  }
  #levaRemendo(p, copia) {
    if (!this.de) { if (!this.roda) this.alvo = this.#remendoEm(p); return; }
    this.copia = copia; const t = this.alvo, x = t.x + p[0] - this.de[0], y = t.y + p[1] - this.de[1];
    this.para = Math.hypot(p[0] - this.de[0], p[1] - this.de[1]) * canvas.stage.scale.x > 3 ? [x, y] : null;
    t.object?.mesh?.position.set(...(this.para && !copia ? [x, y] : [t.x, t.y]));
  }
  #rodaRemendo(ev) { // junta os cliques da roda e grava uma vez
    const s = Math.sign(ev.deltaY || ev.deltaX), t = this.alvo, r = this.roda ??= { t, giro: t.rotation, w: t.width, h: t.height };
    if (ev.shiftKey) r.giro = (r.giro + 15 * s + 360) % 360; else { const f = s < 0 ? 1.05 : 1 / 1.05; r.w *= f; r.h *= f; }
    clearTimeout(this.esperaRoda); this.esperaRoda = setTimeout(() => { const x = this.roda; this.roda = null; this.ao.mudarRemendo(x.t, { rotation: x.giro, width: Math.round(x.w), height: Math.round(x.h) }); }, 350);
    this.pintar();
  }
  get raio() { return this.ao.op.borracha * canvas.grid.size / 2; }
  /** Os números dos remendos, em cima de cada um. */
  #rotular() {
    const quero = ["mover", "borracha"].includes(this.modo) ? this.ao.numeros() : new Map(), e = 1 / canvas.stage.scale.x; this.rotulos ??= new Map();
    for (const [id, r] of this.rotulos) if (!quero.has(id) || r.destroyed || r.parent !== this.g) { if (!r.destroyed) r.destroy(); this.rotulos.delete(id); }
    for (const [id, n] of quero) { const t = canvas.scene.tiles.get(id); if (!t) continue; let r = this.rotulos.get(id); if (!r) { r = this.g.addChild(new PIXI.Text("", { fontFamily: "Signika, sans-serif", fontSize: 32, fontWeight: "bold", fill: 0xffffff, stroke: 0x101318, strokeThickness: 7 })); r.anchor.set(0.5); this.rotulos.set(id, r); } r.text = String(n); r.position.set(t.x, t.y); r.scale.set(e * 0.6); }
  }
  #pintarBorracha(g, e) {
    for (const t of this.ao.remendos()) { const c = Math.cos(t.rotation * Math.PI / 180), s = Math.sin(t.rotation * Math.PI / 180), on = t === this.alvo; g.lineStyle((on ? 3 : 1.5) * e, COR.copia, on ? 1 : 0.5).drawPolygon([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [t.x + i * t.width / 2 * c - j * t.height / 2 * s, t.y + i * t.width / 2 * s + j * t.height / 2 * c])); }
    const cor = this.menos ? COR.chao : COR.menos, l = this.pontos; if (l.length) { g.lineStyle({ width: 2 * this.raio, color: cor, alpha: 0.45, cap: "round", join: "round" }).moveTo(...l[0]); for (const p of l.slice(1)) g.lineTo(...p); if (l.length === 1) g.lineTo(l[0][0] + 0.1, l[0][1]); }
    if (this.ate) g.lineStyle(2 * e, cor, 1).drawCircle(...this.ate, this.raio);
  }
  /** A grade da cena bem visível, para comparar com a do desenho. */
  #pintarGrade(g, e) {
    const G = canvas.grid.size, d = canvas.dimensions, x1 = d.sceneX + d.sceneWidth, y1 = d.sceneY + d.sceneHeight; g.lineStyle(1.5 * e, 0xff3d81, 0.8);
    for (let x = Math.ceil(d.sceneX / G) * G; x <= x1; x += G) g.moveTo(x, d.sceneY).lineTo(x, y1); for (let y = Math.ceil(d.sceneY / G) * G; y <= y1; y += G) g.moveTo(d.sceneX, y).lineTo(x1, y);
  }
  #pintarRemendos(g, e) {
    const caixa = (x, y, w, h, giro, cor, a) => { const c = Math.cos(giro * Math.PI / 180), s = Math.sin(giro * Math.PI / 180); g.lineStyle(2 * e, cor, 1).beginFill(cor, a).drawPolygon([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [x + i * w / 2 * c - j * h / 2 * s, y + i * w / 2 * s + j * h / 2 * c])).endFill(); };
    for (const t of this.ao.remendos()) caixa(t.x, t.y, t.width, t.height, t.rotation, COR.copia, t === this.alvo ? 0.2 : 0.05);
    const t = this.alvo; if (!t) return;
    if (this.de && this.para) caixa(...this.para, t.width, t.height, t.rotation, COR.chao, this.copia ? 0.35 : 0.1);
    else if (this.roda?.t === t) caixa(t.x, t.y, this.roda.w, this.roda.h, this.roda.giro, COR.chao, 0.15);
  }

  // ---- ajustar pontos ------------------------------------------------------------
  #nos = null;
  esquecerPontos() { this.#nos = null; if (this.modo === "ajustar" && !this.de) { this.alvo = null; this.pintar(); } }
  get nos() { return this.#nos ??= pontosDe(this.ao.paredes("ajustar").map(w => ({ id: w.id, c: w.c }))); }
  #pegaPerto(p) {
    const e = 1 / canvas.stage.scale.x; let m = null;
    for (const n of this.nos) { const d = Math.hypot(n.x - p[0], n.y - p[1]); if (d < 11 * e && (!m || d < m.d)) m = { d, no: n }; }
    if (m) return { no: m.no };
    for (const w of this.ao.paredes("ajustar")) { const { d } = projetar(p, w.c); if (d < 9 * e && (!m || d < m.d)) m = { d, w }; }
    return m && { w: m.w };
  }
  /** Para onde vai o que está sendo arrastado: gruda em outro ponto; senão endireita com os vizinhos (Shift: livre). */
  #destino(p, livre) {
    const e = 1 / canvas.stage.scale.x, { no, w } = this.alvo;
    if (w?.door) return [p[0] - this.de[0], p[1] - this.de[1]]; // porta: anda inteira
    if (livre) return p;
    const alvo = this.nos.filter(n => n !== no).map(n => ({ n, d: Math.hypot(n.x - p[0], n.y - p[1]) })).sort((a, b) => a.d - b.d)[0];
    if (alvo?.d < 10 * e) return [alvo.n.x, alvo.n.y];
    const ps = this.ao.paredes("ajustar"), viz = w ? [[w.c[0], w.c[1]], [w.c[2], w.c[3]]] : no.pontas.map(({ id, lado }) => { const c = ps.find(x => x.id === id)?.c; return c && (lado ? [c[0], c[1]] : [c[2], c[3]]); }).filter(Boolean);
    return alinhar(p, viz, 7 * e);
  }
  #pintarAjuste(g, e) {
    const ps = this.ao.paredes("ajustar"), { no, w } = this.alvo ?? {}, q = this.de && this.para;
    if (w) g.lineStyle(6 * e, corDe(especieDe(w)), 1).moveTo(w.c[0], w.c[1]).lineTo(w.c[2], w.c[3]);
    if (q) {
      g.lineStyle(4 * e, COR.chao, 1);
      if (no) for (const { id, lado } of no.pontas) { const c = ps.find(x => x.id === id)?.c; if (c) g.moveTo(...(lado ? [c[0], c[1]] : [c[2], c[3]])).lineTo(...q); }
      else if (w.door) g.moveTo(w.c[0] + q[0], w.c[1] + q[1]).lineTo(w.c[2] + q[0], w.c[3] + q[1]);
      else g.moveTo(w.c[0], w.c[1]).lineTo(...q).lineTo(w.c[2], w.c[3]);
    }
    g.lineStyle(1.5 * e, 0x1a1d24, 1);
    for (const n of this.nos) g.beginFill(n === no ? COR.chao : 0xffffff).drawCircle(n.x, n.y, (n === no ? 7 : 4.5) * e).endFill();
    if (q && !w?.door) g.beginFill(COR.chao).drawCircle(...q, 7 * e).endFill();
    else if (w && !w.door && !this.de && this.ate) g.beginFill(COR.parede).drawCircle(...projetar(this.ate, w.c).q, 5 * e).endFill();
  }

  // ---- ajuda do desenho ----------------------------------------------------------
  #ler() { try { const p = pixels(); if (!p) ui.notifications.warn("Esta cena não tem imagem de fundo."); return p; } catch (e) { console.warn("rotr | mapas", e); ui.notifications.warn("A imagem desta cena vem de um site que não deixa ler o desenho. Baixe o mapa e use o arquivo."); return null; } }
  #balde(p) {
    const i = this.#ler(); if (!i) return;
    const g = canvas.grid.size, c = balde(i, (p[0] - i.x) * i.k, (p[1] - i.y) * i.k, this.ao.op.tolerancia, Math.max(1, Math.round(g * i.k * 0.05)));
    if (!c || c.length < 4) return ui.notifications.warn("Não consegui separar o chão ali. Mude a tolerância ou puxe um retângulo.");
    if (Math.abs(area(c)) > i.width * i.height * 0.4) return ui.notifications.warn("Espalhou pelo mapa quase todo: o chão e as paredes têm cores parecidas. Baixe a tolerância ou use o retângulo.");
    this.#forma(endireitar(simplificar(c.map(([x, y]) => [x / i.k + i.x, y / i.k + i.y]), g * 0.12), 12));
  }
  #comIma(q) {
    if (!this.ao.op.ima) return q; const i = this.#ler(); if (!i) return q;
    const brilho = (x, y) => { const u = Math.round((x - i.x) * i.k), v = Math.round((y - i.y) * i.k); if (u < 0 || v < 0 || u >= i.width || v >= i.height) return 0; const k = (v * i.width + u) * 4; return i.data[k] * 0.3 + i.data[k + 1] * 0.59 + i.data[k + 2] * 0.11; };
    const al = canvas.grid.size * 0.18, ps = Math.max(1, 1 / i.k), [[x0, y0], , [x1, y1]] = q;
    const t = y0 + ima([x0, y0, x1, y0], al, ps, brilho), b = y1 + ima([x0, y1, x1, y1], al, ps, brilho), l = x0 + ima([x0, y0, x0, y1], al, ps, brilho), r = x1 + ima([x1, y0, x1, y1], al, ps, brilho);
    return [[l, t], [r, t], [r, b], [l, b]];
  }
  #paredePerto(p) {
    let m = null; const lim = Math.max(canvas.grid.size * 0.3, 14 / canvas.stage.scale.x);
    const z = canvas.stage.scale.x;
    for (const w of this.ao.paredes(this.modo)) {
      if (this.modo === "tipo" && w.door) continue;
      const { d } = projetar(p, w.c), curta = Math.hypot(w.c[2] - w.c[0], w.c[3] - w.c[1]) * z < 16; // pedacinho: vence as vizinhas para dar para clicar
      const n = curta && d * z < 9 ? -1 : d; if (d < lim && (!m || n < m.n)) m = { n, w };
    }
    return m?.w ?? null;
  }

  // ---- desenho ---------------------------------------------------------------------
  pintar() {
    if (!canvas.ready) return;
    if (!this.g || this.g.destroyed) { this.g = canvas.interface.addChild(new PIXI.Graphics()); this.g.eventMode = "none"; this.g.zIndex = 9999; }
    const g = this.g.clear(), e = 1 / canvas.stage.scale.x, poli = (p, cor, a = 0.28) => { g.lineStyle(2 * e, cor, 1).beginFill(cor, a).drawPolygon(p.flat()).endFill(); };
    if (this.modo === "moldura") this.#pintarMoldura(g, e);
    if (this.modo === "grade") this.#pintarGrade(g, e);
    // todas as paredes, cada espécie na sua cor (apagadas quando se mexe em remendo)
    const fraco = ["colar", "copiar", "recLivre", "recPontos", "mover", "medir", "borracha", "grade", "moldura"].includes(this.modo) ? 0.3 : 0.9;
    for (const w of this.ao.paredes("ajustar")) g.lineStyle(6 * e, 0x101318, fraco * 0.6).moveTo(w.c[0], w.c[1]).lineTo(w.c[2], w.c[3]);
    for (const w of this.ao.paredes("ajustar")) g.lineStyle(3 * e, corDe(especieDe(w)), fraco).moveTo(w.c[0], w.c[1]).lineTo(w.c[2], w.c[3]);
    g.lineStyle(0);
    const corNova = SOLTAS.includes(this.modo) ? corDe(this.modo) : corDe(this.ao.op.tipo);
    if (this.formas.length) { const ps = unirFormas(this.formas, ClipperLib); g.lineStyle(2 * e, COR.chao, 1); const cheio = ps.filter((_, i) => i >= 0); for (const p of cheio) poli(p, corNova, 0.25); }
    if (this.linhas.length) { for (const c of this.linhas) g.lineStyle(4 * e, corNova, 1).moveTo(c[0], c[1]).lineTo(c[2], c[3]); g.lineStyle(0); for (const c of this.linhas) for (const j of [0, 2]) g.beginFill(0xffffff).drawCircle(c[j], c[j + 1], 4 * e).endFill(); }
    if (/^dentro/.test(this.modo)) for (const x of this.ao.interiores()) if (x.pts.length > 2) poli(x.pts, x.luz === "escuro" ? 0x1b2a49 : x.luz === "aceso" ? 0xffd27a : 0x6f8fc4, 0.45);
    const cor = /^(rec|dentro)/.test(this.modo) ? COR.copia : this.menos ? COR.menos : corNova;
    if (this.modo === "linha") { const q = this.ate && this.#grudar(this.ate, this.pontos.at(-1)); for (const n of this.nos) g.beginFill(0xffffff, 0.8).drawCircle(n.x, n.y, 3.5 * e).endFill(); if (q) g.beginFill(corNova).drawCircle(...q, 5 * e).endFill(); if (this.pontos.length) { g.lineStyle(4 * e, corNova, 1).moveTo(...this.pontos[0]); for (const p of [...this.pontos.slice(1), ...(q ? [q] : [])]) g.lineTo(...p); } }
    else if (this.pontos.length && this.modo !== "borracha") { const l = this.ate ? [...this.pontos, this.ate] : this.pontos; g.lineStyle(2 * e, cor, 1).moveTo(...l[0]); for (const p of l.slice(1)) g.lineTo(...p); if (this.#cantos) for (const p of this.pontos) g.beginFill(cor).drawCircle(...p, 4 * e).endFill(); }
    if (this.de && this.ate && ["retangulo", "copiar", "grade", "dentro"].includes(this.modo)) { const [a, b] = [this.de, this.ate]; poli([a, [b[0], a[1]], b, [a[0], b[1]]], this.modo === "copiar" ? COR.copia : cor); }
    if (this.de && this.ate && this.modo === "medir") g.lineStyle(3 * e, COR.parede, 1).moveTo(...this.de).lineTo(...this.ate);
    if (NAS_PAREDES.includes(this.modo)) {
      const solta = this.ate && this.#portaSolta(this.ate);
      if (solta) g.lineStyle(8 * e, corNova, 0.95).moveTo(...solta[0]).lineTo(...solta[1]);
      else if (this.alvo) { const c = this.alvo.c; g.lineStyle(7 * e, this.modo === "apagar" ? COR.menos : this.modo === "tipo" ? corNova : COR.parede, 0.9).moveTo(c[0], c[1]).lineTo(c[2], c[3]); if (this.de && this.ate) { const a = projetar(this.de, c).q, b = projetar(this.ate, c).q; g.lineStyle(10 * e, corNova, 0.9).moveTo(...a).lineTo(...b); } }
    }
    if (this.modo === "ajustar") this.#pintarAjuste(g, e); if (this.modo === "borracha") this.#pintarBorracha(g, e); this.#rotular();
    if (this.modo === "mover") this.#pintarRemendos(g, e);
    this.#carimbo();
  }
  #pintarMoldura(g, e) {
    const q = this.moldura, a = this.#limites(); if (!q) return; g.lineStyle(0).beginFill(0x000000, 0.55); // o que fica de fora escurece
    for (const [x, y, w, h] of [[a.x, a.y, a.w, q.y - a.y], [a.x, q.y + q.h, a.w, a.y + a.h - q.y - q.h], [a.x, q.y, q.x - a.x, q.h], [q.x + q.w, q.y, a.x + a.w - q.x - q.w, q.h]]) if (w > 0 && h > 0) g.drawRect(x, y, w, h); g.endFill();
    g.lineStyle(5 * e, 0x101318, 0.8).drawRect(q.x, q.y, q.w, q.h); g.lineStyle(2.5 * e, COR.copia, 1).drawRect(q.x, q.y, q.w, q.h);
    for (const u of puxadores(q)) g.lineStyle(2 * e, 0x101318, 1).beginFill(0xffffff).drawRect(u.p[0] - 6 * e, u.p[1] - 6 * e, 12 * e, 12 * e).endFill();
  }
  #carimbo() {
    const c = this.carimbo, vale = this.modo === "colar" && c && this.ate;
    if (this.fantasma && (this.fantasma.de !== c?.pedaco || this.fantasma.destroyed)) { if (!this.fantasma.destroyed) this.fantasma.destroy(); this.fantasma = null; }
    if (!vale) { if (this.fantasma) this.fantasma.visible = false; return; }
    if (!this.fantasma) { this.fantasma = this.g.addChild(new PIXI.Sprite(PIXI.Texture.from(c.pedaco.canvas))); this.fantasma.anchor.set(0.5); this.fantasma.de = c.pedaco; this.fantasma.alpha = 0.85; }
    const s = this.fantasma; s.visible = true; s.position.set(...this.ate); s.width = c.pedaco.w * c.tamanho; s.height = c.pedaco.h * c.tamanho; if (c.espelho) s.scale.x = -Math.abs(s.scale.x); s.angle = c.giro;
  }
}
