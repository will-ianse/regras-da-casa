// =============================================================================
// Cópia completa: fichas, itens, diários, cenas, tabelas, macros, cartas, músicas, pastas e
// os compêndios deste mundo num arquivo só. Na volta, o Mestre escolhe um por um.
// Imagens e sons não entram (são arquivos à parte), nem o chat e os usuários.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { FORMATO_MUNDO, VERSAO_MUNDO, TIPOS, comparar, pastasEmOrdem, partesDentro, tamanho } from "./mundo-regras.js";
const { DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), dois = (n) => String(n).padStart(2, "0");
const colecao = (t) => game.collections.get(t), doMundo = () => game.packs.filter(p => p.metadata.packageType === "world");

export async function juntarMundo({ compendios = true } = {}) {
  const docs = Object.fromEntries(Object.keys(TIPOS).map(t => [t, (colecao(t)?.contents ?? []).map(d => d.toObject())])), l = [];
  if (compendios) for (const p of doMundo()) l.push({ id: p.collection, titulo: p.title, tipo: p.metadata.type, pastas: p.folders.map(f => f.toObject()), docs: (await p.getDocuments()).map(d => d.toObject()) });
  return { formato: FORMATO_MUNDO, versao: VERSAO_MUNDO, quando: Date.now(), mundo: { id: game.world.id, titulo: game.world.title }, sistema: { id: game.system.id, versao: game.system.version }, foundry: game.version, docs, compendios: l };
}
export async function salvarMundo(extra = "", op = {}) {
  if (!game.user.isGM) return; ui.notifications.info("Juntando tudo. Num mundo grande, leva alguns segundos."); const t = JSON.stringify(await juntarMundo(op)), d = new Date();
  const nome = `mundo-completo_${game.world.id}_${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}_${dois(d.getHours())}h${dois(d.getMinutes())}${extra}.json`; foundry.utils.saveDataToFile(t, "application/json", nome); ui.notifications.info(`Cópia completa baixada: ${nome} (${tamanho(new Blob([t]).size)}).`); return nome;
}

/** Um documento que ainda existe volta a ser como na cópia, com o que tem dentro. Mesmo id: ligações e tokens continuam valendo. */
async function voltarDoc(doc, src) {
  const dentro = Object.entries(doc.constructor.metadata.embedded ?? {}), so = { ...src }; for (const [, campo] of dentro) delete so[campo]; delete so._stats; const op = { diff: false, recursive: false, render: false };
  await doc.update(so, op);
  for (const [tipo, campo] of dentro) {
    if (!Array.isArray(src[campo])) continue; const m = partesDentro(doc._source[campo] ?? [], src[campo]);
    if (m.tirar.length) await doc.deleteEmbeddedDocuments(tipo, m.tirar, { render: false }); if (m.mudar.length) await doc.updateEmbeddedDocuments(tipo, m.mudar.map(({ _stats, ...x }) => x), op); if (m.criar.length) await doc.createEmbeddedDocuments(tipo, m.criar, { keepId: true, keepEmbeddedIds: true, render: false });
  }
}
/** escolhidos: [{ tipo, id, pack }]. */
export async function trazerMundo(j, escolhidos) {
  const r = { voltaram: 0, erros: [] }, quer = new Set(escolhidos.map(x => `${x.pack ?? ""}|${x.tipo}|${x.id}`)), grupos = [...Object.keys(TIPOS).map(t => [t, j.docs[t] ?? [], null]), ...(j.compendios ?? []).flatMap(p => [["Folder", p.pastas ?? [], p.id], [p.tipo, p.docs ?? [], p.id]])];
  for (const [tipo, lista, pack] of grupos) {
    const l = lista.filter(d => quer.has(`${pack ?? ""}|${tipo}|${d._id}`)); if (!l.length) continue; const p = pack && game.packs.get(pack); if (pack && !p) { r.erros.push(...l.map(d => `${d.name} (o compêndio não existe mais)`)); continue; }
    const travado = p?.locked; if (travado) await p.configure({ locked: false });
    try {
      for (const src of tipo === "Folder" ? pastasEmOrdem(l) : l) try {
        const agora = p ? tipo === "Folder" ? p.folders.get(src._id) : p.index.has(src._id) ? await p.getDocument(src._id) : null : colecao(tipo).get(src._id);
        if (agora) await voltarDoc(agora, src); else { const pastas = p ? p.folders : game.folders; await getDocumentClass(tipo).create({ ...src, folder: pastas.has(src.folder) ? src.folder : null }, { keepId: true, keepEmbeddedIds: true, renderSheet: false, ...(pack ? { pack } : {}) }); }
        r.voltaram++;
      } catch (e) { console.error(`rotr | cópia completa: ${src.name}`, e); r.erros.push(src.name); }
    } finally { if (travado) await p.configure({ locked: true }); }
  }
  return r;
}
/** A lista do que está diferente, com busca. */
export async function escolherMundo(j) {
  const outro = j.mundo?.id !== game.world.id, idx = new Map(); for (const p of j.compendios ?? []) { const x = game.packs.get(p.id); if (x) for (const d of await x.getDocuments()) idx.set(`${p.id}|${d.id}`, d); }
  const l = comparar(j, (tipo, id, pack) => (pack ? tipo === "Folder" ? game.packs.get(pack)?.folders.get(id) : idx.get(`${pack}|${id}`) : colecao(tipo).get(id))?.toObject() ?? null); const quando = new Date(j.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  if (!l.length) return ui.notifications.info(`Nada a trazer: tudo o que está na cópia de ${quando} continua igual neste mundo.`);
  const titulo = (x) => x.pack ? `Compêndio: ${j.compendios.find(p => p.id === x.pack)?.titulo ?? x.pack}` : TIPOS[x.tipo], g = Object.groupBy(l.map((x, i) => ({ ...x, i })), titulo), marcados = l.filter(x => x.estado === "apagado").length;
  const q = await DialogV2.wait({ window: { title: "Trazer da cópia completa", icon: "fa-solid fa-clock-rotate-left", resizable: true }, classes: ["rotr-dlg", "rotr-copia", "rotr-mundo"], position: { width: 620 }, rejectClose: false,
    content: `<p>Cópia de <b>${h(quando)}</b>, do mundo <b>${h(j.mundo?.titulo)}</b>. Está diferente de agora: <b>${marcados}</b> ${marcados === 1 ? "apagado" : "apagados"} e <b>${l.length - marcados}</b> ${l.length - marcados === 1 ? "mudado" : "mudados"}.</p>${outro ? `<p class="rotr-aviso"><i class="fa-solid fa-triangle-exclamation"></i> Este não é o mundo aberto agora (<b>${h(game.world.title)}</b>). O que você marcar entra aqui.</p>` : ""}
      <div class="rm2-topo"><input type="search" name="busca" placeholder="Procurar pelo nome…" autocomplete="off"><button type="button" data-todos="apagado">Marcar apagados</button><button type="button" data-todos="">Desmarcar tudo</button></div>
      <div class="rm2-lista">${Object.entries(g).map(([t, x]) => `<details ${x.length < 25 ? "open" : ""}><summary>${h(t)} (${x.length})</summary>${x.map(y => `<label data-nome="${h(y.nome.toLowerCase())}" data-estado="${y.estado}"><input type="checkbox" name="m" value="${y.i}"><span>${h(y.nome || "(sem nome)")}</span><em>${y.estado === "apagado" ? "foi apagado" : "mudou"}</em></label>`).join("")}</details>`).join("")}</div><p class="hint">O que mudou volta a ser como estava na cópia, e o que foi feito depois nele se perde. Antes de mexer, eu baixo uma cópia completa de como está agora.</p>`,
    render: (ev, d) => { const el = d.element ?? ev.target.element, linhas = [...el.querySelectorAll(".rm2-lista label")], limpo = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      el.querySelector("[name=busca]").addEventListener("input", (e) => { const t = limpo(e.target.value.trim()); for (const x of linhas) x.hidden = !!t && !limpo(x.dataset.nome).includes(t); for (const x of el.querySelectorAll(".rm2-lista details")) { x.hidden = !x.querySelector("label:not([hidden])"); if (t) x.open = true; } });
      el.querySelector("[name=busca]").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      for (const b of el.querySelectorAll("[data-todos]")) b.addEventListener("click", () => { for (const x of linhas) x.querySelector("input").checked = !!b.dataset.todos && (x.querySelector("input").checked || x.dataset.estado === b.dataset.todos); }); },
    buttons: [{ action: "ok", label: "Trazer os marcados", icon: "fa-solid fa-check", callback: (e, b) => [...b.form.querySelectorAll("[name=m]:checked")].map(x => l[Number(x.value)]) }, { action: "x", label: "Cancelar", default: true, callback: () => null }] });
  if (!Array.isArray(q)) return; if (!q.length) return ui.notifications.warn("Nada foi marcado.");
  await salvarMundo("_antes-de-trazer"); ui.notifications.info("Trazendo. Não feche a página."); const r = await trazerMundo(j, q);
  const rec = await DialogV2.confirm({ window: { title: r.erros.length ? "Trazida em parte" : "Pronto" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>${r.voltaram} de ${q.length} voltaram.</p>${r.erros.length ? `<p><b>Não deu certo:</b> ${h(r.erros.slice(0, 12).join(", "))}.</p>` : ""}<p>Recarregar a página de todos, para tudo aparecer certo?</p>`, yes: { label: "Recarregar todos" }, no: { label: "Depois" } });
  if (rec) game.modules.get(MODULO).api.recarregarTodos(); return r;
}
