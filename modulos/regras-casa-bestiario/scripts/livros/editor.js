// =============================================================================
// Livros — biblioteca e criador de livros (só o Mestre)
// O capítulo se enche puxando do compêndio (traço, nível, tipo) ou arrastando.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { esc, TIPOS, lerLivro, packLivros, procurar, resumoDoDoc, gravarLivro, apagarLivro, fontesPossiveis, capa, cozinha, itemDeReceita } from "./dados.js";
import { precoSugerido, nivelSugerido, escreverTexto, CENARIOS, pastaDoLivro } from "./regras.js";
import { textoDe, autorDe, cenario } from "./lore.js";
import { abrirLivroCasa } from "./janela.js";
import { personagens } from "./estudo.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const TIPOS_ITEM = [["", "Qualquer item"], ["weapon,armor,shield", "Armas, armaduras e escudos"], ["weapon", "Armas"], ["armor", "Armaduras"], ["shield", "Escudos"], ["consumable", "Consumíveis"], ["equipment", "Equipamento e runas"], ["ammo", "Munição"]];
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const novoCap = (n) => ({ id: foundry.utils.randomID(6), nome: `Capítulo ${n}`, itens: [], lore: "", b: { traco: "", min: -1, max: 5, tipo: "", nome: "", raros: false, fonte: "" } });

class Biblioteca extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-biblioteca", classes: ["rotr-cartao", "rotr-tomo"], window: { title: "Livros da casa", icon: "fa-solid fa-book", resizable: true },
    position: { width: 820, height: Math.min(window.innerHeight - 80, 640) },
    actions: { novo: (ev, a) => abrirEditorLivro(null, a.dataset.tipo), abrir: Biblioteca.#abrir, editar: Biblioteca.#editar, dar: Biblioteca.#dar }
  };
  static PARTS = { main: { template: `modules/regras-casa-bestiario/templates/livros-editor.hbs`, scrollable: [".tm-pagina"] } };
  async _prepareContext() {
    const livros = (await packLivros()?.getDocuments() ?? []).filter(lerLivro);
    return { biblioteca: true, busca: this.busca ?? "", cenarios: Object.entries(CENARIOS).map(([id, nome]) => ({ id, nome, sel: id === cenario() })), grupos: Object.entries(TIPOS).map(([id, t]) => ({ id, ...t, fechado: !!this.fechados?.has(id), livros: livros.filter(d => lerLivro(d).tipo === id).length, pastas: Object.entries(Object.groupBy(livros.filter(d => lerLivro(d).tipo === id), d => d.folder && d.folder.name !== t.pasta ? d.folder.name : "")).sort(([a], [b]) => a.localeCompare(b, "pt")).map(([nome, l]) => ({ nome, livros: l.sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }))
      .map(d => ({ uuid: d.uuid, nome: d.name, img: d.img, raro: { uncommon: "incomum", rare: "raro", unique: "único" }[d.system.traits.rarity] ?? "", rar: d.system.traits.rarity, info: `Nível ${d.system.level.value} · ${d.system.price.value?.toString?.() ?? ""}`, n: lerLivro(d).caps.reduce((s, c) => s + c.itens.length, 0) })) })) })) };
  }
  _onRender(c, o) {
    super._onRender?.(c, o); const el = this.element, sem = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const filtrar = () => { const q = sem(this.busca ?? "").split(/\s+/).filter(Boolean); el.querySelectorAll("[data-livro]").forEach(x => { x.hidden = !q.every(p => sem(x.textContent).includes(p)); }); };
    el.querySelector("[name=busca]")?.addEventListener("input", (ev) => { this.busca = ev.target.value; filtrar(); }); filtrar();
    el.querySelector("[name=cenario]")?.addEventListener("change", async (ev) => { await game.settings.set(MODULO, "livrosCenario", ev.target.value); setTimeout(() => this.rendered && this.render(), 6000); });
    el.querySelectorAll("details[data-g]").forEach(d => d.addEventListener("toggle", () => { this.fechados ??= new Set(); this.fechados[d.open ? "delete" : "add"](d.dataset.g); }));
    this.element.querySelectorAll("[data-livro]").forEach(el => el.addEventListener("dragstart", (ev) => ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "Item", uuid: el.dataset.livro }))));
  }
  static async #abrir(ev, a) { abrirLivroCasa(await fromUuid(a.closest("[data-livro]").dataset.livro)); }
  static async #editar(ev, a) { abrirEditorLivro(await fromUuid(a.closest("[data-livro]").dataset.livro)); }
  static async #dar(ev, a) {
    const item = await fromUuid(a.closest("[data-livro]").dataset.livro), alvos = [game.actors.party, ...personagens()].filter(Boolean);
    const r = await DialogV2.wait({ window: { title: `Entregar: ${item.name}` }, classes: ["rotr-dlg"], rejectClose: false, content: "<p>Para quem?</p>",
      buttons: alvos.map(x => ({ action: x.id, label: esc(x.type === "party" ? "Estoque do grupo" : x.name) })) });
    const alvo = game.actors.get(r); if (!alvo) return;
    const dados = item.toObject(); delete dados._id; delete dados.folder; dados._stats = { compendiumSource: item.uuid };
    await alvo.createEmbeddedDocuments("Item", [dados]); ui.notifications.info(`${item.name} foi para ${alvo.name}.`);
  }
}
let bib = null;
export function abrirBiblioteca() { if (!game.user.isGM) return; bib ??= new Biblioteca(); return bib.render({ force: true }); }

class EditorLivro extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(item, tipo = "receitas") {
    super({ id: `rotr-editor-livro-${foundry.utils.randomID(6)}` });
    const l = lerLivro(item);
    this.item = item;
    this.l = l ? { id: l.id, tipo: l.tipo, nome: item.name, img: item.img, texto: l.texto ?? "", autor: autorDe(l), pre: escreverTexto(textoDe(l)), preco: (item.system.price.value?.copperValue ?? 0) / 100, nivel: item.system.level.value, raridade: item.system.traits.rarity, pasta: l.pasta ?? (item.pack && item.folder?.folder ? item.folder.name : pastaDoLivro(l)),
      caps: foundry.utils.deepClone(l.caps).map(c => ({ ...novoCap(1), ...c, lore: escreverTexto(textoDe(l, c.id)) })) } : { id: "", tipo, nome: "", img: capa(tipo === "receitas" ? "book-worn-brown" : "book-red-exclamation"), texto: "", autor: "", pre: "", preco: null, nivel: null, raridade: "common", pasta: "", caps: [novoCap(1)] };
  }
  static DEFAULT_OPTIONS = {
    classes: ["rotr-cartao", "rotr-tomo", "rotr-tomo-editor"], window: { title: "Criador de livros", icon: "fa-solid fa-book-medical", resizable: true },
    position: { width: 780, height: Math.min(window.innerHeight - 80, 720) },
    actions: { capaImg: EditorLivro.#capa, novoCap: EditorLivro.#novoCap, tirarCap: EditorLivro.#tirarCap, puxar: EditorLivro.#puxar, receitaNova: EditorLivro.#receitaNova, doCaderno: EditorLivro.#doCaderno, mudarReceita: EditorLivro.#mudarReceita, tirar: EditorLivro.#tirar, limpar: EditorLivro.#limpar, salvar: EditorLivro.#salvar, apagar: EditorLivro.#apagar }
  };
  static PARTS = { main: { template: `modules/regras-casa-bestiario/templates/livros-editor.hbs`, scrollable: [".tm-pagina"] } };
  async _prepareContext() {
    const l = this.l, bestas = l.tipo === "bestiario", niveis = l.caps.flatMap(c => c.itens.map(i => i.l));
    const tr = bestas ? CONFIG.PF2E.creatureTraits : { ...CONFIG.PF2E.equipmentTraits, ...CONFIG.PF2E.weaponTraits, ...CONFIG.PF2E.consumableTraits };
    return { l, bestas, panela: l.tipo === "culinaria", pastas: [...new Set((packLivros()?.folders ?? []).filter(f => f.folder?.name === TIPOS[l.tipo].pasta).map(f => f.name))].sort(), soLeitura: l.tipo === "leitura", tipo: TIPOS[l.tipo], noPack: !!this.item?.pack, copia: !!this.item && !this.item.pack, precoS: precoSugerido(l.tipo, niveis), nivelS: nivelSugerido(l.tipo, niveis),
      raridades: ["common", "uncommon", "rare", "unique"].map(r => ({ id: r, nome: game.i18n.localize(CONFIG.PF2E.rarityTraits[r]), sel: r === l.raridade })),
      tracos: Object.entries(tr).map(([id, n]) => ({ id, nome: game.i18n.localize(n) })),
      caps: l.caps.map((c, i) => ({ ...c, i, tipos: TIPOS_ITEM.map(([id, nome]) => ({ id, nome, sel: id === c.b.tipo })),
        fontes: [{ id: "", nome: "Monster Core 1 e 2" }, { id: "amplo", nome: "Todos os bestiários gerais" }, { id: "mundo", nome: "Fichas deste mundo" }, ...fontesPossiveis()].map(f => ({ ...f, sel: f.id === c.b.fonte })) })) };
  }
  _onRender(ctx, op) {
    super._onRender?.(ctx, op); const el = this.element;
    el.querySelectorAll("[data-c]").forEach(i => i.addEventListener("change", () => { const v = i.value.trim(), k = i.dataset.c; this.l[k] = ["preco", "nivel"].includes(k) ? (v === "" ? null : Number(v)) : v; }));
    el.querySelectorAll("[data-cap]").forEach(cx => {
      const c = this.l.caps[cx.dataset.cap];
      cx.querySelector("[data-nome]").addEventListener("change", (ev) => { c.nome = ev.target.value; });
      cx.querySelector("[data-lore]")?.addEventListener("change", (ev) => { c.lore = ev.target.value; });
      if (["leitura", "culinaria"].includes(this.l.tipo)) return;
      cx.querySelectorAll("[data-b]").forEach(i => i.addEventListener("change", () => { c.b[i.dataset.b] = i.type === "checkbox" ? i.checked : i.type === "number" ? Number(i.value) : i.value; }));
      cx.addEventListener("dragover", (ev) => ev.preventDefault());
      cx.addEventListener("drop", async (ev) => {
        ev.preventDefault(); let d; try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
        const doc = d?.uuid ? await fromUuid(d.uuid) : null, quer = this.l.tipo === "bestiario" ? doc?.documentName === "Actor" && doc.type === "npc" : doc?.documentName === "Item" && doc.isOfType?.("physical");
        if (!quer) return ui.notifications.warn(this.l.tipo === "bestiario" ? "Solte aqui uma ficha de NPC." : "Solte aqui um item.");
        this.#por(c, [resumoDoDoc(doc)]);
      });
    });
  }
  #por(c, itens) { const ja = new Set(c.itens.map(i => i.u)), novos = itens.filter(i => !ja.has(i.u)); c.itens.push(...novos); c.itens.sort((a, b) => a.l - b.l || a.n.localeCompare(b.n)); this.render(); return novos.length; }
  static async #puxar(ev, a) {
    const c = this.l.caps[a.closest("[data-cap]").dataset.cap], b = c.b, bestas = this.l.tipo === "bestiario";
    const tracos = b.traco.toLowerCase().split(/[,;]+/).map(x => x.trim().replace(/\s+/g, "-")).filter(Boolean);
    if (!tracos.length && !b.nome.trim() && !b.tipo) return ui.notifications.warn("Diga um traço ou uma parte do nome.");
    const achou = await procurar(this.l.tipo, { tracos, nivel: [b.min, b.max], ...(b.tipo && !bestas ? { tipos: b.tipo.split(",") } : bestas ? {} : { tipos: ["weapon", "armor", "shield", "consumable", "equipment", "ammo", "backpack"] }),
      raridades: b.raros ? ["common", "uncommon", "rare", "unique"] : ["common", "uncommon"], ...(b.nome.trim() ? { nome: b.nome.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } : {}), ...(b.fonte === "amplo" ? { amplo: true } : b.fonte ? { fontes: [b.fonte] } : {}) });
    if (achou.length > 80) return ui.notifications.warn(`${achou.length} resultados: aperte o nível ou o traço (o máximo por vez é 80).`);
    const n = this.#por(c, achou); ui.notifications.info(n ? `${n} no capítulo.` : achou.length ? "Já estavam todos no capítulo." : "Nada com esse traço e nível.");
  }
  static async #receitaNova(ev, a) { const c = this.l.caps[a.closest("[data-cap]").dataset.cap], r = await cozinha()?.formulario({}, "Receita nova"); if (r) this.#por(c, [itemDeReceita(r)]); }
  static async #mudarReceita(ev, a) { const c = this.l.caps[a.closest("[data-cap]").dataset.cap], i = c.itens.find(x => x.u === a.dataset.u), r = i && await cozinha()?.formulario(i.c, i.n); if (!r) return; c.itens = c.itens.filter(x => x !== i); this.#por(c, [itemDeReceita(r)]); }
  static async #doCaderno(ev, a) {
    const c = this.l.caps[a.closest("[data-cap]").dataset.cap], l = Object.entries(cozinha()?.caderno() ?? {}).sort((x, y) => x[1].nome.localeCompare(y[1].nome)); if (!l.length) return ui.notifications.info("O caderno da cozinha está em branco.");
    const r = await DialogV2.prompt({ window: { title: "Receitas do caderno" }, classes: ["rotr-dlg"], rejectClose: false, content: l.map(([k, x]) => `<label style="display:block"><input type="checkbox" name="${esc(k)}"> ${esc(x.nome)}</label>`).join(""), ok: { label: "Pôr no capítulo", callback: (e, b) => l.filter(([k]) => b.form.elements[k].checked).map(([, x]) => x) } });
    if (r?.length) this.#por(c, r.map(({ vezes: _v, por: _p, dominio: _d, ...x }) => itemDeReceita(x)));
  }
  static #novoCap() { this.l.caps.push(novoCap(this.l.caps.length + 1)); this.render(); }
  static #tirarCap(ev, a) { this.l.caps.splice(Number(a.closest("[data-cap]").dataset.cap), 1); this.render(); }
  static #tirar(ev, a) { const c = this.l.caps[a.closest("[data-cap]").dataset.cap]; c.itens = c.itens.filter(i => i.u !== a.dataset.u); this.render(); }
  static #limpar(ev, a) { this.l.caps[a.closest("[data-cap]").dataset.cap].itens = []; this.render(); }
  static #capa() { new foundry.applications.apps.FilePicker.implementation({ type: "image", current: this.l.img, callback: (p) => { this.l.img = p; this.render(); } }).render(true); }
  static async #salvar() {
    const l = this.l; if (!l.nome.trim()) return ui.notifications.warn("Dê um nome ao livro."); if (!l.caps.some(c => c.itens.length || c.lore?.trim())) return ui.notifications.warn("O livro está em branco: escreva, puxe ou arraste alguma coisa para um capítulo.");
    const id = l.id || `${slug(l.nome) || "livro"}-${foundry.utils.randomID(4)}`;
    const d = await gravarLivro({ ...l, id, feito: true, preco: l.preco ?? undefined, nivel: l.nivel ?? undefined });
    ui.notifications.info(`"${l.nome}" está no compêndio Livros da casa. Exemplares já entregues não mudam.`); await this.close(); if (bib?.rendered) bib.render(); abrirLivroCasa(d);
  }
  static async #apagar() {
    if (!await DialogV2.confirm({ window: { title: "Apagar livro" }, content: `<p>Apagar <b>${esc(this.l.nome)}</b> do compêndio? Os exemplares já entregues continuam com quem os tem.</p>`, rejectClose: false })) return;
    await apagarLivro(this.l.id); await this.close(); if (bib?.rendered) bib.render();
  }
}
export function abrirEditorLivro(item = null, tipo = "receitas") { if (game.user.isGM) return new EditorLivro(item, tipo).render({ force: true }); }
