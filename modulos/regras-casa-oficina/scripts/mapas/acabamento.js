// Acabamento do recorte: tirar o chão que sobrou, retocar, borda, sombra; depois guardar no estoque ou só usar.
import { tirarChao, apagarCor, pincelar, transparencia, caixaCheia, CATEGORIAS } from "./estoque-regras.js";
import { guardarNoEstoque, emBlob } from "./estoque.js";
import { novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;
const VW = 640, VH = 460, MAXIMO = 2048;
let aberto = null; export const acabamentoAberto = () => !!aberto?.rendered;

class Acabamento extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-acabamento", classes: ["rotr-acabamento"], position: { width: 940, height: "auto" }, window: { title: "Acabamento do recorte", icon: "fa-solid fa-scissors", resizable: false },
    actions: {
      ferramenta(ev, el) { this.op.ferr = el.dataset.f; for (const b of this.element.querySelectorAll("[data-f]")) b.classList.toggle("ativo", b === el); this.pintar(); },
      chao() { this.repetivel((m) => tirarChao(this.img, m, this.op.tol)); }, desfazer() { this.desfazer(); }, inteiro() { this.guardarPasso(); this.m = this.inicial.slice(); this.ultimo = null; this.refazer(); },
      guardar() { return this.guardar(); }, usar() { return this.usar(); }
    }
  };
  static PARTS = { main: { template: "modules/regras-casa-oficina/templates/acabamento.hbs" } };
  op = { ferr: "cor", tol: 26, pincel: 14, suave: 1, encolher: 0.5, sombra: false, fantasma: true };
  passos = []; ultimo = null; escala = 1; vista = null;

  /** dados: { canvas, contorno?: [[x,y]…] em px do canvas, porQuadrado: px por quadrado, nome, cat, troca, limpo, usar(pedaco) } */
  constructor(dados, o) {
    super(o); this.d = dados; const c = dados.canvas, k = Math.min(1, MAXIMO / Math.max(c.width, c.height));
    this.cv = novoCanvas(c.width * k, c.height * k); const g = this.cv.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, this.cv.width, this.cv.height);
    this.W = this.cv.width; this.H = this.cv.height; this.ppq = dados.porQuadrado * k; this.img = g.getImageData(0, 0, this.W, this.H);
    const m = new Uint8Array(this.W * this.H).fill(1);
    if (dados.contorno) { const p = novoCanvas(this.W, this.H), q = p.getContext("2d"); q.beginPath(); dados.contorno.forEach(([x, y], i) => q[i ? "lineTo" : "moveTo"](x * k, y * k)); q.closePath(); q.fill(); const a = q.getImageData(0, 0, this.W, this.H).data; for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3] > 127 ? 1 : 0; }
    for (let i = 0; i < m.length; i++) if (this.img.data[i * 4 + 3] < 8) m[i] = 0;
    this.m = m; this.inicial = m.slice(); if (dados.limpo) Object.assign(this.op, { suave: 0, encolher: 0 });
  }
  async _prepareContext() { return { op: this.op, nome: this.d.nome ?? "", cat: this.d.cat ?? "", cats: CATEGORIAS, VW, VH, usar: !!this.d.usar, troca: !!this.d.troca }; }
  async _onFirstRender(c, o) { await super._onFirstRender?.(c, o); window.addEventListener("keydown", this.#tecla, { capture: true }); }
  _onClose(o) { super._onClose(o); window.removeEventListener("keydown", this.#tecla, { capture: true }); }
  #tecla = (ev) => { if (!(ev.ctrlKey || ev.metaKey) || !/^z$/i.test(ev.key) || ev.target?.closest?.("input:not([type=range]):not([type=checkbox])")) return; ev.preventDefault(); ev.stopImmediatePropagation(); this.desfazer(); };
  async _onRender(c, o) {
    await super._onRender?.(c, o); const el = this.element, q = (n) => el.querySelector(`[name=${n}]`), t = this.tela = el.querySelector("canvas");
    for (const n of ["suave", "encolher"]) q(n).addEventListener("input", (ev) => { this.op[n] = Number(ev.target.value); this.refazer(); });
    q("tol").addEventListener("input", (ev) => { this.op.tol = Number(ev.target.value); }); q("tol").addEventListener("change", () => { if (this.ultimo) { this.m = this.ultimo.fn(this.ultimo.antes); this.refazer(); } });
    q("pincel").addEventListener("input", (ev) => { this.op.pincel = Number(ev.target.value); this.pintar(); });
    for (const n of ["sombra", "fantasma"]) q(n).addEventListener("change", (ev) => { this.op[n] = ev.target.checked; this.refazer(); });
    q("quadrados").addEventListener("change", (ev) => { const v = Number(ev.target.value), b = this.caixa; if (v > 0 && b) this.escala = v / (b.w / this.ppq); this.medidas(); });
    t.addEventListener("wheel", (ev) => { ev.preventDefault(); const [x, y] = this.#em(ev), v = this.vista, z = Math.min(16, Math.max(v.min, v.z * (ev.deltaY < 0 ? 1.2 : 1 / 1.2))); v.x += x * (v.z - z); v.y += y * (v.z - z); v.z = z; this.pintar(); }, { passive: false });
    t.addEventListener("contextmenu", (ev) => ev.preventDefault());
    t.addEventListener("pointerdown", (ev) => {
      t.setPointerCapture(ev.pointerId); if (ev.button !== 0) { this.pan = [ev.clientX, ev.clientY]; return; }
      const p = this.#em(ev); if (this.op.ferr === "cor") return this.repetivel((m) => apagarCor(this.img, m, ...p, this.op.tol));
      this.guardarPasso(); this.ultimo = null; this.traco = p; this.#risca(p);
    });
    t.addEventListener("pointermove", (ev) => { this.cursor = this.#em(ev); if (this.pan) { this.vista.x += ev.clientX - this.pan[0]; this.vista.y += ev.clientY - this.pan[1]; this.pan = [ev.clientX, ev.clientY]; return this.pintar(); } if (this.traco) this.#risca(this.cursor); else this.pintar(); });
    const solta = () => { this.pan = null; this.traco = null; }; t.addEventListener("pointerup", solta); t.addEventListener("pointercancel", solta); t.addEventListener("pointerleave", () => { this.cursor = null; this.pintar(); });
    if (!this.vista) { const z = Math.min((VW - 30) / this.W, (VH - 30) / this.H, 8); this.vista = { z, min: z / 2, x: (VW - this.W * z) / 2, y: (VH - this.H * z) / 2 }; }
    this.refazer();
  }
  #em(ev) { const r = this.tela.getBoundingClientRect(), v = this.vista; return [((ev.clientX - r.left) * VW / r.width - v.x) / v.z, ((ev.clientY - r.top) * VH / r.height - v.y) / v.z]; }
  #risca(p) { const v = this.op.ferr === "devolver" ? 1 : 0; pincelar(this.m, this.W, this.H, this.traco, p, this.op.pincel / this.vista.z, v); this.traco = p; if (v) for (let i = 0; i < this.m.length; i++) if (this.img.data[i * 4 + 3] < 8) this.m[i] = 0; if (this.quadro) return; this.quadro = requestAnimationFrame(() => { this.quadro = null; this.refazer(); }); }
  guardarPasso() { this.passos.push(this.m.slice()); if (this.passos.length > 25) this.passos.shift(); }
  desfazer() { if (!this.passos.length) return; this.m = this.passos.pop(); this.ultimo = null; this.refazer(); }
  /** Mudança que se refaz quando a tolerância muda. */
  repetivel(fn) { this.guardarPasso(); const antes = this.m; this.m = fn(antes); this.ultimo = { antes, fn }; if (this.m === antes) { this.passos.pop(); this.ultimo = null; } this.refazer(); }

  /** Refaz a imagem final (sem sombra) e as medidas. */
  refazer() {
    const { W, H } = this, menor = Math.min(W, H), a = transparencia(this.m, W, H, this.op.encolher * menor / 100, this.op.suave * menor / 100), o = this.img.data, id = new ImageData(new Uint8ClampedArray(o), W, H);
    for (let i = 0; i < a.length; i++) { id.data[i * 4 + 3] = o[i * 4 + 3] * a[i] / 255; a[i] = id.data[i * 4 + 3]; }
    this.fim ??= novoCanvas(W, H); this.fim.getContext("2d").putImageData(id, 0, 0); this.caixa = caixaCheia(a, W, H); this.medidas(); this.pintar();
  }
  medidas() {
    const b = this.caixa, q = this.element?.querySelector("[name=quadrados]"); if (!q) return; const n = (v) => Math.round(v * this.escala / this.ppq * 100) / 100;
    if (b && document.activeElement !== q || b && Number(q.value) <= 0) q.value = n(b.w); this.element.querySelector("[data-alto]").textContent = b ? n(b.h).toLocaleString("pt-BR") : "0"; for (const x of this.element.querySelectorAll("[data-action=guardar],[data-action=usar]")) x.disabled = !b;
  }
  pintar() {
    const g = this.tela?.getContext("2d"), v = this.vista; if (!g || !v || !this.fim) return; g.setTransform(1, 0, 0, 1, 0, 0);
    for (let y = 0; y < VH; y += 16) for (let x = 0; x < VW; x += 16) { g.fillStyle = (x + y) / 16 % 2 ? "#5b6170" : "#474c59"; g.fillRect(x, y, 16, 16); }
    g.setTransform(v.z, 0, 0, v.z, v.x, v.y); g.imageSmoothingEnabled = v.z < 4;
    if (this.op.fantasma) { g.globalAlpha = 0.22; g.drawImage(this.cv, 0, 0); g.globalAlpha = 1; }
    if (this.op.sombra) { g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = this.#raio() * v.z; g.drawImage(this.fim, 0, 0); g.restore(); } g.drawImage(this.fim, 0, 0);
    if (this.op.fantasma) { g.lineWidth = 1 / v.z; g.strokeStyle = "#ffffff66"; g.strokeRect(0, 0, this.W, this.H); }
    if (this.cursor && this.op.ferr !== "cor") { g.beginPath(); g.arc(...this.cursor, this.op.pincel / v.z, 0, 7); g.lineWidth = 2 / v.z; g.strokeStyle = this.op.ferr === "devolver" ? "#35d0ba" : "#ff6b5e"; g.stroke(); }
  }
  #raio() { const b = this.caixa; return b ? Math.max(3, Math.min(b.w, b.h) * 0.07) : 0; }
  /** O pedaço pronto: aparado, com sombra se pedida. qw/qh em quadrados. */
  pronto() {
    const b = this.caixa; if (!b) throw new Error("não sobrou nada no recorte."); const s = this.op.sombra ? Math.ceil(this.#raio() * 1.6) : 0, c = novoCanvas(b.w + 2 * s, b.h + 2 * s), g = c.getContext("2d"), por = (x, y) => g.drawImage(this.fim, b.x, b.y, b.w, b.h, x, y, b.w, b.h);
    if (s) { g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = this.#raio(); por(s, s); g.restore(); } por(s, s); const n = (v) => Math.round(v * this.escala / this.ppq * 1000) / 1000;
    return { canvas: c, qw: n(c.width), qh: n(c.height) };
  }
  #campos() { const f = (n) => this.element.querySelector(`[name=${n}]`).value.trim(); return { nome: f("nome") || "Recorte", cat: f("cat") || "Outros" }; }
  usar() { try { const p = this.pronto(), { nome } = this.#campos(); this.d.usar({ ...p, nome }); return this.close(); } catch (e) { ui.notifications.error(`Não deu certo: ${e.message}`); } }
  async guardar() {
    if (this.gravando) return; this.gravando = true; this.element.classList.add("ocupado");
    try { const p = this.pronto(), c = this.#campos(), i = await guardarNoEstoque(await emBlob(p.canvas), { ...c, qw: p.qw, qh: p.qh, ...(this.d.extras ?? {}) }, this.d.troca); ui.notifications.info(`"${i.nome}" está no estoque.`); await this.close(); this.d.guardou?.(i, p); }
    catch (e) { console.error("rotr | estoque", e); ui.notifications.error(`Não consegui guardar: ${e.message}`); } finally { this.gravando = false; this.element?.classList.remove("ocupado"); }
  }
}
export async function abrirAcabamento(dados) { await aberto?.close(); aberto = new Acabamento(dados); await aberto.render({ force: true }); return aberto; }
