// =============================================================================
// Estabelecimentos — janelas: Pedido (jogador) e Aprovação (Mestre)
// A Parte 5 troca o Pedido pelo livro/cardápio ilustrado.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ABORDAGENS, INTENCOES, calcularPedido, cdParaPericia, cdsDaCortesa, formatarPreco } from "./regras.js";
import { CASAS, enviarPedido, decidirPedido } from "./fluxo.js";
import { modificadoresDoTeste } from "./beneficios.js";
import { casaAtiva } from "./modelo.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function opcoesPericias(selecionada, incluirVazio) {
  const grupos = Object.entries(ABORDAGENS).map(([attr, a]) => ({
    rotulo: `${attr} — ${a.rotulo}`,
    pericias: Object.entries(a.pericias).map(([id, nome]) => ({ id, nome, selected: id === selecionada }))
  }));
  return { grupos, vazio: incluirVazio, nenhuma: !selecionada };
}

// =============================================================================
// Pedido do jogador
// =============================================================================
export class JanelaPedido extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(actor, casaId = casaAtiva(), options = {}) {
    super(foundry.utils.mergeObject({ position: { height: Math.min(window.innerHeight - 60, 760) } }, options));
    this.actor = actor;
    this.casa = CASAS[casaId];
    this.estado = {
      sel: { cortesa: "", pacote: "visita", especialidades: [], externa: "", gerais: [] },
      intencao: "intimidade", pericia: "", presente: false, observacao: ""
    };
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-essencia", "rotr-estadia-janela"],
    tag: "form",
    window: { title: "Pedido de Estadia", icon: "fa-solid fa-heart", resizable: true },
    position: { width: 600, height: 720 },
    form: { handler: JanelaPedido.#aoEnviar, submitOnChange: false, closeOnSubmit: false }
  };

  static PARTS = { main: { template: `modules/regras-casa-companhia/templates/estadia-pedido.hbs`, scrollable: [".re-rolagem"] } };

  get title() { return `${this.casa.nome} — Pedido de ${this.actor?.name ?? ""}`; }

  async _prepareContext() {
    const casa = this.casa, e = this.estado;
    const calc = calcularPedido(casa, e.sel);
    const dama = calc.cortesa;
    const tiers = Object.entries(casa.tiers).map(([n, t]) => ({
      nome: t.nome,
      cortesas: casa.cortesas.filter(c => String(c.tier) === n).map(c => ({
        id: c.id, nome: c.nome, preco: formatarPreco(c.preco), selected: c.id === e.sel.cortesa
      }))
    }));
    const proprias = dama ? casa.especialidades.filter(s => s.cortesa === dama.id).map(s => ({
      id: s.id, nome: s.nome, preco: formatarPreco(s.preco),
      checked: e.sel.especialidades.includes(s.id), gratis: calc.gratis?.id === s.id
    })) : [];
    const externas = casa.especialidades.filter(s => s.cortesa !== dama?.id).map(s => ({
      id: s.id, nome: `${s.nome} (${casa.cortesas.find(c => c.id === s.cortesa)?.nome}) — ${formatarPreco(s.preco)}`,
      selected: s.id === e.sel.externa
    }));
    const gerais = casa.gerais.map(g => ({
      id: g.id, nome: g.nome, preco: formatarPreco(g.preco), checked: e.sel.gerais.includes(g.id),
      bloqueado: !e.sel.gerais.includes(g.id) && e.sel.gerais.length >= casa.regras.maxGerais
    }));
    return {
      casa, dama,
      tierDama: dama ? casa.tiers[dama.tier].nome : null,
      tiers, proprias, externas, gerais,
      maxGerais: casa.regras.maxGerais,
      pacotes: casa.pacotes.map(p => ({ id: p.id, nome: p.nome, preco: p.preco ? `+${formatarPreco(p.preco)}` : "", checked: p.id === e.sel.pacote, desabilitado: p.exigeCortesa && !dama })),
      intencoes: Object.entries(INTENCOES).map(([id, nome]) => ({ id, nome, selected: id === e.intencao })),
      pericias: opcoesPericias(e.pericia, true),
      presente: e.presente, observacao: e.observacao,
      itens: calc.itens.map(i => ({ nome: i.nome, preco: i.gratis ? "cortesia" : formatarPreco(i.preco) })),
      total: formatarPreco(calc.total),
      erros: calc.erros,
      podeEnviar: !calc.erros.length && calc.itens.length > 0
    };
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    this.element.addEventListener("change", () => { this.#lerFormulario(); this.render(); });
  }

  #lerFormulario() {
    const f = this.element, e = this.estado;
    const v = (n) => f.querySelector(`[name="${n}"]`)?.value ?? "";
    const novaDama = v("cortesa");
    if (novaDama !== e.sel.cortesa) e.sel.especialidades = [];
    e.sel.cortesa = novaDama;
    e.sel.pacote = f.querySelector(`[name="pacote"]:checked`)?.value ?? "visita";
    if (!novaDama) e.sel.pacote = "visita";
    if (novaDama) e.sel.especialidades = [...f.querySelectorAll(`[name="esp"]:checked`)].map(x => x.value);
    e.sel.externa = v("externa");
    e.sel.gerais = [...f.querySelectorAll(`[name="geral"]:checked`)].map(x => x.value).slice(0, this.casa.regras.maxGerais);
    e.intencao = v("intencao") || "intimidade";
    e.pericia = v("pericia");
    e.presente = !!f.querySelector(`[name="presente"]`)?.checked;
    e.observacao = v("observacao");
  }

  static async #aoEnviar() {
    this.#lerFormulario();
    const calc = calcularPedido(this.casa, this.estado.sel);
    if (calc.erros.length) return ui.notifications.warn(calc.erros.join(" "));
    await enviarPedido({ casa: this.casa.id, actorUuid: this.actor.uuid, ...foundry.utils.deepClone(this.estado) });
    this.close();
  }
}

export function abrirPedido(actor, casaId = casaAtiva()) {
  const ator = actor
    ?? canvas.tokens?.controlled.map(t => t.actor).find(a => a?.isOwner && a.type === "character")
    ?? game.user.character;
  if (!ator) return ui.notifications.warn("Selecione o token do seu personagem (ou defina seu personagem nas configurações do usuário).");
  if (!game.user.isGM && !game.settings.get(MODULO, "casaAberta")) return ui.notifications.warn(`${CASAS[casaId].nome} está fechada no momento.`);
  new JanelaPedido(ator, casaId).render(true);
}

// =============================================================================
// Aprovação do Mestre
// =============================================================================
export class JanelaAprovacao extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(message, options = {}) {
    super(foundry.utils.mergeObject({
      position: { width: Math.min(window.innerWidth - 40, 980), height: Math.min(window.innerHeight - 40, 760) }
    }, options));
    this.message = message;
    this.pedido = message.getFlag(MODULO, "estadiaPedido");
    this.casa = CASAS[this.pedido.casa];
    this.actor = fromUuidSync(this.pedido.actorUuid);
    const calc = calcularPedido(this.casa, this.pedido.sel);
    const prefAttr = calc.cortesa?.estilos.pref.attr;
    this.estado = {
      pericia: this.pedido.pericia || (prefAttr ? Object.keys(ABORDAGENS[prefAttr].pericias)[0] : "diplomacy"),
      mods: Object.fromEntries(modificadoresDoTeste(this.actor, this.casa, this.pedido).map(m => [m.id, m.marcado])),
      ajuste: 0,
      debitar: game.settings.get(MODULO, "debitarMoedas"),
      motivo: ""
    };
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-livro", "rotr-aprovacao"],
    tag: "form",
    window: { title: "Aprovar Estadia", icon: "fa-solid fa-scale-balanced", resizable: true },
    actions: { aprovar: JanelaAprovacao.#aprovar, recusar: JanelaAprovacao.#recusar }
  };

  static PARTS = { main: { template: `modules/regras-casa-companhia/templates/estadia-aprovacao.hbs`, scrollable: [".lv-pagina"] } };

  get title() { return `Aprovar Estadia — ${this.actor?.name ?? ""}`; }

  #calcularCD() {
    const calc = calcularPedido(this.casa, this.pedido.sel);
    if (!calc.cortesa) return { calc, cd: null };
    const base = cdParaPericia(this.casa, calc.cortesa, this.estado.pericia);
    const mods = modificadoresDoTeste(this.actor, this.casa, this.pedido);
    const somaMods = mods.filter(m => this.estado.mods[m.id]).reduce((s, m) => s + m.valor, 0);
    const cd = base.cd - somaMods + (Number(this.estado.ajuste) || 0);
    return { calc, base, mods, somaMods, cd };
  }

  async _prepareContext() {
    const { calc, base, mods, somaMods, cd } = this.#calcularCD();
    const dama = calc.cortesa;
    const cds = dama ? cdsDaCortesa(this.casa, dama) : null;
    const rotEstilo = { pref: "preferido", sec: "secundário", dif: "oposto" };
    return {
      actor: this.actor, pedido: this.pedido, dama,
      intencao: INTENCOES[this.pedido.intencao],
      sugestao: this.pedido.pericia ? Object.values(ABORDAGENS).map(a => a.pericias[this.pedido.pericia]).find(Boolean) : null,
      estilos: dama ? Object.entries(dama.estilos).map(([k, e]) => ({ estilo: rotEstilo[k], attr: e.attr, label: e.label, cd: cds[k] })) : [],
      itens: calc.itens.map(i => ({ nome: i.nome, preco: i.gratis ? "cortesia" : formatarPreco(i.preco) })),
      total: formatarPreco(calc.total),
      pericias: opcoesPericias(this.estado.pericia, false),
      mods: (mods ?? []).map(m => ({ ...m, marcado: !!this.estado.mods[m.id], sinal: m.valor > 0 ? `+${m.valor}` : `${m.valor}` })),
      base: base ? { cd: base.cd, estilo: rotEstilo[base.estilo] } : null,
      somaMods: somaMods ? (somaMods > 0 ? `+${somaMods}` : `${somaMods}`) : "0",
      ajuste: this.estado.ajuste,
      cd,
      debitar: this.estado.debitar,
      motivo: this.estado.motivo
    };
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    this.element.addEventListener("change", () => { this.#lerFormulario(); this.render(); });
  }

  #lerFormulario() {
    const f = this.element;
    this.estado.pericia = f.querySelector(`[name="pericia"]`)?.value ?? this.estado.pericia;
    for (const cb of f.querySelectorAll(`[name="mod"]`)) this.estado.mods[cb.value] = cb.checked;
    this.estado.ajuste = Number(f.querySelector(`[name="ajuste"]`)?.value) || 0;
    this.estado.debitar = !!f.querySelector(`[name="debitar"]`)?.checked;
    this.estado.motivo = f.querySelector(`[name="motivo"]`)?.value ?? "";
  }

  static async #aprovar() {
    this.#lerFormulario();
    const { cd, mods, somaMods } = this.#calcularCD();
    const marcados = (mods ?? []).filter(m => this.estado.mods[m.id]).map(m => `${m.nome} (${m.valor > 0 ? "+" : ""}${m.valor})`);
    if (this.estado.ajuste) marcados.push(`ajuste do Mestre (${this.estado.ajuste > 0 ? "+" : ""}${this.estado.ajuste} na CD)`);
    await decidirPedido(this.message, {
      pericia: this.estado.pericia, cd, debitar: this.estado.debitar,
      resumoMods: marcados.join(", ") || (somaMods ? "" : "sem modificadores")
    });
    this.close();
  }

  static async #recusar() {
    this.#lerFormulario();
    await decidirPedido(this.message, { recusar: true, motivo: this.estado.motivo });
    this.close();
  }
}

export function abrirAprovacao(message) {
  new JanelaAprovacao(message).render(true);
}
