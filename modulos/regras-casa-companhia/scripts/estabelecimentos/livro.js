// =============================================================================
// Estabelecimentos — o Livro da Casa (cardápio ilustrado)
// Os jogadores folheiam, escolhem e enviam o pedido à anfitriã da casa.
// Mostra só narrativa; regras e CDs aparecem apenas na "Visão do Mestre".
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ABORDAGENS, INTENCOES, calcularPedido, cdsDaCortesa, formatarPreco } from "./regras.js";
import { CASAS, enviarPedido } from "./fluxo.js";
import { casaAtiva } from "./modelo.js";
import { abrirImagem, imagemAberta } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class LivroCasa extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(actor, casaId = casaAtiva(), options = {}) {
    super(foundry.utils.mergeObject({
      position: { width: Math.min(window.innerWidth - 40, 1120), height: Math.min(window.innerHeight - 40, 780) }
    }, options));
    this.actor = actor;
    this.casa = CASAS[casaId];
    this.pagina = 0;
    this.direcao = "";
    this.visaoMestre = false;
    this.estado = {
      sel: { cortesa: "", pacote: "visita", especialidades: [], externa: "", gerais: [] },
      intencao: "intimidade", pericia: "", presente: false, observacao: ""
    };
    // Páginas: capa, sumário, uma por cortesã, serviços, acomodações, conta
    this.paginas = [
      { tipo: "capa", rotulo: "Capa" },
      { tipo: "sumario", rotulo: "Sumário" },
      ...this.casa.cortesas.map(c => ({ tipo: "cortesa", id: c.id, rotulo: c.nome, tier: c.tier })),
      { tipo: "acomodacoes", rotulo: "Acomodações" },
      { tipo: "servicos", rotulo: "Serviços da Casa" },
      { tipo: "conta", rotulo: "Sua Conta" }
    ];
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-livro"],
    window: { title: "Livro da Casa", icon: "fa-solid fa-book-open", resizable: true },
    actions: {
      pagina: LivroCasa.#irPara,
      anterior: LivroCasa.#anterior,
      proxima: LivroCasa.#proxima,
      escolherDama: LivroCasa.#escolherDama,
      desfazerDama: LivroCasa.#desfazerDama,
      esp: LivroCasa.#alternarEspecialidade,
      geral: LivroCasa.#alternarGeral,
      pacote: LivroCasa.#escolherPacote,
      intencao: LivroCasa.#escolherIntencao,
      retrato: LivroCasa.#trocarRetrato,
      ampliar: LivroCasa.#ampliar,
      visao: LivroCasa.#alternarVisao,
      editar: LivroCasa.#editar,
      enviar: LivroCasa.#enviar
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-companhia/templates/livro-casa.hbs` } };

  get title() { return `${this.casa.nome} — ${this.actor?.name ?? ""}`; }

  // ---------------------------------------------------------------------------
  async _prepareContext() {
    const casa = this.casa, e = this.estado;
    const calc = calcularPedido(casa, e.sel);
    const dama = calc.cortesa;
    const pag = this.paginas[this.pagina];
    const gm = game.user.isGM && this.visaoMestre;
    const nomeDama = (id) => casa.cortesas.find(c => c.id === id)?.nome;

    const ctx = {
      casa, gm, ehGM: game.user.isGM, visaoMestre: this.visaoMestre,
      direcao: this.direcao,
      numero: this.pagina + 1, totalPaginas: this.paginas.length, paginaConta: this.paginas.length - 1,
      temAnterior: this.pagina > 0, temProxima: this.pagina < this.paginas.length - 1,
      fitas: [
        { rotulo: "Capa", pagina: 0 },
        ...Object.entries(casa.tiers).map(([n, t]) => ({ rotulo: t.nome, pagina: this.paginas.findIndex(p => p.tier === Number(n)) })),
        { rotulo: "Acomodações", pagina: this.paginas.findIndex(p => p.tipo === "acomodacoes") },
        { rotulo: "Serviços", pagina: this.paginas.findIndex(p => p.tipo === "servicos") },
        { rotulo: "Sua Conta", pagina: this.paginas.length - 1 }
      ].map(f => ({ ...f, ativa: this.#secaoDe(this.pagina) === this.#secaoDe(f.pagina) })),
      resumo: {
        dama: dama?.nome, pacote: dama ? calc.pacote.nome : null,
        especialidades: calc.proprias.length + (calc.externa ? 1 : 0), gerais: calc.gerais.length,
        total: formatarPreco(calc.total), vazio: calc.itens.length === 0
      }
    };
    ctx[`eh_${pag.tipo}`] = true;

    if (pag.tipo === "sumario") {
      const tiers = Object.entries(casa.tiers).map(([n, t]) => ({
        nome: t.nome, citacao: t.citacao,
        cortesas: casa.cortesas.filter(c => String(c.tier) === n).map(c => ({
          id: c.id, nome: c.nome, titulo: c.titulo, retrato: c.retratos?.[0] || casa.imagem,
          pagina: this.paginas.findIndex(p => p.id === c.id), escolhida: c.id === e.sel.cortesa
        }))
      }));
      ctx.tiersEsq = tiers.slice(0, 2);
      ctx.tiersDir = tiers.slice(2);
    }

    if (pag.tipo === "cortesa") {
      const c = casa.cortesas.find(x => x.id === pag.id);
      const primeiraDoTier = casa.cortesas.find(x => x.tier === c.tier) === c;
      const ehDama = e.sel.cortesa === c.id;
      const cds = cdsDaCortesa(casa, c);
      const rot = { pref: "preferido", sec: "secundário", dif: "oposto" };
      ctx.c = {
        ...c, preco: formatarPreco(c.preco), retrato: c.retratos?.[0] || casa.imagem,
        miniaturas: (c.retratos?.length ?? 0) > 1 ? c.retratos : [],
        tierNome: casa.tiers[c.tier].nome,
        tierCitacao: primeiraDoTier ? casa.tiers[c.tier]?.citacao : null,
        descricao: c.descricao, noite: c.noite?.texto ? c.noite : null,
        ehDama,
        estilosGM: Object.entries(c.estilos).map(([k, s]) => ({ attr: s.attr, label: s.label, estilo: rot[k], cd: cds[k] })),
        bencaosGM: c.bencaos.map(b => ({ nome: b.nome, texto: b.texto })),
        especialidades: casa.especialidades.filter(s => s.cortesa === c.id).map(s => {
          const incluida = ehDama && e.sel.especialidades.includes(s.id);
          const avulsa = e.sel.externa === s.id;
          return {
            id: s.id, nome: s.nome, preco: formatarPreco(s.preco),
            texto: s.narrativa, nota: s.nota,
            regra: s.texto,
            incluida, avulsa, marcada: incluida || avulsa,
            gratis: calc.gratis?.id === s.id,
            rotuloBotao: ehDama ? (incluida ? "Incluída" : "Incluir na noite") : (avulsa ? "Contratada (avulsa)" : "Contratar avulsa")
          };
        }),
        outraDama: !!e.sel.cortesa && !ehDama ? nomeDama(e.sel.cortesa) : null
      };
    }

    if (pag.tipo === "servicos") {
      const lista = casa.gerais.map(g => ({
        id: g.id, nome: g.nome, preco: formatarPreco(g.preco), texto: g.narrativa, regra: g.texto,
        marcado: e.sel.gerais.includes(g.id)
      }));
      const meio = Math.ceil(lista.length / 2);
      ctx.geraisEsq = lista.slice(0, meio);
      ctx.geraisDir = lista.slice(meio);
      ctx.maxGerais = casa.regras.maxGerais;
      ctx.qtdGerais = e.sel.gerais.length;
    }

    if (pag.tipo === "acomodacoes") {
      ctx.dama = dama ? { nome: dama.nome, retrato: dama.retratos?.[0] || casa.imagem } : null;
      ctx.pacotes = casa.pacotes.map(p => ({
        id: p.id, nome: p.nome, preco: p.preco ? `+${formatarPreco(p.preco)}` : "incluso",
        texto: p.narrativa, regra: p.texto,
        marcado: e.sel.pacote === p.id, bloqueado: p.exigeCortesa && !dama
      }));
      ctx.intencoes = Object.entries(INTENCOES).map(([id, nome]) => ({ id, nome, marcado: id === e.intencao }));
      ctx.pericias = Object.entries(ABORDAGENS).map(([attr, a]) => ({
        rotulo: a.rotulo,
        pericias: Object.entries(a.pericias).map(([id, nome]) => ({ id, nome, selected: id === e.pericia }))
      }));
      ctx.semPericia = !e.pericia;
      ctx.presente = e.presente;
    }

    if (pag.tipo === "conta") {
      ctx.itens = calc.itens.map(i => ({ nome: i.nome, preco: i.gratis ? "cortesia" : formatarPreco(i.preco), gratis: i.gratis }));
      ctx.total = formatarPreco(calc.total);
      ctx.erros = calc.erros;
      ctx.podeEnviar = !calc.erros.length && calc.itens.length > 0;
      ctx.intencaoNome = dama ? INTENCOES[e.intencao] : null;
      ctx.dama = dama ? { nome: dama.nome, retrato: dama.retratos?.[0] || casa.imagem } : null;
      ctx.observacao = e.observacao;
      ctx.presente = e.presente;
      ctx.ator = { nome: this.actor?.name, img: this.actor?.img };
    }
    return ctx;
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    this._teclas = (ev) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const alvo = ev.target;
      if (alvo?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      if (imagemAberta()) return;
      if (!this._focado) return;
      const k = ev.key.toLowerCase();
      let delta = 0;
      if (k === "a" || k === "arrowleft") delta = -1;
      if (k === "d" || k === "arrowright") delta = 1;
      if (!delta) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      this.#irParaPagina(this.pagina + delta);
    };
    // O livro "tem o foco" desde que aberto e enquanto o último clique foi dentro dele
    this._focado = true;
    this._cliques = (ev) => { this._focado = !!this.element?.contains(ev.target) || !!ev.target.closest?.(".rotr-zoom"); };
    this.#vincularTeclado();
    // Se o módulo de pop-out mover o livro para outra janela, as teclas o seguem
    this._vigia = setInterval(() => this.#vincularTeclado(), 400);
  }

  /** Escuta o teclado/cliques na janela onde o livro está agora (principal ou pop-out). */
  #vincularTeclado() {
    const doc = this.element?.ownerDocument;
    if (!doc || doc === this._docTeclas) return;
    this.#desvincularTeclado();
    doc.addEventListener("keydown", this._teclas, true);
    doc.addEventListener("pointerdown", this._cliques, true);
    this._docTeclas = doc;
    this._focado = true;
  }

  #desvincularTeclado() {
    if (!this._docTeclas) return;
    this._docTeclas.removeEventListener("keydown", this._teclas, true);
    this._docTeclas.removeEventListener("pointerdown", this._cliques, true);
    this._docTeclas = null;
  }

  _onClose(options) {
    super._onClose?.(options);
    clearInterval(this._vigia);
    this.#desvincularTeclado();
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    this.direcao = "";
    this.#vincularTeclado();
    // Campos livres (não re-renderizam a cada tecla)
    const el = this.element;
    el.querySelector(`[name="observacao"]`)?.addEventListener("input", ev => { this.estado.observacao = ev.target.value; });
    el.querySelector(`[name="pericia"]`)?.addEventListener("change", ev => { this.estado.pericia = ev.target.value; });
    el.querySelector(`[name="presente"]`)?.addEventListener("change", ev => { this.estado.presente = ev.target.checked; });
  }

  #secaoDe(i) {
    const p = this.paginas[i];
    if (!p) return "";
    if (p.tipo === "cortesa") return `tier${p.tier}`;
    if (p.tipo === "sumario") return "capa";
    return p.tipo;
  }

  #irParaPagina(i) {
    if (i < 0 || i >= this.paginas.length || i === this.pagina) return;
    this.direcao = i > this.pagina ? "frente" : "tras";
    this.pagina = i;
    this.render();
  }

  // ---- Ações ----------------------------------------------------------------
  static #irPara(ev, alvo) { this.#irParaPagina(Number(alvo.dataset.pagina)); }
  static #anterior() { this.#irParaPagina(this.pagina - 1); }
  static #proxima() { this.#irParaPagina(this.pagina + 1); }

  static #escolherDama(ev, alvo) {
    const id = alvo.dataset.id;
    const s = this.estado.sel;
    if (s.cortesa !== id) s.especialidades = [];
    s.cortesa = id;
    if (s.externa && this.casa.especialidades.find(x => x.id === s.externa)?.cortesa === id) {
      s.especialidades.push(s.externa); // a avulsa dela passa a ser da noite
      s.externa = "";
    }
    this.render();
  }

  static #desfazerDama() {
    const s = this.estado.sel;
    s.cortesa = ""; s.especialidades = []; s.pacote = "visita";
    this.render();
  }

  static #alternarEspecialidade(ev, alvo) {
    const id = alvo.dataset.id;
    const s = this.estado.sel;
    const esp = this.casa.especialidades.find(x => x.id === id);
    if (esp.cortesa === s.cortesa) {
      s.especialidades = s.especialidades.includes(id) ? s.especialidades.filter(x => x !== id) : [...s.especialidades, id];
    } else {
      s.externa = s.externa === id ? "" : id;
    }
    const erros = calcularPedido(this.casa, s).erros.filter(x => x.includes("combinados"));
    if (erros.length) {
      ui.notifications.warn(erros[0]);
      if (esp.cortesa === s.cortesa) s.especialidades = s.especialidades.filter(x => x !== id);
      else s.externa = "";
    }
    this.render();
  }

  static #alternarGeral(ev, alvo) {
    const id = alvo.dataset.id;
    const g = this.estado.sel.gerais;
    if (g.includes(id)) this.estado.sel.gerais = g.filter(x => x !== id);
    else if (g.length >= this.casa.regras.maxGerais) return ui.notifications.warn(`A casa permite até ${this.casa.regras.maxGerais} serviços gerais por estadia.`);
    else g.push(id);
    this.render();
  }

  static #escolherPacote(ev, alvo) {
    const p = this.casa.pacotes.find(x => x.id === alvo.dataset.id);
    if (p.exigeCortesa && !this.estado.sel.cortesa) return ui.notifications.warn("Escolha uma cortesã antes do pernoite.");
    this.estado.sel.pacote = p.id;
    this.render();
  }

  static #escolherIntencao(ev, alvo) { this.estado.intencao = alvo.dataset.id; this.render(); }

  static #trocarRetrato(ev, alvo) {
    const img = this.element.querySelector(".lv-retrato-grande");
    if (img) img.src = alvo.dataset.src;
  }

  static #ampliar(ev, alvo) { abrirImagem(alvo.currentSrc || alvo.src, { titulo: alvo.alt || "", doc: alvo.ownerDocument }); }

  static async #editar() {
    const { abrirEditor } = await import("./editor.js");
    abrirEditor(this.casa.id);
  }

  static #alternarVisao() { this.visaoMestre = !this.visaoMestre; this.render(); }

  static async #enviar() {
    const calc = calcularPedido(this.casa, this.estado.sel);
    if (calc.erros.length) return ui.notifications.warn(calc.erros.join(" "));
    if (!calc.itens.length) return ui.notifications.warn("Escolha ao menos um serviço.");
    await enviarPedido({ casa: this.casa.id, actorUuid: this.actor.uuid, ...foundry.utils.deepClone(this.estado) });
    this.close();
  }
}

export function abrirLivro(actor, casaId = casaAtiva()) {
  const ator = actor
    ?? canvas.tokens?.controlled.map(t => t.actor).find(a => a?.isOwner && a.type === "character")
    ?? game.user.character;
  if (!ator) return ui.notifications.warn("Selecione o token do seu personagem (ou defina seu personagem nas configurações do usuário).");
  if (!game.user.isGM && !game.settings.get(MODULO, "casaAberta")) return ui.notifications.warn(`${CASAS[casaId].nome} está fechada no momento.`);
  new LivroCasa(ator, casaId).render(true);
}
