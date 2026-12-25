// Caderno dos personagens — a janela: estantes à esquerda, achados no meio, leitura à direita.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { abrirImagem } from "../../../rotr-sistemas-casa/scripts/zoom/zoom.js";
import { TIPOS, combina, ordenar } from "./regras.js";
import { achados, segredosDe, criar, mudar, apagar, entregar, doDocumento, jogadores, notas, anotar, lido, marcarLido, lugares, pessoas, missoes } from "./mesa.js";
import { abrirCidades } from "../cidades/janela.js";
import { abrirCartao } from "../conhecidos/cartao.js";
import { abrirMissoes } from "../missoes/janela.js";
import { abrirAnotacoes } from "../anotacoes/janela.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), TE = () => foundry.applications.ux.TextEditor.implementation;
const FORA = { lugares: ["Lugares", "fa-map-location-dot"], pessoas: ["Pessoas", "fa-address-book"], missoes: ["Missões", "fa-scroll"] };
const dataDe = (iso) => { if (!iso) return ""; try { return game.modules.get(MODULO).api.calendario?.ler?.(iso) ?? ""; } catch { return ""; } };

class Caderno extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-caderno", classes: ["rotr-caderno"], position: { width: 960, height: 700 }, window: { title: "Caderno dos personagens", icon: "fa-solid fa-book-bookmark", resizable: true } };
  estante = "todos"; aberto = null; busca = ""; como = null; anotando = false; ocupado = false;
  get quem() { return this.como ? game.users.get(this.como) ?? game.user : game.user; }
  async _renderHTML() {
    const gm = game.user.isGM, q = this.quem, todos = ordenar(achados(q)), fora = { lugares: lugares(q), pessoas: pessoas(q), missoes: missoes() }, conta = (t) => todos.filter(a => a.tipo === t).length;
    if (this.aberto && !todos.some(a => a.id === this.aberto)) this.aberto = null; const aberto = todos.find(a => a.id === this.aberto);
    const est = (id, icone, nome, n) => n || id === "todos" ? `<a data-faz="estante" data-id="${id}" class="${this.estante === id ? "on" : ""}"><i class="fa-solid ${icone}"></i> ${nome} <small>${n}</small></a>` : "";
    return `<div class="cp"><nav class="cp-lado">${est("todos", "fa-layer-group", "Tudo", todos.length)}${Object.entries(TIPOS).map(([k, t]) => est(k, t.icone, t.nome, conta(k))).join("")}<hr>${Object.entries(FORA).map(([k, [n, i]]) => est(k, i, n, fora[k].length)).join("")}<span class="cp-vao"></span>${ligada("anotacoes") ? `<a data-faz="anotacoes"><i class="fa-solid fa-feather-pointed"></i> Anotações do grupo</a>` : ""}${gm ? `<label>Ver como <select name="como"><option value="">Mestre</option>${jogadores().map(u => `<option value="${u.id}" ${u.id === this.como ? "selected" : ""}>${h(u.character?.name ?? u.name)}</option>`).join("")}</select></label>` : ""}</nav>
      <section class="cp-meio"><div class="cp-ferr"><input type="search" name="busca" value="${h(this.busca)}" placeholder="Procurar em tudo…">${gm && !this.como ? `<button type="button" data-faz="novo"><i class="fa-solid fa-plus"></i> Novo</button>` : ""}</div><div class="cp-lista">${this.lista(todos, fora, gm)}</div></section>
      <article class="cp-ler">${aberto ? await this.leitura(aberto, gm && !this.como) : `<p class="cp-vazio">${todos.length ? "Escolha algo para ler." : gm ? "Solte aqui um diário, uma página ou um item: entra uma cópia, sem os blocos de segredo. Depois é só entregar aos jogadores." : "Nada por aqui ainda. O que o grupo receber aparece neste caderno."}</p>`}</article></div>`;
  }
  lista(todos, fora, gm) {
    const b = this.busca.trim(), ach = todos.filter(a => (b || this.estante === "todos" || a.tipo === this.estante)).filter(a => !b || combina(b, a.titulo, TIPOS[a.tipo].um, a.html.replace(/<[^>]+>/g, " ")));
    const cartao = (a) => { const t = TIPOS[a.tipo], nada = !a.ver.todos && !a.ver.usuarios.length, novo = !game.user.isGM && !lido(a.id); return `<a class="cp-item ${a.id === this.aberto ? "on" : ""} ${gm && nada ? "oculto" : ""}" data-faz="ler" data-id="${a.id}">${a.img ? `<img src="${h(a.img)}" alt="" loading="lazy">` : `<i class="fa-solid ${t.icone}"></i>`}<span><b>${h(a.titulo)}</b><small>${t.um}${dataDe(a.dia) ? ` · ${h(dataDe(a.dia))}` : ""}</small></span>${novo ? `<em>novo</em>` : ""}${gm ? `<i class="fa-solid ${nada ? "fa-eye-slash" : a.ver.todos ? "fa-users" : "fa-user"} q" data-tooltip="${nada ? "Ninguém recebeu ainda" : a.ver.todos ? "Todos leem" : h(a.ver.usuarios.map(u => game.users.get(u)?.name).join(", "))}"></i>` : ""}</a>`; };
    const externo = (k) => fora[k].filter(x => !b || combina(b, x.titulo, x.sub)).sort((x, y) => (x.feita ?? 0) - (y.feita ?? 0) || x.titulo.localeCompare(y.titulo)).map(x => `<a class="cp-item ${x.feita || x.morto ? "feito" : ""}" data-faz="${k}" data-id="${h(x.id)}">${x.img ? `<img src="${h(x.img)}" alt="" loading="lazy">` : `<i class="fa-solid ${x.icone ?? FORA[k][1]}"></i>`}<span><b>${h(x.titulo)}${x.morto ? " ✝" : ""}</b><small>${h(x.sub)}</small></span></a>`).join("");
    const partes = b ? [ach.map(cartao).join(""), ...Object.keys(FORA).map(k => { const e = externo(k); return e && `<h3>${FORA[k][0]}</h3>${e}`; })] : this.estante in FORA ? [externo(this.estante)] : [ach.map(cartao).join("")];
    return partes.filter(Boolean).join("") || `<p class="cp-vazio">${b ? "Nada com essas palavras." : "Nada nesta estante."}</p>`;
  }
  async leitura(a, gm) {
    const t = TIPOS[a.tipo], ns = notas(a.id), minha = game.user.getFlag(MODULO, "cadernoNotas")?.[a.id] ?? "", js = jogadores(), seg = gm ? await segredosDe(a) : "";
    return `${gm ? `<div class="cp-mestre"><b>Quem lê</b><button type="button" data-faz="ver" data-id="todos" class="${a.ver.todos ? "on" : ""}">Todos</button>${js.map(u => `<button type="button" data-faz="ver" data-id="${u.id}" class="${a.ver.todos || a.ver.usuarios.includes(u.id) ? "on" : ""}">${h(u.character?.name ?? u.name)}</button>`).join("")}<span></span>${a.origem ? `<a data-faz="origem" data-id="${h(a.origem)}" data-tooltip="Abrir o original"><i class="fa-solid fa-link"></i></a>` : ""}<a data-faz="editar" data-tooltip="Mudar"><i class="fa-solid fa-pen"></i></a><a data-faz="apagar" data-tooltip="Apagar do caderno"><i class="fa-solid fa-trash"></i></a></div>` : ""}
      <div class="cp-folha ${a.tipo}"><h2>${h(a.titulo)}</h2>${dataDe(a.dia) ? `<p class="cp-data">${h(dataDe(a.dia))}</p>` : ""}${a.img ? `<img class="cp-img" src="${h(a.img)}" alt="${h(a.titulo)}" data-faz="ampliar">` : ""}<div class="cp-texto">${await TE().enrichHTML(a.html, { secrets: false, relativeTo: a.pagina })}</div>${!a.img && !a.html ? `<p class="cp-vazio">Sem texto.</p>` : ""}</div>
      ${seg ? `<div class="cp-segredo"><h3><i class="fa-solid fa-user-secret"></i> Só você lê</h3>${await TE().enrichHTML(seg, { secrets: true })}</div>` : ""}
      <div class="cp-notas"><h3>Anotações sobre isto</h3>${ns.filter(n => n.u.id !== game.user.id || !this.anotando).map(n => `<p><b style="--c:${n.u.color?.css ?? "#7a5a22"}">${h(n.u.character?.name ?? n.u.name)}</b> ${h(n.texto).replace(/\n/g, "<br>")}</p>`).join("")}${this.como ? "" : this.anotando ? `<textarea name="nota" rows="3" placeholder="O que vocês descobriram? Todos do grupo leem.">${h(minha)}</textarea><button type="button" data-faz="guardarNota"><i class="fa-solid fa-check"></i> Guardar</button>` : `<button type="button" data-faz="anotar"><i class="fa-solid fa-feather-pointed"></i> ${minha ? "Mudar a minha" : "Anotar"}</button>`}</div>`;
  }
  _replaceHTML(r, c) { const y = [".cp-lista", ".cp-ler"].map(s => c.querySelector(s)?.scrollTop ?? 0), mesma = c.dataset.aberto === String(this.aberto), foco = document.activeElement?.name === "busca" && c.contains(document.activeElement); c.innerHTML = r; c.dataset.aberto = String(this.aberto); const l = c.querySelector(".cp-lista"), a = c.querySelector(".cp-ler"); if (l) l.scrollTop = y[0]; if (a && mesma) a.scrollTop = y[1]; if (foco) { const i = c.querySelector("[name=busca]"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element, buscar = foundry.utils.debounce(() => this.render(), 200);
    el.addEventListener("click", (e) => { if (e.target.closest("a[data-uuid], a[href]")) return; const b = e.target.closest("[data-faz]"); if (b) { e.preventDefault(); this.fazer(b.dataset.faz, b.dataset.id); } });
    el.addEventListener("input", (e) => { if (e.target.name === "busca") { this.busca = e.target.value; buscar(); } }); el.addEventListener("change", (e) => { if (e.target.name === "como") { this.como = e.target.value || null; this.render(); } });
    el.addEventListener("dragover", (e) => { if (game.user.isGM) e.preventDefault(); });
    el.addEventListener("drop", async (e) => { if (!game.user.isGM || e.target.closest("textarea")) return; e.preventDefault(); const d = TE().getDragEventData(e), doc = d?.uuid ? await fromUuid(d.uuid) : null; if (doc) await receber([doc]); });
  }
  async fazer(f, id) {
    const a = achados().find(x => x.id === this.aberto);
    if (f === "estante") { this.estante = id; this.busca = ""; return this.render(); } if (f === "ler") { this.aberto = id; this.anotando = false; marcarLido(id); return this.render(); }
    if (f === "lugares") return abrirCidades(id); if (f === "pessoas") return abrirCartao(id); if (f === "missoes") return abrirMissoes(id); if (f === "anotacoes") return abrirAnotacoes(); if (f === "ampliar" && a) return abrirImagem(a.img, { titulo: a.titulo }); if (f === "anotar") { this.anotando = true; return this.render(); }
    if (f === "origem") { const d = await fromUuid(id); return d ? (d.documentName === "JournalEntryPage" ? d.parent.sheet.render(true, { pageId: d.id }) : d.sheet.render(true)) : ui.notifications.warn("O original foi apagado."); }
    if (this.ocupado) return; this.ocupado = true;
    try {
      if (f === "guardarNota") { await anotar(this.aberto, this.element.querySelector("[name=nota]").value.trim()); this.anotando = false; }
      else if (!game.user.isGM) return; else if (f === "novo") await this.editar(); else if (!a) return; else if (f === "editar") await this.editar(a);
      else if (f === "ver") { const js = jogadores().map(u => u.id); let ver; if (id === "todos") ver = { todos: !a.ver.todos, usuarios: [] }; else { const s = new Set(a.ver.todos ? js : a.ver.usuarios); s.has(id) ? s.delete(id) : s.add(id); ver = { todos: false, usuarios: [...s] }; } await entregar(a.id, ver); }
      else if (f === "apagar" && await DialogV2.confirm({ window: { title: "Apagar do caderno" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Apagar <b>${h(a.titulo)}</b> do caderno?${a.origem ? " O original continua onde está." : " Não dá para desfazer."}</p>` })) { await apagar(a.id); this.aberto = null; }
    } catch (e) { console.error("rotr | caderno", e); ui.notifications.error(e.message); } finally { this.ocupado = false; if (this.rendered) this.render(); }
  }
  async editar(a = null) {
    const v = a ?? { titulo: "", tipo: this.estante in TIPOS ? this.estante : "carta", img: "", html: "" };
    const r = await DialogV2.wait({ window: { title: a ? "Mudar" : "Novo no caderno", icon: "fa-solid fa-book-bookmark" }, classes: ["rotr-dlg", "rotr-caderno-dlg"], position: { width: 620 }, rejectClose: false,
      content: `<div class="form-group"><label>Título</label><input type="text" name="titulo" value="${h(v.titulo)}" autofocus></div><div class="form-group"><label>O que é</label><select name="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${v.tipo === k ? "selected" : ""}>${t.um}</option>`).join("")}</select></div><div class="form-group"><label>Imagem</label><div class="form-fields"><file-picker name="img" type="image" value="${h(v.img)}"></file-picker></div></div><label>Texto</label><prose-mirror name="html" value="${h(v.html)}" compact style="height:260px">${v.html}</prose-mirror>`,
      buttons: [{ action: "ok", label: "Guardar", icon: "fa-solid fa-check", default: true, callback: (e, b) => { const f = b.form; return { titulo: f.elements.titulo.value.trim(), tipo: f.elements.tipo.value, img: f.querySelector("[name=img]").value ?? "", html: f.querySelector("[name=html]").value ?? "" }; } }, { action: "x", label: "Cancelar", callback: () => null }] });
    if (!r || typeof r !== "object") return; if (!r.titulo) return ui.notifications.warn("Dê um título."); if (a) await mudar(a.id, r); else { const p = await criar(r); this.aberto = p?.id ?? null; this.estante = "todos"; }
  }
  _onClose(o) { super._onClose(o); janela = null; }
}
let janela = null;
/** Põe documentos no caderno (cópia sem segredos), ainda sem ninguém ler. */
export async function receber(docs) {
  let ultimo = null, n = 0; for (const d of docs) { const x = doDocumento(d); if (!x) { ui.notifications.warn(`"${d.name}" não entra no caderno. Servem diários, páginas e itens.`); continue; } ultimo = await criar(x); n++; }
  if (!n) return; ui.notifications.info(`${n > 1 ? `${n} entradas` : `"${docs[0].name}"`} no caderno. Confira o texto e escolha quem lê.`); abrirCaderno(ultimo.id);
}
export function abrirCaderno(id = null) { if (janela?.rendered && !id) { janela.close(); return null; } janela ??= new Caderno(); if (id) { janela.aberto = id; janela.busca = ""; janela.estante = "todos"; marcarLido(id); } janela.render({ force: true }); return janela; }
export const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && !janela.ocupado && document.activeElement?.tagName !== "TEXTAREA") janela.render(); }, 120);
