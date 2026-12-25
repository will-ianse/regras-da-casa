// =============================================================================
// Quadro de missões — janela: abas dos murais, pergaminhos e página da missão
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { dados, gravar } from "./dados.js";
import { ESTADOS, FOLHAS, FUNDOS, folhaDe, ordenadas, muraisOrdenados, visivel, inclinacao, ehAviso, escalaJanela, estadoMural, prazoDe, ESTADOS_MURAL,
  textoRecompensa, textoMoedas, missaoNova, muralNovo, posicaoAuto, limitarCaixa } from "./regras.js";
import { pedirAceite, largarLivre, marcarAceita, concluirMissao, definirEstado, tirarQuem, nomesDe } from "./fluxo.js";
import { editarMissao } from "./editor.js";
import { abrirImportar } from "./importar.js";
import { abrirImagem } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const D = () => foundry.applications.api.DialogV2;
const TE = () => foundry.applications.ux.TextEditor.implementation;
const semTags = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const curto = (s, n = 140) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** Texto simples vira parágrafos; HTML passa como está. */
const comoHTML = (t) => /<[a-z][\s\S]*>/i.test(t ?? "") ? t : String(t ?? "").split(/\n{2,}|\n/).filter(x => x.trim()).map(p => `<p>${h(p)}</p>`).join("");

/** O prazo escrito e o do calendário, juntos, para o cartaz e para a página. */
function prazoNaTela(m) {
  const c = game.modules.get(MODULO).api?.calendario, dia = m.prazoDia && c?.ler ? c.ler(m.prazoDia) : "", p = dia ? prazoDe(m, c.hoje()) : null;
  return { prazoTexto: [m.prazo, dia].filter(Boolean).join(" · "), prazoFalta: p ? `(${p.texto})` : "", prazoCurto: p ? p.texto : m.prazo || dia, prazoClasse: p?.classe ?? "", prazoSo: !!dia && game.user.isGM && !!m.prazoDiaOculto };
}
function carimbo(m) {
  if (m.livre) return null;
  if (m.estado === "aceita") return { texto: "Aceita", sub: nomesDe(m), classe: "aceita" };
  if (m.estado === "concluida") return { texto: "Concluída", classe: "concluida" };
  if (m.estado === "falhou") return { texto: "Falhou", classe: "falhou" };
  return null;
}

export class JanelaMissoes extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.muralId = null;
    this.verId = null;
    this.encerradas = false;
    this.minhas = false;
    this.tipo = "tudo";
  }

  static DEFAULT_OPTIONS = {
    id: "rotr-missoes",
    classes: ["rotr-missoes"],
    window: { title: "Quadro de missões", icon: "fa-solid fa-scroll", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 1040), height: Math.min(window.innerHeight - 80, 760) },
    actions: {
      mural: JanelaMissoes.#mural, abrir: JanelaMissoes.#abrir, voltar: JanelaMissoes.#voltar,
      encerradas: JanelaMissoes.#encerradas, minhas: JanelaMissoes.#minhas, tipo: JanelaMissoes.#tipo,
      novoAviso: JanelaMissoes.#novoAviso, notasDiario: JanelaMissoes.#notasDiario,
      aceitar: JanelaMissoes.#aceitar, largar: JanelaMissoes.#largar, quem: JanelaMissoes.#quem, zoom: JanelaMissoes.#zoom,
      arrumar: JanelaMissoes.#arrumar, importar: JanelaMissoes.#importar, fixar: JanelaMissoes.#fixar, novaMissao: JanelaMissoes.#novaMissao, novoMural: JanelaMissoes.#novoMural, editarMural: JanelaMissoes.#editarMural,
      olho: JanelaMissoes.#olho, editar: JanelaMissoes.#editar, duplicar: JanelaMissoes.#duplicar,
      estado: JanelaMissoes.#estado, concluir: JanelaMissoes.#concluir, aceitarDireto: JanelaMissoes.#aceitarDireto,
      apagar: JanelaMissoes.#apagar, guia: JanelaMissoes.#guia, tirar: JanelaMissoes.#tirar, estadoMural: JanelaMissoes.#estadoMural
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/missoes.hbs`, scrollable: [".ms-mural", ".ms-pagina"] } };

  /** Ids dos personagens do jogador (para "Minhas missões"). */
  #meus() { return game.actors.filter(a => a.type === "character" && a.isOwner).map(a => a.id); }

  async _prepareContext() {
    const gm = game.user.isGM;
    const d = dados();
    const murais = muraisOrdenados(d.murais);
    if (!murais.some(m => m.id === this.muralId)) this.muralId = murais[0]?.id ?? null;
    const atual = d.murais[this.muralId] ?? null;
    const base = {
      gm, encerradas: this.encerradas, minhas: this.minhas, tipo: this.tipo,
      tipoNome: { tudo: "Tudo", missoes: "Missões", avisos: "Avisos" }[this.tipo],
      abas: murais.map(m => { const e = estadoMural(m); return { id: m.id, nome: m.nome, ativo: m.id === this.muralId, fechado: e === "fechado", escondido: e === "oculto" }; }),
      atual, semMural: !atual, muralFechado: !!atual && estadoMural(atual) === "fechado",
      estadosMural: atual ? Object.entries(ESTADOS_MURAL).map(([k, dica]) => ({ k, dica, nome: { aberto: "Aberto", fechado: "Fechado", oculto: "Escondido" }[k] ?? k, ativo: estadoMural(atual) === k, icone: { aberto: "fa-lock-open", fechado: "fa-lock", oculto: "fa-eye-slash" }[k] ?? "fa-circle" })) : []
    };
    const m = this.verId ? d.missoes[this.verId] : null;
    if (m) return { ...base, pagina: await this.#pagina(m, d.murais[m.mural]) };
    this.verId = null;
    if (!atual) return base;
    const meus = this.#meus();
    const todas = ordenadas(d.missoes, atual.id);
    const colunas = 4;
    const cartas = todas.map((x, i) => ({ x, i })).filter(({ x }) => visivel(x, { encerradas: this.encerradas, minhas: this.minhas, meus, tipo: this.tipo, fechado: !gm && estadoMural(atual) === "fechado" })).map(({ x, i }) => {
      const caixa = x.pos ? limitarCaixa(x.pos) : posicaoAuto(i, colunas);
      const recs = (x.recompensas ?? []).map(textoRecompensa).filter(Boolean);
      return {
        id: x.id, aviso: ehAviso(x), titulo: x.titulo || "Sem título", resumo: curto(x.resumo?.trim() || semTags(x.texto)),
        quem: x.quem?.nome ?? "", recompensa: recs[0] ?? "", alternativas: recs.length > 1,
        nivel: x.nivel, nivelOculto: gm && !!(x.nivelOculto || atual.nivelOculto), ...prazoNaTela(x), livre: !!x.livre, entregas: x.entregas ?? 0,
        nela: x.livre ? nomesDe(x) : "", carimbo: carimbo(x), oculta: !!x.oculta,
        encerrada: ["concluida", "falhou"].includes(x.estado),
        folha: folhaDe(x, atual), rot: inclinacao(x.id), img: x.img, fixa: !!x.fixa, ...caixa, z: i + 1
      };
    });
    const escondidas = todas.length - cartas.length;
    const tela = !cartas.length ? null : { w: Math.max(0, ...cartas.map(c => c.x + c.w)) + 40, h: Math.max(0, ...cartas.map(c => c.y + c.h)) + 40 };
    const fundo = atual.fundo ? `background-image:url('${atual.fundo.replace(/'/g, "%27")}')` : "";
    return { ...base, cartas, escondidas, tela, folhaImg: atual.folhaImg || "", fundoTipo: atual.fundo ? "imagem" : (atual.fundoTipo || "cortica"), fundo };
  }

  async #pagina(m, mural) {
    const gm = game.user.isGM;
    const recompensas = (m.recompensas ?? []).filter(r => textoRecompensa(r)).map(r => ({
      moedas: textoMoedas(r.moedas), texto: r.texto, itens: (r.itens ?? []).map(i => ({ ...i, varios: (i.qtd ?? 1) > 1 }))
    }));
    let podeQuem = false;
    if (m.quem?.npcId && ligada("conhecidos")) {
      if (gm) podeQuem = true;
      else {
        const { lerNPC, nivelDe } = await import("../conhecidos/dados.js");
        const n = lerNPC(m.quem.npcId);
        podeQuem = !!n && nivelDe(n, game.user.id) >= 0;
      }
    }
    const encerrada = ["concluida", "falhou"].includes(m.estado);
    const aviso = ehAviso(m);
    const meus = this.#meus();
    const minhaNela = (m.aceitaPor ?? []).some(q => q.tipo === "ator" && meus.includes(q.id));
    return {
      aviso, nivelOculto: gm && !!(m.nivelOculto || mural?.nivelOculto),
      ...m, ...prazoNaTela(m), titulo: m.titulo || "Sem título",
      textoHTML: await TE().enrichHTML(comoHTML(m.texto), { secrets: gm }),
      notasHTML: gm && m.notas ? await TE().enrichHTML(comoHTML(m.notas), { secrets: true }) : "",
      recompensas, alternativas: recompensas.length > 1,
      estadoNome: aviso ? (encerrada ? "Arquivado" : "Afixado") : m.livre ? `Sempre aberta${m.entregas ? ` · entregue ${m.entregas}×` : ""}` : ESTADOS[m.estado]?.nome,
      estadoIcone: ESTADOS[m.estado]?.icone ?? "fa-scroll",
      aceitos: (m.aceitaPor ?? []).map((q, i) => ({ ...q, i })),
      carimbo: carimbo(m), folha: folhaDe(m, mural), folhaImg: m.folha ? "" : (mural?.folhaImg || ""), podeQuem,
      podeAceitar: !gm && !encerrada && !aviso && !(m.livre && minhaNela), podeLargar: !gm && !!m.livre && minhaNela,
      encerrada, muralNome: mural?.nome ?? ""
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    const el = this.element;
    // O conteúdo cresce junto com a janela (largura padrão 1040 px)
    const aplicarZoom = () => {
      const c = el.querySelector(".window-content");
      this._zoom = escalaJanela(c?.clientWidth);
      el.style.setProperty("--ms-zoom", this._zoom);
    };
    aplicarZoom();
    if (this._observado !== el) {
      this._observado = el;
      this._obs?.disconnect();
      this._obs = new ResizeObserver(aplicarZoom);
      this._obs.observe(el);
    }
    if (this._ligadoEm === el || !game.user.isGM) return;
    this._ligadoEm = el;
    el.addEventListener("pointerdown", (ev) => this.#comecarArrasto(ev));
    // um arrasto não vale como clique (não abre a missão)
    el.addEventListener("click", (ev) => { if (this._arrastou) { ev.stopPropagation(); ev.preventDefault(); this._arrastou = false; } }, true);
  }

  /** Mestre: arrastar move o pergaminho; o canto de baixo muda o tamanho. Soltar numa aba muda de mural. */
  #comecarArrasto(ev) {
    if (ev.button !== 0) return;
    const carta = ev.target.closest?.(".ms-carta");
    if (!carta || ev.target.closest(".ms-ctl") || carta.classList.contains("fixa")) return;
    ev.preventDefault();
    const redim = !!ev.target.closest(".ms-redim");
    const tela = carta.parentElement;
    // posições lidas do estilo (px do mural sem zoom); o movimento do mouse é dividido pelo zoom
    const px = (v) => parseFloat(v) || 0;
    const z = this._zoom || 1;
    const ini = { x: ev.clientX, y: ev.clientY, l: px(carta.style.left), t: px(carta.style.top), w: px(carta.style.width), h: px(carta.style.height) };
    const caixaAgora = () => ({ x: px(carta.style.left), y: px(carta.style.top), w: px(carta.style.width), h: px(carta.style.height) });
    let moveu = false;
    const mover = (e) => {
      const dx = (e.clientX - ini.x) / z, dy = (e.clientY - ini.y) / z;
      if (!moveu && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 5) return;
      if (!moveu) { moveu = true; carta.classList.add("arrastando"); carta.style.zIndex = 9999; }
      if (redim) { carta.style.width = `${Math.max(140, ini.w + dx)}px`; carta.style.height = `${Math.max(110, ini.h + dy)}px`; }
      else { carta.style.left = `${Math.max(0, ini.l + dx)}px`; carta.style.top = `${Math.max(0, ini.t + dy)}px`; }
      const c = caixaAgora();
      tela.style.width = `${Math.max(px(tela.style.width), c.x + c.w + 40)}px`;
      tela.style.height = `${Math.max(px(tela.style.height), c.y + c.h + 40)}px`;
      const aba = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".ms-aba[data-id]");
      this.element.querySelectorAll(".ms-alvo").forEach(x => x.classList.remove("ms-alvo"));
      if (aba && !redim && aba.dataset.id !== this.muralId) aba.classList.add("ms-alvo");
    };
    const soltar = async (e) => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      if (!moveu) return;
      this._arrastou = true;
      setTimeout(() => { this._arrastou = false; }, 80);
      const id = carta.dataset.id;
      const aba = !redim && document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".ms-aba[data-id]");
      if (aba && aba.dataset.id !== this.muralId) return this.#mudarDeMural(id, aba.dataset.id);
      const caixa = limitarCaixa(caixaAgora());
      const colunas = 4;
      await gravar((d) => {
        const m = d.missoes[id];
        if (!m) return;
        const antes = ordenadas(d.missoes, m.mural);
        // quem ainda estava na grade automática fica onde está; o mexido vai para a frente
        antes.forEach((x, i) => { if (!x.pos) x.pos = posicaoAuto(i, colunas); });
        m.pos = caixa;
        [...antes.filter(x => x.id !== id), m].forEach((x, i) => { x.ordem = i; });
      });
      this.render();
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
  }

  async #mudarDeMural(id, muralId) {
    await gravar((d) => {
      const m = d.missoes[id];
      if (!m || !d.murais[muralId]) return;
      m.mural = muralId;
      m.ordem = ordenadas(d.missoes, muralId).length;
      delete m.pos;
    });
    this.render();
  }

  /** Botões laterais do mouse: voltar sai da missão para o mural; avançar reabre a última vista. */
  lateral(acao) {
    if (acao === "voltar" && this.verId) { this._ultima = this.verId; this.verId = null; return this.render(); }
    if (acao === "avancar" && !this.verId && this._ultima && dados().missoes[this._ultima]) { this.verId = this._ultima; return this.render(); }
  }

  /** Abre uma missão (ou o mural dela). */
  mostrar(id) {
    const m = dados().missoes[id];
    if (!m) { ui.notifications.warn("Essa missão não está no quadro."); return this.render({ force: true }); }
    this.verId = id;
    this.muralId = m.mural;
    return this.render({ force: true });
  }

  static #mural(ev, alvo) { this.muralId = alvo.dataset.id; this.verId = null; this.render(); }
  static #abrir(ev, alvo) { if (ev.target.closest(".ms-ctl")) return; this.verId = alvo.dataset.id; this.render(); }
  static #voltar() { this._ultima = this.verId; this.verId = null; this.render(); }
  static #encerradas() { this.encerradas = !this.encerradas; this.render(); }
  static #minhas() { this.minhas = !this.minhas; this.render(); }
  static #tipo() { this.tipo = { tudo: "missoes", missoes: "avisos", avisos: "tudo" }[this.tipo] ?? "tudo"; this.render(); }
  static #aceitar() { pedirAceite(this.verId); }
  static #largar() { largarLivre(this.verId); }
  static #zoom(ev, alvo) { const img = alvo.querySelector("img") ?? alvo; if (img?.src) abrirImagem(img.currentSrc || img.src, { titulo: alvo.dataset.titulo ?? "" }); }

  static async #quem() {
    const m = dados().missoes[this.verId];
    if (!m?.quem?.npcId) return;
    const { abrirCartao } = await import("../conhecidos/cartao.js");
    abrirCartao(m.quem.npcId);
  }

  // ---- Mestre ----
  /** Mestre: volta todos os pergaminhos do mural para a grade automática. */
  static async #arrumar() {
    const ok = await D().confirm({ window: { title: "Arrumar o mural" }, content: "<p>Pôr os pergaminhos deste mural de volta em fila, com o tamanho padrão? Os fixados com o pin ficam onde estão.</p>" });
    if (!ok) return;
    await gravar((d) => { for (const m of Object.values(d.missoes)) if (m.mural === this.muralId && !m.fixa) delete m.pos; });
    this.render();
  }

  static async #importar() { const r = await abrirImportar(this.muralId); if (r) this.render(); }

  /** Mestre: pin — o pergaminho fixado não move nem muda de tamanho. */
  static async #fixar(ev, alvo) {
    ev.stopPropagation();
    const id = alvo.dataset.id;
    const colunas = 4;
    await gravar((d) => {
      const m = d.missoes[id];
      if (!m) return;
      m.fixa = !m.fixa;
      if (m.fixa && !m.pos) m.pos = posicaoAuto(ordenadas(d.missoes, m.mural).indexOf(m), colunas);
    });
    this.render();
  }

  static #novoAviso() { return JanelaMissoes.#novaMissao.call(this, null, null, "aviso"); }

  static async #novaMissao(ev, alvo, tipo = "missao") {
    if (!game.user.isGM || !this.muralId) return;
    const id = foundry.utils.randomID(12);
    const n = ordenadas(dados().missoes, this.muralId).length;
    const m = { ...missaoNova(id, this.muralId, n, tipo), criado: Date.now(), atualizado: Date.now() };
    editarMissao(m, { nova: true, aoSalvar: () => { this.verId = id; this.render(); } });
  }

  static async #novoMural() {
    if (!game.user.isGM) return;
    const n = Object.keys(dados().murais).length;
    const mu = muralNovo(foundry.utils.randomID(10), "", n);
    const r = await editarMural(mu, true);
    if (r) { this.muralId = r.id; this.verId = null; this.render(); }
  }

  /** Mestre: muda na hora se o mural está aberto, fechado ou escondido para os jogadores. */
  static async #estadoMural(ev, alvo) {
    const e = alvo.dataset.estado;
    if (!game.user.isGM || !this.muralId || !(e in ESTADOS_MURAL)) return;
    await gravar((d) => { const mu = d.murais[this.muralId]; if (mu) { mu.estado = e; mu.aberto = e === "aberto"; } });
    this.render();
  }

  static async #editarMural() {
    const mu = dados().murais[this.muralId];
    if (!mu) return;
    const r = await editarMural(mu, false);
    if (r === "apagado") this.muralId = null;
    this.render();
  }

  static async #olho(ev, alvo) {
    ev.stopPropagation();
    const id = alvo.dataset.id ?? this.verId;
    await gravar((d) => { if (d.missoes[id]) d.missoes[id].oculta = !d.missoes[id].oculta; });
    this.render();
  }

  static #editar(ev, alvo) {
    ev.stopPropagation();
    const m = dados().missoes[alvo.dataset.id ?? this.verId];
    if (m) editarMissao(m, { aoSalvar: () => this.render() });
  }

  static async #duplicar(ev, alvo) {
    ev.stopPropagation();
    const m = dados().missoes[alvo.dataset.id ?? this.verId];
    if (!m) return;
    const id = foundry.utils.randomID(12);
    await gravar((d) => {
      d.missoes[id] = { ...foundry.utils.deepClone(m), id, titulo: `${m.titulo} (cópia)`, estado: "aberta", aceitaPor: [], entregas: 0,
        oculta: true, ordem: (m.ordem ?? 0) + 0.5, criado: Date.now(), atualizado: Date.now() };
      ordenadas(d.missoes, m.mural).forEach((x, i) => { x.ordem = i; });
    });
    this.verId = id;
    this.render();
  }

  static async #estado(ev, alvo) {
    const m = dados().missoes[this.verId];
    if (!m) return;
    const e = alvo.dataset.estado;
    if (e === "arquivar") { await definirEstado(m.id, "concluida"); return this.render(); }
    if (e === "concluida") return JanelaMissoes.#concluir.call(this);
    await definirEstado(m.id, e);
    this.render();
  }

  static async #concluir() { await concluirMissao(this.verId); this.render(); }
  static async #aceitarDireto() { await marcarAceita(this.verId); this.render(); }
  static async #tirar(ev, alvo) { await tirarQuem(this.verId, Number(alvo.dataset.i)); this.render(); }

  static async #apagar(ev, alvo) {
    ev.stopPropagation();
    const id = alvo.dataset.id ?? this.verId;
    const m = dados().missoes[id];
    if (!m) return;
    const ok = await D().confirm({ window: { title: "Apagar missão" },
      content: `<p>Apagar <b>${h(m.titulo)}</b> de vez? Para tirar do mural sem perder, use o olho (esconder) ou mude o estado.</p>` });
    if (!ok) return;
    await gravar((d) => { delete d.missoes[id]; });
    if (this.verId === id) this.verId = null;
    this.render();
  }

  /** Mestre: notas da missão num diário de verdade (cria "Missão: título" na pasta "Quadro de missões" e liga como guia). */
  static async #notasDiario() {
    const m = dados().missoes[this.verId];
    if (!m) return;
    if (m.guia?.uuid && await fromUuid(m.guia.uuid).catch(() => null)) return JanelaMissoes.#guia.call(this);
    let pasta = game.folders.find(f => f.type === "JournalEntry" && f.name === "Quadro de missões");
    pasta ??= await Folder.create({ name: "Quadro de missões", type: "JournalEntry", color: "#7a5a22" });
    const partes = [];
    if (m.dificuldade) partes.push(`<p><b>Dificuldade real:</b> ${h(m.dificuldade)}</p>`);
    if (m.notas) partes.push(comoHTML(m.notas));
    if (!partes.length) partes.push("<p></p>");
    const j = await JournalEntry.create({
      name: `${ehAviso(m) ? "Aviso" : "Missão"}: ${m.titulo}`, folder: pasta.id,
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
      pages: [{ name: "Notas do Mestre", type: "text", text: { content: partes.join("") } }]
    });
    await gravar((d) => { if (d.missoes[m.id]) d.missoes[m.id].guia = { uuid: j.uuid, nome: j.name }; });
    ui.notifications.info(`Diário "${j.name}" criado com as notas e ligado como guia.`);
    this.render();
    return JanelaMissoes.#guia.call(this);
  }

  static async #guia() {
    const m = dados().missoes[this.verId];
    if (!m?.guia?.uuid) return;
    if (ligada("diario")) {
      const { abrirNoDiario } = await import("../diario/janela.js");
      return abrirNoDiario(m.guia.uuid);
    }
    const doc = await fromUuid(m.guia.uuid);
    if (doc?.documentName === "JournalEntryPage") doc.parent?.sheet?.render(true, { pageId: doc.id });
    else doc?.sheet?.render(true);
  }
}

// ---- Mural: criar, editar, apagar -------------------------------------------------
async function editarMural(mu, novo) {
  const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const opFundo = Object.entries(FUNDOS).map(([k, v]) => `<option value="${k}" ${mu.fundoTipo === k ? "selected" : ""}>${v}</option>`).join("");
  const opFolha = Object.entries(FOLHAS).map(([k, v]) => `<option value="${k}" ${mu.folha === k ? "selected" : ""}>${v}</option>`).join("");
  const total = Object.keys(dados().murais).length;
  const r = await D().wait({
    window: { title: novo ? "Novo mural" : `Mural — ${mu.nome}`, icon: "fa-solid fa-chalkboard" },
    classes: ["rotr-dlg", "rotr-ms-dlg"], position: { width: 460 },
    content: `<div class="rotr-ms-form">
      <label>Nome (taverna, região…) <input type="text" name="nome" value="${h(mu.nome)}" placeholder="O Dragão Enferrujado" autofocus></label>
      <label>Fundo <select name="fundoTipo">${opFundo}</select></label>
      <label>Ou uma imagem de fundo <span class="rotr-ms-linha"><input type="text" name="fundo" value="${h(mu.fundo)}" placeholder="(vazio: usa o fundo acima)"><button type="button" data-escolher-fundo><i class="fa-solid fa-file-image"></i></button></span></label>
      <label>Folhas das missões <select name="folha">${opFolha}</select></label>
      <label>Ou uma imagem para as folhas <small>(PNG de pergaminho, de preferência com fundo transparente)</small><span class="rotr-ms-linha"><input type="text" name="folhaImg" value="${h(mu.folhaImg)}" placeholder="(vazio: usa a folha acima)"><button type="button" data-escolher-folha><i class="fa-solid fa-file-image"></i></button></span></label>
      <label>Para os jogadores <select name="estado">${Object.entries(ESTADOS_MURAL).map(([k, v]) => `<option value="${k}" ${estadoMural(mu) === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="rotr-ms-check"><input type="checkbox" name="nivelOculto" ${mu.nivelOculto ? "checked" : ""}> Esconder dos jogadores o nível de todas as missões deste mural</label></div>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? dlg;
      for (const [bt, campo] of [["fundo", "fundo"], ["folha", "folhaImg"]])
        el.querySelector(`[data-escolher-${bt}]`)?.addEventListener("click", () => {
          new FP({ type: "image", current: el.querySelector(`[name=${campo}]`).value, callback: (p) => { el.querySelector(`[name=${campo}]`).value = p; } }).render(true);
        });
    },
    buttons: [
      { action: "ok", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true,
        callback: (ev, b) => { const f = b.form.elements; return { nome: f.nome.value.trim() || "Mural", fundoTipo: f.fundoTipo.value, fundo: f.fundo.value.trim(), folha: f.folha.value, folhaImg: f.folhaImg.value.trim(), nivelOculto: f.nivelOculto.checked, estado: f.estado.value, aberto: f.estado.value === "aberto" }; } },
      ...(novo || total < 2 ? [] : [{ action: "apagar", label: "Apagar mural", icon: "fa-solid fa-trash" }]),
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (r === "apagar") {
    const outros = muraisOrdenados(dados().murais).filter(x => x.id !== mu.id);
    const n = Object.values(dados().missoes).filter(m => m.mural === mu.id).length;
    const ok = await D().confirm({ window: { title: "Apagar mural" },
      content: `<p>Apagar o mural <b>${h(mu.nome)}</b>?${n ? ` As ${n} missões dele vão para <b>${h(outros[0].nome)}</b> (escondidas).` : ""}</p>` });
    if (!ok) return null;
    await gravar((d) => {
      const destino = outros[0].id;
      let i = ordenadas(d.missoes, destino).length;
      for (const m of ordenadas(d.missoes, mu.id)) { m.mural = destino; m.ordem = i++; m.oculta = true; }
      delete d.murais[mu.id];
    });
    return "apagado";
  }
  if (!r || typeof r !== "object") return null;
  await gravar((d) => { d.murais[mu.id] = { ...mu, ...(d.murais[mu.id] ?? {}), ...r }; });
  return { ...mu, ...r };
}

let janela = null;
export function abrirMissoes(id = null) {
  janela ??= new JanelaMissoes();
  if (id) return janela.mostrar(id);
  return janela.render({ force: true });
}
export function lateralMissoes(acao) { if (janela?.rendered) janela.lateral(acao); }
export function redesenharMissoes() { if (janela?.rendered) janela.render(); }
