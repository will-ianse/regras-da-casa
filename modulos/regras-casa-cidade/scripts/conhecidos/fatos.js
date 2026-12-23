// =============================================================================
// Conhecidos — Fatos e quem sabe (Mestre)
// Cada fato é marcado para o grupo todo ou para jogadores específicos.
// Marcar fatos sobe o nível de conhecimento sozinho (ver nivelDe).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { NIVEIS, lerNPC, jogadores, sabeFato, nivelDe, salvarNPC, novoIdFato } from "./dados.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

export class JanelaFatos extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(npcId, options = {}) {
    super(foundry.utils.mergeObject({ id: `rotr-fatos-${npcId}` }, options));
    this.npcId = npcId;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-essencia", "rotr-fatos"],
    window: { title: "Fatos", icon: "fa-solid fa-list-check", resizable: true },
    position: { width: 860, height: "auto" },
    actions: {
      geral: JanelaFatos.#geral,
      jogador: JanelaFatos.#jogador,
      intimo: JanelaFatos.#intimo,
      pessoal: JanelaFatos.#pessoal,
      remover: JanelaFatos.#remover,
      mover: JanelaFatos.#mover,
      aceitar: JanelaFatos.#aceitar,
      recusar: JanelaFatos.#recusar,
      adicionar: JanelaFatos.#adicionar,
      cartao: JanelaFatos.#cartao
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/conhecidos-fatos.hbs`, scrollable: [".cf-lista"] } };

  rotrConhecidos = true;

  get title() { return `Fatos — ${lerNPC(this.npcId)?.nome ?? ""}`; }

  async _prepareContext() {
    const n = lerNPC(this.npcId);
    if (!n) return { vazio: true };
    const js = jogadores();
    const fatos = n.fatos ?? [];
    return {
      img: n.img, nome: n.nome, temHistoria: !!n.historia,
      grade: `minmax(220px, 1fr) 64px 50px 50px 50px repeat(${js.length}, 64px) 52px 32px`,
      jogadores: js.map(u => ({ id: u.id, nome: u.name })),
      fatos: fatos.map(f => ({
        id: f.id, texto: f.texto, sessao: f.sessao ?? "", intimo: !!f.intimo, pessoal: !!f.pessoal, todos: !!f.todos,
        celulas: js.map(u => ({ uid: u.id, nome: u.name, sabe: sabeFato(f, u.id), herdado: !!f.todos }))
      })),
      resumo: js.map(u => ({
        nome: u.name,
        sabe: fatos.filter(f => sabeFato(f, u.id)).length,
        total: fatos.length,
        nivel: nivelDe(n, u.id) >= 0 ? NIVEIS[nivelDe(n, u.id)] : "não conhece"
      })),
      sessaoPadrao: fatos.at(-1)?.sessao ?? "",
      sugestoes: (n.sugestoes ?? []).map(s => ({ ...s, autor: game.users.get(s.uid)?.name ?? "?" })),
      ehPC: !!n.pc
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    // Textos editáveis: salvam ao sair do campo
    this.element.querySelectorAll("[data-campo]").forEach(i => i.addEventListener("change", (ev) => {
      const id = ev.target.closest("[data-fato]").dataset.fato;
      this.#mudar(id, f => { f[ev.target.dataset.campo] = ev.target.value.trim(); });
    }));
    // Enter no campo de novo fato adiciona
    this.element.querySelector(`[name="novoTexto"]`)?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); JanelaFatos.#adicionar.call(this); }
    });
  }

  async #mudar(id, fn) {
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    const f = n?.fatos?.find(x => x.id === id);
    if (!f) return;
    fn(f, n);
    await salvarNPC(n);
  }

  static #geral(ev, alvo) {
    this.#mudar(alvo.closest("[data-fato]").dataset.fato, f => { f.todos = !f.todos; f.usuarios = []; });
  }

  static #jogador(ev, alvo) {
    const uid = alvo.dataset.uid;
    this.#mudar(alvo.closest("[data-fato]").dataset.fato, f => {
      if (f.todos) {
        // tirar só este jogador de um fato que todos sabiam
        f.todos = false;
        f.usuarios = jogadores().map(u => u.id).filter(x => x !== uid);
      } else {
        const s = new Set(f.usuarios ?? []);
        s.has(uid) ? s.delete(uid) : s.add(uid);
        f.usuarios = [...s];
      }
    });
  }

  static async #aceitar(ev, alvo) {
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    const s = n.sugestoes?.find(x => x.id === alvo.dataset.id);
    if (!s) return;
    const todos = alvo.dataset.para === "todos";
    n.fatos ??= [];
    n.fatos.push({ id: novoIdFato(), texto: s.texto, sessao: this.element.querySelector(`[name="novaSessao"]`)?.value.trim() ?? "",
      pessoal: !!s.intimo, intimo: false, todos, usuarios: todos ? [] : [s.uid], criado: Date.now(), sugeridoPor: s.uid });
    n.sugestoes = n.sugestoes.filter(x => x.id !== s.id);
    await salvarNPC(n);
  }

  static async #recusar(ev, alvo) {
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    n.sugestoes = (n.sugestoes ?? []).filter(x => x.id !== alvo.dataset.id);
    await salvarNPC(n);
  }

  static async #mover(ev, alvo) {
    const id = alvo.closest("[data-fato]").dataset.fato, dir = Number(alvo.dataset.dir);
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    const i = n.fatos.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= n.fatos.length) return;
    [n.fatos[i], n.fatos[j]] = [n.fatos[j], n.fatos[i]];
    await salvarNPC(n);
  }

  static #pessoal(ev, alvo) {
    this.#mudar(alvo.closest("[data-fato]").dataset.fato, f => { f.pessoal = !f.pessoal; });
  }

  static #intimo(ev, alvo) {
    this.#mudar(alvo.closest("[data-fato]").dataset.fato, f => { f.intimo = !f.intimo; });
  }

  static async #remover(ev, alvo) {
    const id = alvo.closest("[data-fato]").dataset.fato;
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    const f = n.fatos.find(x => x.id === id);
    const ok = await DialogV2.confirm({ window: { title: "Remover fato" }, content: `<p>Remover o fato <b>${foundry.utils.escapeHTML?.(f?.texto ?? "") ?? ""}</b>?</p>` });
    if (!ok) return;
    n.fatos = n.fatos.filter(x => x.id !== id);
    await salvarNPC(n);
  }

  static async #adicionar() {
    const el = this.element;
    const texto = el.querySelector(`[name="novoTexto"]`)?.value.trim();
    if (!texto) return ui.notifications.warn("Escreva o fato primeiro.");
    const n = foundry.utils.deepClone(lerNPC(this.npcId));
    n.fatos ??= [];
    n.fatos.push({
      id: novoIdFato(), texto,
      sessao: el.querySelector(`[name="novaSessao"]`)?.value.trim() ?? "",
      intimo: !!el.querySelector(`[name="novoIntimo"]`)?.checked,
      pessoal: !!el.querySelector(`[name="novoPessoal"]`)?.checked,
      todos: !!el.querySelector(`[name="novoTodos"]`)?.checked,
      usuarios: [], criado: Date.now()
    });
    await salvarNPC(n);
  }

  static async #cartao() {
    const { abrirCartao } = await import("./cartao.js");
    abrirCartao(this.npcId);
  }
}

export function abrirFatos(npcId) {
  if (!game.user.isGM) return;
  if (!lerNPC(npcId)) return ui.notifications.warn("Apresente ou salve o cartão deste NPC antes de anotar fatos.");
  const existente = foundry.applications.instances?.get(`rotr-fatos-${npcId}`);
  if (existente) { existente.render({ force: true }); existente.bringToFront?.(); return; }
  new JanelaFatos(npcId).render({ force: true });
}
