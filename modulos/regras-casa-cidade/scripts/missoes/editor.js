// =============================================================================
// Quadro de missões — editor da missão (Mestre)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { dados, gravar } from "./dados.js";
import { mais, numero } from "../../../rotr-sistemas-casa/scripts/calendario/regras.js";
import { FOLHAS, lerMoedas, textoMoedas, recompensaVazia } from "./regras.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const CAL = () => game.modules.get(MODULO).api?.calendario;
const FP = () => foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

class EditorMissao extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(m, { nova = false, aoSalvar = null } = {}) {
    super({ id: `rotr-missao-editor-${m.id}` });
    this.r = foundry.utils.deepClone(m);
    this.r.recompensas = (this.r.recompensas?.length ? this.r.recompensas : [recompensaVazia()])
      .map(x => ({ ...x, moedasTxt: textoMoedas(x.moedas), itens: x.itens ?? [] }));
    this.r.quem ??= { nome: "", img: "", npcId: "" };
    this.nova = nova;
    this.aoSalvar = aoSalvar;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-ms-editor"],
    window: { title: "Missão", icon: "fa-solid fa-scroll", resizable: true },
    position: { width: 900, height: Math.min(window.innerHeight - 80, 800) },
    actions: {
      salvar: EditorMissao.#salvar, cancelar: function () { this.close(); },
      addRec: EditorMissao.#addRec, rmRec: EditorMissao.#rmRec, rmItem: EditorMissao.#rmItem,
      limparQuem: EditorMissao.#limparQuem, limparGuia: EditorMissao.#limparGuia,
      comData() { const h = CAL()?.hoje?.(); if (h) { this.r.prazoDia = mais(h, 7); this.render(); } }, semData() { this.r.prazoDia = null; this.r.prazoDiaOculto = false; this.render(); },
      img: EditorMissao.#img, imgQuem: EditorMissao.#imgQuem
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/missao-editor.hbs`, scrollable: [".me-corpo"] } };

  get title() {
    const t = this.r.tipo === "aviso" ? "aviso" : "missão";
    return this.nova ? `Novo${t === "aviso" ? "" : "a"} ${t}` : `${t[0].toUpperCase()}${t.slice(1)} — ${this.r.titulo || "sem título"}`;
  }

  async _prepareContext() {
    const murais = Object.values(dados().murais).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
    const cal = CAL(), hoje = cal?.hoje?.();
    return {
      calendario: !!hoje, campos: hoje && this.r.prazoDia ? cal.campos(this.r.prazoDia, "pz") : "", dias: hoje && this.r.prazoDia ? numero(this.r.prazoDia) - numero(hoje) : 0,
      r: this.r, aviso: this.r.tipo === "aviso", multiplas: this.r.recompensas.length > 1,
      recs: this.r.recompensas.map((x, i) => ({ ...x, i, n: i + 1 })),
      murais: murais.map(m => ({ id: m.id, nome: m.nome, sel: m.id === this.r.mural })),
      folhas: [{ id: "", nome: "A do mural", sel: !this.r.folha }, ...Object.entries(FOLHAS).map(([id, nome]) => ({ id, nome, sel: this.r.folha === id }))]
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    const el = this.element;
    if (this._ligadoEm === el) return;
    this._ligadoEm = el;
    const ler = (t) => {
      const c = t.dataset.campo;
      if (!c) return;
      const v = t.type === "checkbox" ? t.checked : t.value;
      if (t.dataset.rec != null) {
        const rec = this.r.recompensas[Number(t.dataset.rec)];
        if (!rec) return;
        if (t.dataset.item != null) { const it = rec.itens[Number(t.dataset.item)]; if (it) it.qtd = Math.max(1, Number(v) || 1); }
        else rec[c] = v;
      } else if (c.startsWith("quem.")) this.r.quem[c.slice(5)] = v;
      else this.r[c] = v;
    };
    el.addEventListener("input", (ev) => ler(ev.target));
    el.addEventListener("change", (ev) => {
      if (!ev.target.name?.startsWith("pz")) return; const el2 = this.element, cal = CAL(), c = (n) => el2.querySelector(`[name=${n}]`);
      const iso = ev.target.name === "pzdias" ? mais(cal.hoje(), Math.round(Number(ev.target.value) || 0)) : cal.lerCampos({ pzdia: c("pzdia"), pzmes: c("pzmes"), pzano: c("pzano") }, "pz");
      if (!iso) ui.notifications.warn("Esse dia não existe nesse mês."); else this.r.prazoDia = iso; this.render();
    });
    el.addEventListener("change", (ev) => { ler(ev.target); if (ev.target.dataset.campo === "tipo") this.render(); });
    el.addEventListener("dragover", (ev) => { if (ev.target.closest?.("[data-soltar]")) ev.preventDefault(); });
    el.addEventListener("drop", (ev) => this.#soltar(ev));
  }

  async #soltar(ev) {
    const zona = ev.target.closest?.("[data-soltar]");
    if (!zona) return;
    let d;
    try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    ev.preventDefault();
    const doc = d?.uuid ? await fromUuid(d.uuid) : null;
    const tipo = zona.dataset.soltar;
    if (tipo === "quem") {
      const actor = doc?.documentName === "Actor" ? doc : doc?.actor ?? null;
      if (!actor) return ui.notifications.warn("Solte aqui a ficha ou o token de um NPC.");
      const base = actor.isToken ? (game.actors.get(actor.token?.actorId) ?? actor) : actor;
      let nome = base.name, img = base.img;
      try {
        const { lerNPC } = await import("../conhecidos/dados.js");
        const n = lerNPC(base.id);
        if (n) { nome = n.nome || nome; img = n.img || img; }
      } catch { /* conhecidos fora */ }
      this.r.quem = { nome, img, npcId: base.id };
    } else if (tipo === "guia") {
      if (!["JournalEntry", "JournalEntryPage"].includes(doc?.documentName)) return ui.notifications.warn("Solte aqui um diário ou uma página.");
      this.r.guia = { uuid: doc.uuid, nome: doc.documentName === "JournalEntryPage" ? `${doc.parent?.name} › ${doc.name}` : doc.name };
    } else if (tipo === "item") {
      if (doc?.documentName !== "Item") return ui.notifications.warn("Solte aqui um item (compêndio ou aba Itens).");
      this.r.recompensas[Number(zona.dataset.rec)]?.itens.push({ uuid: doc.uuid, nome: doc.name, img: doc.img, qtd: 1 });
    }
    this.render();
  }

  static #addRec() { this.r.recompensas.push({ ...recompensaVazia(foundry.utils.randomID(6)), moedasTxt: "" }); this.render(); }
  static #rmRec(ev, a) { this.r.recompensas.splice(Number(a.dataset.rec), 1); if (!this.r.recompensas.length) this.r.recompensas.push({ ...recompensaVazia(), moedasTxt: "" }); this.render(); }
  static #rmItem(ev, a) { this.r.recompensas[Number(a.dataset.rec)]?.itens.splice(Number(a.dataset.item), 1); this.render(); }
  static #limparQuem() { this.r.quem = { nome: "", img: "", npcId: "" }; this.render(); }
  static #limparGuia() { this.r.guia = null; this.render(); }
  static #img() { new (FP())({ type: "image", current: this.r.img, callback: (p) => { this.r.img = p; this.render(); } }).render(true); }
  static #imgQuem() { new (FP())({ type: "image", current: this.r.quem.img, callback: (p) => { this.r.quem.img = p; this.render(); } }).render(true); }

  static async #salvar() {
    const r = foundry.utils.deepClone(this.r);
    r.titulo = String(r.titulo ?? "").trim() || "Sem título";
    r.recompensas = r.recompensas.map(({ moedasTxt, ...x }) => ({ ...x, moedas: lerMoedas(moedasTxt) }));
    if (r.tipo === "aviso") { r.recompensas = []; r.livre = false; r.nivel = ""; }
    else r.tipo = "missao";
    r.atualizado = Date.now();
    await gravar((d) => {
      const antes = d.missoes[r.id];
      if (antes && antes.mural !== r.mural) r.ordem = Object.values(d.missoes).filter(m => m.mural === r.mural).length;
      // estado e quem aceitou podem ter mudado pelo chat enquanto o editor estava aberto
      d.missoes[r.id] = antes ? { ...r, estado: antes.estado, aceitaPor: antes.aceitaPor, entregas: antes.entregas, pos: antes.mural === r.mural ? antes.pos : undefined, fixa: antes.fixa } : r;
    });
    this.aoSalvar?.();
    this.close();
  }
}

export function editarMissao(m, opts = {}) {
  if (!game.user.isGM) return null;
  const ja = foundry.applications.instances?.get?.(`rotr-missao-editor-${m.id}`);
  if (ja) { ja.bringToFront?.(); return ja; }
  return new EditorMissao(m, opts).render({ force: true });
}
