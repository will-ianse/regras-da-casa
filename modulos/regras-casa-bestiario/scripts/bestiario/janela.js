// =============================================================================
// Bestiário — janela: grade de miniaturas e página da criatura
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { FORMAS, TIPOS_ENSINO, montarVisao, nomeVisivel, textoBusca, combinaBusca, passaFiltros } from "./regras.js";
import { todas, entrada, opcoes, atorDaEntrada, registrarEncontro, revelar, removerEntrada, salvarDoGrupo,
  notasMestre, salvarNotasMestre, estimarEntrada } from "./dados.js";
import { fichaDoAtor } from "./ficha.js";
import { pedirTeste, anunciar } from "./recordar.js";
import { trechos } from "../../../rotr-sistemas-casa/scripts/diario/marcar.js";
import { abrirImagem } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
/** Outras partes do módulo que têm o que dizer na aba Saber: (entrada) → [{ titulo, capitulo, html }]. */
export const fontesDeSaber = [];
const FILTROS_VAZIOS = () => ({ res: "", fraq: "", imu: "", traco: "", nivelMin: "", nivelMax: "", magias: false });

/** Texto com as palavras da busca marcadas (para nomes na grade). */
function destacar(texto, busca) {
  const t = String(texto ?? "");
  const partes = busca ? trechos(t, busca) : [];
  if (!partes.length) return h(t);
  let out = "", pos = 0;
  for (const { ini, fim } of partes) { out += h(t.slice(pos, ini)) + `<mark class="bt-marca">${h(t.slice(ini, fim))}</mark>`; pos = fim; }
  return out + h(t.slice(pos));
}

export class JanelaBestiario extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.verId = null;
    this.busca = "";
    this.tipo = "";
    this.forma = "";
    this.filtros = FILTROS_VAZIOS();
    this.mostrarFiltros = false;
    this.comoJogador = false;
    this.aba = "stats";
    this.modoRevelar = null;   // { restam, quem }
    this.novos = [];           // itens revelados ainda não anunciados
  }

  static DEFAULT_OPTIONS = {
    id: "rotr-bestiario",
    classes: ["rotr-cartao", "rotr-bestiario"],
    window: { title: "Bestiário", icon: "fa-solid fa-dragon", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 1000), height: Math.min(window.innerHeight - 80, 780) },
    actions: {
      sugerir() { if (game.user.isGM) return import("./escolher.js").then(m => m.escolherInfos(this.verId, { n: this.modoRevelar?.restam || 1, quem: this.modoRevelar?.quem ?? "" })); },
      abrir: JanelaBestiario.#abrir, voltar: JanelaBestiario.#voltar, tipo: JanelaBestiario.#tipo,
      forma: JanelaBestiario.#forma, filtros: JanelaBestiario.#alternarFiltros, limpar: JanelaBestiario.#limpar,
      olho: JanelaBestiario.#olho, olhoBloco: JanelaBestiario.#olhoBloco, comoJogador: JanelaBestiario.#comoJogador,
      aba: JanelaBestiario.#aba, nomeGrupo: JanelaBestiario.#nomeGrupo, pedirTeste: JanelaBestiario.#pedirTeste,
      anunciar: JanelaBestiario.#anunciar, remover: JanelaBestiario.#remover, encontro: JanelaBestiario.#encontro,
      ficha: JanelaBestiario.#ficha, zoom: JanelaBestiario.#zoom, opcoes: () => editarOpcoes(), estimar: JanelaBestiario.#estimar, fimRevelar: JanelaBestiario.#fimRevelar
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-bestiario/templates/bestiario.hbs`, scrollable: [".bt-grade", ".bt-pagina-corpo", ".bt-lado-filtros"] } };

  rotrBestiario = true;
  get gmVendo() { return game.user.isGM && !this.comoJogador; }

  /** Itens que valem para quem olha (Mestre: a ficha; jogador ou "ver como jogador": o revelado). */
  async #itensDe(e) {
    if (this.gmVendo) {
      const actor = await atorDaEntrada(e);
      const ficha = actor ? fichaDoAtor(actor) : null;
      if (ficha) return { itens: ficha.itens, ficha, actor };
    }
    const porAlto = Object.values(e.estimado ?? {}).filter(i => !(i.k in (e.revelado ?? {})));
    return { itens: [...Object.values(e.revelado ?? {}), ...porAlto], ficha: null, actor: game.user.isGM ? await atorDaEntrada(e) : null };
  }

  async _prepareContext() {
    const gm = game.user.isGM;
    const base = { gm, gmVendo: this.gmVendo, comoJogador: this.comoJogador, busca: this.busca };
    if (this.verId && entrada(this.verId)) return { ...base, pagina: await this.#contextoPagina(entrada(this.verId)) };
    this.verId = null;
    return { ...base, grade: await this.#contextoGrade() };
  }

  async #contextoGrade() {
    const tiposPF = CONFIG.PF2E?.creatureTypes ?? {};
    const linhas = [];
    if (game.user.isGM) await this.#carregarDoCompendio();
    for (const e of Object.values(todas())) {
      const { itens, actor } = await this.#itensDe(e);
      const tipos = itens.filter(i => i.bloco === "traco" && i.slug in tiposPF).map(i => i.slug);
      linhas.push({ e, itens, actor, tipos });
    }
    // Contagem por tipo (lateral) e opções dos filtros, antes de filtrar
    const contagem = {};
    for (const l of linhas) for (const t of (l.tipos.length ? l.tipos : ["_"])) contagem[t] = (contagem[t] ?? 0) + 1;
    const opcoesDe = (bloco, campo = "tipo") => {
      const m = new Map();
      for (const l of linhas) for (const i of l.itens) if (i.bloco === bloco && i[campo]) m.set(i[campo], i.txt.replace(/\s+\d+$/, ""));
      return [...m].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome));
    };
    const f = this.filtros;
    const num = (v) => (v === "" || v == null ? NaN : Number(v));
    const filtro = { ...f, nivelMin: num(f.nivelMin), nivelMax: num(f.nivelMax) };
    const cartas = linhas.filter(l => {
      if (this.tipo === "_" ? l.tipos.length : this.tipo && !l.tipos.includes(this.tipo)) return false;
      if (this.forma && !l.e.formas?.[this.forma]) return false;
      if (!passaFiltros(l.itens, filtro)) return false;
      const extra = this.gmVendo ? `${l.actor?.name ?? ""} ${notasMestre(l.actor)}` : "";
      return !this.busca.trim() || combinaBusca(textoBusca(l.e, l.itens, extra), this.busca);
    }).map(l => {
      const nome = this.gmVendo && !l.e.nomeGrupo ? (l.actor?.name ?? nomeVisivel(l.e)) : nomeVisivel(l.e);
      const verdadeiro = this.gmVendo ? l.actor?.name : l.e.revelado?.nome?.txt;
      const imgRev = l.e.revelado?.img?.src;
      return {
        id: l.e.id, nomeHTML: destacar(nome, this.busca),
        verdadeiroHTML: verdadeiro && verdadeiro !== nome ? destacar(verdadeiro, this.busca) : "",
        img: imgRev ?? (this.gmVendo ? l.actor?.img : null), imgOculta: this.gmVendo && !imgRev,
        nivel: l.itens.find(i => i.k === "nivel")?.txt ?? "",
        formas: Object.keys(l.e.formas ?? {}).filter(k => FORMAS[k]).map(k => ({ ...FORMAS[k], n: l.e.formas[k] })),
        quando: l.e.atualizado ?? l.e.criado ?? 0
      };
    }).sort((a, b) => a.nomeHTML.localeCompare(b.nomeHTML));
    const tipos = Object.entries(contagem).filter(([t]) => t !== "_")
      .map(([id, n]) => ({ id, n, nome: game.i18n.localize(tiposPF[id] ?? id), ativo: this.tipo === id }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    if (contagem._) tipos.push({ id: "_", n: contagem._, nome: "Tipo desconhecido", ativo: this.tipo === "_" });
    const sel = (lista, v) => lista.map(o => ({ ...o, sel: o.id === v }));
    return {
      cartas, total: linhas.length, tipos, todosAtivo: !this.tipo,
      formas: Object.entries(FORMAS).map(([id, x]) => ({ id, ...x, ativa: this.forma === id })),
      mostrarFiltros: this.mostrarFiltros, temFiltro: Object.entries(f).some(([, v]) => v !== "" && v !== false),
      f, opRes: sel(opcoesDe("res"), f.res), opFraq: sel(opcoesDe("fraq"), f.fraq), opImu: sel(opcoesDe("imu"), f.imu),
      opTraco: sel(opcoesDe("traco", "slug"), f.traco)
    };
  }

  /** Criaturas que vieram de livros: busca as fichas de uma vez, e não uma a uma. */
  async #carregarDoCompendio() {
    const por = {};
    for (const e of Object.values(todas())) {
      const p = e.atorUuid?.startsWith("Compendium.") ? foundry.utils.parseUuid(e.atorUuid) : null;
      if (p?.collection && !p.collection.get(p.id)) (por[p.collection.collection] ??= []).push(p.id);
    }
    await Promise.all(Object.entries(por).map(([c, ids]) => game.packs.get(c)?.getDocuments({ _id__in: ids })));
  }

  async #contextoPagina(e) {
    const { itens, ficha, actor } = await this.#itensDe(e);
    const visao = montarVisao(ficha ? ficha.itens : null, e.revelado ?? {}, !!ficha, e.estimado ?? {});
    const b = visao.blocos, por = visao.por;
    const um = (k, rot) => ({ k, rot, item: por[k] ?? null });
    const algumOculto = (lista) => lista.some(i => !i.rev || (i.det && !i.det.rev));
    const blocoInfo = (id, lista) => ({ id, itens: lista, oculto: algumOculto(lista), vazio: !lista.length });
    const pedra = por.pedra ?? null;
    return {
      id: e.id,
      nome: this.gmVendo ? (actor?.name ?? nomeVisivel(e)) : nomeVisivel(e),
      nomeGrupo: e.nomeGrupo ?? "",
      nomeItem: por.nome ?? null,
      img: por.img ?? null,
      nivel: por.nivel ?? null,
      cab: blocoInfo("cab", b.cab), tracos: blocoInfo("traco", b.traco),
      lado: { ca: um("ca", "CA"), pv: um("pv", "PV"), salv: b.lado.filter(i => i.salv), oculto: algumOculto(b.lado.filter(i => i.salv)) },
      imu: blocoInfo("imu", b.imu), fraq: blocoInfo("fraq", b.fraq), res: blocoInfo("res", b.res), desl: blocoInfo("desl", b.desl),
      atr: blocoInfo("atr", b.atr), sent: blocoInfo("sent", b.sent), per: blocoInfo("per", b.per),
      atq: blocoInfo("atq", b.atq), acao: blocoInfo("acao", b.acao), pass: blocoInfo("pass", b.pass), mag: blocoInfo("mag", b.mag),
      saber: por.saber ? { ...por.saber, html: await foundry.applications.ux.TextEditor.implementation.enrichHTML(por.saber.html ?? "", { secrets: false }) } : null,
      livros: (await Promise.all(fontesDeSaber.map(f => f(e).catch(() => [])))).flat(),
      pedra, rk: ficha?.rk ?? null, familia: b.familia, porAlto: Object.keys(e.estimado ?? {}).some(k => !(k in (e.revelado ?? {}))),
      formas: Object.entries(FORMAS).map(([id, x]) => ({ id, ...x, n: e.formas?.[id] ?? 0 })),
      derrotas: e.derrotas ?? 0,
      notasGrupo: e.notasGrupo ?? "", notasMestre: game.user.isGM ? notasMestre(actor) : "",
      aba: this.aba, abas: [["stats", "Estatísticas"], ["mag", "Magias"], ["saber", "Saber"], ["notas", "Notas"]]
        .map(([id, nome]) => ({ id, nome, ativa: this.aba === id })),
      modoRevelar: this.modoRevelar, novos: this.novos.length, temFicha: !!actor
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    const el = this.element;
    if (this._focoBusca) {
      const c = el.querySelector(".bt-busca input");
      if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); }
      this._focoBusca = false;
    }
    if (this.verId && this.busca.trim()) this.#destacarPagina();
    if (this._ligadoEm === el) return;
    this._ligadoEm = el;
    const redesenhar = foundry.utils.debounce(() => { this._focoBusca = true; this.render(); }, 250);
    el.addEventListener("input", (ev) => {
      if (ev.target.name === "busca") { this.busca = ev.target.value; redesenhar(); }
    });
    el.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.dataset.filtro) {
        this.filtros[t.dataset.filtro] = t.type === "checkbox" ? t.checked : t.value;
        this.render();
      } else if (t.name === "notasGrupo") salvarDoGrupo(this.verId, "notasGrupo", t.value);
      else if (t.name === "notasMestre" && game.user.isGM) atorDaEntrada(entrada(this.verId)).then(a => salvarNotasMestre(a, t.value));
    });
    el.addEventListener("contextmenu", (ev) => {
      const c = ev.target.closest?.(".bt-carta");
      if (!c || !game.user.isGM) return;
      ev.preventDefault();
      this.#confirmarRemover(c.dataset.id);
    });
    el.addEventListener("dragover", (ev) => { if (game.user.isGM) ev.preventDefault(); });
    el.addEventListener("drop", (ev) => this.#soltar(ev));
  }

  /** Marca as palavras da busca nos textos da página da criatura. */
  #destacarPagina() {
    const raiz = this.element.querySelector(".bt-pagina-corpo");
    if (!raiz) return;
    const nos = [];
    const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => n.parentElement?.closest("script, style, mark, textarea") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    while (andar.nextNode()) nos.push(andar.currentNode);
    for (const no of nos) {
      const partes = trechos(no.nodeValue, this.busca);
      if (!partes.length) continue;
      const t = no.nodeValue, frag = document.createDocumentFragment();
      let pos = 0;
      for (const { ini, fim } of partes) {
        if (ini > pos) frag.append(t.slice(pos, ini));
        const m = document.createElement("mark"); m.className = "bt-marca"; m.textContent = t.slice(ini, fim); frag.append(m);
        pos = fim;
      }
      if (pos < t.length) frag.append(t.slice(pos));
      no.replaceWith(frag);
    }
  }

  async #soltar(ev) {
    if (!game.user.isGM) return;
    let dados;
    try { dados = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    ev.preventDefault();
    const doc = dados?.uuid ? await fromUuid(dados.uuid) : null;
    const actor = doc?.documentName === "Actor" ? doc : doc?.actor ?? null;
    if (actor?.type !== "npc") return ui.notifications.warn("Solte aqui a ficha ou o token de um NPC.");
    const formas = await escolherFormas(actor.name);
    if (!formas.length) return;
    const e = await registrarFormas(actor, formas, { tokenDoc: doc?.documentName === "Token" ? doc : null });
    if (e?.id) { this.verId = e.id; this.render(); }
  }

  async #confirmarRemover(id) {
    const e = entrada(id);
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Tirar do bestiário" },
      content: `<p>Tirar <b>${h(nomeVisivel(e))}</b> do bestiário? O que o grupo sabia dela se perde.</p>`
    });
    if (!ok) return;
    await removerEntrada(id);
    if (this.verId === id) this.verId = null;
    this.render();
  }

  /** Abre a página de uma criatura (opcional: modo de revelar com contador). */
  mostrar(id, { revelar: n = 0, quem = "" } = {}) {
    this.verId = id;
    this.aba = "stats";
    this.comoJogador = false;
    this.modoRevelar = n > 0 ? { restam: n, quem } : null;
    this.novos = [];
    return this.render({ force: true });
  }

  async #mudarRevelacao(chaves, mostrar) {
    const feitos = await revelar(this.verId, chaves, mostrar);
    if (mostrar && feitos?.length) {
      this.novos.push(...feitos);
      if (this.modoRevelar) this.modoRevelar.restam = Math.max(0, this.modoRevelar.restam - 1);
    } else if (!mostrar) this.novos = this.novos.filter(i => !chaves.includes(i.k));
    this.render();
  }

  static #abrir(ev, alvo) { this.mostrar(alvo.dataset.id); }
  static #voltar() { this.verId = null; this.modoRevelar = null; this.render(); }
  static #tipo(ev, alvo) { this.tipo = this.tipo === alvo.dataset.id ? "" : alvo.dataset.id ?? ""; this.render(); }
  static #forma(ev, alvo) { this.forma = this.forma === alvo.dataset.id ? "" : alvo.dataset.id; this.render(); }
  static #alternarFiltros() { this.mostrarFiltros = !this.mostrarFiltros; this.render(); }
  static #limpar() { this.filtros = FILTROS_VAZIOS(); this.tipo = ""; this.forma = ""; this.busca = ""; this.render(); }
  static #comoJogador() { this.comoJogador = !this.comoJogador; this.render(); }
  static #aba(ev, alvo) { this.aba = alvo.dataset.id; this.render(); }
  static #fimRevelar() { this.modoRevelar = null; this.render(); }

  static #olho(ev, alvo) {
    ev.stopPropagation();
    if (!game.user.isGM) return;
    const k = alvo.dataset.k;
    this.#mudarRevelacao([k], !(k in (entrada(this.verId)?.revelado ?? {})));
  }

  static async #olhoBloco(ev, alvo) {
    if (!game.user.isGM) return;
    const actor = await atorDaEntrada(entrada(this.verId));
    const ficha = actor ? fichaDoAtor(actor) : null;
    if (!ficha) return;
    const blocos = alvo.dataset.bloco.split(",");
    const chaves = ficha.itens.filter(i => blocos.includes(i.bloco) && (!alvo.dataset.salv || i.salv)).map(i => i.k);
    const rev = entrada(this.verId)?.revelado ?? {};
    const mostrar = chaves.some(k => !(k in rev));
    this.#mudarRevelacao(chaves, mostrar);
  }

  static async #nomeGrupo() {
    const e = entrada(this.verId);
    const r = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Como o grupo chama esta criatura" },
      content: `<p>O nome que vocês usam (a busca acha por ele e pelo verdadeiro). Vazio volta ao nome conhecido.</p>
        <input type="text" name="nome" value="${h(e?.nomeGrupo ?? "")}" maxlength="80" autofocus>`,
      ok: { label: "Salvar", callback: (ev, b) => b.form.elements.nome.value },
      rejectClose: false
    });
    if (r == null) return;
    await salvarDoGrupo(this.verId, "nomeGrupo", r.trim());
    if (game.user.isGM) this.render();
    else ui.notifications.info("Nome enviado; aparece em instantes.");
  }

  static async #estimar() {
    if (!game.user.isGM) return;
    const e = entrada(this.verId), tem = Object.keys(e?.estimado ?? {}).some(k => !(k in e.revelado));
    await estimarEntrada(this.verId, !tem);
    ui.notifications.info(tem ? "O grupo deixou de saber por alto." : "O grupo agora sabe por alto: defesa, PV, fraquezas… em faixas, sem os números.");
    this.render();
  }

  static #pedirTeste() { pedirTeste(this.verId); }

  static async #anunciar() {
    if (!this.novos.length) return;
    await anunciar(this.verId, this.novos, this.modoRevelar?.quem ?? "");
    this.novos = [];
    this.modoRevelar = null;
    this.render();
  }

  static #remover() { this.#confirmarRemover(this.verId); }

  static async #encontro() {
    const actor = await atorDaEntrada(entrada(this.verId));
    if (!actor) return ui.notifications.warn("A ficha desta criatura não existe mais.");
    const formas = await escolherFormas(actor.name);
    if (formas.length) { await registrarFormas(actor, formas); this.render(); }
  }

  static #zoom(ev, alvo) { const img = alvo.querySelector("img") ?? alvo; if (img?.src) abrirImagem(img.currentSrc || img.src, { titulo: alvo.dataset.titulo ?? "" }); }

  static async #ficha() { (await atorDaEntrada(entrada(this.verId)))?.sheet?.render(true); }
}

let janela = null;
export function abrirBestiario(id = null, opts = {}) {
  janela ??= new JanelaBestiario();
  if (id) return janela.mostrar(id, opts);
  janela.verId = null;
  return janela.render({ force: true });
}
export function redesenharBestiario() { if (janela?.rendered) janela.render(); }

/** Mestre: marca uma ou mais formas de encontro e confirma. Devolve a lista (vazia = cancelou). */
export async function escolherFormas(nome) {
  const linhas = Object.entries(FORMAS).map(([id, f]) => `<label class="bt-forma-op"><input type="checkbox" name="${id}">
    <i class="fa-solid ${f.icone}"></i> <b>${f.nome}</b> <small>${h(f.dica)}</small></label>`).join("");
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: `Bestiário: ${nome}` }, classes: ["rotr-dlg", "rotr-bt-formas"], rejectClose: false,
    content: `<p>Como o grupo encontrou <b>${h(nome)}</b>? Marque um ou mais.</p>${linhas}`,
    buttons: [{ action: "ok", label: "Registrar", icon: "fa-solid fa-check", default: true,
      callback: (ev, b, dlg) => Object.keys(FORMAS).filter(id => dlg.element.querySelector(`[name="${id}"]`)?.checked) },
    { action: "fechar", label: "Cancelar" }]
  });
  return Array.isArray(r) ? r : [];
}

/** Registra cada forma marcada, na ordem. Devolve a entrada. */
export async function registrarFormas(actor, formas, extras = {}) {
  let e = null;
  for (const f of formas) e = (await registrarEncontro(actor, f, extras)) ?? e;
  return e;
}

/** Mestre: opções do bestiário (o que cada encontro ensina, combate). */
export async function editarOpcoes() {
  const o = opcoes();
  const cab = Object.values(TIPOS_ENSINO).map(t => `<th>${h(t.nome)}</th>`).join("");
  const linhas = Object.entries(FORMAS).map(([f, x]) => `<tr><td><i class="fa-solid ${x.icone}"></i> ${x.nome}</td>${Object.keys(TIPOS_ENSINO).map(t =>
    `<td><input type="checkbox" name="${f}|${t}" ${(o.ensina[f] ?? []).includes(t) ? "checked" : ""}></td>`).join("")}</tr>`).join("");
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Opções do bestiário", icon: "fa-solid fa-dragon" }, classes: ["rotr-dlg", "rotr-bt-opcoes"],
    position: { width: 980 }, rejectClose: false,
    content: `<p><b>O que cada encontro ensina sozinho</b> (o resto fica com você ou com o Recordar Conhecimento):</p>
      <div class="bt-tabela"><table><thead><tr><th></th>${cab}</tr></thead><tbody>${linhas}</tbody></table></div>
      <label class="rotr-marca"><input type="checkbox" name="combate" ${o.combate ? "checked" : ""}> Ao começar um combate, os NPCs visíveis entram no bestiário como "Combatida"</label>
      <label>Ao fim de cada combate, teste secreto de Recordar Conhecimento:
        <select name="fimCombate">${[["off", "Desligado"], ["acaso", "Jogador ao acaso"], ["apto", "O mais apto"]].map(([v, n]) => `<option value="${v}" ${o.fimCombate === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="rotr-marca"><input type="checkbox" name="aoAcaso" ${o.aoAcaso ? "checked" : ""}> No teste do fim do combate, revelar ao acaso (sem perguntar)</label>`,
    buttons: [{ action: "salvar", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true, callback: (ev, b, dlg) => {
      const el = dlg.element, ensina = {};
      for (const f of Object.keys(FORMAS)) ensina[f] = Object.keys(TIPOS_ENSINO).filter(t => el.querySelector(`[name="${f}|${t}"]`)?.checked);
      return { ensina, combate: el.querySelector("[name=combate]").checked,
        fimCombate: el.querySelector("[name=fimCombate]").value, aoAcaso: el.querySelector("[name=aoAcaso]").checked };
    } }, { action: "fechar", label: "Cancelar" }]
  });
  if (r && typeof r === "object") await game.settings.set(MODULO, "bestiarioOpcoes", r);
}
