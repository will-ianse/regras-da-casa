// =============================================================================
// Diário com abas — que tipo é cada diário, e a janela "Organizar os diários".
// O tipo fica na flag `tipo` do diário ou da pasta (a pasta vale para tudo dentro).
// =============================================================================
import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todosTipos, palpite, tipoQueVale } from "./tipos.js";
import { formatar, norma } from "../../../rotr-sistemas-casa/scripts/viagem/lugares.js";
import { arrumarPorTipo } from "./abas.js";
import { modeloDoNome } from "../lojas/modelos-regras.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));

/** Preparo feito para uma campanha (tipos dos diários e lojas da cidade). Só sugere: nada muda sem o Mestre gravar. */
let preparo = null;
export async function carregarPreparo(id = game.world.id) { if (preparo) return preparo; if (!game.user.isGM || !campanha.preparos.includes(id)) return null; return preparo ??= await fetch(`${campanha.pasta}/preparo-${id}.json?v=${Date.now()}`).then(r => r.ok ? r.json() : null).catch(() => null); }
export const preparoDaMesa = () => preparo;
export const extras = () => { let l = []; try { l = game.settings.get(MODULO, "diarioTipos") ?? []; } catch { /* cedo demais */ } return [...l, ...(preparo?.novosTipos ?? []).filter(t => !l.some(x => x.id === t.id))]; };
export const tipos = () => todosTipos(extras());
const acima = (doc) => { const o = []; for (let f = doc?.folder; f; f = f.folder) o.push(f); return o; };
export function idDoTipo(doc) { return doc ? tipoQueVale(doc.getFlag?.(MODULO, "tipo"), acima(doc).map(f => f.getFlag?.(MODULO, "tipo"))) : null; }
export function tipoDoDiario(doc) { const id = idDoTipo(doc); return id ? tipos().find(t => t.id === id) ?? null : null; }
/** Grupo de abas onde o diário abre, ou null (abre no grupo em que você está). */
export function grupoDe(doc) { try { if (!game.settings.get(MODULO, "diarioPorTipo")) return null; } catch { return null; } const t = tipoDoDiario(doc); return t ? { id: `t-${t.id}`, nome: t.nome } : null; }

/** Rearruma as abas já abertas depois de uma mudança de tipo. */
async function arrumarAbas() { const { obterJanela } = await import("./janela.js"), j = obterJanela(); return j.rendered ? j.mudar(s => arrumarPorTipo(s, u => grupoDe(fromUuidSync(u)))) : null; }

export async function perguntarTipo(doc) {
  if (!doc || !game.user.isGM) return; const atual = doc.getFlag(MODULO, "tipo") ?? "", daPasta = tipoQueVale(null, acima(doc).map(f => f.getFlag(MODULO, "tipo"))), p = atual ? null : palpiteDe(doc), l = tipos();
  const r = await DialogV2.prompt({ window: { title: `Tipo: ${doc.name}` }, rejectClose: false, content: `<div class="form-group"><label>Abre na aba</label><select name="t" autofocus><option value="">${daPasta ? `Como a pasta (${esc(l.find(t => t.id === daPasta)?.nome)})` : "Nenhuma (abre onde eu estiver)"}</option>${l.map(t => `<option value="${t.id}" ${t.id === (atual || p?.tipo) ? "selected" : ""}>${esc(t.nome)}</option>`).join("")}</select></div>${p ? `<p class="hint">Palpite pelo ${p.por}.</p>` : ""}`, ok: { label: "Guardar", callback: (e, b) => ({ t: b.form.elements.t.value }) } });
  if (!r) return; if (r.t) await doc.setFlag(MODULO, "tipo", r.t); else await doc.unsetFlag(MODULO, "tipo"); return arrumarAbas();
}

/** O que outras partes do módulo sabem sobre o diário. */
let dicas = null;
function montarDicas() {
  const m = new Map(), le = (k) => { try { return game.settings.get(MODULO, k); } catch { return null; } }, raiz = (u) => String(u ?? "").split(".").slice(0, 2).join("."), por = (u, t) => { const r = raiz(u); if (r.startsWith("JournalEntry.") && !m.has(r)) m.set(r, t); };
  for (const n of Object.values(le("conhecidos")?.npcs ?? {})) por(n.loja?.paginaUuid, "lojas");
  for (const c of le("cidades")?.cadernos ?? []) for (const l of c.locais ?? []) por(l.diarioUuid, (l.auto?.lojas?.length || l.lojasMais?.length || ["loja", "taverna"].includes(l.tipo)) ? "lojas" : "locais");
  for (const s of game.scenes) por(s.getFlag(MODULO, "viagem")?.diario, "mapas"); return m;
}
export function palpiteDe(doc) {
  if (preparo?.tipos?.[doc.id]) return { tipo: preparo.tipos[doc.id], por: "preparado" };
  const texto = doc.pages.find(p => p.type === "text")?.text?.content ?? ""; let dica = (dicas ?? montarDicas()).get(doc.uuid) ?? null;
  if (!dica && doc.pages.some(p => /@Loja\[/.test(p.text?.content ?? ""))) dica = "lojas"; if (!dica && doc.getFlag(MODULO, "missao")) dica = "missoes";
  if (!dica && doc.pages.size && doc.pages.every(p => p.type === "image") && /mapa|map/i.test(doc.name)) dica = "mapas"; if (doc.getFlag(MODULO, "registro") || doc.getFlag(MODULO, "missoes")) dica = "outros";
  if (doc.getFlag(MODULO, "loja")) dica = "lojas"; else if (!dica && /^\s*\d/.test(doc.name) && !["templo", "taverna", null].includes(modeloDoNome(doc.name))) dica = "lojas"; // lugar numerado com cara de loja
  return palpite({ nome: doc.name, pastas: acima(doc).map(f => f.name), texto, dica });
}

class Organizador extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-organizar", classes: ["rotr-organizar"], window: { title: "Organizar os diários", icon: "fa-solid fa-tags", resizable: true }, position: { width: 760, height: 720 },
    actions: { palpites() { this.usarPalpites(); }, gravar() { return this.gravar(); }, abrir(ev, el) { game.journal.get(el.dataset.id)?.sheet.render(true); }, novo() { return this.novoTipo(); }, trazer() { return janelaTrazer().then(() => this.render()); } } };
  /** Escolhas ainda não gravadas: id → tipo ("" = tirar). */
  novos = new Map(); so = false; busca = "";
  linhas() {
    dicas = montarDicas(); const caminho = (d) => acima(d).map(f => f.name).reverse().join(" › ");
    const l = game.journal.contents.map(d => { const proprio = d.getFlag(MODULO, "tipo") ?? "", herda = proprio ? null : tipoQueVale(null, acima(d).map(f => this.novos.get(f.id) ?? f.getFlag(MODULO, "tipo"))); return { d, id: d.id, nome: d.name, pasta: caminho(d), folder: d.folder, proprio, herda, p: palpiteDe(d) }; }); dicas = null;
    return l.sort((a, b) => a.pasta.localeCompare(b.pasta) || (a.d.sort - b.d.sort) || a.nome.localeCompare(b.nome));
  }
  async _renderHTML() {
    const l = this.linhas(), ts = tipos(), nomeT = (id) => ts.find(t => t.id === id)?.nome ?? "", op = (v, vazio) => `<option value="">${esc(vazio)}</option>${ts.map(t => `<option value="${t.id}" ${t.id === v ? "selected" : ""}>${esc(t.nome)}</option>`).join("")}`;
    const grupos = Map.groupBy(l, x => x.folder?.id ?? ""), sem = l.filter(x => !(this.novos.get(x.id) ?? (x.proprio || x.herda))).length;
    const conta = ts.map(t => [t, l.filter(x => (this.novos.get(x.id) || x.proprio || x.herda) === t.id).length]).filter(([, n]) => n);
    return `<header><p>Cada diário abre no grupo de abas do seu tipo. Escolha por diário ou dê um tipo à pasta inteira. Nada muda até você gravar.</p>
      <div class="ro-barra"><input type="search" name="busca" placeholder="Procurar" value="${esc(this.busca)}"><label><input type="checkbox" name="so" ${this.so ? "checked" : ""}> só os sem tipo</label><button type="button" data-action="palpites"><i class="fa-solid fa-wand-magic-sparkles"></i> Usar os palpites</button><button type="button" data-action="novo"><i class="fa-solid fa-plus"></i> Tipo novo</button><button type="button" data-action="trazer" data-tooltip="Criar diários a partir de um texto feito por uma IA (JSON)"><i class="fa-solid fa-file-import"></i> Trazer</button></div>
      <p class="ro-conta">${conta.map(([t, n]) => `<span><i class="fa-solid ${t.icone}"></i> ${esc(t.nome)} ${n}</span>`).join("")}<span class="ro-falta">${sem ? `${sem} sem tipo` : "todos com tipo"}</span></p></header>
      <div class="ro-lista">${[...grupos].map(([fid, xs]) => { const f = xs[0].folder, v = f ? this.novos.get(f.id) ?? f.getFlag(MODULO, "tipo") ?? "" : ""; return `<section><h4><i class="fa-solid fa-folder"></i> <span>${esc(xs[0].pasta || "Fora de pastas")}</span>${f ? `<select data-pasta="${f.id}" data-tooltip="Vale para tudo dentro desta pasta que não tiver tipo próprio">${op(v, "Pasta sem tipo")}</select>` : ""}</h4>
        ${xs.map(x => { const novo = this.novos.has(x.id), val = novo ? this.novos.get(x.id) : x.proprio; return `<div class="ro-item ${novo ? "novo" : ""}" data-busca="${esc((x.nome + " " + x.pasta).toLowerCase())}" data-sem="${val || x.herda ? 0 : 1}"><a data-action="abrir" data-id="${x.id}">${esc(x.nome)}</a><small>${!val && !x.herda && x.p ? `palpite: ${esc(nomeT(x.p.tipo))} (${x.p.por})` : ""}</small><select data-diario="${x.id}">${op(val, x.herda ? `Como a pasta (${nomeT(x.herda)})` : "Sem tipo")}</select></div>`; }).join("")}</section>`; }).join("") || "<p>Este mundo ainda não tem diários.</p>"}</div>
      <footer><button type="button" data-action="gravar" class="ro-forte" ${this.novos.size ? "" : "disabled"}><i class="fa-solid fa-check"></i> Gravar ${this.novos.size ? `${this.novos.size} mudança${this.novos.size > 1 ? "s" : ""}` : ""}</button></footer>`;
  }
  _replaceHTML(r, c) { const topo = c.querySelector(".ro-lista")?.scrollTop ?? 0; c.innerHTML = r; const n = c.querySelector(".ro-lista"); if (n) n.scrollTop = topo; }
  _onRender() {
    const el = this.element, filtrar = () => { const q = this.busca.trim().toLowerCase(); for (const i of el.querySelectorAll(".ro-item")) i.hidden = !!q && !i.dataset.busca.includes(q) || this.so && i.dataset.sem !== "1"; for (const s of el.querySelectorAll("section")) s.hidden = !s.querySelector(".ro-item:not([hidden])"); };
    el.querySelector("[name=busca]").addEventListener("input", (e) => { this.busca = e.target.value; filtrar(); }); el.querySelector("[name=so]").addEventListener("change", (e) => { this.so = e.target.checked; filtrar(); }); filtrar();
    for (const s of el.querySelectorAll("[data-diario], [data-pasta]")) s.addEventListener("change", () => { const id = s.dataset.diario ?? s.dataset.pasta, d = s.dataset.diario ? game.journal.get(id) : game.folders.get(id); if ((d.getFlag(MODULO, "tipo") ?? "") === s.value) this.novos.delete(id); else this.novos.set(id, s.value); this.render(); });
  }
  usarPalpites() {
    let n = 0; for (const [id, t] of Object.entries(preparo?.pastas ?? {})) { const f = game.folders.get(id); if (f && !f.getFlag(MODULO, "tipo") && !this.novos.has(id)) { this.novos.set(id, t); n++; } }
    if (preparo) for (const x of this.linhas()) { const t = preparo.tipos[x.id]; if (t && !x.proprio && !this.novos.has(x.id) && t !== x.herda) { this.novos.set(x.id, t); n++; } }
    for (const x of this.linhas()) if (!x.proprio && !x.herda && !this.novos.has(x.id) && x.p) { this.novos.set(x.id, x.p.tipo); n++; } ui.notifications.info(n ? `${n} palpites postos. Confira e grave.` : "Não há palpite novo para pôr."); this.render(); }
  async novoTipo() { const n = await DialogV2.prompt({ window: { title: "Tipo novo" }, rejectClose: false, content: `<input name="n" placeholder="Ex.: Profecias" autofocus>`, ok: { label: "Criar", callback: (e, b) => b.form.elements.n.value.trim() } }); if (!n) return; const id = n.slugify({ strict: true }); if (!id || tipos().some(t => t.id === id)) return ui.notifications.warn("Já existe um tipo com esse nome."); await game.settings.set(MODULO, "diarioTipos", [...extras(), { id, nome: n, icone: "fa-bookmark" }]); this.render(); }
  async gravar() {
    if (preparo?.novosTipos?.length) await game.settings.set(MODULO, "diarioTipos", extras());
    const dj = [], df = []; for (const [id, t] of this.novos) (game.journal.has(id) ? dj : df).push({ _id: id, [`flags.${MODULO}.tipo`]: t || null });
    if (dj.length) await JournalEntry.implementation.updateDocuments(dj); if (df.length) await Folder.implementation.updateDocuments(df);
    this.novos.clear(); ui.notifications.info(`${dj.length + df.length} mudanças gravadas.`); await arrumarAbas(); this.render();
  }
}
// ---- trazer diários prontos -----------------------------------------------------------------
/**
 * j: { pasta, diarios: [{ nome, tipo, paginas: [{ nome, texto, mestre }] }] }. Texto simples: "## " subtítulo, "- " lista, **negrito**, [[Nome]] vira link.
 * Diário com o mesmo nome na mesma pasta ganha só as páginas que faltam. Nada é apagado nem trocado.
 */
export async function importarDiarios(j) {
  const l = Array.isArray(j) ? j : j?.diarios; if (!Array.isArray(l) || !l.length) throw new Error("não achei a lista \"diarios\"."); const ts = tipos(), avisos = [];
  const nomePasta = String(j.pasta ?? "").trim(), pasta = nomePasta ? game.folders.find(f => f.type === "JournalEntry" && f.name === nomePasta) ?? await Folder.implementation.create({ name: nomePasta, type: "JournalEntry" }) : null, ids = new Map(game.journal.map(d => [norma(d.name), d.uuid])), novos = [], mais = [];
  for (const d of l) { if (!d?.nome || !Array.isArray(d.paginas) || !d.paginas.length) { avisos.push(`"${d?.nome ?? "sem nome"}": falta o nome ou as páginas.`); continue; } if (d.tipo && !ts.some(t => t.id === d.tipo)) avisos.push(`"${d.nome}": tipo "${d.tipo}" não existe; ficou sem tipo.`);
    const ja = game.journal.find(x => x.name === d.nome && (x.folder?.id ?? null) === (pasta?.id ?? null)), id = ja?.id ?? foundry.utils.randomID(); ids.set(norma(d.nome), `JournalEntry.${id}`); (ja ? mais : novos).push({ d, id, ja }); }
  const link = (n) => ids.get(norma(n)) ?? null, pag = (p, i) => ({ name: p.nome || `Página ${i + 1}`, type: "text", sort: (i + 1) * 100000, text: { content: formatar(p.texto, link) + (p.mestre ? `<section class="secret" id="secret-${foundry.utils.randomID(8)}">${formatar(p.mestre, link)}</section>` : "") } });
  if (novos.length) await JournalEntry.implementation.createDocuments(novos.map(({ d, id }) => ({ _id: id, name: d.nome, folder: pasta?.id ?? null, pages: d.paginas.map(pag), ...(ts.some(t => t.id === d.tipo) ? { flags: { [MODULO]: { tipo: d.tipo } } } : {}) })), { keepId: true });
  let paginas = 0; for (const { d, ja } of mais) { const f = d.paginas.filter(p => !ja.pages.some(x => x.name === p.nome)); if (f.length) { await ja.createEmbeddedDocuments("JournalEntryPage", f.map((p, i) => pag(p, i + ja.pages.size))); paginas += f.length; } }
  return { novos: novos.length, paginas, avisos };
}
async function janelaTrazer() {
  const t = await DialogV2.prompt({ window: { title: "Trazer diários", icon: "fa-solid fa-file-import" }, position: { width: 520 }, rejectClose: false, content: `<p>Cole o texto (JSON) feito pela IA. Os diários nascem visíveis só para o Mestre.</p><p><a class="rotr-guia-link" data-guia-ia="diarios"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p><textarea name="t" rows="10" placeholder='{ "pasta": "Sessões", "diarios": [ … ] }'></textarea>`, ok: { label: "Criar", callback: (e, b) => b.form.elements.t.value.trim() } }); if (!t) return;
  try { const r = await importarDiarios(JSON.parse(t.replace(/^\s*```(?:json)?|```\s*$/g, ""))); ui.notifications.info(`${r.novos} diários criados${r.paginas ? `, ${r.paginas} páginas acrescentadas` : ""}.`); for (const a of r.avisos.slice(0, 5)) ui.notifications.warn(a); } catch (e) { ui.notifications.error(`Não deu para trazer: ${e instanceof SyntaxError ? "o texto não é um JSON válido." : e.message}`); }
}
let janela = null;
export function abrirOrganizador() { if (!game.user.isGM) return; janela ??= new Organizador(); janela.render({ force: true }); return janela; }
