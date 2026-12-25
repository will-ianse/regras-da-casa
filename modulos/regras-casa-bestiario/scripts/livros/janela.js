// =============================================================================
// Livros — a janela do livro aberto: capa e capítulos à esquerda, página à direita
// (Leitura = as histórias; Criaturas ou Receitas = o que se aprende)
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirBestiario } from "../bestiario/janela.js";
import { lerLivro, TIPOS, cozinha } from "./dados.js";
import { relato, RELATOS } from "../bestiario/estimativas.js";
import { TALENTOS, tentouHoje, chaveEstudo, secaoVazia, nomeNoCenario } from "./regras.js";
import { textoDe, autorDe, htmlDaSecao, cenario } from "./lore.js";
import { podeLer, personagens, estadoCriaturas, capituloLido, ler, estudarCriaturas, estudarReceitas, copiarReceitas, faltaAprender, talentoQueFalta, nomePericia, hoje } from "./estudo.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const abertos = new Map();
const ESTADO = { nada: "Ainda não leram", alto: "Sabem por alto", certo: "Sabem com certeza" };
const sinal = (n) => (n >= 0 ? `+${n}` : String(n));

export class JanelaLivro extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(item) {
    super({ id: `rotr-tomo-${item.uuid.replace(/\W/g, "-")}`, window: { title: item.name } });
    this.uuid = item.uuid; this.item = item; const l = lerLivro(item);
    this.cap = secaoVazia(textoDe(l)) ? l.caps[0]?.id ?? "" : "_pre"; this.folha = "leitura";
    const meus = this.gente(); this.quem = (meus.find(a => a === item.actor) ?? meus.find(a => a === game.user.character) ?? meus[0])?.id ?? "";
  }
  /** Quem pode estudar: os personagens de quem olha e o dono do exemplar. */
  gente() { const l = personagens(), d = this.item.actor; return d?.type === "character" && d.isOwner && !l.includes(d) ? [d, ...l] : l; }
  static DEFAULT_OPTIONS = {
    classes: ["rotr-cartao", "rotr-tomo"], window: { icon: "fa-solid fa-book-open", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 900), height: Math.min(window.innerHeight - 80, 680) },
    actions: { cap: JanelaLivro.#cap, folha: JanelaLivro.#folha, ler: JanelaLivro.#ler, estudar: JanelaLivro.#estudar, receitas: JanelaLivro.#receitas, copiar: JanelaLivro.#copiar, ver: JanelaLivro.#ver, editar: JanelaLivro.#editar }
  };
  static PARTS = { main: { template: `modules/regras-casa-bestiario/templates/livro.hbs`, scrollable: [".tm-pagina", ".tm-lado"] } };

  async _prepareContext() {
    this.item = await fromUuid(this.uuid) ?? this.item;
    const l = lerLivro(this.item), cen = cenario(), ator = game.actors.get(this.quem), meus = this.gente(), pode = podeLer(this.item), bestas = l.tipo === "bestiario", panela = l.tipo === "culinaria", tem = (i) => !!i.c && !!cozinha()?.tem(i.c);
    const pre = textoDe(l), noPre = this.cap === "_pre" && !secaoVazia(pre), c = noPre ? null : l.caps.find(x => x.id === this.cap) ?? l.caps[0];
    const resumo = (x) => {
      if (!x.itens.length) return ""; if (panela) return `${x.itens.filter(tem).length}/${x.itens.length}`; if (!bestas) return `${ator ? x.itens.length - faltaAprender(x, ator).length : 0}/${x.itens.length}`;
      return `${estadoCriaturas(x).filter(i => i.estado === "certo").length}/${x.itens.length}`;
    };
    const sec = noPre ? pre : textoDe(l, c?.id), html = htmlDaSecao(sec, { curto: !pode }), temLista = !!c?.itens.length;
    const lista = temLista && (this.folha === "lista" || !html);
    const ctx = {
      gm: game.user.isGM, pode, bestas, panela, tipo: TIPOS[l.tipo], nome: this.item.name, img: this.item.img, texto: l.texto, autor: autorDe(l), temPre: !secaoVazia(pre), noPre,
      caps: l.caps.map(x => ({ id: x.id, nome: x.nome, n: resumo(x), ativo: x.id === c?.id })), quem: meus.map(a => ({ id: a.id, nome: a.name, sel: a.id === this.quem })), umSo: meus.length < 2,
      cap: c ? { id: c.id, nome: c.nome } : null, titulo: noPre ? "Prefácio" : c?.nome ?? "", ator: ator?.name ?? "", html, lista, leitura: !lista,
      folhas: html && temLista ? [{ id: "leitura", nome: "Leitura", icone: "fa-feather", ativa: !lista }, { id: "lista", nome: bestas ? `Criaturas (${c.itens.length})` : `Receitas (${c.itens.length})`, icone: bestas ? "fa-dragon" : panela ? "fa-utensils" : "fa-hammer", ativa: lista }] : null
    };
    if (lista && bestas) {
      ctx.linhas = estadoCriaturas(c).map(i => ({ u: i.u, id: i.e?.id ?? "", nome: nomeNoCenario(i.n, cen), img: i.e?.revelado?.img?.src ?? "", estado: i.estado, rotulo: ESTADO[i.estado], nivel: i.estado === "nada" ? "" : (i.e?.revelado?.nivel ?? i.e?.estimado?.nivel)?.txt ?? "", relato: RELATOS[relato(i.l, i.r)] }));
      ctx.lido = capituloLido(this.item, c); ctx.tudo = ctx.linhas.every(i => i.estado === "certo");
      ctx.hoje = !!ator && tentouHoje(ator.getFlag(MODULO, "estudos"), chaveEstudo(l.id ?? this.item.id, c.id), hoje());
      ctx.pericias = (c.pericias ?? []).map(slug => ({ slug, nome: nomePericia(slug), mod: ator?.skills?.[slug] ? sinal(ator.skills[slug].mod) : "" }));
    } else if (lista && panela) {
      ctx.linhas = c.itens.map(i => { const m = cozinha()?.mostrar(i.c); return { u: i.u, nome: i.n, img: m?.img ?? i.i, nivel: `${m?.metodo ?? ""}, ${m?.criatura ?? i.c.criatura}, nível ${i.l}`, relato: [m?.faz, i.c.preparo].filter(Boolean).join(". "), estado: tem(i) ? "certo" : "nada", rotulo: tem(i) ? "No caderno" : "" }; }); ctx.tudo = c.itens.every(tem);
    } else if (lista) {
      const falta = new Set(ator ? faltaAprender(c, ator) : c.itens.map(i => i.u));
      ctx.linhas = c.itens.map(i => ({ u: i.u, nome: i.n, img: i.i, nivel: `Nível ${i.l}`, estado: falta.has(i.u) ? "nada" : "certo", rotulo: falta.has(i.u) ? "" : "Já sabe" }));
      ctx.tudo = !falta.size; ctx.talento = c.talento ? TALENTOS[c.talento] : ""; ctx.semTalento = !!talentoQueFalta(c, ator);
    }
    return ctx;
  }
  _onRender(ctx, op) {
    super._onRender?.(ctx, op);
    this.element.querySelector("[name=quem]")?.addEventListener("change", (ev) => { this.quem = ev.target.value; this.render(); });
  }
  _onClose(o) { super._onClose?.(o); abertos.delete(this.uuid); }
  static async #cap(ev, a) { this.cap = a.dataset.id; await this.render(); const p = this.element?.querySelector(".tm-pagina"); if (p) p.scrollTop = 0; }
  static #folha(ev, a) { this.folha = a.dataset.id; this.render(); }
  static #ler() { return ler(this.item, this.cap, game.actors.get(this.quem)); }
  static #estudar(ev, a) { return estudarCriaturas(this.item, this.cap, game.actors.get(this.quem), a.dataset.slug); }
  static async #copiar() { await copiarReceitas(this.item, this.cap, game.actors.get(this.quem)); setTimeout(() => this.rendered && this.render(), 600); }
  static #receitas() { return estudarReceitas(this.item, this.cap, game.actors.get(this.quem)); }
  static async #ver(ev, a) { if (a.dataset.u.startsWith("receita:")) return; if (a.dataset.id) return abrirBestiario(a.dataset.id); if (lerLivro(this.item).tipo === "receitas" || game.user.isGM) (await fromUuid(a.dataset.u))?.sheet?.render(true); else ui.notifications.info("Leiam o capítulo para saber mais desta criatura."); }
  static async #editar() { const { abrirEditorLivro } = await import("./editor.js"); abrirEditorLivro(this.item); }
}
export function abrirLivroCasa(item) {
  if (!lerLivro(item)) return; const j = abertos.get(item.uuid) ?? new JanelaLivro(item); abertos.set(item.uuid, j); return j.render({ force: true });
}
export const redesenharLivros = foundry.utils.debounce(() => { for (const j of abertos.values()) if (j.rendered) j.render(); }, 150);
