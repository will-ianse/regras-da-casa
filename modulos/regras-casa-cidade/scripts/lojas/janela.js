// =============================================================================
// Lojas — a janela do catálogo (cardápio, carrinho e encomendas)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import {
  loja, todasLojas, lojaAberta, abrirFecharLoja, salvarLoja, restaurarLoja, lojaPadrao,
  formatarPC, saldoPC, resolverItem, personagensDoGrupo, fundoDoGrupo, meuPersonagem, itensAlvo
} from "./dados.js";
import { precoEntrada, enviarPedido, encomendasDaLoja, entregarEncomenda, cancelarEncomenda, ajustarPrazo } from "./pedidos.js";
import { artesaoDaLoja, tempoDoDoc } from "./forja.js";
import { ehRuna } from "./runas.js";
import { favoritasDoUsuario, alternarFavoritaDoUsuario, ehFavorita, ordenarLojas } from "./favoritos.js";
import { planoDoPedido, docDaEntrada, aceitaMaterial, fontesDaLoja, fontesDoAtor, opcoesMaterial, textoPlano, textoFalta } from "./material.js";
import { abrirEditorLoja, novaLoja } from "./editor.js";
import { acharMagia } from "./magias.js";
import { durabilidade } from "./durabilidade.js";
import { caixaAtual, ajustarCaixa } from "./caixa.js";
import { estadoNegociacao, negociar } from "./negociacao.js";
import { podeLevar } from "./levar.js";
import { combinaBusca, normBusca, trocarLoja, ESTADO_LOJA } from "./busca.js";
import * as Abas from "../diario/abas.js";
import { podeVender, precoMercado, pctPadrao, valorLinha, totalOferta, ofertasDaLoja, enviarOferta, cancelarOferta,
  ajustarOferta, aceitarOferta, recusarOferta, cartasDaLoja, pagarCartas, estoqueDaLoja, creditoDe, criarCarta, definirCarta } from "./compras.js";
const po = (cp) => Math.round(cp) / 100;

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const ROTULO_ALVO = { arma: "arma", armadura: "armadura", escudo: "escudo", armaOuArmadura: "arma, armadura ou escudo", equipamento: "equipamento" };

export class JanelaLoja extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(lojaId, options = {}) {
    super({ id: `rotr-loja-${lojaId}`, ...options });
    this.lojaId = lojaId;
    this.aba = null;
    this.carrinho = [];
    this.pagador = "personagem";
    this.comprador = game.user.isGM ? (personagensDoGrupo()[0]?.id ?? "") : (meuPersonagem()?.id ?? "");
    this.obs = "";
    this.venda = [];
    this.usarCredito = true;
    this.dividir = false;
    this.divisao = {};
    this.obsVenda = "";
    this.querMoedas = "";
    this.busca = "";
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-cartao", "rotr-loja"],
    window: { title: "Loja", icon: "fa-solid fa-store", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 980), height: Math.min(window.innerHeight - 80, 720) },
    actions: {
      aba: JanelaLoja.#aba, add: JanelaLoja.#add, mais: JanelaLoja.#mais, menos: JanelaLoja.#menos,
      tirar: JanelaLoja.#tirar, pedir: JanelaLoja.#pedir, abrirFechar: JanelaLoja.#abrirFechar,
      editar: JanelaLoja.#editar, entregar: JanelaLoja.#entregar, cancelar: JanelaLoja.#cancelar,
      prazo: JanelaLoja.#prazo, detalhe: JanelaLoja.#detalhe, caixa: JanelaLoja.#caixa,
      tirarVenda: JanelaLoja.#tirarVenda, oferecer: JanelaLoja.#oferecer, cancelarOferta: JanelaLoja.#cancelarOferta,
      aceitarOferta: JanelaLoja.#aceitarOferta, recusarOferta: JanelaLoja.#recusarOferta, pagarCartas: JanelaLoja.#pagarCartas, limparForja: JanelaLoja.#limparForja, novaCarta: JanelaLoja.#novaCarta, editarCarta: JanelaLoja.#editarCarta,
      favoritar: JanelaLoja.#favoritar, abrirEstoque: JanelaLoja.#abrirEstoque, lojista: JanelaLoja.#lojista, exportar: JanelaLoja.#exportar,
      negociarCompra: JanelaLoja.#negociarCompra, negociarVenda: JanelaLoja.#negociarVenda,
      salvarDeSempre: JanelaLoja.#salvarDeSempre, pedirDeSempre: JanelaLoja.#pedirDeSempre, carregarDeSempre: JanelaLoja.#carregarDeSempre, esquecerDeSempre: JanelaLoja.#esquecerDeSempre
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/loja.hbs`, scrollable: [".lj-itens", ".lj-carrinho-lista"] } };

  rotrLoja = true;
  get title() { return loja(this.lojaId)?.nome ?? "Loja"; }

  async _prepareContext() {
    const cat = loja(this.lojaId);
    const gm = game.user.isGM;
    if (!cat) return { vazio: true };
    const temEncomenda = cat.itens.some(i => i.dias || i.reposicao) || encomendasDaLoja(this.lojaId).length > 0;
    // Seções secretas: só o Mestre e os jogadores marcados
    const ve = (s) => gm || !s.secreta || (s.visivelPara ?? []).includes(game.user.id);
    const abas = (cat.secoes ?? []).filter(ve).map(s => ({ ...s, nome: s.secreta && gm ? `${s.nome} 🔒` : s.nome }));
    const secoesVisiveis = new Set(abas.map(a => a.id));
    if (temEncomenda) abas.push({ id: "_encomendas", nome: "Encomendas", icone: "fa-hourglass-half" });
    if (gm || cat.compra !== false) abas.push({ id: "_vender", nome: gm ? "Compras e caixa" : "Vender", icone: "fa-hand-holding-dollar" });
    if (!this.aba || !abas.some(a => a.id === this.aba)) this.aba = abas[0]?.id;
    const verEfeitos = gm || cat.mostrarEfeitos !== false;

    let itens = [], encomendas = [], vender = null;
    if (this.aba === "_vender") {
      vender = await this.#contextoVenda(cat, gm);
    } else if (this.aba === "_encomendas") {
      encomendas = encomendasDaLoja(this.lojaId, gm ? null : game.user.id);
    } else {
      // Com busca: procura em todas as seções que a pessoa vê; sem busca: só a seção aberta
      const buscando = !!normBusca(this.busca);
      const nomeSecao = Object.fromEntries(abas.map(a => [a.id, a.nome]));
      const daVez = cat.itens.filter(i => secoesVisiveis.has(i.secao) && (gm || !i.oculto)
        && (buscando ? combinaBusca(i, this.busca) : i.secao === this.aba));
      for (const e of daVez) {
        const ref = e.item ? await resolverItem(e.item) : null;
        const preco = await precoEntrada(e);
        itens.push({
          id: e.id, nome: e.nome, desc: e.desc ?? "", img: e.img ?? ref?.img ?? null,
          preco: e.acao === "reparar" && e.precoPorPV ? `${formatarPC(e.precoPorPV.cp ?? e.precoPorPV)} por PV` : formatarPC(preco),
          efeito: verEfeitos && e.efeito ? { nome: e.efeito.nome, texto: e.efeito.texto ?? "", horas: e.efeito.horas ?? 8 } : null,
          dias: e.estoque != null ? 0 : (e.dias ?? 0), alvo: e.alvo ? ROTULO_ALVO[e.alvo] : null,
          faltando: !!e.item && !ref, oculto: !!e.oculto, nivel: ref?.nivel ?? e.dados?.system?.level?.value ?? null,
          formula: e.tipo === "formula", estoque: e.estoque ?? null, temEstoque: e.estoque != null, esgotado: e.estoque === 0 && !e.reposicao && !e.dias,
          semEstoqueRepoe: e.estoque === 0 && !!(e.reposicao || e.dias), reposicao: e.reposicao || e.dias || 0, magia: e.magia ? `${e.magia.nome} (${e.magia.rank}º)` : null,
          secaoNome: buscando ? nomeSecao[e.secao] : null
        });
      }
    }

    const pcs = personagensDoGrupo();
    const opcoesPara = pcs.map(a => ({ id: a.id, nome: a.name }));
    let total = 0;
    const carrinho = [];
    const restam = new Map();
    // Encomenda com material: plano do carrinho inteiro (a loja fornece, o que faltar sai da ficha de quem recebe)
    const planos = this.carrinho.some(l => l.material) ? await planoDoPedido(cat, this.carrinho) : [];
    let lojaMat = null;
    const vol = (d) => d === Infinity ? "à vontade" : `${(d / 10).toLocaleString("pt-BR")} Vol.`;
    for (const [i, l] of this.carrinho.entries()) {
      const e = cat.itens.find(x => x.id === l.entrada);
      if (!e) continue;
      let encomendaRepor = 0;
      if (e.estoque != null && (e.reposicao || e.dias)) {
        const tem = restam.has(e.id) ? restam.get(e.id) : e.estoque;
        encomendaRepor = Math.max(0, l.qtd - tem);
        restam.set(e.id, Math.max(0, tem - l.qtd));
      }
      const unit = await precoEntrada(e, l);
      const x = planos[i] ?? null;
      const desconto = x?.desconto ?? 0;
      total += unit * l.qtd - desconto;
      // Materiais que dá para escolher nesta linha
      let material = null;
      const docE = e.tipo === "item" && e.dias && e.estoque == null ? await docDaEntrada(e) : null;
      if (docE && aceitaMaterial(e, docE, cat)) {
        lojaMat ??= await fontesDaLoja(cat);
        const doAtor = fontesDoAtor(game.actors.get(l.para));
        const opcoes = opcoesMaterial(docE, lojaMat, doAtor);
        if (opcoes.length || l.material) {
          material = {
            opcoes: opcoes.map(o => ({ id: o.id, sel: o.id === l.material,
              nome: `${o.nome}${o.naLoja ? ` · loja ${vol(o.naLoja)}` : ""}${o.seus ? ` · seus ${vol(o.seus)}` : ""}` })),
            temSeus: !!l.material && (doAtor.get(l.material)?.length ?? 0) > 0, meusPrimeiro: !!l.meusPrimeiro,
            gasta: x ? `gasta ${vol(x.plano.precisa)}` : "", de: x ? textoPlano(x) : "",
            desconto: desconto ? formatarPC(desconto) : "", falta: x ? textoFalta(x) : "",
            dias: x?.info.dias ?? null, impedimentos: game.user.isGM && x ? x.info.impedimentos.join(" ") : ""
          };
        }
      }
      const alvos = e.alvo ? itensAlvo(game.actors.get(l.para), e.alvo).map(it => {
        const d = durabilidade(it);
        return { id: it.id, nome: `${it.name}${d.semModulo ? "" : ` — ${d.pv}/${d.max} PV${d.estado !== "intacto" ? ` (${d.rotulo})` : ""}`}`, sel: it.id === l.alvo };
      }) : null;
      // Itens deste mesmo pedido (ex.: a espada encomendada recebe a runa)
      if (alvos) for (const [k, o] of this.carrinho.entries()) {
        if (k === i || o.para !== l.para) continue;
        const eo = cat.itens.find(x => x.id === o.entrada);
        if (eo?.tipo === "item" && eo.item) alvos.push({ id: `linha:${k}`, nome: `${eo.nome} (deste pedido)`, sel: l.alvo === `linha:${k}` });
      }
      carrinho.push({
        i, nome: e.nome, qtd: l.qtd, podeLevar: podeLevar(e) && !e.levarSempre, levarSempre: !!e.levarSempre, levar: !!l.levar, multiplo: !e.alvo && e.tipo !== "formula", preco: formatarPC(Math.max(0, unit * l.qtd - desconto)), material,
        para: opcoesPara.map(o => ({ ...o, sel: o.id === l.para })),
        alvos, semAlvo: !!e.alvo && !l.alvo, dias: e.estoque != null ? 0 : (material?.dias ?? e.dias ?? 0),
        repor: encomendaRepor ? { agora: l.qtd - encomendaRepor, depois: encomendaRepor, dias: e.reposicao ? Number(e.reposicao) : `${e.dias}+` } : null
      });
    }
    const pagadorAtor = this.pagador === "grupo" ? fundoDoGrupo() : game.actors.get(this.comprador);
    const saldo = saldoPC(pagadorAtor);
    const credito = creditoDe(pagadorAtor, this.lojaId);
    const meus = gm ? pcs : pcs.filter(a => a.isOwner);

    const cx = gm ? caixaAtual(this.lojaId) : null;
    const lj = cat.lojistaUuid ? fromUuidSync(cat.lojistaUuid) : null;
    // Calculadora de forja na própria loja (Mestre, lojista artesão)
    const calcForja = this.calcForja?.lojaId === this.lojaId ? this.calcForja : null;
    const forja = gm && artesaoDaLoja(cat) ? { calc: calcForja } : null;
    return {
      forja,
      lojista: lj ? { nome: lj.name, img: lj.img } : null,
      caixa: cx ? { txt: cx.atual < 0 ? `−${formatarPC(-cx.atual)}` : formatarPC(cx.atual), deve: cx.atual < 0 } : null,
      cat, gm, aberta: lojaAberta(this.lojaId), favorita: ehFavorita(favoritasDoUsuario(), this.lojaId), editada: !!(game.settings.get(MODULO, "lojas") ?? {})[this.lojaId],
      abas: abas.map(a => ({ ...a, ativa: a.id === this.aba && !normBusca(this.busca) })), naEncomendas: this.aba === "_encomendas",
      busca: this.busca, buscando: !!normBusca(this.busca) && this.aba !== "_vender" && this.aba !== "_encomendas",
      naVender: this.aba === "_vender", vender,
      itens, encomendas, carrinho, total: formatarPC(Math.max(0, total)), totalCp: Math.max(0, total),
      saldo: saldo == null ? null : formatarPC(saldo), semSaldo: saldo != null && saldo < total,
      compradores: meus.map(a => ({ id: a.id, nome: a.name, sel: a.id === this.comprador })),
      escolheComprador: meus.length > 1 || gm,
      temGrupo: !!fundoDoGrupo(), pagaGrupo: this.pagador === "grupo",
      credito: credito ? formatarPC(credito) : null, usarCredito: this.usarCredito,
      ...this.#contextoDivisao(pagadorAtor, Math.max(0, total)),
      ...this.#contextoNegociacao(cat, Math.max(0, total)),
      deSempre: this.#contextoDeSempre(cat, carrinho.length),
      obs: this.obs, podePedir: carrinho.length > 0 && !carrinho.some(c => c.semAlvo || c.material?.falta) && !!this.comprador && !this.#divisaoExcede(Math.max(0, total))
    };
  }

  // ---- O de sempre (um por personagem por loja; flag do personagem) ------------
  #deSempreDe(ator) { return ator?.getFlag?.(MODULO, `deSempre.${this.lojaId}`) ?? null; }
  /** Linhas do "de sempre" que ainda existem e estão à venda. */
  #linhasDeSempre(cat, ator) {
    const ds = this.#deSempreDe(ator);
    return (ds?.linhas ?? []).map(l => ({ l, e: cat.itens.find(x => x.id === l.entrada) }))
      .filter(({ e }) => e && !e.oculto && !(e.estoque === 0 && !e.reposicao && !e.dias));
  }
  #contextoDeSempre(cat, noCarrinho) {
    const ator = game.actors.get(this.comprador);
    if (!ator?.isOwner) return null;
    const linhas = this.#linhasDeSempre(cat, ator);
    return {
      tem: linhas.length > 0, podeSalvar: noCarrinho > 0,
      dica: linhas.map(({ l, e }) => `${l.qtd > 1 ? `${l.qtd}× ` : ""}${e.nome}${l.levar ? " (para levar)" : ""}`).join(", "),
      faltou: (this.#deSempreDe(ator)?.linhas?.length ?? 0) > linhas.length
    };
  }
  static async #salvarDeSempre() {
    const ator = game.actors.get(this.comprador);
    if (!ator?.isOwner || !this.carrinho.length) return;
    const linhas = this.carrinho.filter(l => !l.alvo).map(l => ({ entrada: l.entrada, qtd: l.qtd, ...(l.levar ? { levar: true } : {}) }));
    await ator.setFlag(MODULO, `deSempre.${this.lojaId}`, { linhas });
    ui.notifications.info(`“O de sempre” de ${ator.name} salvo.`);
    this.render();
  }
  static async #esquecerDeSempre() {
    const ator = game.actors.get(this.comprador);
    if (!ator?.isOwner) return;
    await ator.unsetFlag(MODULO, `deSempre.${this.lojaId}`);
    this.render();
  }
  /** Põe o de sempre no carrinho (para ajustar antes de pedir). */
  static #carregarDeSempre() {
    const cat = loja(this.lojaId), ator = game.actors.get(this.comprador);
    for (const { l } of this.#linhasDeSempre(cat, ator)) this.carrinho.push({ entrada: l.entrada, qtd: l.qtd, para: this.comprador, alvo: "", ...(l.levar ? { levar: true } : {}) });
    this.render();
  }
  /** Pede o de sempre direto (o que estiver no carrinho fica para depois). */
  static async #pedirDeSempre() {
    const cat = loja(this.lojaId), ator = game.actors.get(this.comprador);
    const linhas = this.#linhasDeSempre(cat, ator).map(({ l }) => ({ entrada: l.entrada, qtd: l.qtd, para: this.comprador, alvo: "", ...(l.levar ? { levar: true } : {}) }));
    if (!linhas.length) return ui.notifications.warn("Nada do “de sempre” está à venda agora.");
    await enviarPedido({ loja: this.lojaId, comprador: this.comprador, pagador: this.pagador, linhas, obs: "O de sempre.", usarCredito: this.usarCredito, divisao: [] });
    this.render();
  }

  // ---- Negociação --------------------------------------------------------------
  #contextoNegociacao(cat, total) {
    const n = estadoNegociacao(cat, game.actors.get(this.comprador), "compra");
    if (!n) return { negocia: null };
    const aj = n.hoje?.ajuste ?? 0;
    return { negocia: n, totalNegociado: aj ? formatarPC(Math.round(total * (1 + aj / 100))) : null };
  }
  static async #negociarCompra() {
    await negociar(loja(this.lojaId), game.actors.get(this.comprador), "compra");
    this.render();
  }
  static async #negociarVenda() {
    await negociar(loja(this.lojaId), game.actors.get(this.vendedor), "venda");
    this.render();
  }

  // ---- Pagamento dividido ------------------------------------------------------
  /** Quem pode entrar na divisão: o fundo do grupo e os outros personagens (menos quem paga o resto). */
  #fontesDivisao(pagadorAtor) {
    const grupo = fundoDoGrupo();
    return [grupo, ...personagensDoGrupo()].filter(a => a && a.id !== pagadorAtor?.id);
  }
  #somaDivisao(pagadorAtor) {
    const ids = new Set(this.#fontesDivisao(pagadorAtor).map(a => a.id));
    return Object.entries(this.divisao).filter(([id]) => ids.has(id)).reduce((s, [, v]) => s + (Number(v) || 0), 0);
  }
  #divisaoExcede(total) {
    if (!this.dividir) return false;
    const pag = this.pagador === "grupo" ? fundoDoGrupo() : game.actors.get(this.comprador);
    return this.#somaDivisao(pag) > total;
  }
  #contextoDivisao(pagadorAtor, total) {
    if (!this.dividir) return { dividir: false };
    const quem = game.user;
    const fontes = this.#fontesDivisao(pagadorAtor).map(a => {
      const s = saldoPC(a), v = Number(this.divisao[a.id]) || 0;
      return { id: a.id, nome: a.type === "party" ? "Fundo do grupo" : a.name, saldo: s == null ? "?" : formatarPC(s),
        valor: v ? (v / 100).toString() : "", falta: s != null && v > s, aceite: !quem.isGM && a.type !== "party" && !a.isOwner };
    });
    const soma = this.#somaDivisao(pagadorAtor);
    return {
      dividir: true, fontes, divExcede: soma > total,
      divResto: formatarPC(Math.max(0, total - soma)), divNomeResto: pagadorAtor?.type === "party" ? "O fundo do grupo" : (pagadorAtor?.name ?? "Quem pede"),
      divAceite: fontes.some(f => f.aceite && f.valor)
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    // A busca redesenha a janela: devolve o foco e o cursor ao campo
    if (this._focoBusca) {
      const campo = this.element.querySelector(".lj-busca input");
      if (campo) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
      this._focoBusca = false;
    }
    // Liga os ouvintes uma vez por elemento: a janela "Lojas" é reaproveitada e,
    // depois de fechada e reaberta, o Foundry cria um elemento novo
    if (this._ligadoEm === this.element) return;
    this._ligadoEm = this.element;
    this._redesenharBusca = foundry.utils.debounce(() => { this._focoBusca = true; this.render(); }, 250);
    this.element.addEventListener("input", (ev) => {
      if (!ev.target.matches(".lj-busca input")) return;
      this.busca = ev.target.value;
      // Buscar a partir de Encomendas/Vender volta para o catálogo
      if (this.aba === "_vender" || this.aba === "_encomendas") this.aba = null;
      this._redesenharBusca();
    });
    this.element.addEventListener("change", (ev) => {
      const el = ev.target;
      if (el.name === "comprador") {
        const antigo = this.comprador;
        this.comprador = el.value;
        for (const l of this.carrinho) if (l.para === antigo) { l.para = el.value; l.alvo = ""; }
      } else if (el.name === "pagador") this.pagador = el.value;
      else if (el.name === "obs") { this.obs = el.value; return; }
      else if (el.name === "obsVenda") { this.obsVenda = el.value; return; }
      else if (el.name === "querMoedas") { this.querMoedas = el.value; return; }
      else if (el.name === "usarCredito") this.usarCredito = el.checked;
      else if (el.name === "dividir") this.dividir = el.checked;
      else if (el.dataset.divAtor) this.divisao[el.dataset.divAtor] = Math.max(0, Math.round((Number(String(el.value).replace(",", ".")) || 0) * 100));
      else if (el.dataset.vendaQtd != null) { const l = this.venda[Number(el.dataset.vendaQtd)]; if (l) l.qtd = Math.max(1, Number(el.value) || 1); }
      else if (el.dataset.ofCampo) { ajustarOferta(el.dataset.ofId, Number(el.dataset.ofK), el.dataset.ofCampo, el.value); return; }
      else if (el.dataset.lojaCompra != null) {
        const cat = foundry.utils.deepClone(loja(this.lojaId));
        if (el.dataset.lojaCompra === "pct") cat.pctCompra = Math.max(0, Number(el.value) || 0);
        else cat.compra = el.checked;
        salvarLoja(cat);
        return;
      }
      else if (el.dataset.caixa) {
        const c = el.dataset.caixa;
        const v = el.type === "checkbox" ? el.checked : Math.round((Number(String(el.value).replace(",", ".")) || 0) * 100);
        ajustarCaixa(this.lojaId, { [c]: v });
        return;
      }
      else if (el.dataset.paraLinha != null) { const l = this.carrinho[Number(el.dataset.paraLinha)]; l.para = el.value; l.alvo = ""; }
      else if (el.dataset.alvoLinha != null) this.carrinho[Number(el.dataset.alvoLinha)].alvo = el.value;
      else if (el.dataset.materialLinha != null) { const l = this.carrinho[Number(el.dataset.materialLinha)]; l.material = el.value || undefined; if (!l.material) delete l.meusPrimeiro; }
      else if (el.dataset.meusLinha != null) this.carrinho[Number(el.dataset.meusLinha)].meusPrimeiro = el.checked;
      else if (el.dataset.levarLinha != null) this.carrinho[Number(el.dataset.levarLinha)].levar = el.checked;
      else return;
      this.render();
    });
    // Calculadora de forja: soltar um item (Mestre)
    this.element.addEventListener("dragover", (ev) => { if (ev.target.closest?.(".lj-forja-soltar")) ev.preventDefault(); });
    this.element.addEventListener("drop", async (ev) => {
      if (!ev.target.closest?.(".lj-forja-soltar") || !game.user.isGM) return;
      ev.preventDefault(); ev.stopPropagation();
      let d; try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      const doc = d?.uuid ? await fromUuid(d.uuid) : null;
      if (doc?.documentName !== "Item") return ui.notifications.warn("Solte um item (compêndio, aba Itens ou ficha de alguém).");
      const cat = loja(this.lojaId);
      const t = tempoDoDoc(cat, doc, { runa: ehRuna(doc) });
      if (!t) return ui.notifications.warn("Não consegui calcular este item (o módulo de Durabilidade está ativo?).");
      const fmtH = (h) => `${(Math.round(h * 10) / 10).toLocaleString("pt-BR")} h`;
      const RANKS = ["Destreinado", "Treinado", "Especialista", "Mestre", "Lendário"];
      this.calcForja = { lojaId: this.lojaId, nome: doc.name, img: doc.img, ...t, horasTxt: fmtH(t.horas),
        partes: t.partes.map(p => ({ ...p, horasTxt: fmtH(p.horas), rank: RANKS[p.exigido] })) };
      this.render();
    });
    // Vender: arrastar itens da ficha
    this.element.addEventListener("dragover", (ev) => { if (ev.target.closest?.(".lj-vender-soltar")) ev.preventDefault(); });
    this.element.addEventListener("drop", async (ev) => {
      if (!ev.target.closest?.(".lj-vender-soltar")) return;
      ev.preventDefault();
      let d; try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      const item = d?.uuid ? await fromUuid(d.uuid) : null;
      if (item?.documentName !== "Item" || !item.parent) return ui.notifications.warn("Arraste um item da ficha do personagem.");
      if (!item.parent.isOwner) return ui.notifications.warn("Esse item não é seu.");
      if (!podeVender(item)) return ui.notifications.warn(`${item.name} não pode ser vendido.`);
      if (item.type === "backpack" && item.contents?.size) return ui.notifications.warn("Esvazie o recipiente antes de vender.");
      if (this.venda.length && this.vendedor && this.vendedor !== item.parent.id) this.venda = [];
      this.vendedor = item.parent.id;
      const ja = this.venda.find(l => l.itemId === item.id);
      if (!ja) this.venda.push({ itemId: item.id, qtd: Number(item.system?.quantity ?? 1) });
      this.render();
    });
  }

  async #contextoVenda(cat, gm) {
    const ator = game.actors.get(this.vendedor);
    const linhas = [];
    let mercado = 0, estimado = 0;
    for (const [k, l] of this.venda.entries()) {
      const it = ator?.items.get(l.itemId);
      if (!it) continue;
      const max = Number(it.system?.quantity ?? 1);
      l.qtd = Math.min(l.qtd, max);
      const m = precoMercado(it, l.qtd), pct = pctPadrao(cat, it.type);
      mercado += m; estimado += Math.round(m * pct / 100);
      linhas.push({ k, nome: it.name, img: it.img, qtd: l.qtd, max, varios: max > 1, mercado: formatarPC(m), paga: formatarPC(Math.round(m * pct / 100)), pct });
    }
    const v = { linhas, ator: ator?.name ?? "", mercado: formatarPC(mercado), estimado: formatarPC(estimado), obs: this.obsVenda,
      pct: Number(cat.pctCompra ?? 50), compra: cat.compra !== false,
      querMoedas: this.querMoedas, pctCredito: Number(cat.pctCredito) > 0 ? Number(cat.pctCredito) : null,
      negocia: ator ? estadoNegociacao(cat, ator, "venda") : null };
    if (v.negocia?.hoje?.ajuste) v.estimado = formatarPC(Math.round(estimado * (1 + v.negocia.hoje.ajuste / 100)));
    if (!gm) {
      v.minhas = ofertasDaLoja(this.lojaId, game.user.id).map(o => ({ id: o.id, ator: game.actors.get(o.ator)?.name ?? "",
        itens: o.itens.map(i => `${i.qtd > 1 ? `${i.qtd}× ` : ""}${i.nome}`).join(", ") }));
      return v;
    }
    const cx = caixaAtual(this.lojaId);
    const bruto = (game.settings.get(MODULO, "caixas") ?? {})[this.lojaId] ?? {};
    v.caixa = { usar: !!cx, atual: cx ? po(cx.atual) : po(bruto.valor ?? 0), max: po(cx?.max ?? bruto.max ?? 0), porDia: po(cx?.porDia ?? bruto.porDia ?? 0),
      somarVendas: (cx?.somarVendas ?? bruto.somarVendas) !== false, deve: cx && cx.atual < 0,
      txt: cx ? (cx.atual < 0 ? `−${formatarPC(-cx.atual)}` : formatarPC(cx.atual)) : "sem limite" };
    const cartas = cartasDaLoja(this.lojaId);
    v.cartas = cartas.map(c => ({ ator: c.ator.name, valor: formatarPC(c.valor), atorId: c.ator.id, itemId: c.item.id }));
    v.totalCartas = formatarPC(cartas.reduce((s, c) => s + c.valor, 0));
    v.temEstoque = !!cat.estoqueUuid;
    v.ofertas = ofertasDaLoja(this.lojaId).map(o => {
      const total = totalOferta(cat, o);
      return {
        id: o.id, ator: game.actors.get(o.ator)?.name ?? "?", jogador: game.users.get(o.uid)?.name ?? "", obs: o.obs,
        total: formatarPC(total), falta: cx ? cx.atual < total : false,
        mercado: formatarPC(o.itens.reduce((s, i) => s + i.mercado, 0)),
        itens: o.itens.map((i, k) => ({ k, nome: i.nome, img: i.img, qtd: i.qtd, mercado: formatarPC(i.mercado),
          pct: i.pct ?? pctPadrao(cat, i.tipo), manual: i.manual != null ? po(i.manual) : "", valor: formatarPC(valorLinha(cat, i)), temManual: i.manual != null }))
      };
    });
    return v;
  }

  static #aba(ev, alvo) { this.aba = alvo.dataset.id; this.busca = ""; this.render(); }
  static async #favoritar() {
    await alternarFavoritaDoUsuario(this.lojaId);
    this.render();
  }

  static async #lojista() {
    const cat = loja(this.lojaId);
    const a = cat?.lojistaUuid ? await fromUuid(cat.lojistaUuid) : null;
    if (!a) return;
    try {
      const { lerNPC } = await import("../conhecidos/dados.js");
      const { abrirCartao } = await import("../conhecidos/cartao.js");
      if (lerNPC(a.id)) return abrirCartao(a.id);
    } catch (e) { console.warn(e); }
    if (game.user.isGM) a.sheet.render(true);
  }
  static async #exportar() { await exportarLojas(); }
  static #caixa() { this.aba = "_vender"; this.render(); }
  static #tirarVenda(ev, alvo) { this.venda.splice(Number(alvo.dataset.k), 1); this.render(); }
  static async #oferecer() {
    if (!this.venda.length) return;
    const q = String(this.querMoedas ?? "").trim();
    await enviarOferta({ lojaId: this.lojaId, atorId: this.vendedor, linhas: this.venda, obs: this.obsVenda,
      querMoedas: q === "" ? null : Math.round((Number(q.replace(",", ".")) || 0) * 100) });
    this.venda = []; this.obsVenda = ""; this.querMoedas = ""; this.render();
  }
  static #cancelarOferta(ev, alvo) { cancelarOferta(alvo.dataset.id); }
  static async #aceitarOferta(ev, alvo) { await aceitarOferta(alvo.dataset.id); }
  static async #recusarOferta(ev, alvo) { await recusarOferta(alvo.dataset.id); }
  static #limparForja() { this.calcForja = null; this.render(); }
  static async #pagarCartas() { await pagarCartas(this.lojaId); this.render(); }

  /** Mestre: carta de crédito à mão (ex.: a loja já devia antes do módulo). */
  static async #novaCarta() {
    const cat = loja(this.lojaId);
    const fundo = fundoDoGrupo();
    const atores = [...(fundo ? [fundo] : []), ...personagensDoGrupo().filter(a => a.id !== fundo?.id)];
    if (!atores.length) return ui.notifications.warn("Nenhum personagem ou fundo do grupo para receber a carta.");
    const r = await foundry.applications.api.DialogV2.prompt({
      window: { title: `Nova carta de crédito — ${cat?.nome}` },
      content: `<div class="rotr-form"><p>${cat?.dono ?? cat?.nome} fica devendo este valor a quem receber a carta.</p>
        <label>Para quem <select name="ator">${atores.map(a => `<option value="${a.id}">${foundry.utils.escapeHTML(a.name)}</option>`).join("")}</select></label>
        <label>Valor (po) <input type="number" name="po" min="0" step="any" value="0" autofocus></label></div>`,
      ok: { label: "Criar carta", callback: (e, btn) => ({ ator: btn.form.elements.ator.value, po: Number(btn.form.elements.po.value) || 0 }) },
      rejectClose: false
    });
    if (!r || !(r.po > 0)) return;
    await criarCarta(game.actors.get(r.ator), cat, Math.round(r.po * 100));
    this.render();
  }

  /** Mestre: muda o valor de uma carta aberta (0 apaga). */
  static async #editarCarta(ev, alvo) {
    const cat = loja(this.lojaId);
    const item = game.actors.get(alvo.dataset.ator)?.items.get(alvo.dataset.item);
    if (!item) return;
    const atual = (Number(item.getFlag(MODULO, "carta")?.valor) || 0) / 100;
    const r = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Valor da carta de crédito" },
      content: `<div class="rotr-form"><label>Valor (po) <input type="number" name="po" min="0" step="any" value="${atual}" autofocus></label>
        <p class="lj-dica">0 apaga a carta.</p></div>`,
      ok: { label: "Salvar", callback: (e, btn) => Number(btn.form.elements.po.value) },
      rejectClose: false
    });
    if (r == null || Number.isNaN(r)) return;
    await definirCarta(item, cat, Math.round(r * 100));
    this.render();
  }
  static async #abrirEstoque() { (await estoqueDaLoja(this.lojaId))?.sheet.render(true); this.render(); }

  /** Descrição completa do item (do compêndio) para o jogador ler antes de pedir. */
  static async #detalhe(ev, alvo) {
    const cat = loja(this.lojaId);
    const e = cat?.itens.find(x => x.id === alvo.dataset.id);
    if (!e) return;
    const ref = e.item ? await resolverItem(e.item) : null;
    let doc = ref ? await fromUuid(ref.uuid) : null;
    if (!doc && e.dados) doc = new CONFIG.Item.documentClass(foundry.utils.deepClone(e.dados));
    const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    const desc = doc?.system?.description?.value ? await TE.enrichHTML(doc.system.description.value, { relativeTo: doc, secrets: game.user.isGM }) : "";
    const verEfeitos = game.user.isGM || cat.mostrarEfeitos !== false;
    let descMagia = "";
    if (e.magia) {
      const mg = await acharMagia(e.magia);
      if (mg) descMagia = `<h3><i class="fa-solid fa-wand-magic-sparkles"></i> ${foundry.utils.escapeHTML(mg.name)} (${e.magia.rank}º nível)</h3>${await TE.enrichHTML(mg.system?.description?.value ?? "", { relativeTo: mg })}`;
    }
    const nivel = doc?.system?.level?.value;
    const tracos = (doc?.system?.traits?.value ?? []).map(t => CONFIG.PF2E?.itemTraits?.[t] ? game.i18n.localize(CONFIG.PF2E.itemTraits[t]) : t);
    await DialogV2.prompt({
      window: { title: e.nome, icon: "fa-solid fa-circle-info" },
      classes: ["rotr-dlg"],
      position: { width: 560 },
      content: `<div class="rotr-detalhe-topo">${(e.img ?? ref?.img) ? `<img src="${e.img ?? ref.img}" alt="">` : ""}
          <div><b>${foundry.utils.escapeHTML(e.nome)}</b>${doc && doc.name !== e.nome ? `<br><small>${foundry.utils.escapeHTML(doc.name)}</small>` : ""}
          ${nivel != null ? `<br><small>Nível ${nivel}${tracos.length ? ` · ${tracos.map(t => foundry.utils.escapeHTML(t)).join(", ")}` : ""}</small>` : ""}</div></div>
        ${e.desc ? `<p><em>${foundry.utils.escapeHTML(e.desc)}</em></p>` : ""}
        ${verEfeitos && e.efeito ? `<p><b><i class="fa-solid fa-star"></i> ${foundry.utils.escapeHTML(e.efeito.nome)}:</b> ${foundry.utils.escapeHTML(e.efeito.texto ?? "")}</p>` : ""}
        ${desc || descMagia ? `<div class="rotr-detalhe-desc">${descMagia}${desc}</div>` : (doc ? "" : "<p>Sem mais detalhes.</p>")}`,
      ok: { label: "Fechar" },
      rejectClose: false
    });
  }

  static #add(ev, alvo) {
    const cat = loja(this.lojaId);
    const e = cat?.itens.find(x => x.id === alvo.dataset.id);
    if (!e) return;
    if (!this.comprador) return ui.notifications.warn("Escolha (ou vincule) um personagem para comprar.");
    const noCarrinho = this.carrinho.filter(l => l.entrada === e.id).reduce((s, l) => s + l.qtd, 0);
    if (e.estoque != null && !e.reposicao && !e.dias && noCarrinho >= e.estoque) return ui.notifications.warn(e.estoque ? `Só tem ${e.estoque}.` : "Esgotado.");
    const existente = !e.alvo && this.carrinho.find(l => l.entrada === e.id && l.para === this.comprador);
    if (existente) existente.qtd++;
    else this.carrinho.push({ entrada: e.id, qtd: 1, para: this.comprador, alvo: "" });
    this.render();
  }
  static #mais(ev, alvo) {
    const l = this.carrinho[Number(alvo.dataset.i)];
    const e = loja(this.lojaId)?.itens.find(x => x.id === l.entrada);
    const noCarrinho = this.carrinho.filter(x => x.entrada === l.entrada).reduce((s, x) => s + x.qtd, 0);
    if (e?.estoque != null && !e.reposicao && !e.dias && noCarrinho >= e.estoque) return ui.notifications.warn(`Só tem ${e.estoque}.`);
    l.qtd++; this.render();
  }
  static #menos(ev, alvo) {
    const l = this.carrinho[Number(alvo.dataset.i)];
    if (--l.qtd <= 0) this.#remover(Number(alvo.dataset.i));
    this.render();
  }
  static #tirar(ev, alvo) { this.#remover(Number(alvo.dataset.i)); this.render(); }
  /** Remove a linha e corrige quem apontava para linhas deste pedido. */
  #remover(k) {
    this.carrinho.splice(k, 1);
    for (const l of this.carrinho) {
      const m = /^linha:(\d+)$/.exec(l.alvo ?? "");
      if (!m) continue;
      const n = Number(m[1]);
      l.alvo = n === k ? "" : n > k ? `linha:${n - 1}` : l.alvo;
    }
  }

  static async #pedir() {
    if (!this.carrinho.length) return;
    const pag = this.pagador === "grupo" ? fundoDoGrupo() : game.actors.get(this.comprador);
    const ids = new Set(this.#fontesDivisao(pag).map(a => a.id));
    const divisao = this.dividir ? Object.entries(this.divisao).filter(([id, v]) => ids.has(id) && v > 0).map(([ator, valor]) => ({ ator, valor })) : [];
    await enviarPedido({
      loja: this.lojaId, comprador: this.comprador, pagador: this.pagador,
      linhas: this.carrinho.map(l => ({ ...l })), obs: this.obs, usarCredito: this.usarCredito, divisao
    });
    this.carrinho = []; this.obs = ""; this.divisao = {}; this.dividir = false;
    this.render();
  }

  static async #abrirFechar() {
    const aberta = await abrirFecharLoja(this.lojaId);
    ui.notifications.info(`${loja(this.lojaId)?.nome}: ${aberta ? "aberta para os jogadores" : "fechada"}.`);
  }

  static #editar() { abrirEditorLoja(this.lojaId); }

  static async #prazo(ev, alvo) { await ajustarPrazo(alvo.dataset.id, Number(alvo.dataset.dias)); }

  static async #editarJSON() {
    const cat = loja(this.lojaId);
    const r = await DialogV2.wait({
      window: { title: `Editar catálogo: ${cat.nome}`, resizable: true },
      position: { width: 760 },
      content: `<div class="rotr-form"><p class="hint">Catálogo em JSON (seções, itens, preços em gp/sp/cp, efeitos com "regras" do PF2e). Salvar guarda a sua versão no mundo; "Restaurar" volta ao catálogo do módulo.</p>
        <textarea name="json" style="width:100%;height:60vh;font-family:monospace;font-size:12px">${foundry.utils.escapeHTML(JSON.stringify(cat, null, 2))}</textarea></div>`,
      buttons: [
        { action: "salvar", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true, callback: (e, btn) => btn.form.elements.json.value },
        ...(lojaPadrao(this.lojaId) ? [{ action: "restaurar", label: "Restaurar o padrão", icon: "fa-solid fa-rotate-left" }] : []),
        { action: "cancelar", label: "Cancelar" }
      ],
      rejectClose: false
    });
    if (r === "restaurar") { await restaurarLoja(this.lojaId); return; }
    if (!r || r === "cancelar") return;
    try {
      const novo = JSON.parse(r);
      if (!novo.id || !Array.isArray(novo.itens)) throw new Error("faltam id ou itens");
      novo.id = this.lojaId;
      await salvarLoja(novo);
      ui.notifications.info("Catálogo salvo.");
    } catch (e) { ui.notifications.error(`JSON inválido: ${e.message}`); }
  }

  static async #entregar(ev, alvo) { await entregarEncomenda(alvo.dataset.id); }
  static async #cancelar(ev, alvo) {
    const ok = await DialogV2.confirm({ window: { title: "Cancelar encomenda" }, content: "<p>Cancelar esta encomenda? As moedas não voltam sozinhas.</p>", rejectClose: false });
    if (ok) await cancelarEncomenda(alvo.dataset.id);
  }
}

export function abrirLoja(id, aba = null) {
  const cat = loja(id);
  if (!cat) return ui.notifications.warn(`Loja "${id}" não encontrada.`);
  if (!game.user.isGM && !lojaAberta(id)) return ui.notifications.warn(`${cat.nome} está fechada no momento.`);
  if (game.user.isGM && lojasComAbas()) return abrirLojaEmAba(id, aba);
  const ja = foundry.applications.instances?.get(`rotr-loja-${id}`);
  if (ja) { if (aba) ja.aba = aba; return ja.render({ force: true }).then(() => ja.bringToFront?.()); }
  const j = new JanelaLoja(id);
  if (aba) j.aba = aba;
  return j.render({ force: true });
}

/** Lista das lojas (as abertas, para os jogadores). */
/** Grava as lojas do mundo num arquivo dentro da pasta do módulo (para revisão fora do Foundry). */
export async function exportarLojas() {
  if (!game.user.isGM) return;
  const FP = foundry.applications.apps.FilePicker.implementation;
  const pasta = `modules/${MODULO}/exportes`;
  try { await FP.createDirectory("data", pasta); } catch { /* já existe */ }
  const dados = {
    exportadoEm: new Date().toISOString(), mundo: game.world.id, modulo: game.modules.get(MODULO)?.version,
    lojas: game.settings.get(MODULO, "lojas"), caixas: game.settings.get(MODULO, "caixas"),
    abertas: game.settings.get(MODULO, "lojasAbertas"), versoes: game.settings.get(MODULO, "lojasVersoes"),
    nomes: Object.fromEntries(todasLojas().map(c => [c.id, c.nome]))
  };
  const arq = new File([JSON.stringify(dados, null, 2)], "lojas.json", { type: "application/json" });
  await FP.upload("data", pasta, arq, {}, { notify: false });
  ui.notifications.info(`Lojas exportadas para ${pasta}/lojas.json.`);
}

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lista das lojas (as abertas, para os jogadores), com busca e filtro por tipo. */
export async function escolherLoja() {
  const gm = game.user.isGM;
  const veAlguma = (c) => (c.secoes ?? []).some(s => !s.secreta || (s.visivelPara ?? []).includes(game.user.id));
  const favs = favoritasDoUsuario();
  const base = todasLojas().filter(c => gm || (lojaAberta(c.id) && veAlguma(c)));
  const ordemBase = new Map(ordenarLojas(base, []).map((c, i) => [c.id, i]));
  const lista = ordenarLojas(base, favs);
  if (!lista.length && !gm) return ui.notifications.info("Nenhuma loja aberta no momento.");
  if (lista.length === 1 && !gm) return abrirLoja(lista[0].id);
  const cats = [...new Set(lista.map(c => c.categoria || "Outras"))].sort();
  const h = foundry.utils.escapeHTML;
  const linhas = lista.map(c => {
    const aberta = lojaAberta(c.id), cat = c.categoria || "Outras";
    const fav = ehFavorita(favs, c.id);
    return `<a class="rotr-ll-loja ${aberta ? "" : "fechada"}" data-escolher="${h(c.id)}" data-cat="${h(cat)}" data-aberta="${aberta ? 1 : 0}"
      data-favorita="${fav ? 1 : 0}" data-ordem="${ordemBase.get(c.id)}"
      data-busca="${h(semAcento(`${c.nome} ${c.dono ?? ""} ${cat} ${c.local ?? ""}`))}">
      <i class="rotr-ll-fav ${fav ? "fa-solid on" : "fa-regular"} fa-star" data-fav="${h(c.id)}" data-tooltip="Favorita: fica sempre no topo"></i>
      ${c.img ? `<img src="${h(c.img)}" alt="">` : `<i class="fa-solid fa-store"></i>`}
      <span><b>${h(c.nome)}</b><small>${h([c.dono, c.local].filter(Boolean).join(" · "))}</small></span>
      <em>${h(cat)}</em>${gm ? `<i class="fa-solid ${aberta ? "fa-door-open" : "fa-door-closed"}" data-tooltip="${aberta ? "Aberta" : "Fechada"}"></i>` : ""}</a>`;
  }).join("");
  let escolhida = null;
  const r = await DialogV2.wait({
    window: { title: "Lojas", icon: "fa-solid fa-store" },
    classes: ["rotr-dlg", "rotr-lista-lojas"], position: { width: 520 },
    content: `<div class="rotr-ll-filtros"><input type="search" name="busca" placeholder="Procurar por nome, dono, tipo…" autofocus>
        ${gm ? `<label class="rotr-marca"><input type="checkbox" name="soAbertas"> só abertas</label>` : ""}</div>
      <div class="rotr-ll-cats"><button type="button" data-cat-filtro="" class="on">Todas</button><button type="button" data-cat-filtro="_fav"><i class="fa-solid fa-star"></i> Favoritas</button>${cats.map(c => `<button type="button" data-cat-filtro="${h(c)}">${h(c)}</button>`).join("")}</div>
      <div class="rotr-dlg-lista rotr-ll-lista">${linhas}</div>`,
    buttons: [...(gm ? [{ action: "_nova", label: "Nova loja", icon: "fa-solid fa-plus" }, { action: "_modelos", label: "Lojas prontas", icon: "fa-solid fa-shop" }, { action: "_diarios", label: "Conferir pelos diários", icon: "fa-solid fa-book-open" }, { action: "_exportar", label: "Exportar", icon: "fa-solid fa-file-export" }] : []), { action: "_fechar", label: "Fechar" }],
    render: (ev, dlg) => {
      const el = dlg.element ?? ev?.target?.element;
      if (!el) return;
      let cat = "";
      const filtrar = () => {
        const q = semAcento(el.querySelector("[name=busca]").value).trim();
        const so = el.querySelector("[name=soAbertas]")?.checked;
        el.querySelectorAll(".rotr-ll-loja").forEach(a => {
          const foraCat = cat === "_fav" ? a.dataset.favorita !== "1" : (cat && a.dataset.cat !== cat);
          a.hidden = foraCat || (q && !a.dataset.busca.includes(q)) || (so && a.dataset.aberta !== "1");
        });
      };
      el.querySelector("[name=busca]").addEventListener("input", filtrar);
      el.querySelector("[name=soAbertas]")?.addEventListener("change", filtrar);
      el.querySelectorAll("[data-cat-filtro]").forEach(b => b.addEventListener("click", () => {
        cat = b.dataset.catFiltro;
        el.querySelectorAll("[data-cat-filtro]").forEach(x => x.classList.toggle("on", x === b));
        filtrar();
      }));
      // Estrela: marca/desmarca sem fechar a lista e reordena (favoritas no topo)
      const reordenar = () => {
        const caixa = el.querySelector(".rotr-ll-lista");
        [...caixa.querySelectorAll(".rotr-ll-loja")]
          .sort((x, y) => (y.dataset.favorita - x.dataset.favorita) || (x.dataset.ordem - y.dataset.ordem))
          .forEach(a => caixa.append(a));
      };
      el.querySelectorAll("[data-fav]").forEach(est => est.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        const on = await alternarFavoritaDoUsuario(est.dataset.fav);
        est.classList.toggle("on", on); est.classList.toggle("fa-solid", on); est.classList.toggle("fa-regular", !on);
        est.closest(".rotr-ll-loja").dataset.favorita = on ? "1" : "0";
        reordenar(); filtrar();
      }));
      el.querySelectorAll("[data-escolher]").forEach(a => a.addEventListener("click", (e) => {
        if (e.target.closest("[data-fav]")) return;
        e.preventDefault(); escolhida = a.dataset.escolher; dlg.close();
      }));
    },
    rejectClose: false
  });
  if (r === "_nova") return novaLoja();
  if (r === "_modelos") return (await import("./modelos.js")).janelaModelos();
  if (r === "_diarios") return (await import("./associar.js")).janelaAssociar();
  if (r === "_exportar") return exportarLojas();
  if (escolhida) abrirLoja(escolhida);
}

// =============================================================================
// Mestre: uma janela "Lojas" com uma aba por loja (separada do Diário)
// =============================================================================

const lojasComAbas = () => { try { return game.settings.get(MODULO, "lojasAbas"); } catch { return false; } };
let janelaLojas = null;
const tela = () => ({ width: window.innerWidth, height: window.innerHeight });

/** Estado inicial dos campos de uma loja (igual ao de uma janela nova). */
function estadoLojaPadrao() {
  return {
    aba: null, carrinho: [], pagador: "personagem", comprador: personagensDoGrupo()[0]?.id ?? "",
    obs: "", venda: [], usarCredito: true, obsVenda: "", vendedor: undefined, busca: ""
  };
}

export class JanelaLojasAbas extends JanelaLoja {
  constructor(lojaId, options = {}) {
    const salvo = game.user.getFlag(MODULO, "lojasAbas") ?? {};
    const pos = Abas.posicaoBoa(salvo.posicao, tela());
    super(lojaId, foundry.utils.mergeObject({ id: "rotr-lojas", position: pos }, options));
    this.abasLojas = Abas.limpar(Abas.normalizarEstado(salvo), id => !!loja(id));
    this.porLoja = {}; this.posBoa = pos;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-lojas-abas"],
    window: { title: "Lojas", icon: "fa-solid fa-store" },
    actions: {
      lojaAba: JanelaLojasAbas.#lojaAba,
      lojaFechar: JanelaLojasAbas.#lojaFechar,
      lojaNova: () => escolherLoja()
    }
  };

  static PARTS = {
    abasLojas: { template: `modules/regras-casa-cidade/templates/lojas-abas.hbs` },
    ...JanelaLoja.PARTS
  };

  get title() { return "Lojas"; }

  #salvarDepois = foundry.utils.debounce(() => {
    // Minimizada, fechando ou solta noutra janela do navegador: fica o tamanho de antes
    const p = this.position ?? {}; if (this.rendered && !this.minimized && this.element?.ownerDocument === document && p.width >= 640 && p.height >= 420) this.posBoa = { left: p.left, top: p.top, width: p.width, height: p.height };
    const { left, top, width, height } = this.posBoa ?? {};
    game.user.setFlag(MODULO, "lojasAbas", { abas: this.abasLojas.abas, ativa: this.abasLojas.ativa, posicao: { left, top, width, height } });
  }, 500);

  _onPosition(position) { super._onPosition?.(position); this.#salvarDepois(); }

  /** Mostra a loja `id` (guardando carrinho, aba e busca da que estava na tela). */
  #mostrar(id) {
    if (id === this.lojaId) return;
    const atual = Object.fromEntries(ESTADO_LOJA.map(k => [k, this[k]]));
    const r = trocarLoja(this.porLoja, this.lojaId, atual, id, estadoLojaPadrao);
    this.porLoja = r.porLoja;
    Object.assign(this, r.estado);
    this.lojaId = id;
  }

  /** Aplica uma mudança nas abas, troca a loja visível e redesenha (ou fecha se não sobrou nenhuma). */
  async mudarAbas(fn) {
    this.abasLojas = fn(this.abasLojas);
    this.#salvarDepois();
    const ativa = this.abasLojas.abas.find(a => a.id === this.abasLojas.ativa) ?? this.abasLojas.abas[0];
    if (!ativa) return this.close();
    this.abasLojas.ativa = ativa.id;
    this.#mostrar(ativa.uuid);
    return this.render({ force: true, ...(this.rendered ? {} : { position: Abas.posicaoBoa(this.posBoa, tela()) }) });
  }

  /** Ctrl+W: fecha a aba da loja que está na tela. */
  fecharAbaAtiva() { if (this.abasLojas.ativa) return this.mudarAbas(s => Abas.fechar(s, this.abasLojas.ativa)); }

  async abrirAba(id, aba = null) {
    await this.mudarAbas(s => Abas.abrir(s, id));
    if (aba) { this.aba = aba; await this.render(); }
    this.bringToFront?.();
  }

  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    ctx.abasLojas = this.abasLojas.abas.map(a => ({
      id: a.id, nome: loja(a.uuid)?.nome ?? "(loja removida)", ativa: a.id === this.abasLojas.ativa,
      aberta: lojaAberta(a.uuid)
    }));
    return ctx;
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    const el = this.element;
    el.addEventListener("auxclick", (ev) => {
      const aba = ev.target.closest(".rl-aba");
      if (aba && ev.button === 1) { ev.preventDefault(); this.mudarAbas(s => Abas.fechar(s, aba.dataset.id)); }
    });
    el.addEventListener("dragstart", (ev) => {
      const aba = ev.target.closest?.(".rl-aba");
      if (aba) ev.dataTransfer.setData("text/rotr-loja-aba", aba.dataset.id);
    });
    el.addEventListener("dragover", (ev) => { if (ev.target.closest?.(".rl-aba")) ev.preventDefault(); });
    el.addEventListener("drop", (ev) => {
      const alvo = ev.target.closest?.(".rl-aba");
      if (!alvo || !(ev.dataTransfer?.types ?? []).includes("text/rotr-loja-aba")) return;
      ev.preventDefault();
      const id = ev.dataTransfer.getData("text/rotr-loja-aba");
      const destino = this.abasLojas.abas.findIndex(a => a.id === alvo.dataset.id);
      this.mudarAbas(s => Abas.mover(s, id, destino));
    });
  }

  static #lojaAba(ev, alvo) {
    if (ev.target.closest(".rl-fechar")) return;
    this.mudarAbas(s => Abas.focar(s, alvo.dataset.id));
  }
  static #lojaFechar(ev, alvo) { ev.stopPropagation(); this.mudarAbas(s => Abas.fechar(s, alvo.dataset.id)); }
}

/** Mestre: abre (ou foca) a loja numa aba da janela "Lojas". */
export function abrirLojaEmAba(id, aba = null) {
  janelaLojas ??= new JanelaLojasAbas(id);
  return janelaLojas.abrirAba(id, aba);
}
