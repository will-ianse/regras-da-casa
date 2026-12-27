// =============================================================================
// Anotações do grupo — o bloco de notas comum
// Cada anotação mostra quem escreveu; só o autor muda a dele; o autor escolhe se
// todos veem ou só ele (o Mestre vê tudo e pode apagar). Guardado na flag do
// usuário de cada autor (não precisa do Mestre conectado para anotar).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { trechos } from "../../../rotr-sistemas-casa/scripts/diario/marcar.js";
import { VIS, notaNova, filtrar, agruparPorDia, autores, lerOnde, chaveOnde, separar } from "./regras.js";
import { notasDe, minhasVisiveis, nomeOnde, extraOnde, mapaDe, podeIr, ir, escolherOnde } from "./onde.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const TE = () => foundry.applications.ux.TextEditor.implementation;
const FLAG = "anotacoes";

async function gravarNotas(usuario, fn) {
  const notas = notasDe(usuario);
  fn(notas);
  await usuario.setFlag(MODULO, FLAG, JSON.stringify(notas));
}
const corDe = (u) => u?.color?.css ?? String(u?.color ?? "#7a5a22");
const textoHTML = (t) => String(t ?? "").split(/\n{2,}/).map(p => `<p>${h(p).replace(/\n/g, "<br>")}</p>`).join("");
const dataLonga = (k) => {
  const [a, m, d] = k.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};
const hora = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** O que está sendo escrito fica guardado neste navegador, por mundo e por usuário, até anotar ou descartar. */
const chaveRascunho = () => `rotr.anotacoes.rascunho.${game.world.id}.${game.user.id}`;
function lerRascunho() { try { const r = JSON.parse(localStorage.getItem(chaveRascunho()) ?? "null"); return r && typeof r === "object" ? r : null; } catch { return null; } }
function gravarRascunho(r) { try { r ? localStorage.setItem(chaveRascunho(), JSON.stringify(r)) : localStorage.removeItem(chaveRascunho()); } catch { /* navegador sem espaço: segue só na memória */ } }

export class JanelaAnotacoes extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.filtro = { autor: "", minhas: false, privadas: false, busca: "", onde: null };
    this.abertos = new Set(); // "lugares", "datas" e cada grupo que a pessoa abriu
    this.ordem = "novas";
    this.rascunho = { titulo: "", texto: "", vis: "todos", onde: null };
    this.editando = null;
    this.edicao = null;
    const g = lerRascunho();
    if (g) {
      this.rascunho = { titulo: String(g.titulo ?? ""), texto: String(g.texto ?? ""), vis: g.vis === "eu" ? "eu" : "todos", onde: lerOnde(g.onde) };
      if (g.editando && notasDe(game.user)[g.editando]) { this.editando = g.editando; this.edicao = String(g.edicao ?? ""); }
    }
    window.addEventListener("pagehide", () => this.guardar());
  }

  /** Guarda agora o que está escrito e ainda não foi anotado. */
  guardar() {
    clearTimeout(this._guardaT); const r = this.rascunho, tem = !!(r.texto.trim() || r.titulo.trim() || this.editando);
    gravarRascunho(tem ? { ...r, editando: this.editando, edicao: this.edicao } : null); this.#marcarRascunho();
  }
  #marcarRascunho() { const e = this.element?.querySelector(".an-rascunho"); if (e) e.hidden = !(this.rascunho.texto.trim() || this.rascunho.titulo.trim()); }

  static DEFAULT_OPTIONS = {
    id: "rotr-anotacoes",
    classes: ["rotr-anotacoes"],
    window: { title: "Anotações do grupo", icon: "fa-solid fa-feather-pointed", resizable: true },
    position: { width: 640, height: Math.min(window.innerHeight - 80, 780) },
    actions: {
      anotar: JanelaAnotacoes.#anotar, editar: JanelaAnotacoes.#editar, salvar: JanelaAnotacoes.#salvar,
      cancelar: JanelaAnotacoes.#cancelar, vis: JanelaAnotacoes.#vis, apagar: JanelaAnotacoes.#apagar,
      autor: JanelaAnotacoes.#autor, minhas: JanelaAnotacoes.#minhas, privadas: JanelaAnotacoes.#privadas,
      ordem: JanelaAnotacoes.#ordem, limpar: JanelaAnotacoes.#limpar, visNova: JanelaAnotacoes.#visNova, onde: JanelaAnotacoes.#onde, soltar: JanelaAnotacoes.#soltar, soDaqui: JanelaAnotacoes.#soDaqui, ir: JanelaAnotacoes.#ir, prender: JanelaAnotacoes.#prender, descartar: JanelaAnotacoes.#descartar
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/anotacoes.hbs`, scrollable: [".an-lista"] } };

  async _prepareContext() {
    const gm = game.user.isGM, eu = game.user.id;
    const todas = minhasVisiveis(), so = this.filtro.onde;
    const lista = filtrar(todas, { ...this.filtro, eu, onde: chaveOnde(so), extra: extraOnde });
    const pronta = async (l) => {
      const notas = [];
      for (const n of l) {
        const u = game.users.get(n.autor);
        const ator = u?.character;
        const minha = n.autor === eu;
        notas.push({
          ...n, minha, privada: n.vis === "eu", podeApagar: minha || gm,
          autorNome: u?.name ?? "Alguém que saiu", personagem: n.personagem || ator?.name || "",
          img: ator?.img || u?.avatar || "icons/svg/mystery-man.svg", cor: corDe(u), hora: hora(n.criado),
          editadoEm: n.editado ? `${new Date(n.editado).toLocaleDateString("pt-BR")} ${hora(n.editado)}` : "",
          editando: this.editando === n.id, edicao: this.editando === n.id ? (this.edicao ?? n.texto) : "",
          quando: n.onde ? new Date(n.criado).toLocaleDateString("pt-BR") : "", presa: !!n.onde,
          html: this.editando === n.id ? "" : await TE().enrichHTML(textoHTML(n.texto), { secrets: false })
        });
      }
      return notas;
    };
    const s = separar(lista, nomeOnde), abre = !!(this.filtro.busca || so || this.filtro.autor || this.filtro.minhas || this.filtro.privadas), grupos = [], presas = [];
    for (const g of agruparPorDia(s.gerais, this.ordem)) grupos.push({ dia: dataLonga(g.dia), notas: await pronta(g.notas) });
    for (const [id, nome, icone, l] of [["lugares", "Lugares", "fa-map-pin", s.lugares], ["datas", "Datas", "fa-calendar-day", s.datas]]) {
      if (!l.length) continue; const gs = [];
      for (const g of l) gs.push({ chave: g.chave, nome: g.nome, mapa: mapaDe(g.onde), n: g.notas.length, ir: podeIr(g.onde), aberto: abre || this.abertos.has(g.chave) || g.notas.some(n => n.id === this.editando), dica: g.onde.k === "data" ? "Abrir o calendário neste dia" : "Ver no mapa", notas: await pronta(g.notas) });
      presas.push({ id, nome, icone, n: l.reduce((a, g) => a + g.notas.length, 0), aberto: abre || this.abertos.has(id) || gs.some(g => g.notas.some(n => n.editando)), grupos: gs });
    }
    this.ondes = Object.fromEntries([...s.lugares, ...s.datas].map(g => [g.chave, g.onde])); this.abrindo = abre;
    const chips = autores(todas).map(({ id, n }) => {
      const u = game.users.get(id);
      return { id, n, nome: u?.character?.name || u?.name || "?", cor: corDe(u), ativo: this.filtro.autor === id };
    });
    return {
      gm, grupos, presas, so: so ? { nome: nomeOnde(so) } : null, ondeNova: this.rascunho.onde ? nomeOnde(this.rascunho.onde) : "", nada: !grupos.length && !presas.length, chips, filtro: this.filtro, ordem: this.ordem, total: todas.length, mostradas: lista.length,
      algumFiltro: !!(so || this.filtro.autor || this.filtro.minhas || this.filtro.privadas || this.filtro.busca),
      rascunho: this.rascunho, visNomes: VIS, privadaNova: this.rascunho.vis === "eu",
      quem: game.user.character?.name ? `${game.user.character.name} (${game.user.name})` : game.user.name
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    const el = this.element;
    if (this.filtro.busca) this.#destacar();
    this.#marcarRascunho();
    if (this._ligadoEm === el) return;
    this._ligadoEm = el;
    el.addEventListener("toggle", (ev) => { const k = ev.target.dataset?.abre; if (k && !this.abrindo) this.abertos[ev.target.open ? "add" : "delete"](k); }, true);
    el.addEventListener("focusout", (ev) => {
      if (!this._pendente || el.contains(ev.relatedTarget)) return;
      this._pendente = false;
      this.render();
    });
    el.addEventListener("input", (ev) => {
      const t = ev.target;
      if (["texto", "titulo", "edicao"].includes(t.name)) { clearTimeout(this._guardaT); this._guardaT = setTimeout(() => this.guardar(), 400); }
      if (t.name === "texto" || t.name === "titulo") this.rascunho[t.name] = t.value;
      else if (t.name === "edicao") this.edicao = t.value;
      else if (t.name === "busca") {
        this.filtro.busca = t.value;
        clearTimeout(this._buscaT);
        this._buscaT = setTimeout(() => this.render().then(() => {
          const b = this.element.querySelector("[name=busca]");
          if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
        }), 250);
      }
    });
    el.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" || !(ev.ctrlKey || ev.metaKey)) return;
      if (ev.target.name === "texto") { ev.preventDefault(); JanelaAnotacoes.#anotar.call(this); }
      else if (ev.target.name === "edicao") { ev.preventDefault(); JanelaAnotacoes.#salvar.call(this, ev, ev.target); }
    });
    // Soltar diário, NPC, item etc. no texto vira um link @UUID
    el.addEventListener("dragover", (ev) => { if (ev.target.closest?.("textarea")) ev.preventDefault(); });
    el.addEventListener("drop", async (ev) => {
      const ta = ev.target.closest?.("textarea");
      if (!ta) return;
      let d;
      try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      if (!d?.uuid) return;
      ev.preventDefault();
      const doc = await fromUuid(d.uuid).catch(() => null);
      const link = `@UUID[${d.uuid}]{${doc?.name ?? "link"}}`;
      const ini = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, ini) + link + ta.value.slice(ta.selectionEnd ?? ini);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  #destacar() {
    for (const raiz of this.element.querySelectorAll(".an-texto, .an-titulo")) {
      const nos = [];
      const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
      while (andar.nextNode()) nos.push(andar.currentNode);
      for (const no of nos) {
        const partes = trechos(no.nodeValue, this.filtro.busca);
        if (!partes.length) continue;
        const t = no.nodeValue, frag = document.createDocumentFragment();
        let pos = 0;
        for (const { ini, fim } of partes) {
          if (ini > pos) frag.append(t.slice(pos, ini));
          const m = document.createElement("mark"); m.textContent = t.slice(ini, fim); frag.append(m);
          pos = fim;
        }
        if (pos < t.length) frag.append(t.slice(pos));
        no.replaceWith(frag);
      }
    }
  }

  static async #anotar() {
    const texto = this.rascunho.texto.trim();
    if (!texto) return ui.notifications.warn("Escreva alguma coisa antes de anotar.");
    const n = notaNova(foundry.utils.randomID(12), texto, this.rascunho.vis,
      { titulo: this.rascunho.titulo, personagem: game.user.character?.name ?? "", onde: this.rascunho.onde });
    await gravarNotas(game.user, (notas) => { notas[n.id] = n; });
    if (n.onde) { this.abertos.add(n.onde.k === "data" ? "datas" : "lugares"); this.abertos.add(chaveOnde(n.onde)); }
    this.rascunho = { titulo: "", texto: "", vis: this.rascunho.vis, onde: this.filtro.onde }; this.guardar();
    this.render();
  }

  static async #descartar() {
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Descartar o rascunho?" }, content: "<p>O que você escreveu e ainda não anotou será apagado.</p>", rejectClose: false });
    if (!ok) return; this.rascunho = { titulo: "", texto: "", vis: this.rascunho.vis, onde: this.filtro.onde }; this.guardar(); this.render();
  }

  static #visNova() { this.rascunho.vis = this.rascunho.vis === "eu" ? "todos" : "eu"; this.guardar(); this.render(); }

  static async #onde() { const o = await escolherOnde(this.rascunho.onde); if (o === undefined) return; this.rascunho.onde = o; this.guardar(); this.render(); }
  static #soltar() { this.rascunho.onde = null; this.guardar(); this.render(); }
  static #soDaqui(ev, alvo) { ev.preventDefault(); const o = this.ondes?.[alvo.dataset.chave]; if (o) this.focar(o); }
  static #ir(ev, alvo) { ev.preventDefault(); const o = this.ondes?.[alvo.dataset.chave] ?? this.filtro.onde; if (o) ir(o); }
  /** Muda onde uma anotação minha está presa. */
  static async #prender(ev, alvo) {
    const id = alvo.dataset.id, n = notasDe(game.user)[id]; if (!n) return; const o = await escolherOnde(lerOnde(n.onde)); if (o === undefined) return;
    await gravarNotas(game.user, (notas) => { if (!notas[id]) return; if (o) notas[id].onde = o; else delete notas[id].onde; }); this.render();
  }
  /** Mostra só as anotações de um lugar ou dia, e a próxima já nasce presa ali. */
  focar(onde) {
    const o = lerOnde(onde); this.filtro = { autor: "", minhas: false, privadas: false, busca: "", onde: o };
    if (chaveOnde(this.rascunho.onde) !== chaveOnde(o)) { if (this.rascunho.texto.trim()) ui.notifications.info("Você tem um rascunho começado em outro lugar. Anote ou descarte antes de escrever aqui."); else this.rascunho.onde = o; }
    return this.render({ force: true });
  }

  static #editar(ev, alvo) {
    const n = notasDe(game.user)[alvo.dataset.id];
    if (!n) return;
    this.editando = n.id; this.edicao = n.texto;
    this.render();
  }

  static async #salvar() {
    const id = this.editando, texto = (this.edicao ?? "").trim();
    if (!id) return;
    if (!texto) return ui.notifications.warn("A anotação ficou vazia. Para tirar, use a lixeira.");
    await gravarNotas(game.user, (notas) => { if (notas[id]) { notas[id].texto = texto; notas[id].editado = Date.now(); } });
    this.editando = null; this.edicao = null; this.guardar();
    this.render();
  }

  static #cancelar() { this.editando = null; this.edicao = null; this.guardar(); this.render(); }

  static async #vis(ev, alvo) {
    await gravarNotas(game.user, (notas) => { const n = notas[alvo.dataset.id]; if (n) n.vis = n.vis === "eu" ? "todos" : "eu"; });
    this.render();
  }

  static async #apagar(ev, alvo) {
    const autor = game.users.get(alvo.dataset.autor);
    const n = notasDe(autor)[alvo.dataset.id];
    if (!autor || !n) return;
    if (autor.id !== game.user.id && !game.user.isGM) return;
    const de = autor.id === game.user.id ? "sua anotação" : `a anotação de ${h(autor.name)}`;
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Apagar anotação" },
      content: `<p>Apagar ${de}?</p><blockquote>${h(n.titulo || n.texto.slice(0, 120))}${!n.titulo && n.texto.length > 120 ? "…" : ""}</blockquote>` });
    if (!ok) return;
    await gravarNotas(autor, (notas) => { delete notas[n.id]; });
    this.render();
  }

  static #autor(ev, alvo) { this.filtro.autor = this.filtro.autor === alvo.dataset.id ? "" : alvo.dataset.id; this.render(); }
  static #minhas() { this.filtro.minhas = !this.filtro.minhas; this.render(); }
  static #privadas() { this.filtro.privadas = !this.filtro.privadas; this.render(); }
  static #ordem() { this.ordem = this.ordem === "novas" ? "antigas" : "novas"; this.render(); }
  static #limpar() { if (this.filtro.onde && !this.rascunho.texto.trim()) this.rascunho.onde = null; this.filtro = { autor: "", minhas: false, privadas: false, busca: "", onde: null }; this.render(); }
}

let janela = null;
export function abrirAnotacoes({ onde = null } = {}) {
  janela ??= new JanelaAnotacoes(); if (lerOnde(onde)) return janela.focar(onde);
  if (!janela.rendered && janela.filtro.onde) { janela.filtro.onde = null; if (!janela.rascunho.texto.trim()) janela.rascunho.onde = null; }
  return janela.render({ force: true });
}
/** Redesenha se a janela estiver aberta e ninguém estiver no meio de uma edição. */
export function redesenharAnotacoes() {
  if (!janela?.rendered) return;
  // alguém anotou enquanto este jogador digita: espera ele sair do campo
  const foco = document.activeElement;
  if (foco?.closest?.("#rotr-anotacoes") && /^(TEXTAREA|INPUT)$/.test(foco.tagName)) { janela._pendente = true; return; }
  janela.render();
}
