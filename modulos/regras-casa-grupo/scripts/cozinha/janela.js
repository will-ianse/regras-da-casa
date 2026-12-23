// Cozinha do acampamento: Corpos (destrinchar), Panela (cozinhar) e Caderno (receitas descobertas).
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { CLASSES, METODOS, cdDoPrato, servem, nomeDoPrato, chaveDe, efeitoDe, nomePt } from "./regras.js";
import { corpos, ingredientes, cozinheiros, pericias, destrinchar, cozinhar, caderno, temUtensilios, podeJogador, estoque, mudarReceita } from "./mesa.js";
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;

class Cozinha extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-cozinha", classes: ["rotr-cozinha"], position: { width: 760, height: 640 }, window: { title: "Cozinha do acampamento", icon: "fa-solid fa-utensils", resizable: true },
    actions: {
      aba(ev, el) { this.aba = el.dataset.aba; return this.render(); },
      cortar(ev, el) { return this.fazer(() => destrinchar(el.dataset.uuid, this.quem, this.pericia("corte"), this.relogio)); },
      async liberar(ev, el) { const t = await fromUuid(el.dataset.uuid); await t?.setFlag(MODULO, "cozinhaLiberado", true); return this.render(); },
      por(ev, el) { const i = ingredientes().find(x => x.id === el.dataset.id), n = this.panela.find(x => x.id === i?.id); if (!i || i.podre) return; if (n) n.qtd = Math.min(i.qtd, n.qtd + 1); else if (this.panela.length < 3) this.panela.push({ id: i.id, qtd: Math.min(i.qtd, Math.max(1, cozinheiros().length || 1)) }); else ui.notifications.info("Três ingredientes é o que cabe na panela."); this.nome = null; return this.render(); },
      menos(ev, el) { const n = this.panela.find(x => x.id === el.dataset.id); if (n && --n.qtd <= 0) this.panela = this.panela.filter(x => x !== n); this.nome = null; return this.render(); },
      metodo(ev, el) { this.metodo = el.dataset.id; this.nome = null; return this.render(); },
      cozinhar() { return this.fazer(async () => { const foi = await cozinhar({ lista: this.panela, metodo: this.metodo, ator: this.quem, pericia: this.pericia("panela"), nome: this.nome || this.sugestao(), servir: this.servir, relogio: this.relogio }); if (foi) { this.panela = []; this.nome = null; } }); },
      async anotar(ev, el) { const r = caderno()[el.dataset.id], e = foundry.utils.escapeHTML, v = await DialogV2.prompt({ window: { title: r.nome }, rejectClose: false, content: `<div class="form-group"><label>Nome</label><input type="text" name="nome" value="${e(r.nome)}"></div><div class="form-group stacked"><label>Anotação</label><textarea name="nota" rows="4">${e(r.nota ?? "")}</textarea></div>`, ok: { label: "Guardar", callback: (e2, b) => ({ nome: b.form.elements.nome.value.trim() || r.nome, nota: b.form.elements.nota.value.trim() }) } }); if (v) return mudarReceita(el.dataset.id, v); },
      async rasgar(ev, el) { if (await DialogV2.confirm({ window: { title: "Rasgar a página" }, content: `<p>Tirar <b>${foundry.utils.escapeHTML(caderno()[el.dataset.id].nome)}</b> do caderno?</p>` })) return mudarReceita(el.dataset.id, null); }
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-grupo/templates/cozinha.hbs`, scrollable: [".cz-corpo"] } };
  aba = null; atorId = null; per = {}; panela = []; metodo = "brasa"; nome = null; servir = true; relogio = false; ocupado = false;

  get quem() { const l = cozinheiros(); return l.find(a => a.id === this.atorId) ?? l.find(a => a.id === game.user.character?.id) ?? l[0] ?? null; }
  pericia(para) { const l = pericias(this.quem, para); return (l.find(x => x.id === this.per[para]) ?? l[0])?.id; }
  async fazer(fn) { if (this.ocupado || !this.quem) return; this.ocupado = true; try { await fn(); } catch (e) { console.error("rotr | cozinha", e); ui.notifications.error(e.message); } finally { this.ocupado = false; this.render(); } }
  naPanela() { const l = ingredientes(); this.panela = this.panela.filter(x => l.some(i => i.id === x.id && !i.podre)); return this.panela.map(x => { const i = l.find(y => y.id === x.id); return { ...i, usar: x.qtd = Math.min(x.qtd, i.qtd) }; }); }
  sugestao() { const p = this.naPanela(); if (!p.length) return ""; const r = caderno()[chaveDe(p[0].criatura, this.metodo)]; return r?.nome ?? nomeDoPrato(p[0].criatura, this.metodo) + (p.length > 1 ? ` com ${p.slice(1).map(i => nomePt(i.criatura).nome).join(" e ")}` : ""); }

  async _prepareContext() {
    const cs = corpos(), ings = ingredientes(), gm = game.user.isGM, a = this.quem; this.aba ??= ings.some(i => !i.podre) && !cs.some(c => !c.nao && !c.feito) ? "panela" : "corpos";
    const p = this.naPanela(), rec = caderno(), conhecida = p.length ? rec[chaveDe(p[0].criatura, this.metodo)]?.dominio ?? 0 : 0, conta = p.length ? cdDoPrato(p, this.metodo, { utensilios: temUtensilios(a), conhecida }) : null, tot = p.reduce((s, i) => s + i.usar, 0), para = this.aba === "corpos" ? "corte" : "panela", escolhida = this.pericia(para);
    return {
      gm, pode: podeJogador() && !!a, semGrupo: !estoque(), aba: this.aba, abas: [["corpos", "fa-bone", "Corpos", cs.filter(c => !c.nao && !c.feito).length], ["panela", "fa-fire-burner", "Panela", ings.length], ["caderno", "fa-book-open", "Caderno", Object.keys(rec).length]].map(([id, icone, nome, n]) => ({ id, icone, nome, n, ativa: id === this.aba })),
      quem: cozinheiros().map(x => ({ id: x.id, nome: x.name, sel: x.id === a?.id })), pericias: a ? pericias(a, para).map(x => ({ ...x, sel: x.id === escolhida, mod: `${x.mod >= 0 ? "+" : ""}${x.mod}` })) : [], relogio: this.relogio, servir: this.servir,
      corpos: cs.map(c => ({ ...c, classeNome: CLASSES[c.classe]?.nome, faz: c.classe ? efeitoDe(c.classe, c.b.nivel, c.elemento).texto.join("; ") : "", preparo: CLASSES[c.classe]?.preparo, livre: !c.nao && !c.feito && !c.trava })),
      ingredientes: ings.map(i => ({ ...i, usando: p.find(x => x.id === i.id)?.usar ?? 0 })), panela: p.map((i, n) => ({ ...i, principal: !n })), metodos: Object.entries(METODOS).map(([id, m]) => ({ id, ...m, ativo: id === this.metodo })), dica: METODOS[this.metodo].dica,
      conta: conta && { cd: conta.cd, partes: conta.partes.map(([n, v], k) => k ? `${v > 0 ? "+" : ""}${v} ${n}` : `${v} (${n})`).join(", "), servem: servem(tot, this.metodo), principal: efeitoDe(p[0].classe, p[0].nivel, p[0].elemento).texto.join("; ") + (this.metodo === "brasa" ? "; PV temporários iguais ao nível" : ""), extras: p.slice(1).map(i => efeitoDe(i.classe, i.nivel, i.elemento).texto.join("; ")).join("; ") }, nome: this.nome ?? this.sugestao(),
      receitas: Object.entries(rec).map(([id, r]) => ({ id, ...r, img: CLASSES[r.classe]?.prato, metodoNome: METODOS[r.metodo]?.nome, dominada: r.dominio > 1, preparo: CLASSES[r.classe]?.preparo, sabor: CLASSES[r.classe]?.sabor, conta: METODOS[r.metodo]?.conta, faz: efeitoDe(r.classe, r.nivel, r.elemento).texto.join("; ") })).sort((x, y) => x.nome.localeCompare(y.nome))
    };
  }
  async _onRender(c, o) {
    await super._onRender?.(c, o); const m = (n, fn) => this.element.querySelector(`[name=${n}]`)?.addEventListener("change", (ev) => { fn(ev.target); });
    m("quem", (t) => { this.atorId = t.value; this.per = {}; this.render(); }); m("pericia", (t) => { this.per[this.aba === "corpos" ? "corte" : "panela"] = t.value; }); m("nome", (t) => { this.nome = t.value.trim() || null; }); m("servir", (t) => { this.servir = t.checked; }); m("relogio", (t) => { this.relogio = t.checked; });
  }
  _onClose(o) { super._onClose(o); janela = null; }
}
let janela = null;
export function abrirCozinha(aba = null) { if (janela?.rendered) return aba ? (janela.aba = aba, janela.render()) : janela.close(); janela = new Cozinha(); janela.aba = aba; janela.render({ force: true }); return janela; }
export const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && !janela.ocupado) janela.render(); }, 150);
