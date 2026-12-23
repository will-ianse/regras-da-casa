// =============================================================================
// Conhecidos — o cartão do NPC (o que cada jogador sabe dele)
// =============================================================================

import { nomeVisivel } from "../../../rotr-sistemas-casa/scripts/conhecidos/nome.js";
import { loja as lojaCatalogo } from "../lojas/dados.js";
import { abrirLoja } from "../lojas/janela.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { NIVEIS, ATITUDES, SOCKET, lerNPC, nivelDe, jogadores, fatosDe, sabeFato, galeria, veImagem, ocultaDe } from "./dados.js";
import { abrirImagem } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class CartaoNPC extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(npcId, options = {}) {
    super(foundry.utils.mergeObject({ id: `rotr-cartao-${npcId}` }, options));
    this.npcId = npcId;
    this.comoUsuario = "";   // Mestre: "" = vê tudo; ou o id de um jogador
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-cartao"],
    window: { title: "Cartão", icon: "fa-solid fa-address-card", resizable: true },
    position: { width: 720, height: "auto" },
    actions: {
      ampliar: CartaoNPC.#ampliar,
      trocarImagem: CartaoNPC.#trocarImagem,
      expandir: (ev, alvo) => { alvo.closest(".cn-campo")?.classList.toggle("aberto"); },
      editar: CartaoNPC.#editar,
      apresentar: CartaoNPC.#apresentar,
      fatos: CartaoNPC.#fatos,
      sugerir: CartaoNPC.#sugerir,
      outroCartao: CartaoNPC.#outroCartao,
      verLoja: CartaoNPC.#verLoja, catalogo: CartaoNPC.#catalogo,
      fichaLoja: CartaoNPC.#fichaLoja,
      fichaAtor: CartaoNPC.#fichaAtor
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/conhecidos-cartao.hbs`, scrollable: [".cn-texto"] } };

  /** Conhecidos: o registro mudou → redesenhar. */
  rotrConhecidos = true;

  get title() {
    const n = lerNPC(this.npcId);
    if (!n) return "Cartão";
    const v = this.#visao(n);
    return v.nivel >= 0 ? nomeVisivel(n, v.nivel) : "Cartão";
  }

  #visao(n) {
    const gm = game.user.isGM;
    const uid = gm ? this.comoUsuario : game.user.id;
    const nivel = gm && !uid ? 3 : nivelDe(n, uid);
    return { gm, uid, nivel, visaoMestre: gm && !uid };
  }

  async _prepareContext() {
    const n = lerNPC(this.npcId);
    if (!n) return { vazio: true, ehGM: game.user.isGM };
    const { gm, nivel, visaoMestre } = this.#visao(n);
    if (nivel < 0) return { naoConhece: true, ehGM: gm, ...this.#contextoGM(n) };

    const silhueta = nivel === 0 && n.silhueta;
    // Galeria: a 1ª é a principal; as escondidas só aparecem para quem pode ver (o Mestre vê todas, marcadas)
    const uidVisao = gm ? this.comoUsuario : game.user.id;
    const visiveis = galeria(n).filter(src => veImagem(n, src, uidVisao, visaoMestre));
    const atual = this.imagemAtual && visiveis.includes(this.imagemAtual) ? this.imagemAtual : n.img;
    return {
      ehGM: gm, visaoMestre,
      morto: !!n.morto,
      img: silhueta ? null : atual,
      miniaturas: nivel >= 1 && visiveis.length > 1
        ? visiveis.map(src => ({ src, atual: src === atual, oculta: visaoMestre && !!ocultaDe(n, src) && src !== n.img })) : [],
      nome: nomeVisivel(n, nivel),
      titulo: nivel >= 1 ? n.titulo : (nivel === 0 ? "Vocês ainda não sabem quem é." : ""),
      // Jogador vê só até onde chegou (sem a escada do que falta)
      niveis: NIVEIS.map((rotulo, i) => ({ rotulo, atual: i === nivel, passado: i < nivel })).filter((x, i) => visaoMestre || i <= nivel),
      atitude: nivel >= 1 && n.atitude && n.atitude !== "desconhecida" ? { id: n.atitude, nome: ATITUDES[n.atitude] } : null,
      area: nivel >= 1 ? n.area : "",
      aparencia: nivel >= 2 ? n.aparencia : "",
      personalidade: nivel >= 2 ? n.personalidade : "",
      historia: nivel >= 3 ? n.historia : "",
      longo: { aparencia: (n.aparencia ?? "").length > 450, personalidade: (n.personalidade ?? "").length > 450, historia: (n.historia ?? "").length > 450 },
      historiaTrancada: nivel < 3 && nivel >= 1 && !!n.historia,
      poucoAinda: nivel < 2,
      ...this.#contextoFatosNotas(n, visaoMestre),
      lacos: this.#lacos(n, nivel, visaoMestre),
      loja: nivel >= 1 && (n.loja?.paginaUuid || n.loja?.catalogo || (game.user.isGM && n.loja?.atorUuid))
        ? { pagina: !!n.loja.paginaUuid, catalogo: ligada("lojas") ? n.loja.catalogo || "" : "", ator: game.user.isGM && !!n.loja.atorUuid,
            nome: lojaCatalogo(n.loja.catalogo)?.nome || n.loja.paginaNome || n.loja.atorNome } : null,
      ...this.#contextoGM(n)
    };
  }

  /** Laços visíveis: o leitor precisa conhecer as duas pontas (laço íntimo exige intimidade). */
  #lacos(n, nivel, visaoMestre) {
    const uid = game.user.isGM ? this.comoUsuario : game.user.id;
    return (n.relacoes ?? []).map(l => {
      const [tipo, id] = (l.alvo ?? "").split(":");
      if (!id) return null;
      if (!visaoMestre && (nivel < 2 || (l.intimo && nivel < 3))) return null;
      if (tipo === "pc") {
        const a = game.actors.get(id);
        return a ? { rotulo: l.rotulo, nome: a.name, img: a.img, intimo: l.intimo } : null;
      }
      const alvo = lerNPC(id);
      if (!alvo) return null;
      const nvAlvo = visaoMestre ? 3 : nivelDe(alvo, uid);
      if (nvAlvo < 1) return null;
      return { rotulo: l.rotulo, nome: nomeVisivel(alvo, nvAlvo), img: alvo.img, npcId: id, intimo: l.intimo, morto: !!alvo.morto };
    }).filter(Boolean);
  }

  #contextoFatosNotas(n, visaoMestre) {
    const nome = (id) => game.users.get(id)?.name ?? "?";
    const uid = game.user.isGM ? this.comoUsuario : game.user.id;
    const fatos = visaoMestre ? (n.fatos ?? []) : fatosDe(n, uid);
    const rotulo = (f) => {
      if (f.todos) return "Todos sabem";
      const quem = (f.usuarios ?? []);
      if (visaoMestre) return quem.length ? quem.map(nome).join(", ") : "Ninguém ainda";
      const outros = quem.filter(x => x !== uid).map(nome);
      return outros.length ? `Você e ${outros.join(", ")}` : (game.user.isGM ? "Só ele(a)" : "Só você");
    };
    const publicas = Object.entries(n.notasPublicas ?? {}).filter(([, t]) => t?.trim())
      .map(([id, texto]) => ({ autor: nome(id), texto, minha: id === game.user.id }));
    const privadas = visaoMestre
      ? Object.entries(n.notasPrivadas ?? {}).filter(([, t]) => t?.trim()).map(([id, texto]) => ({ autor: nome(id), texto }))
      : (uid && n.notasPrivadas?.[uid]?.trim() ? [{ autor: nome(uid), texto: n.notasPrivadas[uid] }] : []);
    const jogador = !game.user.isGM;
    return {
      fatosLista: fatos.filter(f => !f.intimo).map(f => ({ texto: f.texto, sessao: f.sessao, rotulo: rotulo(f), so: !f.todos, pessoal: !!f.pessoal })),
      segredosLista: fatos.filter(f => f.intimo).map(f => ({ texto: f.texto, sessao: f.sessao, rotulo: rotulo(f), so: !f.todos, pessoal: !!f.pessoal })),
      notasPublicas: publicas.filter(p => !(jogador && p.minha)),
      notasPrivadasGM: game.user.isGM ? privadas : [],
      podeAnotar: jogador,
      minhaPublica: jogador ? (n.notasPublicas?.[game.user.id] ?? "") : "",
      minhaPrivada: jogador ? (n.notasPrivadas?.[game.user.id] ?? "") : "",
      minhasSugestoes: jogador ? (n.sugestoes ?? []).filter(s => s.uid === game.user.id).map(s => s.texto) : [],
      ehMeuPC: jogador && !!n.pc && !!game.actors.get(n.id)?.isOwner,
      sugestoesPendentes: game.user.isGM ? (n.sugestoes?.length ?? 0) : 0
    };
  }

  #contextoGM(n) {
    if (!game.user.isGM) return {};
    return {
      quemSabe: jogadores().map(u => {
        const nv = nivelDe(n, u.id);
        return { id: u.id, nome: u.name, nivel: nv >= 0 ? NIVEIS[nv] : "—", conhece: nv >= 0, sel: u.id === this.comoUsuario, intimidade: n.intimidade?.[u.id] ?? null };
      }),
      comoMestre: !this.comoUsuario
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Jogador: anotações salvam ao sair do campo (o Mestre grava)
    this.element.querySelectorAll("[data-nota]").forEach(t => t.addEventListener("change", (ev) => {
      if (!game.users.activeGM) return ui.notifications.warn("Sem Mestre conectado: a anotação não foi salva.");
      game.socket.emit(SOCKET, { tipo: "conhecidos-nota", id: this.npcId, campo: ev.target.dataset.nota, texto: ev.target.value, uid: game.user.id });
      ui.notifications.info("Anotação salva.");
    }));
    this.element.querySelector(`[name="comoUsuario"]`)?.addEventListener("change", (ev) => {
      this.comoUsuario = ev.target.value;
      this.render();
    });
  }

  static #sugerir() {
    const campo = this.element.querySelector(`[name="sugestao"]`);
    const texto = campo?.value.trim();
    if (!texto) return ui.notifications.warn("Escreva o fato que quer sugerir.");
    if (!game.users.activeGM) return ui.notifications.warn("Sem Mestre conectado: a sugestão não foi enviada.");
    game.socket.emit(SOCKET, { tipo: "conhecidos-sugestao", id: this.npcId, texto, intimo: !!this.element.querySelector(`[name="sugestaoIntimo"]`)?.checked, uid: game.user.id });
    campo.value = "";
    ui.notifications.info("Sugestão enviada ao Mestre.");
  }

  static #trocarImagem(ev, alvo) { this.imagemAtual = alvo.dataset.src; this.render(); }

  static #ampliar(ev, alvo) { abrirImagem(alvo.currentSrc || alvo.src, { titulo: alvo.alt || "", doc: alvo.ownerDocument }); }

  static async #editar() {
    const { abrirEditorCartao } = await import("./editor.js");
    abrirEditorCartao(this.npcId);
  }

  static #outroCartao(ev, alvo) { abrirCartao(alvo.dataset.id); }

  static async #verLoja() {
    const n = lerNPC(this.npcId);
    const doc = n?.loja?.paginaUuid ? await fromUuid(n.loja.paginaUuid) : null;
    if (!doc) return ui.notifications.warn("A página da loja não foi encontrada.");
    if (!doc.testUserPermission(game.user, "OBSERVER")) return ui.notifications.warn("A loja ainda não foi liberada pelo Mestre.");
    if (doc.documentName === "JournalEntryPage") doc.parent.sheet.render(true, { pageId: doc.id });
    else doc.sheet.render(true);
  }

  static async #catalogo() {
    const n = lerNPC(this.npcId);
    if (n?.loja?.catalogo) abrirLoja(n.loja.catalogo);
  }

  static async #fichaLoja() {
    const n = lerNPC(this.npcId);
    const doc = n?.loja?.atorUuid ? await fromUuid(n.loja.atorUuid) : null;
    if (!doc) return ui.notifications.warn("A ficha da loja não foi encontrada.");
    doc.sheet.render(true);
  }

  /** Mestre: a ficha do PF2e deste NPC. */
  static #fichaAtor() {
    if (!game.user.isGM) return;
    const actor = game.actors.get(this.npcId);
    if (!actor) return ui.notifications.warn("A ficha deste NPC não foi encontrada.");
    actor.sheet.render(true);
  }

  static async #fatos() {
    const { abrirFatos } = await import("./fatos.js");
    abrirFatos(this.npcId);
  }

  static async #apresentar() {
    const { abrirApresentar } = await import("./apresentar.js");
    const actor = game.actors.get(this.npcId);
    abrirApresentar(actor ? [actor] : [], { ids: [this.npcId] });
  }
}

export function abrirCartao(npcId, opcoes = {}) {
  const existente = foundry.applications.instances?.get(`rotr-cartao-${npcId}`);
  if (existente) { existente.render({ force: true }); existente.bringToFront?.(); return existente; }
  if (!lerNPC(npcId) && !game.user.isGM) return ui.notifications.warn("Você ainda não conhece essa pessoa.");
  const app = new CartaoNPC(npcId, opcoes);
  app.render({ force: true });
  return app;
}
