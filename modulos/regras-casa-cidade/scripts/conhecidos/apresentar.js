// =============================================================================
// Conhecidos — "Apresentar aos jogadores" (janela do Mestre)
// Um clique revela um ou vários NPCs ao grupo (ou a jogadores específicos).
// =============================================================================

import { nomeVisivel } from "../../../rotr-sistemas-casa/scripts/conhecidos/nome.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import {
  SOCKET, NIVEIS, NIVEIS_DICA, ATITUDES, lerNPC, nivelDe, jogadores, origemNPC,
  npcNovo, salvarNPCs, areasUsadas
} from "./dados.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");

export class JanelaApresentar extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(origens = [], { ids = [] } = {}, options = {}) {
    super(options);
    const mapa = new Map();
    for (const o of origens) {
      const r = origemNPC(o);
      if (r && !mapa.has(r.id)) mapa.set(r.id, r);
    }
    for (const id of ids) if (!mapa.has(id)) mapa.set(id, { id, actor: game.actors.get(id) ?? null });
    this.alvos = [...mapa.values()];
    const unico = this.alvos.length === 1 ? (lerNPC(this.alvos[0].id) ?? null) : null;
    this.estado = {
      modo: "todos",
      usuarios: new Set(jogadores().map(u => u.id)),
      nivel: 1,
      mostrarRetrato: !(unico?.silhueta),
      deLonge: Object.fromEntries(this.alvos.map(a => [a.id, lerNPC(a.id)?.deLonge ?? ""])),
      atitude: this.alvos.length === 1 ? (unico?.atitude ?? "indiferente") : "",
      area: this.alvos.length === 1 ? (unico?.area ?? "") : "",
      avisar: true,
      abrirTela: false
    };
  }

  static DEFAULT_OPTIONS = {
    id: "rotr-apresentar",
    classes: ["rotr-essencia", "rotr-apresentar"],
    window: { title: "Apresentar aos jogadores", icon: "fa-solid fa-user-plus", resizable: true },
    position: { width: 560, height: "auto" },
    actions: {
      modo: JanelaApresentar.#modo,
      editar: JanelaApresentar.#editar,
      revelar: JanelaApresentar.#revelar,
      cancelar: function () { this.close(); }
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/conhecidos-apresentar.hbs` } };

  async _prepareContext() {
    const e = this.estado;
    const varios = this.alvos.length > 1;
    return {
      varios,
      npcs: this.alvos.map(a => {
        const n = lerNPC(a.id);
        const base = n ?? (a.actor ? npcNovo(a.id, a.actor) : { nome: "?", img: "", titulo: "" });
        const quem = jogadores().map(u => ({ u, nv: nivelDe(n, u.id) })).filter(x => x.nv >= 0);
        return {
          id: a.id, nome: base.nome, img: base.img, titulo: base.titulo,
          novo: !n,
          jaConhecem: quem.length ? quem.map(x => `${x.u.name} (${NIVEIS[x.nv]})`).join(", ") : "",
          deLonge: e.deLonge[a.id] ?? ""
        };
      }),
      todos: e.modo === "todos",
      jogadores: jogadores().map(u => ({ id: u.id, nome: u.name, ativo: u.active, marcado: e.usuarios.has(u.id) })),
      niveis: NIVEIS.map((rotulo, i) => ({ i, rotulo, dica: NIVEIS_DICA[i], marcado: i === e.nivel })),
      deLongeVisivel: e.nivel === 0,
      mostrarRetrato: e.mostrarRetrato,
      atitudes: [
        ...(varios ? [{ id: "", nome: "— manter a de cada um —", sel: e.atitude === "" }] : []),
        ...Object.entries(ATITUDES).map(([id, nome]) => ({ id, nome, sel: id === e.atitude }))
      ],
      area: e.area,
      areaDica: varios ? "em branco = manter a de cada um" : "ex.: Porto Velho, Vila do Moinho",
      areas: areasUsadas(),
      avisar: e.avisar,
      abrirTela: e.abrirTela,
      podeRevelar: this.alvos.length > 0
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const el = this.element, e = this.estado;
    el.querySelectorAll(`[name="nivel"]`).forEach(r => r.addEventListener("change", (ev) => { e.nivel = Number(ev.target.value); this.render(); }));
    el.querySelectorAll(`[name="usuario"]`).forEach(c => c.addEventListener("change", (ev) => {
      if (ev.target.checked) e.usuarios.add(ev.target.value); else e.usuarios.delete(ev.target.value);
    }));
    el.querySelectorAll(`[data-de-longe]`).forEach(i => i.addEventListener("input", (ev) => { e.deLonge[ev.target.dataset.deLonge] = ev.target.value; }));
    el.querySelector(`[name="mostrarRetrato"]`)?.addEventListener("change", (ev) => { e.mostrarRetrato = ev.target.checked; });
    el.querySelector(`[name="atitude"]`)?.addEventListener("change", (ev) => { e.atitude = ev.target.value; });
    el.querySelector(`[name="area"]`)?.addEventListener("input", (ev) => { e.area = ev.target.value; });
    el.querySelector(`[name="avisar"]`)?.addEventListener("change", (ev) => { e.avisar = ev.target.checked; });
    el.querySelector(`[name="abrirTela"]`)?.addEventListener("change", (ev) => { e.abrirTela = ev.target.checked; });
  }

  static #modo(ev, alvo) { this.estado.modo = alvo.dataset.modo; this.render(); }

  static async #editar(ev, alvo) {
    const { abrirEditorCartao } = await import("./editor.js");
    abrirEditorCartao(alvo.dataset.id);
  }

  static async #revelar() {
    const e = this.estado;
    const todos = e.modo === "todos";
    const usuarios = todos ? jogadores().map(u => u.id) : [...e.usuarios];
    if (!usuarios.length) return ui.notifications.warn("Marque ao menos um jogador.");

    const mapa = {};
    const resumo = [];
    for (const a of this.alvos) {
      const atual = lerNPC(a.id);
      if (!atual && !a.actor) continue;
      const n = foundry.utils.deepClone(atual ?? npcNovo(a.id, a.actor));
      n.revelado ??= { todos: false, nivelTodos: -1, usuarios: {} };
      n.revelado.usuarios ??= {};
      if (todos) {
        n.revelado.todos = true;
        n.revelado.nivelTodos = Math.max(n.revelado.nivelTodos ?? -1, e.nivel);
      } else {
        for (const u of usuarios) n.revelado.usuarios[u] = Math.max(n.revelado.usuarios[u] ?? -1, e.nivel);
      }
      if (e.nivel === 0) {
        n.silhueta = !e.mostrarRetrato;
        if (e.deLonge[a.id] != null) n.deLonge = e.deLonge[a.id].trim();
      }
      if (e.atitude) n.atitude = e.atitude;
      if (e.area.trim() || this.alvos.length === 1) n.area = e.area.trim();
      mapa[a.id] = n;
      resumo.push(n);
    }
    if (!resumo.length) return ui.notifications.warn("Nada para apresentar.");
    await salvarNPCs(mapa);

    if (e.avisar) await avisarNoChat(resumo, { todos, usuarios, nivel: e.nivel });
    if (e.abrirTela) game.socket.emit(SOCKET, { tipo: "conhecidos-abrir", ids: resumo.map(n => n.id), usuarios });

    const quem = todos ? "ao grupo" : "a " + usuarios.map(id => game.users.get(id)?.name).join(", ");
    ui.notifications.info(`${resumo.map(n => n.nome).join(", ")}: apresentado(s) ${quem}.`);
    this.close();
  }
}

/** Mensagem no chat com os retratos e um botão para abrir cada cartão. */
async function avisarNoChat(npcs, { todos, usuarios, nivel }) {
  const umSo = !todos && usuarios.length === 1;
  const verbo = nivel === 0 ? (umSo ? "Você viu" : "Vocês viram") : (umSo ? "Você conheceu" : "Vocês conheceram");
  const cartoes = npcs.map(n => {
    const nome = nomeVisivel(n, nivel);
    const img = nivel === 0 && n.silhueta ? "" : `<img src="${esc(n.img)}" alt="">`;
    return `<button type="button" class="rc-pessoa" data-rotr-cartao="${n.id}">${img || `<span class="rc-silhueta"><i class="fa-solid fa-user"></i></span>`}<span><b>${esc(nome)}</b>${nivel >= 1 && n.titulo ? `<small>${esc(n.titulo)}</small>` : ""}</span></button>`;
  }).join("");
  const content = `<div class="rotr-conhecidos-chat">
    <header><i class="fa-solid fa-user-plus"></i> ${verbo}…</header>
    ${cartoes}
    <footer>Clique para abrir o cartão.</footer>
  </div>`;
  const whisper = todos ? [] : [...usuarios, ...game.users.filter(u => u.isGM).map(u => u.id)];
  await ChatMessage.create({
    speaker: { alias: "Pessoas que conhecemos" },
    content, whisper,
    flags: { [MODULO]: { conhecidos: npcs.map(n => n.id) } }
  });
}

export function abrirApresentar(origens, opcoes = {}) {
  if (!game.user.isGM) return;
  foundry.applications.instances?.get("rotr-apresentar")?.close();
  new JanelaApresentar(origens, opcoes).render({ force: true });
}
