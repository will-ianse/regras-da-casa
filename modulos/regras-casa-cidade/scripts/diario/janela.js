// =============================================================================
// Diário com abas — a janela única "Diário" (Mestre, e o jogador que ligar)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import * as A from "./abas.js";
import { htmlDaPagina, ehEditavel, paginasOrdenadas, norm, textoPlano, criarEditor } from "./conteudo.js";
import { abrirImagem } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";
import { trechos, combinaPalavras } from "../../../rotr-sistemas-casa/scripts/diario/marcar.js";
import { lerNPC, nivelDe } from "../conhecidos/dados.js";
import { abrirCartao } from "../conhecidos/cartao.js";
import { grupoDe, tipoDoDiario, perguntarTipo, abrirOrganizador } from "./organizar.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

let unico = null;
/** O diário existe e este usuário pode ler. */
const podeVer = (u) => { const d = fromUuidSync(u); return !!d && (game.user.isGM || !!d.pack || d.testUserPermission?.(game.user, "OBSERVER")); };

/** Lugar do mapa: os outros nomes dele (o inglês, o antigo). */
const outrosDe = (p) => p.getFlag(MODULO, "lugar") ? game.modules.get(MODULO).api?.viagem?.outrosNomes?.(p) ?? [] : [];

export class JanelaDiario extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-diario",
    classes: ["rotr-diario"],
    window: { title: "Diário", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 1000, height: 720 },
    actions: {
      focar: JanelaDiario.#focar,
      fecharAba: JanelaDiario.#fecharAba,
      novaAba: JanelaDiario.#novaAba,
      favorito: JanelaDiario.#favorito,
      abrirFav: JanelaDiario.#abrirFav,
      voltar: JanelaDiario.#voltar,
      avancar: JanelaDiario.#avancar,
      coluna: JanelaDiario.#coluna,
      pagina: JanelaDiario.#pagina,
      nativo: JanelaDiario.#nativo,
      zoom: JanelaDiario.#zoom,
      abrirDiario: JanelaDiario.#abrirDiario,
      editar: JanelaDiario.#editar,
      salvar: JanelaDiario.#salvar,
      cancelar: JanelaDiario.#cancelar,
      novaPagina: JanelaDiario.#novaPagina,
      criarDiario: JanelaDiario.#criarDiario,
      mostrar: JanelaDiario.#mostrar,
      travar: JanelaDiario.#travar,
      renomearDiario: JanelaDiario.#renomearDiarioAtual,
      renomearPagina: JanelaDiario.#renomearPaginaAtual,
      fonte: JanelaDiario.#fonte,
      grupo: JanelaDiario.#grupo,
      novoGrupo: JanelaDiario.#novoGrupo,
      tipo: async function () { const { entry } = await this.atual(); return perguntarTipo(entry); },
      organizar: () => abrirOrganizador(), verLoja: async function () { const { entry } = await this.atual(); return game.modules.get(MODULO).api?.lojas?.abrir?.(entry?.getFlag(MODULO, "loja")); },
      noMapa: async function () { const { page } = await this.atual(); return game.modules.get(MODULO).api?.viagem?.verNoMapa?.(page); },
      marcarFeita: JanelaDiario.#marcarFeita,
      esconderFeitas: JanelaDiario.#esconderFeitas
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/diario.hbs`, scrollable: [".rd-paginas", ".rd-conteudo"] } };

  constructor(options = {}) {
    const salvo = game.user.getFlag(MODULO, "diario") ?? {};
    const pos = Object.fromEntries(Object.entries(salvo.posicao ?? {}).filter(([, v]) => Number.isFinite(v)));
    super(foundry.utils.mergeObject({ position: pos.width >= 400 && pos.height >= 200 ? pos : {} }, options));
    if (pos.width >= 400 && pos.height >= 200) this.#posBoa = pos;
    this.estado = A.limpar(A.normalizarEstado(salvo), u => podeVer(u));
    this.fonteGrande = !!salvo.fonteGrande;
    this.esconderFeitas = !!salvo.esconderFeitas;
  }

  #posBoa = null;
  /** Estado das abas (ver abas.js). */
  estado = A.estadoVazio();
  #salvarDepois = foundry.utils.debounce(() => this.#salvarAgora(), 500);
  coluna = true;
  fonteGrande = false;
  esconderFeitas = false;
  busca = "";
  #ancora = null;

  /** Página em edição: {pageUuid, nome, mostrar, base, editor, encerrado} ou null. */
  editando = null;
  #remontando = false;

  /** Aplica uma mudança de estado e redesenha. Trocar de aba ou de página salva a edição aberta. */
  async mudar(fn, { ancora = null } = {}) {
    const novo = fn(this.estado);
    if (this.editando && JanelaDiario.#paginaDe(this.estado) !== JanelaDiario.#paginaDe(novo)) {
      await this.salvarSeEditando({ redesenhar: false });
    }
    this.estado = novo;
    if (ancora) this.#ancora = ancora;
    this._aoMudarEstado();
    return this.render();
  }

  /** Guarda abas, favoritos, recentes e a posição da janela no usuário (volta depois do F5). */
  _aoMudarEstado() { this.#salvarDepois(); }

  #salvarAgora() {
    const { left, top, width, height } = this.minimized || (this.position?.height ?? 0) < 200 ? this.#posBoa ?? {} : this.#posBoa = { ...this.position }; // minimizada: guarda o tamanho de antes
    return game.user.setFlag(MODULO, "diario", { ...this.estado, fonteGrande: this.fonteGrande, esconderFeitas: this.esconderFeitas, posicao: { left, top, width, height } });
  }

  _onPosition(position) {
    super._onPosition?.(position);
    this.#salvarDepois();
  }

  /** Tira das abas, favoritos e recentes os diários que não existem mais. */
  limparApagados() {
    return this.mudar(s => A.limpar(s, u => podeVer(u)));
  }

  static #paginaDe(e) {
    const a = e.abas.find(x => x.id === e.ativa);
    return a ? `${a.id}|${a.pagina}` : "";
  }

  get abaAtiva() { return this.estado.abas.find(a => a.id === this.estado.ativa) ?? null; }

  /** Diário e página atuais (página da aba ou a primeira do diário). */
  async atual() {
    const aba = this.abaAtiva;
    if (!aba) return { aba: null, entry: null, page: null };
    const entry = await fromUuid(aba.uuid);
    if (!entry) return { aba, entry: null, page: null };
    const page = (aba.pagina && entry.pages.get(aba.pagina)) || paginasOrdenadas(entry)[0] || null;
    return { aba, entry, page };
  }

  async _prepareContext() {
    const e = this.estado;
    const nomeDe = (uuid) => fromUuidSync(uuid)?.name ?? "(diário não encontrado)";
    const ctx = {
      mestre: game.user.isGM, coluna: this.coluna,
      fonteGrande: this.fonteGrande,
      busca: this.busca,
      grupos: e.grupos.map(g => ({ ...g, ativo: g.id === e.grupo, n: e.abas.filter(a => a.grupo === g.id).length })),
      soltas: { ativo: !e.grupo, n: e.abas.filter(a => !a.grupo).length },
      podeCriar: JournalEntry.implementation.canUserCreate(game.user),
      abas: e.abas.filter(a => (a.grupo ?? null) === (e.grupo ?? null)).map(a => ({ id: a.id, uuid: a.uuid, nome: nomeDe(a.uuid), ativa: a.id === e.ativa })),
      favoritos: e.favoritos.map(f => {
        const doc = fromUuidSync(f.uuid);
        const pag = f.pagina ? doc?.pages?.get?.(f.pagina) : null;
        return { ...f, pagina: f.pagina ?? "", nome: pag?.name ?? doc?.name ?? f.nome };
      })
    };
    const { aba, entry, page } = await this.atual();
    if (!aba || !entry) {
      ctx.recentes = e.recentes.map(uuid => ({ uuid, nome: podeVer(uuid) ? fromUuidSync(uuid)?.name : null })).filter(r => r.nome);
      return ctx;
    }
    const paginas = paginasOrdenadas(entry);
    const editavel = ehEditavel(entry), travado = !!entry.getFlag("core", "locked");
    Object.assign(ctx, {
      atual: true,
      editavel, travado,
      podeOrdenar: editavel && !travado,
      pagina: !!page,
      vazio: !paginas.length,
      podeVoltar: A.podeVoltar(aba),
      podeAvancar: A.podeAvancar(aba),
      tipo: tipoDoDiario(entry), gm: game.user.isGM, noMapa: !!page?.getFlag(MODULO, "lugar"), loja: (game.user.isGM || !!(game.settings.get(MODULO, "lojasAbertas") ?? {})[entry.getFlag(MODULO, "loja")]) && entry.getFlag(MODULO, "loja"),
      ehFav: A.ehFavorito(e, entry.uuid, page?.id ?? null),
      editando: this.editando && page && this.editando.pageUuid === page.uuid
        ? { nome: this.editando.nome, mostrar: this.editando.mostrar } : null,
      paginas: paginas.map((p, i) => {
        const feita = !!p.getFlag(MODULO, "feita");
        return { id: p.id, nome: p.name, outros: outrosDe(p).join(", "), n: i + 1, atual: p.id === page?.id, feita, oculta: feita && this.esconderFeitas && p.id !== page?.id };
      }),
      esconderFeitas: this.esconderFeitas,
      nFeitas: paginas.filter(p => p.getFlag(MODULO, "feita")).length,
      paginaFeita: !!page?.getFlag(MODULO, "feita"),
      outros: page ? outrosDe(page).join(", ") : "", conteudo: page ? await htmlDaPagina(page) : ""
    });
    return ctx;
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    const el = this.element;
    // Links dentro do Diário: diário vira aba, NPC com cartão abre o cartão (antes do listener global do Foundry)
    el.addEventListener("click", (ev) => this.#aoClicarLink(ev), true);
    // Botão do meio fecha a aba
    el.addEventListener("auxclick", (ev) => {
      const aba = ev.target.closest(".rd-aba");
      if (aba && ev.button === 1) { ev.preventDefault(); this.fecharAba(aba.dataset.id); }
    });
    // Clique duplo: no nome da aba renomeia o diário; numa página da lista renomeia a página
    // (o 1º clique redesenha a janela e o elemento muda, então o "duplo" é contado à mão)
    let ultimo = { chave: null, t: 0 };
    el.addEventListener("click", async (ev) => {
      if (ev.button !== 0 || ev.ctrlKey || ev.metaKey) return;
      const aba = ev.target.closest(".rd-aba");
      const li = ev.target.closest(".rd-paginas li");
      if ((!aba && !li) || ev.target.closest(".rd-fechar, .rd-check")) return;
      const chave = aba ? `aba:${aba.dataset.id}` : `pag:${li.dataset.id}`;
      const agora = Date.now();
      if (ultimo.chave !== chave || agora - ultimo.t > 450) { ultimo = { chave, t: agora }; return; }
      ultimo = { chave: null, t: 0 };
      ev.preventDefault(); ev.stopPropagation();
      if (aba) {
        const uuid = this.estado.abas.find(a => a.id === aba.dataset.id)?.uuid;
        return this.renomearDiario(uuid ? await fromUuid(uuid) : null);
      }
      return this.renomearPagina(this.#paginaDoItem(li));
    }, true);
    // Botão direito na aba: renomear o diário
    this._createContextMenu(() => [
      { label: "Renomear diário", icon: "fa-solid fa-i-cursor",
        visible: (li) => { const u = this.estado.abas.find(a => a.id === li.dataset.id)?.uuid; return !!u && ehEditavel(fromUuidSync(u)); },
        onClick: async (ev, li) => { const u = this.estado.abas.find(a => a.id === li.dataset.id)?.uuid; this.renomearDiario(u ? await fromUuid(u) : null); } },
      { label: "Tipo deste diário…", icon: "fa-solid fa-tags", visible: () => game.user.isGM, onClick: async (ev, li) => { const u = this.estado.abas.find(a => a.id === li.dataset.id)?.uuid; perguntarTipo(u ? await fromUuid(u) : null); } },
      { label: "Mover para um grupo…", icon: "fa-solid fa-folder-tree", onClick: (ev, li) => this.escolherGrupo(li.dataset.id) },
      { label: "Fechar aba", icon: "fa-solid fa-xmark",
        onClick: (ev, li) => this.fecharAba(li.dataset.id) }
    ], ".rd-aba", { hookName: "getRotrDiarioAbaContextOptions", parentClassHooks: false, fixed: true });
    // Botão direito no grupo
    this._createContextMenu(() => [
      { label: "Renomear grupo", icon: "fa-solid fa-i-cursor", onClick: async (ev, li) => { const g = this.estado.grupos.find(x => x.id === li.dataset.id), nome = await this.#pedirNome("Renomear grupo", g?.nome ?? "", "Renomear"); if (nome) this.mudar(s => A.renomearGrupo(s, li.dataset.id, nome)); } },
      { label: "Desfazer o grupo (as abas ficam soltas)", icon: "fa-solid fa-folder-minus", onClick: (ev, li) => this.mudar(s => A.removerGrupo(s, li.dataset.id)) },
      { label: "Fechar o grupo e as abas dele", icon: "fa-solid fa-xmark", onClick: (ev, li) => this.mudar(s => A.removerGrupo(s, li.dataset.id, { fecharAbas: true })) }
    ], ".rd-grupo[data-id]:not([data-id=''])", { hookName: "getRotrDiarioGrupoContextOptions", parentClassHooks: false, fixed: true });
    // Botão direito tira dos favoritos
    el.addEventListener("contextmenu", (ev) => {
      const fav = ev.target.closest(".rd-fav");
      if (!fav) return;
      ev.preventDefault();
      this.mudar(s => A.removerFavorito(s, fav.dataset.uuid, fav.dataset.pagina || null));
    });
    // Botão direito numa página: as opções do diário do Foundry + abrir fora
    this._createContextMenu(this.#menuPagina, ".rd-paginas li", {
      hookName: "getRotrDiarioPaginaContextOptions", parentClassHooks: false, fixed: true
    });
    // Fonte maior acompanha a largura da área de leitura
    this.#observador?.disconnect();
    this.#observador = new ResizeObserver(() => this.#aplicarFonte());
    this.#observador.observe(el);
    // Arrastar abas, favoritos e páginas para reordenar
    el.addEventListener("dragstart", (ev) => {
      const aba = ev.target.closest?.(".rd-aba"), fav = ev.target.closest?.(".rd-fav");
      const pag = ev.target.closest?.(".rd-paginas li[draggable]");
      const gru = ev.target.closest?.(".rd-grupo[draggable]");
      if (gru) ev.dataTransfer.setData("text/rotr-grupo", gru.dataset.id);
      else if (pag) ev.dataTransfer.setData("text/rotr-pagina", pag.dataset.id);
      else if (aba) ev.dataTransfer.setData("text/rotr-aba", aba.dataset.id);
      else if (fav) ev.dataTransfer.setData("text/rotr-fav", JSON.stringify([fav.dataset.uuid, fav.dataset.pagina || null]));
    });
    el.addEventListener("dragover", (ev) => {
      if (ev.target.closest?.(".rd-aba, .rd-fav, .rd-grupo, .rd-paginas li[draggable]")) ev.preventDefault();
    });
    el.addEventListener("drop", (ev) => {
      const tipos = ev.dataTransfer?.types ?? [];
      const alvoAba = ev.target.closest?.(".rd-aba"), alvoFav = ev.target.closest?.(".rd-fav");
      const alvoPag = ev.target.closest?.(".rd-paginas li[draggable]");
      const alvoGru = ev.target.closest?.(".rd-grupo");
      if (alvoGru && tipos.includes("text/rotr-aba")) {
        ev.preventDefault(); const id = ev.dataTransfer.getData("text/rotr-aba"); this.mudar(s => A.porNoGrupo(s, id, alvoGru.dataset.id || null));
      } else if (alvoGru?.dataset.id && tipos.includes("text/rotr-grupo")) {
        ev.preventDefault(); const id = ev.dataTransfer.getData("text/rotr-grupo"), d = this.estado.grupos.findIndex(g => g.id === alvoGru.dataset.id); this.mudar(s => A.moverGrupo(s, id, d));
      } else if (alvoPag && tipos.includes("text/rotr-pagina")) {
        ev.preventDefault();
        this.#reordenarPagina(ev.dataTransfer.getData("text/rotr-pagina"), alvoPag, ev.clientY);
      } else if (alvoAba && tipos.includes("text/rotr-aba")) {
        ev.preventDefault();
        const id = ev.dataTransfer.getData("text/rotr-aba");
        const destino = this.estado.abas.findIndex(a => a.id === alvoAba.dataset.id);
        this.mudar(s => A.mover(s, id, destino));
      } else if (alvoFav && tipos.includes("text/rotr-fav")) {
        ev.preventDefault();
        const [uuid, pagina] = JSON.parse(ev.dataTransfer.getData("text/rotr-fav"));
        const destino = [...el.querySelectorAll(".rd-fav")].indexOf(alvoFav);
        this.mudar(s => A.moverFavorito(s, uuid, pagina, destino));
      }
    });
    // Buscas: filtram sem redesenhar (o campo não perde o foco)
    el.addEventListener("input", (ev) => {
      if (ev.target.matches(".rd-busca-paginas")) { this.busca = ev.target.value; this.#rolarMarca = true; this.#filtrarPaginas(); }
      else if (ev.target.matches(".rd-busca-diarios")) this.#buscarDiarios(ev.target.value);
      else if (ev.target.matches(".rd-edicao-nome") && this.editando) this.editando.nome = ev.target.value;
    });
    el.addEventListener("change", (ev) => {
      if (ev.target.matches(".rd-edicao-mostrar") && this.editando) this.editando.mostrar = ev.target.checked;
    });
  }

  async _preRender(context, options) {
    await super._preRender?.(context, options);
    // O editor vai sair do DOM e voltar: o save() automático dele não deve gravar
    this.#remontando = !!this.editando?.editor?.isConnected;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const vaga = this.element.querySelector(".rd-edicao-editor");
    if (vaga && this.editando?.editor && this.editando.editor.parentElement !== vaga) vaga.append(this.editando.editor);
    this.#remontando = false;
    if (this.busca) this.#filtrarPaginas();
    this.#aplicarFonte();
    this.element.querySelector(".rd-aba.ativa")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (this.#ancora) {
      const conteudo = [...this.element.querySelectorAll(".rd-conteudo .journal-page-content > *")];
      const toc = foundry.documents.JournalEntryPage.buildTOC(conteudo);
      toc[this.#ancora]?.element?.scrollIntoView();
      this.#ancora = null;
    }
  }

  #observador = null;

  #aplicarFonte() {
    const area = this.element?.querySelector(".rd-conteudo");
    const texto = area?.querySelector(".journal-entry-page.text .journal-page-content");
    const teto = (Number(game.settings.get(MODULO, "diarioFonteMax")) || 50) / 100;
    if (texto) texto.style.zoom = A.escalaFonte(area.clientWidth, this.fonteGrande, teto);
  }

  async #reordenarPagina(id, alvo, y) {
    const { entry } = await this.atual();
    if (!entry || !ehEditavel(entry) || entry.getFlag("core", "locked")) return;
    const page = entry.pages.get(id), destino = entry.pages.get(alvo.dataset.id);
    if (!page || !destino || page === destino) return;
    await page.sortRelative({
      sortKey: "sort", target: destino, sortBefore: A.soltarAntes(y, alvo.getBoundingClientRect()),
      siblings: entry.pages.filter(p => p.id !== page.id)
    });
  }

  /** Página do item da lista clicado com o botão direito. */
  #paginaDoItem(li) {
    const aba = this.abaAtiva;
    return aba ? fromUuidSync(aba.uuid)?.pages?.get?.(li.dataset.id) ?? null : null;
  }

  #opcoesDoItem(li) {
    const page = this.#paginaDoItem(li);
    if (!page) return [];
    return A.opcoesPagina({ editavel: ehEditavel(page.parent), travado: !!page.parent.getFlag("core", "locked"), temNota: !!page.sceneNote });
  }

  #menuPagina() {
    const pode = (id) => (li) => this.#opcoesDoItem(li).includes(id);
    const pag = (li) => this.#paginaDoItem(li);
    const junto = (li) => { const { top, right } = li.getBoundingClientRect(); return { top, left: right }; };
    return [
      { label: "Editar", icon: "fa-solid fa-pen", visible: pode("editar"),
        onClick: async (ev, li) => { const p = pag(li); await this.mudar(s => A.navegar(s, s.ativa, p.id)); this.editarPagina(p); } },
      { label: "Marcar como feita / desmarcar", icon: "fa-solid fa-check", visible: pode("renomear"),
        onClick: (ev, li) => this.alternarFeita(pag(li)) },
      { label: "Renomear página", icon: "fa-solid fa-i-cursor", visible: pode("renomear"),
        onClick: (ev, li) => this.renomearPagina(pag(li)) },
      { label: "Configurar permissões", icon: "fa-solid fa-user-lock", visible: pode("permissoes"),
        onClick: (ev, li) => new foundry.applications.apps.DocumentOwnershipConfig({ document: pag(li), position: junto(li) }).render({ force: true }) },
      { label: "Mostrar aos jogadores", icon: "fa-solid fa-eye", visible: pode("mostrar"),
        onClick: (ev, li) => foundry.documents.collections.Journal.showDialog(pag(li)) },
      { label: "Ir para o marcador na cena", icon: "fa-solid fa-crosshairs", visible: pode("marcador"),
        onClick: (ev, li) => canvas.notes?.panToNote(pag(li).sceneNote) },
      { label: "Abrir em janela separada", icon: "fa-solid fa-window-restore", visible: pode("separada"),
        onClick: (ev, li) => { const p = pag(li); p.parent.sheet.detachWindow({ force: true, rotrNativo: true, pageId: p.id }); } },
      { label: "Abrir na janela normal", icon: "fa-solid fa-up-right-from-square", visible: pode("normal"),
        onClick: (ev, li) => { const p = pag(li); p.parent.sheet.render({ force: true, rotrNativo: true, pageId: p.id }); } },
      { label: "Duplicar", icon: "fa-regular fa-copy", visible: pode("duplicar"),
        onClick: (ev, li) => { const p = pag(li); return p.clone({ name: `Cópia de ${p.name}` }, { save: true, addSource: true }); } },
      { label: "Excluir", icon: "fa-solid fa-trash", visible: pode("excluir"),
        onClick: (ev, li) => pag(li).deleteDialog({ position: junto(li) }) }
    ];
  }

  #aoClicarLink(ev) {
    const a = ev.target.closest?.("a[data-link]");
    if (!a?.dataset.uuid || ev.button !== 0) return;
    const doc = fromUuidSync(a.dataset.uuid);
    if (!doc?.documentName) return;   // não resolvido agora (ex.: compêndio): o Foundry segue
    const tipo = A.tipoDeLink({
      documentName: doc.documentName, tipoAtor: doc.type, temCartao: !!lerNPC(doc.id) && (game.user.isGM || nivelDe(lerNPC(doc.id), game.user.id) >= 0),
      dentroDoEditor: !!a.closest("prose-mirror")
    });
    if (tipo === "normal") return;
    ev.preventDefault();
    ev.stopPropagation();
    if (tipo === "cartao") return abrirCartao(doc.id);
    // Ctrl+clique: outra aba (mesmo que seja do mesmo diário), sem sair desta
    const ctrl = ev.ctrlKey || ev.metaKey;
    abrirNoDiario(doc, { ancora: a.dataset.hash ?? null, fundo: ctrl, nova: ctrl });
  }

  async #filtrarPaginas() {
    const { entry } = await this.atual();
    const termo = this.busca ?? "";
    for (const li of this.element.querySelectorAll(".rd-paginas li")) {
      const p = entry?.pages.get(li.dataset.id);
      const alvo = `${p?.name ?? ""} ${p ? outrosDe(p).join(" ") : ""} ${p?.type === "text" ? textoPlano(p.text?.content) : ""}`;
      li.hidden = li.classList.contains("rd-oculta") || (!!termo.trim() && !combinaPalavras(alvo, termo));
    }
    this.#destacar();
  }

  #rolarMarca = false;

  /** Destaca as palavras da busca no texto da página e nos nomes da lista. */
  #destacar() {
    const el = this.element;
    if (!el) return;
    // Tira os destaques anteriores
    for (const m of el.querySelectorAll("mark.rd-marca")) {
      const pai = m.parentNode;
      m.replaceWith(...m.childNodes);
      pai?.normalize();
    }
    const termo = this.busca ?? "";
    const contagem = el.querySelector(".rd-busca-contagem");
    if (!termo.trim()) { if (contagem) contagem.textContent = ""; return; }
    const alvos = [...el.querySelectorAll(".rd-paginas .rd-pnome")];
    if (!this.editando) alvos.push(...el.querySelectorAll(".rd-conteudo .journal-page-content"));
    let total = 0;
    for (const raiz of alvos) {
      const nos = [];
      const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => n.parentElement?.closest("script, style, mark") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
      });
      while (andar.nextNode()) nos.push(andar.currentNode);
      for (const no of nos) {
        const partes = trechos(no.nodeValue, termo);
        if (!partes.length) continue;
        const texto = no.nodeValue, frag = document.createDocumentFragment();
        let pos = 0;
        for (const { ini, fim } of partes) {
          if (ini > pos) frag.append(texto.slice(pos, ini));
          const mark = document.createElement("mark");
          mark.className = "rd-marca";
          mark.textContent = texto.slice(ini, fim);
          frag.append(mark);
          pos = fim;
        }
        if (pos < texto.length) frag.append(texto.slice(pos));
        no.replaceWith(frag);
        if (raiz.classList.contains("journal-page-content")) total += partes.length;
      }
    }
    if (contagem) contagem.textContent = total ? `${total} no texto` : "nada no texto";
    if (this.#rolarMarca) {
      el.querySelector(".rd-conteudo mark.rd-marca")?.scrollIntoView({ block: "center" });
      this.#rolarMarca = false;
    }
  }

  // ---- Atalhos (Ctrl+W, botões laterais do mouse) ------------------------------
  fecharAbaAtiva() { if (this.estado.ativa) return this.fecharAba(this.estado.ativa); }
  voltarAba() { if (this.estado.ativa) return this.mudar(s => A.voltar(s, s.ativa)); }
  avancarAba() { if (this.estado.ativa) return this.mudar(s => A.avancar(s, s.ativa)); }

  #buscarDiarios(texto) {
    const lista = this.element.querySelector(".rd-resultados");
    if (!lista) return;
    const termo = norm(texto);
    const achados = termo ? game.journal.filter(j => podeVer(j.uuid) && norm(j.name).includes(termo)).slice(0, 30) : [];
    lista.replaceChildren(...achados.map(j => {
      const li = document.createElement("li");
      li.innerHTML = `<a data-action="abrirDiario" data-uuid="${j.uuid}"><i class="fa-solid fa-book-open"></i> ${foundry.utils.escapeHTML(j.name)}</a>`;
      return li;
    }));
  }

  fecharAba(uuid) { return this.mudar(s => A.fechar(s, uuid)); }

  async _preClose(options) {
    await this.salvarSeEditando({ redesenhar: false });
    return super._preClose?.(options);
  }

  // ---- Edição -----------------------------------------------------------------
  /** Começa a editar a página (texto na própria aba; outros tipos na janela do Foundry). */
  editarPagina(page) {
    if (!page) return;
    if (page.type !== "text") return page.sheet?.render(true);
    if (this.editando?.pageUuid === page.uuid) return;   // já está editando esta página
    const ed = {
      pageUuid: page.uuid, nome: page.name, mostrar: page.title?.show !== false,
      base: page.text?.content ?? "", editor: criarEditor(page), encerrado: false,
      nomeOriginal: page.name, mostrarOriginal: page.title?.show !== false
    };
    // Base para saber se mudou: o HTML como o editor o serializa, só na primeira abertura
    ed.editor.addEventListener("open", () => { if (!ed.aberto) { ed.base = ed.editor.value; ed.aberto = true; } });
    ed.editor.addEventListener("save", (ev) => {
      if (ed.encerrado) { ev.preventDefault(); return; }   // cancelado ou já salvo: não grava de novo
      if (this.#remontando) return;                          // só saiu do DOM para redesenhar
      this.#gravar(ed, { sair: false });                     // botão salvar da barra do editor
    });
    this.editando = ed;
    return this.render();
  }

  #mudou(ed) {
    return ed.editor.value !== ed.base || ed.nome !== ed.nomeOriginal || ed.mostrar !== ed.mostrarOriginal;
  }

  #encerrar() {
    if (this.editando) this.editando.encerrado = true;
    this.editando = null;
  }

  async #gravar(ed, { sair }) {
    const page = await fromUuid(ed.pageUuid);
    const html = ed.editor.value;
    if (sair) this.#encerrar();
    if (!page) return ui.notifications.warn("A página que você editava foi apagada.");
    await page.update({ name: ed.nome?.trim() || page.name, "title.show": ed.mostrar, "text.content": html });
    ed.base = html; ed.nomeOriginal = ed.nome; ed.mostrarOriginal = ed.mostrar;
  }

  /** Salva e fecha a edição (botão Salvar / ✎ de novo). */
  async salvarEdicao({ sair = true } = {}) {
    if (!this.editando) return;
    await this.#gravar(this.editando, { sair });
    if (sair) return this.render();
  }

  /** Antes de trocar de aba, de página ou fechar: salva sem perguntar se houve mudança. */
  async salvarSeEditando({ redesenhar = true } = {}) {
    const ed = this.editando;
    if (!ed) return;
    if (this.#mudou(ed)) await this.#gravar(ed, { sair: true });
    else this.#encerrar();
    if (redesenhar) return this.render();
  }

  /** Descarta o que foi digitado. */
  cancelarEdicao() {
    this.#encerrar();
    return this.render();
  }

  /** Mudança vinda de fora (hooks): redesenha sem atropelar a edição aberta. */
  aoMudar(entryUuid, { paginaApagada = null } = {}) {
    if (!this.rendered) return;
    if (paginaApagada && this.editando?.pageUuid === paginaApagada) {
      this.#encerrar();
      ui.notifications.warn("A página que você editava foi apagada.");
      return this.render();
    }
    if (!this.estado.abas.some(a => a.uuid === entryUuid)) return;
    if (this.editando) return;
    return this.render();
  }

  // ---- Páginas feitas (guias de sessão) -----------------------------------------
  /** Marca ou desmarca a página como feita (fica riscada na lista; salvo na própria página). */
  async alternarFeita(page) {
    if (!page || !ehEditavel(page.parent)) return;
    const feita = !page.getFlag(MODULO, "feita");
    if (feita) await page.setFlag(MODULO, "feita", true);
    else await page.unsetFlag(MODULO, "feita");
    // Se o Mestre está editando esta página, o redesenho dos hooks fica parado: redesenha aqui
    if (this.editando) this.render();
  }

  // ---- Renomear (diário e página) --------------------------------------------
  /** Muda o nome do diário (aba). Compêndio travado: não deixa. */
  async renomearDiario(entry) {
    if (!entry || !ehEditavel(entry)) return;
    const nome = await this.#pedirNome("Renomear diário", entry.name, "Renomear");
    if (!nome || nome === entry.name) return;
    await entry.update({ name: nome });
    this.render();
  }

  /** Muda o nome da página. Se ela está aberta em edição, muda também o campo da edição. */
  async renomearPagina(page) {
    if (!page || !ehEditavel(page.parent)) return;
    const nome = await this.#pedirNome("Renomear página", page.name, "Renomear");
    if (!nome || nome === page.name) return;
    await page.update({ name: nome });
    if (this.editando?.pageUuid === page.uuid) { this.editando.nome = nome; this.editando.nomeOriginal = nome; }
    this.render();
  }

  async #pedirNome(titulo, padrao, rotulo = "Criar") {
    const nome = await foundry.applications.api.DialogV2.prompt({
      window: { title: titulo },
      content: `<input type="text" name="nome" value="${foundry.utils.escapeHTML(padrao)}" autofocus>`,
      ok: { label: rotulo, callback: (ev, botao) => botao.form.elements.nome.value.trim() },
      rejectClose: false
    });
    return nome || null;
  }

  // ---- Grupos -----------------------------------------------------------------
  async #criarGrupo(abaId = null) {
    const nome = await this.#pedirNome("Novo grupo de abas", "Lojas"); if (!nome) return; const id = foundry.utils.randomID(8);
    return this.mudar(s => { const n = A.criarGrupo(s, id, nome); return abaId ? A.focar(A.porNoGrupo(n, abaId, id), abaId) : n; });
  }
  async escolherGrupo(abaId) {
    const a = this.estado.abas.find(x => x.id === abaId); if (!a) return; if (!this.estado.grupos.length) return this.#criarGrupo(abaId);
    const h = foundry.utils.escapeHTML, r = await foundry.applications.api.DialogV2.wait({ window: { title: "Mover a aba para" }, rejectClose: false, content: `<select name="g" autofocus><option value="">Soltas</option>${this.estado.grupos.map(g => `<option value="${g.id}" ${g.id === a.grupo ? "selected" : ""}>${h(g.nome)}</option>`).join("")}<option value="+">Novo grupo…</option></select>`, buttons: [{ action: "ok", label: "Mover", default: true, callback: (ev, b) => ({ g: b.form.elements.g.value }) }, { action: "nao", label: "Cancelar" }] });
    if (!r?.hasOwnProperty?.("g")) return; return r.g === "+" ? this.#criarGrupo(abaId) : this.mudar(s => A.porNoGrupo(s, abaId, r.g || null));
  }
  static #grupo(ev, alvo) { return this.mudar(s => A.focarGrupo(s, alvo.dataset.id || null)); }
  static #novoGrupo() { return this.#criarGrupo(); }

  // ---- Ações ----------------------------------------------------------------
  static #focar(ev, alvo) {
    if (ev.target.closest(".rd-fechar")) return;
    this.mudar(s => A.focar(s, alvo.dataset.id));
  }
  static #fecharAba(ev, alvo) { ev.stopPropagation(); this.fecharAba(alvo.dataset.id); }
  static #novaAba() { this.mudar(A.focarInicio); }
  static async #favorito() {
    const { entry, page } = await this.atual();
    if (!entry) return;
    this.mudar(s => A.alternarFavorito(s, entry.uuid, page?.id ?? null, page?.name ?? entry.name));
  }
  static #abrirFav(ev, alvo) { abrirNoDiario(alvo.dataset.uuid, { pagina: alvo.dataset.pagina || null }); }
  static #voltar() { this.mudar(s => A.voltar(s, s.ativa)); }
  static #avancar() { this.mudar(s => A.avancar(s, s.ativa)); }
  static #coluna() { this.coluna = !this.coluna; this.render(); }
  static #pagina(ev, alvo) {
    // Ctrl+clique numa página da lista: abre ela em outra aba, sem sair desta
    if (ev.ctrlKey || ev.metaKey) {
      const aba = this.abaAtiva;
      if (aba) abrirNoDiario(aba.uuid, { pagina: alvo.dataset.id, fundo: true, nova: true });
      return;
    }
    if (this.busca?.trim()) this.#rolarMarca = true;
    this.mudar(s => A.navegar(s, s.ativa, alvo.dataset.id));
  }
  static async #nativo() {
    const { entry, page } = await this.atual();
    entry?.sheet?.render({ force: true, rotrNativo: true, pageId: page?.id });
  }
  static async #zoom(ev, alvo) {
    const { page } = await this.atual();
    abrirImagem(alvo.currentSrc || alvo.src, { titulo: page?.name ?? "" });
  }
  static #abrirDiario(ev, alvo) { abrirNoDiario(alvo.dataset.uuid); }

  static async #editar() {
    if (this.editando) return this.salvarEdicao({ sair: true });
    const { entry, page } = await this.atual();
    if (!ehEditavel(entry)) return;
    this.editarPagina(page);
  }
  static #salvar() { return this.salvarEdicao({ sair: true }); }
  static #cancelar() { return this.cancelarEdicao(); }

  static async #novaPagina() {
    const { entry } = await this.atual();
    if (!ehEditavel(entry)) return;
    await this.salvarSeEditando({ redesenhar: false });
    const nome = await this.#pedirNome("Nova página", "Nova página");
    if (!nome) return this.render();
    const ultima = paginasOrdenadas(entry).at(-1);
    const [page] = await entry.createEmbeddedDocuments("JournalEntryPage", [{
      name: nome, type: "text", text: { content: "" }, sort: (ultima?.sort ?? 0) + CONST.SORT_INTEGER_DENSITY
    }]);
    if (!page) return;
    await this.mudar(s => A.navegar(s, s.ativa, page.id));
    this.editarPagina(page);
  }

  static async #criarDiario() {
    const nome = await this.#pedirNome("Criar diário", "Novo diário");
    if (!nome) return;
    const entry = await JournalEntry.create({ name: nome, pages: [{ name: "Página 1", type: "text", text: { content: "" } }] });
    if (!entry) return;
    await abrirNoDiario(entry);
    this.editarPagina(paginasOrdenadas(entry)[0]);
  }

  static async #travar() {
    const { entry } = await this.atual();
    if (!ehEditavel(entry)) return;
    await entry.setFlag("core", "locked", !entry.getFlag("core", "locked"));
  }

  static async #renomearDiarioAtual() { const { entry } = await this.atual(); return this.renomearDiario(entry); }
  static async #renomearPaginaAtual() { const { page } = await this.atual(); return this.renomearPagina(page); }

  static #marcarFeita(ev, alvo) {
    ev.stopPropagation();
    const aba = this.abaAtiva;
    const page = aba ? fromUuidSync(aba.uuid)?.pages?.get?.(alvo.dataset.id) : null;
    return this.alternarFeita(page);
  }

  static #esconderFeitas() {
    this.esconderFeitas = !this.esconderFeitas;
    this._aoMudarEstado();
    this.render();
  }

  static #fonte() {
    this.fonteGrande = !this.fonteGrande;
    this._aoMudarEstado();
    this.render();
  }

  static async #mostrar() {
    const { entry, page } = await this.atual();
    if (!ehEditavel(entry)) return;
    foundry.documents.collections.Journal.showDialog(page ?? entry);
  }
}

/** A janela única do Diário. */
export function obterJanela() {
  unico ??= new JanelaDiario();
  return unico;
}

/**
 * Abre um diário (ou página, ou uuid) numa aba.
 * @param {JournalEntry|JournalEntryPage|string} alvo
 */
export async function abrirNoDiario(alvo, { pagina = null, ancora = null, fundo = false, nova = false } = {}) {
  let doc = typeof alvo === "string" ? await fromUuid(alvo) : alvo;
  if (!doc) { ui.notifications.warn("Diário não encontrado."); return null; }
  if (doc.documentName === "JournalEntryPage") { pagina ??= doc.id; doc = doc.parent; }
  if (doc?.documentName !== "JournalEntry") return null;
  if (!game.user.isGM && (!game.settings.get(MODULO, "diarioAbasJogador") || !podeVer(doc.uuid))) return doc.sheet?.render(true, { pageId: pagina, anchor: ancora }) ?? null;
  const j = obterJanela();
  const jaAberta = j.estado.abas.some(a => a.uuid === doc.uuid);
  if (!jaAberta || nova) pagina ??= paginasOrdenadas(doc)[0]?.id ?? null;
  await j.mudar(s => A.abrir(s, doc.uuid, { pagina, fundo, nova, grupo: grupoDe(doc) }), { ancora: fundo ? null : ancora });
  if (!j.rendered) await j.render({ force: true });
  if (j.minimized) await j.maximize();
  j.bringToFront?.();
  return j;
}

/** Tecla J: abre a janela do Diário (ou traz para frente / desminimiza). */
export async function mostrarDiario() {
  const j = obterJanela();
  if (!j.rendered) await j.render({ force: true });
  if (j.minimized) await j.maximize();
  j.bringToFront?.();
}
