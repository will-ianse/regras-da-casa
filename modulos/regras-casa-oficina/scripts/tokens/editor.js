// =============================================================================
// Oficina de tokens — janela grande de edição da arte: limpar o fundo e escolher o que sai por cima da borda.
// A arte original não muda: a janela grava uma imagem de máscara (vermelho = fica, verde = sai da borda) na subpasta "recortes".
// =============================================================================
import { carregar, preparar, desenhar, naArte } from "./desenho.js";
import { nomeArquivo, semExtensao, pastaDe } from "./regras.js";
import { cores, varinha, fundoDaBorda, suavizar, encolher, encostar, semSobras, pintar } from "./recorte.js";
import { acharFigura } from "./figura.js";
const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;
const FP = () => foundry.applications.apps.FilePicker.implementation, tela = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), MAX = 1600;
const FERRAMENTAS = [["pincel", "Pincel", "fa-paintbrush", "Pinta com o mouse"], ["varinha", "Varinha", "fa-wand-magic-sparkles", "Pega a mancha de cor parecida onde você clicar"], ["laco", "Laço", "fa-draw-polygon", "Contorne uma parte, arrastando ou clique a clique"], ["mao", "Mover", "fa-hand", "Arrasta a imagem (ou segure espaço)"]];

export class EditorDeArte extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-recorte", classes: ["rotr-tokens", "rotr-recorte"], window: { title: "Editar a imagem", icon: "fa-solid fa-scissors", resizable: true },
    actions: {
      modo(ev, el) { this.modo = el.dataset.modo; this.repetir = null; return this.render(); },
      ferramenta(ev, el) { this.ferramenta = el.dataset.f; this.laco = null; return this.render(); },
      sentido(ev, el) { this.tirar = el.dataset.v === "1"; return this.render(); },
      figura() { return this.figura(); },
      borda() { this.#comTolerancia((tol) => { const f = fundoDaBorda(this.cor, this.W, this.H, tol, this.alfa); for (let i = 0; i < f.length; i++) if (f[i]) this.fica[i] = 0; this.fica = suavizar(this.fica, this.W, this.H, 1); }); },
      encolher() { this.#guardar(); this.alvo = encolher(this.alvo, this.W, this.H, 1); this.#tudo(); }, crescer() { this.#guardar(); this.alvo = encolher(this.alvo, this.W, this.H, -1); this.#tudo(); },
      suavizar() { this.#guardar(); this.alvo = suavizar(this.alvo, this.W, this.H, 1); this.#tudo(); }, sobras() { this.#guardar(); this.alvo = semSobras(this.alvo, this.W, this.H); this.#tudo(); },
      recomecar() { this.#guardar(); this.alvo = new Uint8Array(this.W * this.H).fill(this.modo === "fundo" ? 255 : 0); this.#tudo(); },
      inverter() { this.#guardar(); this.alvo = this.alvo.map(v => 255 - v); this.#tudo(); },
      tudoSai() { this.#guardar(); this.sai.fill(255); this.#tudo(); }, cima() { this.#guardar(); this.#metade(); this.#tudo(); },
      desfazer() { this.voltar(); }, refazer() { this.voltar(true); }, encaixar() { this.#encaixar(); this.#pinta(); },
      mais() { this.#zoom(1.3); }, menos() { this.#zoom(1 / 1.3); },
      gravar() { return this.gravar(); }, sair() { return this.close(); }
    }
  };
  static PARTS = { main: { template: "modules/regras-casa-oficina/templates/recorte.hbs", scrollable: [".rx-lado"] } };
  ferramenta = "pincel"; tirar = true; tolerancia = 12; grossura = 40; fofo = 25; parecidas = false; ligados = true; laco = null; repetir = null; feitos = []; refeitos = []; vista = { k: 1, x: 0, y: 0 }; mudou = false;
  #solta = [];

  /** o: { url, modo, ajuste, borda, imgBorda, fator, pronto(mascara, dados) } */
  constructor(o) { super({ position: { width: Math.min(1280, window.innerWidth - 40), height: Math.min(900, window.innerHeight - 40) } }); Object.assign(this, o); }
  get alvo() { return this.modo === "fundo" ? this.fica : this.sai; }
  set alvo(v) { if (this.modo === "fundo") this.fica = v; else this.sai = v; }

  async abrir() {
    const img = await carregar(this.url), a = preparar(img, 0), r = Math.min(1, MAX / Math.max(a.w, a.h)); this.W = Math.max(1, Math.round(a.w * r)); this.H = Math.max(1, Math.round(a.h * r));
    const { W, H } = this; this.arte = tela(W, H); const g = this.arte.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, W, H); const d = g.getImageData(0, 0, W, H);
    this.cor = cores(d); this.alfa = Uint8Array.from({ length: W * H }, (_, i) => d.data[i * 4 + 3]); this.fica = new Uint8Array(W * H).fill(255); this.sai = new Uint8Array(W * H);
    const m = this.ajuste.mascara; let temSai = false; if (m?.src) try { const c = tela(W, H), x = c.getContext("2d"); x.drawImage(await carregar(foundry.utils.getRoute(m.src)), 0, 0, W, H); const v = x.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) { this.fica[i] = v[i * 4]; this.sai[i] = v[i * 4 + 1]; } temSai = !!m.sai; } catch (e) { console.warn("rotr | recorte", e); ui.notifications.warn("Não achei a edição guardada desta imagem; comecei do zero."); }
    if (this.ajuste.sai && !temSai) { if (this.#arteFeita().vazada) this.#metade(); for (const t of this.ajuste.tracos ?? []) { const p = t.pts.map(([u, v]) => [u * W, v * H]); for (let k = 0; k < p.length; k++) pintar(this.sai, W, H, p[Math.max(0, k - 1)], p[k], t.r * W, !t.menos); } }
    this.ver = tela(W, H); this.#tudo(false); return this.render({ force: true });
  }
  async _prepareContext() { const f = this.modo === "fundo"; return { fundo: f, arquivo: nomeArquivo(this.url), ferramentas: FERRAMENTAS.map(([id, nome, icone, dica]) => ({ id, nome, icone, dica, ativa: id === this.ferramenta })), pincel: this.ferramenta === "pincel", varinha: this.ferramenta === "varinha", laco: this.ferramenta === "laco", mao: this.ferramenta === "mao", tirar: this.tirar, sim: f ? "Tirar" : "Sai da borda", nao: f ? "Devolver" : "Fica dentro", tolerancia: this.tolerancia, grossura: this.grossura, fofo: this.fofo, parecidas: this.parecidas, ligados: this.ligados, ocupado: this.ocupado }; }

  _onRender(c, o) {
    super._onRender?.(c, o); const el = this.element, q = (s) => el.querySelector(s), cv = q(".rx-tela"); for (const f of this.#solta) f(); this.#solta = [];
    const em = (al, n, f, op) => { al.addEventListener(n, f, op); this.#solta.push(() => al.removeEventListener(n, f, op)); };
    for (const n of ["tolerancia", "grossura", "fofo"]) q(`[name=${n}]`)?.addEventListener("input", (ev) => { this[n] = Number(ev.target.value); const s = ev.target.parentElement.querySelector("output"); if (s) s.textContent = ev.target.value; if (n === "tolerancia" && this.repetir) { clearTimeout(this.esp); this.esp = setTimeout(() => this.#deNovo(), 60); } this.#pinta(); });
    for (const n of ["parecidas", "ligados"]) q(`[name=${n}]`)?.addEventListener("change", (ev) => { this[n] = ev.target.checked; });
    const medir = () => { const r = cv.parentElement.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (!w || !h) return; const nova = cv.width !== w || cv.height !== h; if (nova) { cv.width = w; cv.height = h; } if (nova && !this.mexeu) this.#encaixar(); this.#pinta(); }; medir(); const ver = new ResizeObserver(medir); ver.observe(cv.parentElement); this.#solta.push(() => ver.disconnect());
    // ---- mouse
    let de = null, ult = null; const ponto = (ev) => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left - this.vista.x) / this.vista.k, (ev.clientY - r.top - this.vista.y) / this.vista.k]; };
    em(cv, "contextmenu", (ev) => ev.preventDefault());
    em(cv, "wheel", (ev) => { ev.preventDefault(); const r = cv.getBoundingClientRect(); this.#zoom(ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    em(cv, "pointerdown", (ev) => {
      if (this.ocupado) return; ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch {} const p = ponto(ev);
      if (ev.button || this.espaco || this.ferramenta === "mao") { de = { px: ev.clientX, py: ev.clientY, x: this.vista.x, y: this.vista.y }; cv.style.cursor = "grabbing"; return; }
      const valor = this.#valor(ev.altKey);
      if (this.ferramenta === "pincel") { this.#guardar(); this.repetir = null; const x = Math.floor(p[0]), y = Math.floor(p[1]); let so = null; if (this.parecidas && x >= 0 && y >= 0 && x < this.W && y < this.H) { const k = (y * this.W + x) * 3, [a, b, z] = [this.cor[k], this.cor[k + 1], this.cor[k + 2]], t = this.tolerancia ** 2; so = (i) => (this.cor[i * 3] - a) ** 2 + (this.cor[i * 3 + 1] - b) ** 2 + (this.cor[i * 3 + 2] - z) ** 2 <= t; } ult = { p, valor, so }; this.#traco(p, p, ult); }
      else if (this.ferramenta === "varinha") { const x = Math.floor(p[0]), y = Math.floor(p[1]); if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; const lig = this.ligados; this.#comTolerancia((tol) => { const m = suavizar(varinha(this.cor, this.W, this.H, x, y, tol, lig), this.W, this.H, 1), o = this.alvo; for (let i = 0; i < m.length; i++) if (m[i]) o[i] = valor ? Math.max(o[i], m[i]) : Math.min(o[i], 255 - m[i]); }); }
      else if (this.ferramenta === "laco") { if (!this.laco) this.laco = { pts: [p], valor }; else if (Math.hypot(p[0] - this.laco.pts[0][0], p[1] - this.laco.pts[0][1]) * this.vista.k < 10 && this.laco.pts.length > 2) return this.#fechaLaco(); else this.laco.pts.push(p); this.laco.solta = true; this.#pinta(); }
    });
    em(cv, "pointermove", (ev) => {
      const p = ponto(ev); this.cursor = p; if (de) { this.mexeu = true; this.vista.x = de.x + ev.clientX - de.px; this.vista.y = de.y + ev.clientY - de.py; }
      else if (ult) { this.#traco(ult.p, p, ult); ult.p = p; } else if (this.laco?.solta && ev.buttons & 1) { const u = this.laco.pts.at(-1); if (Math.hypot(p[0] - u[0], p[1] - u[1]) * this.vista.k > 4) { this.laco.pts.push(p); this.laco.livre = true; } } this.#pinta();
    });
    const fim = () => { if (de) { de = null; cv.style.cursor = ""; } if (ult) { ult = null; this.#previa(); } if (this.laco) { this.laco.solta = false; if (this.laco.livre && this.laco.pts.length > 8) this.#fechaLaco(); else this.laco.livre = false; } }; em(cv, "pointerup", fim); em(cv, "pointercancel", fim); em(cv, "pointerleave", () => { this.cursor = null; this.#pinta(); }); em(cv, "dblclick", () => this.#fechaLaco());
    // ---- teclado (só com o mouse em cima da janela e fora dos campos de texto)
    em(window, "keydown", (ev) => {
      if (!el.matches(":hover") || /^(TEXTAREA|SELECT)$/.test(ev.target?.tagName) || (ev.target?.tagName === "INPUT" && ev.target.type === "text")) return; const k = ev.key.toLowerCase(); let usei = true;
      if (k === " ") { if (!this.espaco) { this.espaco = true; cv.style.cursor = "grab"; } } else if ((ev.ctrlKey || ev.metaKey) && k === "z") this.voltar(ev.shiftKey); else if ((ev.ctrlKey || ev.metaKey) && k === "y") this.voltar(true);
      else if (k === "[" || k === "]") { this.grossura = Math.max(2, Math.min(300, Math.round(this.grossura * (k === "]" ? 1.2 : 1 / 1.2)))); const i = q("[name=grossura]"); if (i) { i.value = this.grossura; i.parentElement.querySelector("output").textContent = this.grossura; } this.#pinta(); }
      else if (k === "escape") { if (this.laco) { this.laco = null; this.#pinta(); } } else if (k === "enter" && this.laco) this.#fechaLaco(); else usei = false; if (usei) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, true); em(window, "keyup", (ev) => { if (ev.key === " " && this.espaco) { this.espaco = false; cv.style.cursor = ""; } }, true);
    this.#previa(); this.#pinta();
  }
  #valor(alt) { return (this.tirar !== alt) === (this.modo !== "fundo") ; } // "tirar" fundo = 0 em fica; "sai da borda" = 255 em sai
  // ---- desfazer
  #guardar() { this.feitos.push([this.modo, this.alvo.slice()]); if (this.feitos.length > 30) this.feitos.shift(); this.refeitos = []; this.mudou = true; }
  voltar(refaz = false) { const [de, para] = refaz ? [this.refeitos, this.feitos] : [this.feitos, this.refeitos], e = de.pop(); if (!e) return; this.repetir = null; const m = this.modo; this.modo = e[0]; para.push([e[0], this.alvo]); this.alvo = e[1]; if (m !== this.modo) this.render(); this.#tudo(); }
  /** Faz com a tolerância de agora; mexer na tolerância logo depois refaz a mesma coisa. */
  #comTolerancia(f) { this.#guardar(); this.repetir = f; f(this.tolerancia); this.#tudo(); }
  #deNovo() { const e = this.feitos.at(-1); if (!this.repetir || !e || e[0] !== this.modo) return; this.alvo = e[1].slice(); this.repetir(this.tolerancia); this.#tudo(); }
  // ---- figura inteira
  async figura() {
    if (this.ocupado) return; this.ocupado = true; const b = this.element.querySelector("[data-action=figura]"), t = b?.innerHTML; if (b) { b.disabled = true; b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Procurando a figura…'; } await new Promise(r => setTimeout(r, 30));
    try {
      const so = this.laco?.pts.length > 2 ? this.#caixaDoLaco() : null, m = await acharFigura(this.arte, this.W, this.H, so); this.laco = null; if (!m) return ui.notifications.info("Não consegui separar a figura. Use o laço, a varinha ou o pincel.");
      if (so && !m.some((v, i) => v > 128 && this.fica[i] < 128)) return ui.notifications.info("Não achei mais nada aí. Devolva essa parte com o laço ou o pincel.");
      this.#guardar(); this.repetir = null; const { W, H } = this, r = Math.max(2, Math.round(Math.max(W, H) / 160)), n = semSobras(encostar(m, this.cor, W, H, r), W, H); this.fica = so && this.fica.some(v => v < 128) ? n.map((v, i) => Math.max(v, this.fica[i])) : n; this.#tudo();
    } catch (e) { console.error("rotr | recorte", e); ui.notifications.error(`Não consegui abrir o localizador de figura (${e.message}). Na primeira vez ele precisa de internet. As outras ferramentas funcionam sem ele.`); }
    finally { this.ocupado = false; if (b) { b.disabled = false; b.innerHTML = t; } }
  }
  #caixaDoLaco() { const xs = this.laco.pts.map(p => p[0]), ys = this.laco.pts.map(p => p[1]), x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys)); return { x, y, w: Math.min(this.W, Math.max(...xs)) - x, h: Math.min(this.H, Math.max(...ys)) - y }; }
  #fechaLaco() {
    const l = this.laco; this.laco = null; if (!l || l.pts.length < 3) return this.#pinta(); this.#guardar(); this.repetir = null; const { W, H } = this, c = tela(W, H), g = c.getContext("2d", { willReadFrequently: true }); g.beginPath(); l.pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.fill(); const d = g.getImageData(0, 0, W, H).data, o = this.alvo; for (let i = 0; i < o.length; i++) { const v = d[i * 4 + 3]; if (v) o[i] = l.valor ? Math.max(o[i], v) : Math.min(o[i], 255 - v); } this.#tudo();
  }
  #traco(a, b, { valor, so }) { const c = pintar(this.alvo, this.W, this.H, a, b, this.grossura / 2, valor, this.fofo / 100, so); if (c) this.#compor(c); this.#pinta(); }
  /** Do meio do token para cima. */
  #metade() { const a = this.#arteFeita(), y = Math.round(naArte(a, this.ajuste, 0.5, this.ajuste.saiDe ?? 0.55).v * this.H), d = this.H * 0.04; for (let j = 0; j < this.H; j++) this.sai.fill(Math.max(0, Math.min(255, (y + d - j) / (2 * d) * 255)), j * this.W, (j + 1) * this.W); }
  // ---- desenho
  #arteFeita() { return preparar(this.arte, 0, this.#mascara()); }
  #mascara() { const { W, H } = this, c = tela(W, H), g = c.getContext("2d"), d = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { d.data[i * 4] = this.fica[i]; d.data[i * 4 + 1] = this.sai[i]; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return c; }
  #tudo(previa = true) { this.#compor({ x: 0, y: 0, w: this.W, h: this.H }); if (previa) { this.#previa(); this.#pinta(); } }
  /** Refaz o pedaço da imagem com o recorte (e, no outro modo, o verde do que sai da borda). */
  #compor({ x, y, w, h }) { const d = this.arte.getContext("2d").getImageData(x, y, w, h), o = d.data, sai = this.modo === "sai"; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, m = (y + j) * this.W + x + i; o[k + 3] = o[k + 3] * this.fica[m] / 255; if (sai) { const s = this.sai[m] / 255 * 0.45; o[k] += (30 - o[k]) * s; o[k + 1] += (225 - o[k + 1]) * s; o[k + 2] += (190 - o[k + 2]) * s; } } this.ver.getContext("2d").putImageData(d, x, y); }
  #encaixar() { const c = this.element.querySelector(".rx-tela"), k = Math.min(c.width / this.W, c.height / this.H) * 0.94; this.vista = { k, x: (c.width - this.W * k) / 2, y: (c.height - this.H * k) / 2 }; this.mexeu = false; }
  #zoom(f, x, y) { const c = this.element.querySelector(".rx-tela"), v = this.vista; x ??= c.width / 2; y ??= c.height / 2; const k = Math.min(24, Math.max(0.05, v.k * f)), r = k / v.k; this.vista = { k, x: x - (x - v.x) * r, y: y - (y - v.y) * r }; this.mexeu = true; this.#pinta(); }
  #quadro = 0;
  #pinta() { if (this.#quadro) return; this.#quadro = requestAnimationFrame(() => { this.#quadro = 0; this.#agora(); }); }
  #agora() {
    const c = this.element?.querySelector(".rx-tela"); if (!c || !this.ver) return; const g = c.getContext("2d"), { k, x, y } = this.vista, { W, H } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); if (!this.xadrez) { const t = tela(20, 20), z = t.getContext("2d"); z.fillStyle = "#8d8d93"; z.fillRect(0, 0, 20, 20); z.fillStyle = "#b9b9bf"; z.fillRect(0, 0, 10, 10); z.fillRect(10, 10, 10, 10); this.xadrez = g.createPattern(t, "repeat"); }
    g.fillStyle = this.xadrez; g.fillRect(x, y, W * k, H * k); g.imageSmoothingEnabled = k < 3; g.imageSmoothingQuality = "high"; if (this.modo === "fundo" && !this.tirar) { g.globalAlpha = 0.5; g.drawImage(this.arte, x, y, W * k, H * k); g.globalAlpha = 1; } g.drawImage(this.ver, x, y, W * k, H * k); g.strokeStyle = "#0009"; g.lineWidth = 1; g.strokeRect(x, y, W * k, H * k);
    if (this.modo === "sai" && this.feita) { const p = naArte(this.feita, this.ajuste, 0.5, 0.5), q = this.feita.w / this.W, cx = x + p.u * W * k, cy = y + p.v * H * k, r = 0.5 / p.w * W * k; for (const [cor, l] of [["#000a", 5], ["#f0c96a", 2.5]]) for (const f of [1, (this.borda?.corte ?? 90) / 100]) { g.beginPath(); g.arc(cx, cy, r * f, 0, Math.PI * 2); g.strokeStyle = cor; g.lineWidth = f === 1 ? l : l / 2; g.stroke(); } void q; }
    if (this.laco) { g.beginPath(); for (const [i, p] of [...this.laco.pts, ...(this.cursor && !this.laco.livre ? [this.cursor] : [])].entries()) g[i ? "lineTo" : "moveTo"](x + p[0] * k, y + p[1] * k); g.setLineDash([6, 4]); g.strokeStyle = "#000"; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); const [a, b] = this.laco.pts[0]; g.beginPath(); g.arc(x + a * k, y + b * k, 5, 0, Math.PI * 2); g.fillStyle = "#f0c96a"; g.fill(); g.strokeStyle = "#000"; g.stroke(); }
    if (this.cursor && this.ferramenta === "pincel" && !this.espaco) for (const [cor, l] of [["#000", 3], ["#fff", 1.2]]) { g.beginPath(); g.arc(x + this.cursor[0] * k, y + this.cursor[1] * k, this.grossura / 2 * k, 0, Math.PI * 2); g.strokeStyle = cor; g.lineWidth = l; g.stroke(); }
  }
  /** O token pronto, pequeno, ao lado. */
  #previa() { clearTimeout(this.espP); this.espP = setTimeout(() => { const c = this.element?.querySelector(".rx-previa"); if (!c) return; this.feita = this.#arteFeita(); const aj = { ...this.ajuste, tracos: [], sai: this.ajuste.sai || this.sai.some(v => v > 60) }, f = aj.sai ? this.fator : 1; c.width = c.height = Math.round(300 * f); desenhar(c, this.feita, this.borda, this.imgBorda, aj, { fator: f, previa: true }); this.#pinta(); }, 40); }

  async gravar() {
    if (this.ocupado) return; this.ocupado = true;
    try {
      const pasta = `${pastaDe(this.url)}/recortes`.replace(/^\//, ""), nome = `${semExtensao(nomeArquivo(this.url))}-${nomeArquivo(this.url).split(".").pop().toLowerCase()}.png`, blob = await new Promise(r => this.#mascara().toBlob(r, "image/png"));
      await FP().createDirectory("data", pasta, {}).catch(() => {}); const r = await FP().upload("data", pasta, new File([blob], nome, { type: "image/png" }), {}, { notify: false }); if (!r?.path) throw new Error("o Foundry não gravou");
      const fundo = this.fica.some(v => v < 250), sai = this.sai.some(v => v > 5); this.mudou = false; await this.pronto(fundo || sai ? { src: `${r.path.split("?")[0]}?v=${Date.now()}`, fundo, sai } : null); this.ocupado = false; return this.close();
    } catch (e) { console.error("rotr | recorte", e); ui.notifications.error(`Não consegui guardar a edição: ${e.message}`); } finally { this.ocupado = false; }
  }
  async close(o) { if (this.mudou && !o?.forcar) { const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Sair sem guardar?" }, content: "<p>As mudanças nesta imagem ainda não foram guardadas.</p>", yes: { label: "Sair sem guardar" }, no: { label: "Continuar editando" }, rejectClose: false }); if (!ok) return this; } this.mudou = false; return super.close(o); }
  _onClose(o) { super._onClose(o); for (const f of this.#solta) f(); this.#solta = []; this.feitos = this.refeitos = []; this.cor = null; }
}
