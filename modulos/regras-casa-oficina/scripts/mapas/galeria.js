// Galeria do estoque de remendos: buscar, pôr na cena (clique ou arrastando), renomear, retocar, trazer imagens.
import { CATEGORIAS, filtrar, tamanhoNaGrade, nomeDoArquivo } from "./estoque-regras.js";
import { listar, endereco, mudarItem, guardarNoEstoque, aceita, abrirImagem } from "./estoque.js";
import { extrasDe } from "./pecas-regras.js";
import { camposDeLuz, lerLuz } from "./pecas.js";
import { abrirAcabamento } from "./acabamento.js";
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api, esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
export const TIPO = "rotrRemendo"; let aberta = null, ligar = null;

class Galeria extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-galeria-remendos", classes: ["rotr-galeria-remendos"], position: { width: 560, height: 560 }, window: { title: "Estoque de remendos", icon: "fa-solid fa-box-archive", resizable: true },
    actions: {
      usar(ev, el) { return this.tentar(() => ligar.carimbar(this.item(el))); }, trazer() { this.element.querySelector("[type=file]").click(); }, editar(ev, el) { return this.tentar(() => this.editar(this.item(el))); },
      retocar(ev, el) { return this.tentar(async () => { const i = this.item(el), c = await abrirImagem(endereco(i), 2048), t = tamanhoNaGrade(i, 1, c.width, c.height); await abrirAcabamento({ canvas: c, porQuadrado: c.width / t.w, nome: i.nome, cat: i.cat, troca: i.arquivo, extras: extrasDe(i), limpo: true }); }); },
      tirar(ev, el) { return this.tentar(async () => { const i = this.item(el), ok = await DialogV2.confirm({ window: { title: "Tirar do estoque" }, content: `<p>Tirar <b>${esc(i.nome)}</b> do estoque? Onde ele já foi usado, continua aparecendo.</p>` }); if (ok) await mudarItem(i.arquivo, { fora: true }); }); }
    }
  };
  static PARTS = { main: { template: "modules/regras-casa-oficina/templates/estoque.hbs", scrollable: [".re-grade"] } };
  busca = ""; cat = ""; itens = [];
  item(el) { const a = el.closest("[data-arquivo]").dataset.arquivo; return this.itens.find(i => i.arquivo === a); }
  async tentar(fn) { try { return await fn(); } catch (e) { console.error("rotr | estoque", e); ui.notifications.error(`Não deu certo: ${e.message}`); } }
  async _prepareContext() {
    let erro = null; try { this.itens = await listar(); } catch (e) { erro = e.message; } const cats = [...new Set([...CATEGORIAS, ...this.itens.map(i => i.cat)])].filter(c => this.itens.some(i => i.cat === c));
    const n = (v) => (Math.round(v * 10) / 10).toLocaleString("pt-BR"); if (this.cat && !cats.includes(this.cat)) this.cat = "";
    return { erro, vazio: !this.itens.length, busca: this.busca, so: this.cat, cats: cats.map(c => ({ nome: c, n: this.itens.filter(i => i.cat === c).length, sel: c === this.cat })), total: this.itens.length, itens: this.itens.map(i => ({ ...i, src: endereco(i), tam: i.qw ? `${n(i.qw)} × ${n(i.qh)}` : "" })) };
  }
  filtrar() { const v = new Set(filtrar(this.itens, this.busca, this.cat).map(i => i.arquivo)); for (const f of this.element.querySelectorAll("figure")) f.hidden = !v.has(f.dataset.arquivo); const s = this.element.querySelector(".re-nada"); if (s) s.hidden = v.size > 0; }
  async _onRender(c, o) {
    await super._onRender?.(c, o); const el = this.element;
    el.querySelector("[name=busca]").addEventListener("input", (ev) => { this.busca = ev.target.value; this.filtrar(); }); el.querySelector("[name=cat]").addEventListener("change", (ev) => { this.cat = ev.target.value; this.filtrar(); });
    el.querySelector("[type=file]").addEventListener("change", (ev) => this.trazer([...ev.target.files]));
    for (const f of el.querySelectorAll("figure")) f.addEventListener("dragstart", (ev) => ev.dataTransfer.setData("text/plain", JSON.stringify({ type: TIPO, arquivo: f.dataset.arquivo })));
    const r = el.querySelector(".re"); r.addEventListener("dragover", (ev) => { if (ev.dataTransfer.types.includes("Files")) ev.preventDefault(); }); r.addEventListener("drop", (ev) => { const l = [...ev.dataTransfer.files]; if (!l.length) return; ev.preventDefault(); this.trazer(l); });
    this.filtrar();
  }
  async trazer(fs) {
    const l = fs.filter(aceita); if (!l.length) return ui.notifications.warn("Escolha imagens: PNG, WebP, JPG, AVIF, GIF ou SVG.");
    await this.tentar(async () => { for (const f of l) await guardarNoEstoque(f, { nome: nomeDoArquivo(f.name), cat: this.cat || "Outros" }); ui.notifications.info(`${l.length} no estoque. O tamanho em quadrados se ajusta no lápis.`); });
  }
  async editar(i) {
    const c = i.qw ? null : await abrirImagem(endereco(i), 512), t = i.qw ? { w: i.qw, h: i.qh } : tamanhoNaGrade(i, 1, c.width, c.height);
    const r = await DialogV2.prompt({ window: { title: i.nome }, rejectClose: false, content: `<div class="form-group"><label>Nome</label><input name="nome" value="${esc(i.nome)}" autofocus></div><div class="form-group"><label>Categoria</label><input name="cat" list="re-cats" value="${esc(i.cat)}"><datalist id="re-cats">${CATEGORIAS.map(x => `<option value="${x}">`).join("")}</datalist></div><div class="form-group"><label>Largura em quadrados</label><input type="number" name="q" min="0.05" step="any" value="${Math.round(t.w * 100) / 100}"></div>${camposDeLuz(i)}`,
      ok: { label: "Gravar", callback: (ev, b) => { const f = b.form.elements; return { nome: f.nome.value.trim() || i.nome, cat: f.cat.value.trim() || "Outros", q: Number(f.q.value), ...lerLuz(f) }; } } });
    if (!r) return; const w = r.q > 0 ? r.q : t.w; await mudarItem(i.arquivo, { nome: r.nome, cat: r.cat, luz: r.luz, teto: r.teto, qw: w, qh: Math.round(w * t.h / t.w * 1000) / 1000 });
  }
}
export function abrirEstoque() { if (!game.user.isGM) return; if (aberta?.rendered) { aberta.bringToFront(); return aberta; } aberta = new Galeria(); aberta.render({ force: true }); return aberta; }
/** ligação: { carimbar(item), soltar(item, ponto) } */
export function registrarEstoque(l) {
  ligar = l; Hooks.on("rotrEstoque", () => { if (aberta?.rendered) aberta.render(); });
  Hooks.on("dropCanvasData", (cv, d) => { if (d?.type !== TIPO) return; if (!game.user.isGM) return false; listar().then(t => { const i = t.find(x => x.arquivo === d.arquivo); if (!i) throw new Error("esse remendo não está mais no estoque."); return ligar.soltar(i, [d.x, d.y]); }).catch(e => ui.notifications.error(`Não deu certo: ${e.message}`)); return false; });
}
