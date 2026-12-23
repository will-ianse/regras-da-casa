// =============================================================================
// Conhecidos — "Pessoas que conhecemos" (a lista de cada jogador)
// =============================================================================

import { nomeVisivel } from "../../../rotr-sistemas-casa/scripts/conhecidos/nome.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { NIVEIS, ATITUDES, todosNPCs, nivelDe, jogadores, lerNPC, salvarNPCs, posCategoria, CATEGORIA_GRUPO } from "./dados.js";
import { mesclarDuplicados, aplicarRetratos, gerenciarCategorias } from "./ferramentas.js";
import { abrirCartao } from "./cartao.js";
import { importarColando } from "./importar.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export class GradeConhecidos extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.filtro = { busca: "", area: "", atitude: "", categoria: "", ordem: "manual" };
    this.comoUsuario = "";   // Mestre: "" = todos os NPCs do registro
  }

  static DEFAULT_OPTIONS = {
    id: "rotr-conhecidos",
    classes: ["rotr-cartao", "rotr-grade"],
    window: { title: "Pessoas que conhecemos", icon: "fa-solid fa-address-book", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 960), height: Math.min(window.innerHeight - 80, 720) },
    actions: {
      abrir: GradeConhecidos.#abrir,
      area: GradeConhecidos.#area,
      categoria: GradeConhecidos.#categoria,
      atitude: GradeConhecidos.#atitude,
      apresentar: GradeConhecidos.#apresentar,
      importar: () => importarColando(),
      colapsar: GradeConhecidos.#colapsar,
      categorias: () => gerenciarCategorias(),
      duplicados: () => mesclarDuplicados(),
      retratos: () => aplicarRetratos()
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/conhecidos-grade.hbs`, scrollable: [".cg-lista"] } };

  rotrConhecidos = true;

  /** Lista do ponto de vista de quem está olhando. */
  #pessoas() {
    const gm = game.user.isGM;
    const uid = gm ? this.comoUsuario : game.user.id;
    return Object.values(todosNPCs()).map(n => {
      const nivel = gm && !uid ? 3 : nivelDe(n, uid);
      if (nivel < 0) return null;
      const segredo = !n.revelado?.todos;
      const sabem = jogadores().filter(u => nivelDe(n, u.id) >= 0);
      return {
        id: n.id, nivel,
        img: nivel === 0 && n.silhueta ? null : n.img,
        nome: nomeVisivel(n, nivel),
        titulo: nivel >= 1 ? n.titulo : "Vista de longe",
        area: nivel >= 1 ? (n.area || "") : "",
        atitude: nivel >= 1 && n.atitude && n.atitude !== "desconhecida" ? n.atitude : "",
        atitudeNome: nivel >= 1 ? (ATITUDES[n.atitude] ?? "") : "",
        nivelNome: NIVEIS[nivel],
        categoria: n.categoria || "",
        categorias2: (n.categorias2 ?? []).filter(c => c && c !== n.categoria),
        pc: !!n.pc,
        morto: !!n.morto,
        ordem: Number.isFinite(n.ordem) ? n.ordem : null,
        segredo: segredo && sabem.length > 0,
        seloSegredo: !gm || uid ? (sabem.length === 1 ? "Só você" : "Segredo") : `Segredo: ${sabem.map(u => u.name).join(", ")}`,
        ninguem: gm && !uid && sabem.length === 0,
        quando: n.atualizado ?? n.criado ?? 0
      };
    }).filter(Boolean);
  }

  async _prepareContext() {
    const f = this.filtro;
    const todas = this.#pessoas();
    const areas = [...new Set(todas.map(p => p.area).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const atitudesPresentes = Object.entries(ATITUDES).filter(([id]) => todas.some(p => p.atitude === id));
    const busca = norm(f.busca).trim();
    const categorias = [...new Set(todas.flatMap(p => [p.categoria, ...p.categorias2]).filter(Boolean))]
      .sort((a, b) => posCategoria(a) - posCategoria(b) || a.localeCompare(b));
    let lista = todas.filter(p =>
      (!f.categoria || p.categoria === f.categoria || p.categorias2.includes(f.categoria) || (f.categoria === "_sem" && !p.categoria)) &&
      (!f.area || p.area === f.area || (f.area === "_sem" && !p.area)) &&
      (!f.atitude || p.atitude === f.atitude) &&
      (!busca || norm(`${p.nome} ${p.titulo} ${p.area}`).includes(busca)));
    const porNome = (a, b) => a.nome.localeCompare(b.nome);
    const porOrdem = (a, b) => (a.ordem ?? 1e9) - (b.ordem ?? 1e9) || porNome(a, b);
    lista.sort(f.ordem === "recentes" ? (a, b) => b.quando - a.quando : f.ordem === "manual" ? porOrdem : porNome);
    // Na ordem manual, agrupa por categoria (na ordem em que aparecem)
    const manual = f.ordem === "manual";
    const grupos = [];
    if (manual && !f.categoria) {
      const grupo = (nome) => grupos.find(x => x.nome === nome) ?? (grupos.push({ nome, pessoas: [] }), grupos.at(-1));
      for (const p of lista) grupo(p.categoria || "Outros").pessoas.push(p);
      // Categorias secundárias: a pessoa aparece também no outro grupo (sem arrastar)
      for (const p of lista) for (const c of p.categorias2) grupo(c).pessoas.push({ ...p, secundaria: true });
      grupos.sort((a, b) => posCategoria(a.nome) - posCategoria(b.nome) || a.nome.localeCompare(b.nome));
      for (const g of grupos) g.pessoas.sort((a, b) => (a.secundaria ? 1 : 0) - (b.secundaria ? 1 : 0) || porOrdem(a, b));
    } else grupos.push({ nome: "", pessoas: lista });
    return {
      ehGM: game.user.isGM,
      busca: f.busca,
      ordens: [
        { id: "manual", nome: "Categorias (ordem do Mestre)", sel: f.ordem === "manual" },
        { id: "nome", nome: "Nome", sel: f.ordem === "nome" },
        { id: "recentes", nome: "Mais recentes", sel: f.ordem === "recentes" }
      ],
      grupos: grupos.filter(g => g.pessoas.length).map(g => ({ ...g, fechado: GradeConhecidos.#fechados().has(g.nome) })),
      arrastavel: game.user.isGM && manual,
      categorias: categorias.length ? [{ id: "", nome: "Todas", ativa: !f.categoria }, ...categorias.map(c => ({ id: c, nome: c, ativa: f.categoria === c })),
        ...(todas.some(p => !p.categoria) ? [{ id: "_sem", nome: "Sem categoria", ativa: f.categoria === "_sem" }] : [])] : [],
      areas: [{ id: "", nome: "Todas as áreas", ativa: !f.area }, ...areas.map(a => ({ id: a, nome: a, ativa: f.area === a })),
        ...(todas.some(p => !p.area && p.nivel >= 1) ? [{ id: "_sem", nome: "Sem área", ativa: f.area === "_sem" }] : [])],
      atitudes: atitudesPresentes.length ? [{ id: "", nome: "Todas", ativa: !f.atitude },
        ...atitudesPresentes.map(([id, nome]) => ({ id, nome, ativa: f.atitude === id }))] : [],
      pessoas: lista,
      total: todas.length,
      mostrando: lista.length,
      segredos: todas.filter(p => p.segredo).length,
      vazio: todas.length === 0,
      jogadores: jogadores().map(u => ({ id: u.id, nome: u.name, sel: u.id === this.comoUsuario })),
      comoMestre: !this.comoUsuario
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const el = this.element;
    const busca = el.querySelector(`[name="busca"]`);
    busca?.addEventListener("input", (ev) => {
      this.filtro.busca = ev.target.value;
      clearTimeout(this._t);
      this._t = setTimeout(async () => {
        await this.render();
        const b = this.element.querySelector(`[name="busca"]`);
        if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
      }, 200);
    });
    el.querySelector(`[name="ordem"]`)?.addEventListener("change", (ev) => { this.filtro.ordem = ev.target.value; this.render(); });
    el.querySelector(`[name="comoUsuario"]`)?.addEventListener("change", (ev) => { this.comoUsuario = ev.target.value; this.render(); });
    if (!this._arrastarLigado) { this._arrastarLigado = true; this.#ligarArrastar(); }
  }

  /** Mestre: arrastar cartões para mudar a ordem (e soltar em outro grupo muda a categoria). */
  #ligarArrastar() {
    const el = this.element;
    let de = null;
    const limpar = () => el.querySelectorAll(".arrastando, .alvo-soltar").forEach(n => n.classList.remove("arrastando", "alvo-soltar"));
    el.addEventListener("dragstart", (ev) => {
      const c = ev.target.closest?.(".cg-pessoa[draggable='true']");
      if (!c) return;
      de = c.dataset.id;
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", `rotr-conhecido-${de}`);
      c.classList.add("arrastando");
    });
    el.addEventListener("dragover", (ev) => {
      if (!de) return;
      const alvo = ev.target.closest?.(".cg-pessoa, .cg-grupo");
      if (!alvo) return;
      ev.preventDefault();
      el.querySelectorAll(".alvo-soltar").forEach(n => n !== alvo && n.classList.remove("alvo-soltar"));
      alvo.classList.add("alvo-soltar");
    });
    el.addEventListener("drop", async (ev) => {
      if (!de) return;
      const alvo = ev.target.closest?.(".cg-pessoa, .cg-grupo");
      const id = de; de = null; limpar();
      if (!alvo) return;
      ev.preventDefault();
      // Ordem atual exibida (todas as pessoas, na sequência da tela)
      const ids = [...new Set([...el.querySelectorAll(".cg-pessoa:not(.cg-secundaria)")].map(n => n.dataset.id))].filter(x => x !== id);
      let pos = alvo.classList.contains("cg-pessoa") ? ids.indexOf(alvo.dataset.id) : -1;
      const grupo = (alvo.closest(".cg-grupo") ?? alvo).dataset.grupo;
      if (pos < 0) {
        // soltou no espaço do grupo: vai para o fim dele
        const doGrupo = [...el.querySelectorAll(`.cg-grupo[data-grupo="${CSS.escape(grupo ?? "")}"] .cg-pessoa`)].map(n => n.dataset.id).filter(x => x !== id);
        pos = doGrupo.length ? ids.indexOf(doGrupo.at(-1)) + 1 : ids.length;
      }
      ids.splice(pos, 0, id);
      const mapa = {};
      ids.forEach((x, i) => {
        const n = lerNPC(x);
        if (!n) return;
        const novo = { ...n, ordem: i * 10 };
        if (x === id && grupo && !n.pc && grupo !== CATEGORIA_GRUPO) {
          novo.categoria = grupo === "Outros" ? "" : grupo;
          novo.categorias2 = (n.categorias2 ?? []).filter(c => c !== novo.categoria);
        }
        if (novo.ordem !== n.ordem || novo.categoria !== n.categoria) mapa[x] = novo;
      });
      if (Object.keys(mapa).length) await salvarNPCs(mapa);
    });
    el.addEventListener("dragend", () => { de = null; limpar(); });
  }

  static #abrir(ev, alvo) {
    const app = abrirCartao(alvo.dataset.id);
    if (app && game.user.isGM && this.comoUsuario) { app.comoUsuario = this.comoUsuario; app.render(); }
  }
  static #fechados() { try { return new Set(JSON.parse(localStorage.getItem(`${MODULO}.cg-fechados.${game.user.id}`) ?? "[]")); } catch { return new Set(); } }
  static #colapsar(ev, alvo) {
    const nome = alvo.dataset.grupo ?? "";
    const f = GradeConhecidos.#fechados();
    f.has(nome) ? f.delete(nome) : f.add(nome);
    try { localStorage.setItem(`${MODULO}.cg-fechados.${game.user.id}`, JSON.stringify([...f])); } catch {}
    alvo.closest(".cg-grupo")?.classList.toggle("fechado", f.has(nome));
  }
  static #area(ev, alvo) { this.filtro.area = alvo.dataset.id; this.render(); }
  static #categoria(ev, alvo) { this.filtro.categoria = alvo.dataset.id; this.render(); }
  static #atitude(ev, alvo) { this.filtro.atitude = alvo.dataset.id; this.render(); }
  static #apresentar() {
    ui.notifications.info("Para apresentar alguém: clique direito no token (ícone de pessoa com +), no botão Apresentar da ficha, ou clique direito no NPC na lista de atores.");
  }
}

export function abrirConhecidos() {
  const existente = foundry.applications.instances?.get("rotr-conhecidos");
  if (existente) { existente.render({ force: true }); existente.bringToFront?.(); return; }
  new GradeConhecidos().render({ force: true });
}
