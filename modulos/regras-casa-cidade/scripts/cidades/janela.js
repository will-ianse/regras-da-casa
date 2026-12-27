// =============================================================================
// Caderno da Cidade — a janela (mapa com pinos, lista e painel do local)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNPC, nivelDe, jogadores } from "../conhecidos/dados.js";
import { nomeVisivel } from "../../../rotr-sistemas-casa/scripts/conhecidos/nome.js";
import { loja as lojaCatalogo, todasLojas } from "../lojas/dados.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import {
  cadernos, caderno, acharLocal, mudar, mudarLocal, criarCaderno, importarLocais, diariosDaPasta,
  atualizarLigacoes, definirQuemConhece, ligacoesAuto, importarDaCena, pastasDeDiarios
} from "./dados.js";
import { TIPOS, tipoDe, conhece, ordenarLocais, combina, juntar, zoomEm, caber, limitar, localNovo, numeroDoNome, tipoPeloNome } from "./regras.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const TE = () => foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor;

let unico = null;

export class JanelaCidades extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-cidades",
    classes: ["rotr-cidades"],
    window: { title: "Caderno da Cidade", icon: "fa-solid fa-map-location-dot", resizable: true },
    position: { width: 1180, height: 760 },
    actions: {
      aba: JanelaCidades.#aba,
      novoCaderno: JanelaCidades.#novoCaderno,
      editarCaderno: JanelaCidades.#editarCaderno,
      selecionar: JanelaCidades.#selecionar,
      fecharPainel: JanelaCidades.#fecharPainel,
      centralizar: JanelaCidades.#centralizar,
      caberMapa: JanelaCidades.#caberMapa,
      zoomMais: JanelaCidades.#zoomMais,
      zoomMenos: JanelaCidades.#zoomMenos,
      moverPinos: JanelaCidades.#moverPinos,
      editarLocal: JanelaCidades.#editarLocal,
      apagarLocal: JanelaCidades.#apagarLocal,
      tirarDoMapa: JanelaCidades.#tirarDoMapa,
      abrirDiario: JanelaCidades.#abrirDiario,
      copiarLink: JanelaCidades.#copiarLink,
      abrirCartao: JanelaCidades.#abrirCartao,
      abrirLoja: JanelaCidades.#abrirLoja,
      tirarPessoa: JanelaCidades.#tirarPessoa,
      tirarLoja: JanelaCidades.#tirarLoja,
      addLoja: JanelaCidades.#addLoja,
      atualizar: JanelaCidades.#atualizar,
      novoLocal: JanelaCidades.#novoLocal,
      importar: JanelaCidades.#importar
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/cidades.hbs`, scrollable: [".cd-lista ul", ".cd-painel-corpo", ".cd-bandeja"] } };

  /** Caderno aberto, local selecionado, câmera do mapa (por caderno), busca, "ver como". */
  cadernoId = null;
  localId = null;
  cams = {};
  busca = "";
  comoUsuario = "";
  modoMover = false;
  #ligacoesVistas = new Set();

  get #visao() {
    const gm = game.user.isGM;
    const uid = gm ? this.comoUsuario : game.user.id;
    return { gm, uid, visaoMestre: gm && !uid };
  }

  /** Cadernos que quem está olhando pode ver (jogador: só os com algum local conhecido). */
  #cadernosVisiveis() {
    const { uid, visaoMestre, gm } = this.#visao;
    return cadernos().filter(c => gm || (c.locais ?? []).some(l => conhece(l, uid, visaoMestre)));
  }

  async _prepareContext() {
    const { gm, uid, visaoMestre } = this.#visao;
    const lista = this.#cadernosVisiveis();
    if (!lista.some(c => c.id === this.cadernoId)) this.cadernoId = lista[0]?.id ?? null;
    const c = this.cadernoId ? caderno(this.cadernoId) : null;
    const ctx = {
      gm, visaoMestre, modoMover: this.modoMover, busca: this.busca,
      abas: lista.map(x => ({ id: x.id, nome: x.nome, ativa: x.id === this.cadernoId })),
      jogadores: gm ? jogadores().map(u => ({ id: u.id, nome: u.name, sel: u.id === this.comoUsuario })) : []
    };
    if (!c) return ctx;
    if (gm && !this.#ligacoesVistas.has(c.id)) {
      this.#ligacoesVistas.add(c.id);
      atualizarLigacoes(c.id).catch(e => console.warn(`${MODULO} | ligações do caderno`, e));
    }
    const locais = ordenarLocais(c.locais ?? []).filter(l => conhece(l, uid, visaoMestre));
    if (this.localId && !locais.some(l => l.id === this.localId)) this.localId = null;
    const pino = (l) => {
      const t = tipoDe(l.tipo);
      return {
        id: l.id, numero: l.numero, nome: l.nome, curto: l.nomeCurto || (l.numero ?? "•"), cor: t.cor, icone: t.icone,
        x: (l.x * 100).toFixed(3), y: (l.y * 100).toFixed(3), sel: l.id === this.localId,
        segredo: visaoMestre && !l.revelado?.todos && !(l.revelado?.usuarios ?? []).length,
        dica: `${l.numero != null ? `${l.numero}. ` : ""}${l.nome}`
      };
    };
    Object.assign(ctx, {
      caderno: { id: c.id, nome: c.nome, mapa: c.mapa },
      pinos: locais.filter(l => l.x != null && l.y != null).map(pino),
      bandeja: visaoMestre ? locais.filter(l => l.x == null || l.y == null).map(pino) : [],
      lista: locais.filter(l => combina(l, this.busca)).map(l => ({ ...pino(l), tipoNome: tipoDe(l.tipo).nome, foraDoMapa: l.x == null })),
      total: locais.length,
      painel: this.localId ? await this.#painel(c, locais.find(l => l.id === this.localId), { gm, uid, visaoMestre }) : null
    });
    return ctx;
  }

  async #painel(c, l, { gm, uid, visaoMestre }) {
    if (!l) return null;
    const doc = l.diarioUuid ? await fromUuid(l.diarioUuid) : null;
    const leitor = visaoMestre ? game.user : (game.users.get(uid) ?? game.user);
    // Texto: páginas que o leitor pode ver; blocos Segredo só na visão do Mestre
    let html = "", semTexto = false;
    if (doc) {
      const paginas = doc.documentName === "JournalEntryPage" ? [doc] : [...doc.pages].sort((a, b) => a.sort - b.sort);
      const partes = [];
      for (const p of paginas) {
        if (!visaoMestre && !p.testUserPermission(leitor, "OBSERVER")) continue;
        if (p.type === "text") {
          const t = await TE().enrichHTML(p.text?.content ?? "", { secrets: visaoMestre, relativeTo: p, async: true });
          if (t.trim()) partes.push(`${paginas.length > 1 && p.title?.show !== false ? `<h3 class="cd-pag-titulo">${esc(p.name)}</h3>` : ""}${t}`);
        } else if (p.type === "image" && p.src) {
          partes.push(`<figure class="cd-figura"><img src="${esc(p.src)}" alt="" data-cd-zoom>${p.image?.caption ? `<figcaption>${esc(p.image.caption)}</figcaption>` : ""}</figure>`);
        }
      }
      html = partes.join("");
      semTexto = !html;
    }
    const pessoas = juntar(l.auto?.pessoas, l.pessoasMais, l.pessoasMenos).map(id => {
      const n = lerNPC(id);
      if (!n) return null;
      const nv = visaoMestre ? 3 : nivelDe(n, uid);
      if (nv < 0) return null;
      return { id, nome: nomeVisivel(n, nv), titulo: nv >= 1 ? n.titulo : "", img: nv === 0 && n.silhueta ? null : n.img, morto: !!n.morto, manual: (l.pessoasMais ?? []).includes(id) };
    }).filter(Boolean);
    const veLoja = (cat) => visaoMestre || (cat.secoes ?? []).some(s => !s.secreta || (s.visivelPara ?? []).includes(uid));
    const lojas = ligada("lojas") ? juntar(l.auto?.lojas, l.lojasMais, l.lojasMenos).map(id => {
      const cat = lojaCatalogo(id);
      return cat && veLoja(cat) ? { id, nome: cat.nome, dono: cat.dono, manual: (l.lojasMais ?? []).includes(id) } : null;
    }).filter(Boolean) : [];
    const t = tipoDe(l.tipo);
    const r = l.revelado ?? {};
    return {
      id: l.id, numero: l.numero, nome: l.nome, tipoNome: t.nome, icone: t.icone, cor: t.cor,
      html, semTexto, semDiario: !doc, pessoas, lojas, noMapa: l.x != null,
      gmFull: visaoMestre,
      quem: visaoMestre ? {
        todos: !!r.todos,
        jogadores: jogadores().map(u => ({ id: u.id, nome: u.name, sel: (r.usuarios ?? []).includes(u.id) })),
        ninguem: !r.todos && !(r.usuarios ?? []).length
      } : null,
      lojasParaAdd: visaoMestre && ligada("lojas") ? todasLojas().filter(x => !lojas.some(y => y.id === x.id)).map(x => ({ id: x.id, nome: x.nome })).sort((a, b) => a.nome.localeCompare(b.nome)) : []
    };
  }

  // ---- Mapa: câmera, arrastar, zoom, pinos --------------------------------------
  get #cam() { return this.cams[this.cadernoId] ?? null; }
  set #cam(v) { this.cams[this.cadernoId] = v; }

  #aplicarCam() {
    const camada = this.element?.querySelector(".cd-camada");
    const cam = this.#cam;
    if (!camada || !cam) return;
    camada.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`;
    camada.style.setProperty("--cd-z", cam.z);
  }

  #ajustarCamada() {
    const img = this.element?.querySelector(".cd-camada img.cd-mapa-img");
    const camada = this.element?.querySelector(".cd-camada");
    const area = this.element?.querySelector(".cd-mapa");
    if (!img || !camada || !area) return;
    const pronto = () => {
      if (!img.naturalWidth) return;
      camada.style.width = `${img.naturalWidth}px`;
      camada.style.height = `${img.naturalHeight}px`;
      if (!this.#cam) this.#cam = caber(img.naturalWidth, img.naturalHeight, area.clientWidth, area.clientHeight);
      this.#aplicarCam();
    };
    if (img.complete) pronto(); else img.addEventListener("load", pronto, { once: true });
  }

  #zoomBotao(fator) {
    const area = this.element?.querySelector(".cd-mapa");
    if (!area || !this.#cam) return;
    this.#cam = zoomEm(this.#cam, fator, area.clientWidth / 2, area.clientHeight / 2);
    this.#aplicarCam();
  }

  /** Posição (0–1) de um ponto da tela sobre a imagem do mapa. */
  #pontoNoMapa(clientX, clientY) {
    const r = this.element.querySelector(".cd-camada")?.getBoundingClientRect();
    if (!r?.width) return null;
    return { x: limitar((clientX - r.left) / r.width, 0, 1), y: limitar((clientY - r.top) / r.height, 0, 1) };
  }

  centralizarEm(localId) {
    const l = acharLocal(localId)?.local;
    const img = this.element?.querySelector(".cd-camada img.cd-mapa-img");
    const area = this.element?.querySelector(".cd-mapa");
    if (!l || l.x == null || !img?.naturalWidth || !area) return;
    const cam = this.#cam ?? { x: 0, y: 0, z: 1 };
    const z = Math.max(cam.z, 0.6);
    this.#cam = { z, x: area.clientWidth / 2 - l.x * img.naturalWidth * z, y: area.clientHeight / 2 - l.y * img.naturalHeight * z };
    this.#aplicarCam();
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    this.#ajustarCamada();
    const area = this.element.querySelector(".cd-mapa");
    if (area && !area.dataset.ligado) {
      area.dataset.ligado = "1";
      area.addEventListener("wheel", (ev) => {
        if (!this.#cam) return;
        ev.preventDefault();
        const r = area.getBoundingClientRect();
        this.#cam = zoomEm(this.#cam, ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX - r.left, ev.clientY - r.top);
        this.#aplicarCam();
      }, { passive: false });
      area.addEventListener("pointerdown", (ev) => this.#aoApertar(ev));
    }
    // Busca da lista: filtra sem perder o foco
    const busca = this.element.querySelector(".cd-busca");
    if (busca) busca.addEventListener("input", (ev) => { this.busca = ev.target.value; this.#filtrarLista(); });
    // Imagens do texto: zoom do módulo
    this.element.querySelectorAll("[data-cd-zoom], .cd-texto img").forEach(img => img.addEventListener("click", () => {
      game.modules.get(MODULO).api?.zoom?.abrir?.(img.currentSrc || img.src, { titulo: context.painel?.nome ?? "" });
    }));
    // Quem conhece / ver como / adicionar loja
    this.element.querySelectorAll("[data-quem]").forEach(el => el.addEventListener("change", () => this.#salvarQuem()));
    this.element.querySelector("[name=comoUsuario]")?.addEventListener("change", (ev) => { this.comoUsuario = ev.target.value; this.render(); });
  }

  #filtrarLista() {
    const c = caderno(this.cadernoId);
    for (const li of this.element.querySelectorAll(".cd-lista li[data-id]")) {
      const l = c?.locais?.find(x => x.id === li.dataset.id);
      li.hidden = !!l && !combina(l, this.busca);
    }
  }

  /** Arrastar o mapa (fundo) ou um pino (Mestre, modo mover); clique curto num pino seleciona. */
  #aoApertar(ev) {
    if (ev.button !== 0) return;
    const pinoEl = ev.target.closest(".cd-pino");
    if (ev.target.closest(".cd-mapa-botoes")) return;
    const inicio = { x: ev.clientX, y: ev.clientY }, cam0 = { ...(this.#cam ?? { x: 0, y: 0, z: 1 }) };
    const area = ev.currentTarget;
    let moveu = false;
    const moverPino = pinoEl && this.modoMover && game.user.isGM && !this.comoUsuario;
    area.setPointerCapture(ev.pointerId);
    const mover = (e) => {
      const dx = e.clientX - inicio.x, dy = e.clientY - inicio.y;
      if (!moveu && Math.hypot(dx, dy) < 4) return;
      moveu = true;
      if (moverPino) {
        const p = this.#pontoNoMapa(e.clientX, e.clientY);
        if (p) { pinoEl.style.left = `${p.x * 100}%`; pinoEl.style.top = `${p.y * 100}%`; }
      } else {
        this.#cam = { ...cam0, x: cam0.x + dx, y: cam0.y + dy };
        this.#aplicarCam();
        area.classList.add("arrastando");
      }
    };
    const soltar = async (e) => {
      area.removeEventListener("pointermove", mover);
      area.removeEventListener("pointerup", soltar);
      area.removeEventListener("pointercancel", soltar);
      area.classList.remove("arrastando");
      if (moveu && moverPino) {
        const p = this.#pontoNoMapa(e.clientX, e.clientY);
        if (p) await mudarLocal(pinoEl.dataset.id, (l) => { l.x = p.x; l.y = p.y; });
      } else if (!moveu && pinoEl) {
        this.localId = pinoEl.dataset.id;
        this.render();
      }
    };
    area.addEventListener("pointermove", mover);
    area.addEventListener("pointerup", soltar);
    area.addEventListener("pointercancel", soltar);
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    const el = this.element;
    el.addEventListener("dragstart", (ev) => {
      const b = ev.target.closest?.("[data-bandeja]");
      if (b) ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "rotrLocal", id: b.dataset.bandeja }));
    });
    el.addEventListener("dragover", (ev) => { if (game.user.isGM) ev.preventDefault(); });
    el.addEventListener("drop", (ev) => this.#aoSoltar(ev));
  }

  /** Mestre solta: local da bandeja no mapa; diário/pasta (importa; no mapa já posiciona); NPC no painel. */
  async #aoSoltar(ev) {
    if (!game.user.isGM || this.comoUsuario) return;
    let d;
    try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    if (!d) return;
    ev.preventDefault();
    const noMapa = !!ev.target.closest?.(".cd-mapa");
    const ponto = noMapa && this.element.querySelector(".cd-camada img.cd-mapa-img")?.naturalWidth ? this.#pontoNoMapa(ev.clientX, ev.clientY) : null;
    if (d.type === "rotrLocal") {
      if (ponto) await mudarLocal(d.id, (l) => { l.x = ponto.x; l.y = ponto.y; });
      return;
    }
    const doc = d.uuid ? await fromUuid(d.uuid) : null;
    if (!doc) return;
    if (doc.documentName === "Actor") {
      if (!this.localId) return ui.notifications.warn("Abra um local e solte o NPC no painel dele.");
      if (!lerNPC(doc.id)) return ui.notifications.warn(`${doc.name} não tem cartão em Pessoas que conhecemos.`);
      return mudarLocal(this.localId, (l) => {
        l.pessoasMenos = (l.pessoasMenos ?? []).filter(x => x !== doc.id);
        if (!(l.auto?.pessoas ?? []).includes(doc.id)) l.pessoasMais = [...new Set([...(l.pessoasMais ?? []), doc.id])];
      });
    }
    if (!this.cadernoId) return ui.notifications.warn("Crie um caderno primeiro.");
    let docs = [];
    if (doc.documentName === "Folder") docs = diariosDaPasta(doc);
    else if (["JournalEntry", "JournalEntryPage"].includes(doc.documentName)) docs = [doc];
    if (!docs.length) return ui.notifications.warn("Solte aqui uma pasta de diários, um diário ou uma página.");
    const n = await importarLocais(this.cadernoId, docs);
    if (ponto && docs.length === 1) {
      const l = (caderno(this.cadernoId)?.locais ?? []).find(x => x.diarioUuid === docs[0].uuid);
      if (l) { await mudarLocal(l.id, (x) => { x.x = ponto.x; x.y = ponto.y; }); this.localId = l.id; }
    }
    ui.notifications.info(n ? `${n} local(is) novo(s) no caderno${docs.length > 1 ? " — arraste da bandeja para o mapa" : ""}.` : "Esses diários já estavam no caderno.");
  }

  async #salvarQuem() {
    if (!this.localId) return;
    const el = this.element;
    const todos = !!el.querySelector("[data-quem=todos]")?.checked;
    const usuarios = [...el.querySelectorAll("[data-quem=usuario]:checked")].map(i => i.value);
    await definirQuemConhece(this.localId, { todos, usuarios });
  }

  // ---- Ações ------------------------------------------------------------------
  static #aba(ev, alvo) { this.cadernoId = alvo.dataset.id; this.localId = null; this.render(); }
  static #selecionar(ev, alvo) {
    this.localId = alvo.dataset.id;
    this.render().then(() => this.centralizarEm(alvo.dataset.id));
  }
  static #fecharPainel() { this.localId = null; this.render(); }
  static #centralizar(ev, alvo) { this.centralizarEm(alvo.dataset.id ?? this.localId); }
  static #caberMapa() {
    const img = this.element.querySelector(".cd-camada img.cd-mapa-img"), area = this.element.querySelector(".cd-mapa");
    if (!img?.naturalWidth || !area) return;
    this.#cam = caber(img.naturalWidth, img.naturalHeight, area.clientWidth, area.clientHeight);
    this.#aplicarCam();
  }
  static #zoomMais() { this.#zoomBotao(1.25); }
  static #zoomMenos() { this.#zoomBotao(0.8); }
  static #moverPinos() { this.modoMover = !this.modoMover; this.render(); }

  static async #novoCaderno() {
    const r = await pedirCaderno({ nome: "", mapa: "" }, "Novo caderno");
    if (!r) return;
    this.cadernoId = await criarCaderno(r.nome, r.mapa);
    this.render();
  }

  static async #editarCaderno() {
    const c = caderno(this.cadernoId);
    if (!c) return;
    const r = await pedirCaderno(c, "Editar caderno", true);
    if (!r) return;
    if (r.apagar) {
      const ok = await DialogV2.confirm({ window: { title: "Apagar caderno" }, content: `<p>Apagar o caderno <b>${esc(c.nome)}</b> e seus ${c.locais?.length ?? 0} locais? Os diários não são apagados e a permissão que o caderno deu aos jogadores continua.</p>` });
      if (!ok) return;
      await mudar(d => { d.cadernos = d.cadernos.filter(x => x.id !== c.id); });
      this.cadernoId = null; this.localId = null;
      return this.render();
    }
    if (r.mapa !== c.mapa) delete this.cams[c.id];
    await mudar(d => { const x = d.cadernos.find(y => y.id === c.id); x.nome = r.nome; x.mapa = r.mapa; });
  }

  static async #novoLocal() {
    if (!this.cadernoId) return;
    const r = await pedirLocal(localNovo(""), "Novo local (sem diário)");
    if (!r) return;
    const id = foundry.utils.randomID(10);
    await mudar(d => {
      const c = d.cadernos.find(x => x.id === this.cadernoId);
      c.locais.push({ ...localNovo(id), ...r });
    });
    this.localId = id;
  }

  static async #editarLocal() {
    const l = acharLocal(this.localId)?.local;
    if (!l) return;
    const r = await pedirLocal(l, "Editar local");
    if (r) await mudarLocal(l.id, (x) => Object.assign(x, r));
  }

  static async #apagarLocal() {
    const l = acharLocal(this.localId)?.local;
    if (!l) return;
    const ok = await DialogV2.confirm({ window: { title: "Tirar do caderno" }, content: `<p>Tirar <b>${esc(l.nome)}</b> do caderno? O diário não é apagado.${l.foto ? " A permissão dos jogadores no diário volta a ser a de antes." : ""}</p>` });
    if (!ok) return;
    if (l.foto) await definirQuemConhece(l.id, { todos: false, usuarios: [] });
    await mudar(d => { for (const c of d.cadernos) c.locais = (c.locais ?? []).filter(x => x.id !== l.id); });
    this.localId = null;
  }

  static async #tirarDoMapa() { await mudarLocal(this.localId, (l) => { l.x = null; l.y = null; }); }

  static async #abrirDiario() {
    const l = acharLocal(this.localId)?.local;
    const doc = l?.diarioUuid ? await fromUuid(l.diarioUuid) : null;
    if (!doc) return ui.notifications.warn("Diário não encontrado.");
    const api = game.modules.get(MODULO).api?.diario;
    if (api?.abrir) return api.abrir(doc);
    (doc.documentName === "JournalEntryPage" ? doc.parent.sheet.render(true, { pageId: doc.id }) : doc.sheet.render(true));
  }

  static async #copiarLink() {
    const l = acharLocal(this.localId)?.local;
    if (!l) return;
    const texto = `@Local[${l.id}]{${l.nome}}`;
    try { await navigator.clipboard.writeText(texto); ui.notifications.info(`Copiado: ${texto}`); }
    catch { ui.notifications.info(texto); }
  }

  static async #abrirCartao(ev, alvo) {
    const { abrirCartao } = await import("../conhecidos/cartao.js");
    abrirCartao(alvo.dataset.id);
  }

  static async #abrirLoja(ev, alvo) {
    const { abrirLoja } = await import("../lojas/janela.js");
    abrirLoja(alvo.dataset.id);
  }

  static async #tirarPessoa(ev, alvo) {
    ev.stopPropagation();
    const id = alvo.dataset.id;
    await mudarLocal(this.localId, (l) => {
      l.pessoasMais = (l.pessoasMais ?? []).filter(x => x !== id);
      if ((l.auto?.pessoas ?? []).includes(id)) l.pessoasMenos = [...new Set([...(l.pessoasMenos ?? []), id])];
    });
  }

  static async #tirarLoja(ev, alvo) {
    ev.stopPropagation();
    const id = alvo.dataset.id;
    await mudarLocal(this.localId, (l) => {
      l.lojasMais = (l.lojasMais ?? []).filter(x => x !== id);
      if ((l.auto?.lojas ?? []).includes(id)) l.lojasMenos = [...new Set([...(l.lojasMenos ?? []), id])];
    });
  }

  static async #addLoja() {
    const id = this.element.querySelector("[name=addLoja]")?.value;
    if (!id) return;
    await mudarLocal(this.localId, (l) => {
      l.lojasMenos = (l.lojasMenos ?? []).filter(x => x !== id);
      if (!(l.auto?.lojas ?? []).includes(id)) l.lojasMais = [...new Set([...(l.lojasMais ?? []), id])];
    });
  }

  /** Mestre: importar locais de uma cena (alfinetes de diário) ou de uma pasta de diários. */
  static async #importar() {
    if (!this.cadernoId) return;
    const esc2 = esc;
    const cenas = game.scenes.filter(s => s.notes?.size).sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
    const pastas = pastasDeDiarios().filter(p => p.qtd);
    const vista = canvas?.scene?.id;
    const r = await DialogV2.wait({
      window: { title: "Importar locais" }, position: { width: 480 },
      content: `<div class="rotr-cd-dlg">
        <label>Da cena (cada alfinete de diário vira um local, já no lugar)
          <select name="cena"><option value="">—</option>${cenas.map(s => `<option value="${s.id}" ${s.id === vista ? "selected" : ""}>${esc2(s.name)} (${s.notes.size} alfinetes)</option>`).join("")}</select></label>
        <label class="cd-dlg-check"><input type="checkbox" name="fundo" checked> Usar o fundo da cena como imagem do mapa (os pinos caem no lugar certo)</label>
        <label>Ou de uma pasta de diários (ficam na bandeja para posicionar)
          <select name="pasta"><option value="">—</option>${pastas.map(p => `<option value="${p.id}">${esc2(p.nome)} (${p.qtd})</option>`).join("")}</select></label>
        <small>Diários que já estão no caderno não se repetem; um local fora do mapa ganha a posição do alfinete.</small>
      </div>`,
      buttons: [{ action: "ok", label: "Importar", icon: "fa-solid fa-file-import", default: true,
        callback: (e, b) => ({ cena: b.form.elements.cena.value, fundo: b.form.elements.fundo.checked, pasta: b.form.elements.pasta.value }) }],
      rejectClose: false
    });
    if (!r || typeof r !== "object") return;
    const partes = [];
    if (r.cena) {
      const cena = game.scenes.get(r.cena);
      const x = await importarDaCena(this.cadernoId, cena, r.fundo);
      if (x.mapa) delete this.cams[this.cadernoId];
      partes.push(`da cena "${cena.name}": ${x.novos} novo(s), ${x.posicionados} posicionado(s)${x.mapa ? ", mapa trocado pelo fundo da cena" : ""}${x.semDiario ? `, ${x.semDiario} alfinete(s) sem diário ignorados` : ""}`);
    }
    if (r.pasta) {
      const pasta = game.folders.get(r.pasta);
      const n = await importarLocais(this.cadernoId, diariosDaPasta(pasta));
      partes.push(`da pasta "${pasta.name}": ${n} novo(s)`);
    }
    if (partes.length) ui.notifications.info(`Importado ${partes.join("; ")}.`);
    this.render();
  }

  /** Mestre: relê os diários (nomes novos de NPC, lojas) e refaz as ligações automáticas. */
  static async #atualizar() {
    const mudou = await atualizarLigacoes(this.cadernoId);
    ui.notifications.info(mudou ? "Ligações atualizadas." : "Nada mudou nas ligações.");
    this.render();
  }
}

// ---- Diálogos ---------------------------------------------------------------
async function pedirCaderno(c, titulo, podeApagar = false) {
  const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const r = await DialogV2.wait({
    window: { title: titulo }, position: { width: 460 },
    content: `<div class="rotr-cd-dlg">
      <label>Nome da cidade <input type="text" name="nome" value="${esc(c.nome)}" placeholder="ex.: Porto Velho" autofocus></label>
      <label>Imagem do mapa <span class="cd-dlg-linha"><input type="text" name="mapa" value="${esc(c.mapa)}" placeholder="caminho da imagem"><button type="button" class="cd-escolher"><i class="fa-solid fa-folder-open"></i></button></span></label>
    </div>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? dlg;
      el.querySelector(".cd-escolher")?.addEventListener("click", () => {
        const campo = el.querySelector("[name=mapa]");
        new FP({ type: "image", current: campo.value, callback: (p) => { campo.value = p; } }).render(true);
      });
    },
    buttons: [
      ...(podeApagar ? [{ action: "apagar", label: "Apagar caderno", icon: "fa-solid fa-trash", callback: () => ({ apagar: true }) }] : []),
      { action: "ok", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true,
        callback: (e, b) => ({ nome: b.form.elements.nome.value.trim() || "Cidade", mapa: b.form.elements.mapa.value.trim() }) }
    ],
    rejectClose: false
  });
  return r && typeof r === "object" ? r : null;
}

async function pedirLocal(l, titulo) {
  const opcoes = Object.entries(TIPOS).map(([id, t]) => `<option value="${id}" ${id === l.tipo ? "selected" : ""}>${esc(t.nome)}</option>`).join("");
  const r = await DialogV2.wait({
    window: { title: titulo }, position: { width: 420 },
    content: `<div class="rotr-cd-dlg">
      <label>Número <input type="number" name="numero" value="${l.numero ?? ""}" min="0" step="1"></label>
      <label>Nome <input type="text" name="nome" value="${esc(l.nome)}" autofocus></label>
      <label>Nome curto no pino <small>(vazio = o número)</small> <input type="text" name="nomeCurto" value="${esc(l.nomeCurto)}" maxlength="14"></label>
      <label>Tipo <select name="tipo">${opcoes}</select></label>
    </div>`,
    buttons: [{ action: "ok", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true,
      callback: (e, b) => {
        const f = b.form.elements, n = f.numero.value === "" ? null : Math.max(0, Math.round(Number(f.numero.value)));
        return { numero: Number.isFinite(n) ? n : null, nome: f.nome.value.trim() || l.nome || "Local", nomeCurto: f.nomeCurto.value.trim(), tipo: f.tipo.value };
      } }],
    rejectClose: false
  });
  return r && typeof r === "object" ? r : null;
}

// ---- Abrir ------------------------------------------------------------------
export function obterJanela() { unico ??= new JanelaCidades(); return unico; }

/** Abre o caderno; com localId, abre já no local (e na cidade dele). */
export async function abrirCidades(localId = null) {
  const j = obterJanela();
  if (localId) {
    const achado = acharLocal(localId);
    if (!achado) return ui.notifications.warn("Local não encontrado no caderno.");
    if (!game.user.isGM && !conhece(achado.local, game.user.id)) return ui.notifications.warn("Vocês ainda não conhecem esse lugar.");
    j.cadernoId = achado.caderno.id;
    j.localId = localId;
  }
  if (!game.user.isGM && !cadernos().some(c => (c.locais ?? []).some(l => conhece(l, game.user.id)))) {
    return ui.notifications.info("Vocês ainda não conhecem nenhum lugar no caderno da cidade.");
  }
  await j.render({ force: true });
  if (j.minimized) await j.maximize();
  j.bringToFront?.();
  if (localId) setTimeout(() => j.centralizarEm(localId), 150);
  return j;
}

/** Abre direto numa cidade. */
export async function abrirCaderno(id) { const j = obterJanela(); j.cadernoId = id; j.localId = null; return abrirCidades(); }

export function redesenharCidades() { if (unico?.rendered) unico.render(); }
