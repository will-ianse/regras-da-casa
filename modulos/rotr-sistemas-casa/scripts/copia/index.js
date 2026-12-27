// =============================================================================
// Cópia de segurança dos dados dos módulos da casa: baixa um arquivo e traz de volta,
// por partes. Não substitui a cópia do mundo que o próprio Foundry faz (Setup).
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { FORMATO, VERSAO, LEMBRAR, entra, hora, conferir, juntarNotas, achar, nossas, contar } from "./regras.js";
import { FORMATO_MUNDO, conferirMundo } from "./mundo-regras.js";
import { juntarMundo, salvarMundo, trazerMundo, escolherMundo } from "./mundo.js";
const { DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k), troca = (v) => foundry.data.operators.ForcedReplacement.create(foundry.utils.deepClone(v));
/** A família: a Base, quem precisa dela e quem conversa com ela (os Reinos). */
const familia = () => [MODULO, ...game.modules.filter(m => m.active && m.id !== MODULO && [...(m.relationships?.requires ?? [])].some(r => r.id === MODULO) || m.active && m.id !== MODULO && m.flags?.[MODULO]).map(m => m.id)];
const DIARIO_FORA = ["registro", "novidades"], CENA = ["viagem", "rota"];
/** Tudo o que os módulos guardam neste mundo. */
export function juntar() {
  const ids = familia(), ajustes = {}, flag = (d) => nossas(d._source.flags, ids);
  for (const s of game.settings.settings.values()) { const k = `${s.namespace}.${s.key}`; if (ids.includes(s.namespace) && entra(s) && game.settings.storage.get("world").some(d => d.key === k)) ajustes[k] = game.settings.get(s.namespace, s.key); }
  const cenas = game.scenes.map(s => ({ id: s.id, nome: s.name, flags: Object.fromEntries(CENA.filter(k => s._source.flags?.[MODULO]?.[k]).map(k => [k, s._source.flags[MODULO][k]])) })).filter(x => Object.keys(x.flags).length);
  const atores = game.actors.map(a => ({ id: a.id, nome: a.name, flags: flag(a), itens: Object.fromEntries(a.items.map(i => [i.id, flag(i)]).filter(([, f]) => f)) })).filter(x => x.flags || Object.keys(x.itens).length);
  const diarios = game.journal.filter(j => { const f = flag(j); return (f || j.pages.some(p => flag(p))) && !DIARIO_FORA.some(k => f?.[MODULO]?.[k]); }).map(j => j.toObject());
  const lido = JSON.parse(JSON.stringify({ formato: FORMATO, versao: VERSAO, quando: Date.now(), mundo: { id: game.world.id, titulo: game.world.title }, modulos: Object.fromEntries(ids.map(i => [i, game.modules.get(i)?.version ?? ""])), ajustes, usuarios: game.users.map(u => ({ id: u.id, nome: u.name, flags: flag(u) ?? {} })), cenas, atores, diarios, itens: game.items.filter(i => flag(i)).map(i => i.toObject()) }));
  return lido;
}
const dois = (n) => String(n).padStart(2, "0"), dataCurta = (t) => new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export async function salvar(extra = "") {
  if (!game.user.isGM) return; const j = juntar(), d = new Date(), nome = `regras-da-casa_${game.world.id}_${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}_${dois(d.getHours())}h${dois(d.getMinutes())}${extra}.json`;
  foundry.utils.saveDataToFile(JSON.stringify(j), "application/json", nome); await game.settings.set(MODULO, "copiaQuando", Date.now()); ui.notifications.info(`Cópia baixada: ${nome}`); return j;
}

// ---- trazer de volta ----------------------------------------------------------------------------
const PARTES = {
  notas: ["Anotações do grupo", "Junta com as de agora. Não apaga nenhuma; na mesma anotação, fica a mais nova."],
  mapas: ["Mapas de viagem", "Pinos, estradas, terrenos e rota voltam a ser os da cópia."],
  diarios: ["Diários dos módulos", "Missões, caderno, encontros, calendário do Mestre e descrições. As páginas da cópia voltam; as criadas depois ficam."],
  itens: ["Itens especiais da aba Itens", "Livros e cartas. Os que foram apagados voltam; os outros voltam a ser como na cópia."],
  atores: ["Marcas nas fichas", "Contagem de perícias, conquistas, materiais. A ficha em si (nível, PV, itens) não muda."],
  ajustes: ["Ajustes e dados gerais", "Cidades, lojas, pessoas, bestiário, eventos e clima, e o que está ligado ou desligado."]
};
export async function trazer(j, quais) {
  const r = [], erros = [], tenta = async (oque, fn) => { try { return await fn(); } catch (e) { console.error(`rotr | cópia: ${oque}`, e); erros.push(oque); return 0; } }, faltou = { n: 0 };
  if (quais.includes("notas")) { let n = 0; for (const x of j.usuarios) { const f = x.flags?.[MODULO]; if (!f?.anotacoes && !f?.cadernoNotas) continue; const u = achar(game.users.contents, x); if (!u) { faltou.n++; continue; } await tenta(`anotações de ${x.nome}`, async () => { let agora = {}, antes = {}; try { agora = JSON.parse(u.getFlag(MODULO, "anotacoes") ?? "{}"); antes = JSON.parse(f.anotacoes ?? "{}"); } catch { /* vazia */ } const m = juntarNotas(agora, antes), c = { ...(f.cadernoNotas ?? {}), ...Object.fromEntries(Object.entries(u.getFlag(MODULO, "cadernoNotas") ?? {}).filter(([, t]) => t)) }; await u.update({ flags: { [MODULO]: { ...(m.novas ? { anotacoes: JSON.stringify(m.notas) } : {}), ...(Object.keys(c).length ? { cadernoNotas: c } : {}) } } }); n += m.novas; }); } r.push(`${n} anotações`); }
  if (quais.includes("mapas")) { let n = 0; for (const x of j.cenas) { const s = achar(game.scenes.contents, x); if (!s) { faltou.n++; continue; } await tenta(`mapa ${x.nome}`, async () => { await s.update({ flags: { [MODULO]: Object.fromEntries(Object.entries(x.flags).filter(([k]) => CENA.includes(k)).map(([k, v]) => [k, troca(v)])) } }); n++; }); } r.push(`${n} mapas`); }
  if (quais.includes("diarios")) { let n = 0; for (const x of j.diarios) await tenta(`diário ${x.name}`, async () => {
    const e = game.journal.get(x._id); if (!e) { await JournalEntry.implementation.create({ ...x, folder: game.folders.has(x.folder) ? x.folder : null }, { keepId: true, keepEmbeddedIds: true, renderSheet: false }); n++; return; }
    await e.update({ flags: Object.fromEntries(Object.entries(x.flags ?? {}).filter(([k]) => familia().includes(k)).map(([k, v]) => [k, troca(v)])) }); const muda = x.pages.filter(p => e.pages.has(p._id)), nova = x.pages.filter(p => !e.pages.has(p._id));
    if (muda.length) await e.updateEmbeddedDocuments("JournalEntryPage", muda.map(({ type, ...p }) => p)); if (nova.length) await e.createEmbeddedDocuments("JournalEntryPage", nova, { keepId: true }); n++; }); r.push(`${n} diários`); }
  if (quais.includes("itens")) { let n = 0; for (const x of j.itens) await tenta(`item ${x.name}`, async () => { const i = game.items.get(x._id); if (i) await i.update({ name: x.name, img: x.img, system: x.system, flags: Object.fromEntries(Object.entries(x.flags ?? {}).filter(([k]) => familia().includes(k)).map(([k, v]) => [k, troca(v)])) }); else await Item.implementation.create({ ...x, folder: game.folders.has(x.folder) ? x.folder : null }, { keepId: true, renderSheet: false }); n++; }); r.push(`${n} itens`); }
  if (quais.includes("atores")) { let n = 0; const marcas = (f) => Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k, troca(v)])); for (const x of j.atores) { const a = game.actors.get(x.id); if (!a) { faltou.n++; continue; } await tenta(`ficha ${x.nome}`, async () => { if (x.flags) await a.update({ flags: marcas(x.flags) }); const l = Object.entries(x.itens ?? {}).filter(([id]) => a.items.has(id)).map(([_id, f]) => ({ _id, flags: marcas(f) })); if (l.length) await a.updateEmbeddedDocuments("Item", l); n++; }); } r.push(`${n} fichas`); }
  if (quais.includes("ajustes")) { let n = 0; for (const [id, v] of Object.entries(j.ajustes)) { const s = game.settings.settings.get(id); if (!s || !entra(s) || !familia().includes(s.namespace)) { faltou.n++; continue; } if (JSON.stringify(game.settings.get(s.namespace, s.key)) === JSON.stringify(v)) continue; await tenta(`ajuste ${s.key}`, async () => { await game.settings.set(s.namespace, s.key, v); n++; }); } r.push(`${n} ajustes`); }
  return { feito: r, faltou: faltou.n, erros };
}
async function lerArquivo() {
  const f = await new Promise(ok => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json"; i.addEventListener("change", () => ok(i.files[0] ?? null)); i.addEventListener("cancel", () => ok(null)); i.click(); }); if (!f) return null;
  let j = null; try { j = JSON.parse(await f.text()); } catch { /* conferir reclama */ } const erro = j?.formato === FORMATO_MUNDO ? conferirMundo(j) : conferir(j); if (erro) { ui.notifications.error(erro); return null; } return j;
}
export async function escolherTrazer(j) {
  const c = contar(j), outro = j.mundo?.id !== game.world.id, q = await DialogV2.wait({ window: { title: "Trazer de volta", icon: "fa-solid fa-clock-rotate-left" }, classes: ["rotr-dlg", "rotr-copia"], position: { width: 540 }, rejectClose: false,
    content: `<p>Cópia de <b>${h(dataCurta(j.quando))}</b>, do mundo <b>${h(j.mundo?.titulo)}</b>.</p>${outro ? `<p class="rotr-aviso"><i class="fa-solid fa-triangle-exclamation"></i> Este não é o mundo aberto agora (<b>${h(game.world.title)}</b>). As fichas não vão combinar, e o resto entra por cima do que há aqui.</p>` : ""}<p>O que trazer?</p>${Object.entries(PARTES).map(([k, [n, d]]) => `<label class="rotr-marca" style="align-items:flex-start"><input type="checkbox" name="${k}" ${k === "notas" && c.notas && !outro ? "checked" : ""} ${c[k] ? "" : "disabled"}><span><b>${n}</b> (${c[k]})<br><small>${d}</small></span></label>`).join("")}<p class="hint">Antes de mexer em qualquer coisa, eu baixo uma cópia de como está agora.</p>`,
    buttons: [{ action: "ok", label: "Trazer", icon: "fa-solid fa-check", callback: (e, b) => Object.keys(PARTES).filter(k => b.form.elements[k].checked) }, { action: "x", label: "Cancelar", default: true, callback: () => null }] });
  if (!Array.isArray(q)) return; if (!q.length) return ui.notifications.warn("Nada foi marcado."); await salvar("_antes-de-trazer"); ui.notifications.info("Trazendo a cópia. Não feche a página."); const r = await trazer(j, q);
  const rec = await DialogV2.confirm({ window: { title: r.erros.length ? "Trazida em parte" : "Cópia trazida" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Voltaram: ${h(r.feito.join(", "))}.</p>${r.faltou ? `<p>${r.faltou} coisas da cópia não têm mais par neste mundo e ficaram de fora.</p>` : ""}${r.erros.length ? `<p><b>Não deu certo:</b> ${h(r.erros.slice(0, 12).join(", "))}.</p>` : ""}<p>Recarregar a página de todos, para tudo aparecer certo?</p>`, yes: { label: "Recarregar todos" }, no: { label: "Depois" } });
  if (rec) game.modules.get(MODULO).api.recarregarTodos(); return r;
}
export async function abrirCopia() {
  if (!game.user.isGM) return; const t = cfg("copiaUma") ? cfg("copiaQuando") : 0;
  const r = await DialogV2.wait({ window: { title: "Cópia de segurança", icon: "fa-solid fa-floppy-disk" }, classes: ["rotr-dlg", "rotr-copia"], position: { width: 580 }, rejectClose: false,
    content: `<p><b>Só os módulos:</b> anotações, mapas de viagem, calendário, cidades, lojas, missões e ajustes.</p><p><b>Mundo completo:</b> todas as fichas, itens, diários, cenas, tabelas, macros, músicas, pastas e os compêndios deste mundo. Na volta, você escolhe um por um.</p><p>${t ? `Última cópia: <b>${h(dataCurta(t))}</b>.` : "Nenhuma cópia feita ainda."}</p><div class="form-group"><label>Lembrar de fazer</label><select name="lembrar">${Object.entries(LEMBRAR).map(([k, [n]]) => `<option value="${k}" ${k === cfg("copiaLembrar") ? "selected" : ""}>${n}</option>`).join("")}</select></div><p class="hint">Imagens, sons, chat e usuários não entram: para isso, use também o Backup do próprio Foundry, na tela inicial (Setup). Os arquivos têm segredos do Mestre: não mande aos jogadores.</p>`,
    render: (ev, d) => (d.element ?? ev.target.element).querySelector("[name=lembrar]").addEventListener("change", (e) => game.settings.set(MODULO, "copiaLembrar", e.target.value)),
    buttons: [{ action: "salvar", label: "Só os módulos", icon: "fa-solid fa-download", default: true }, { action: "mundo", label: "Mundo completo", icon: "fa-solid fa-globe" }, { action: "trazer", label: "Trazer de volta", icon: "fa-solid fa-clock-rotate-left" }, { action: "x", label: "Fechar" }] });
  if (r === "salvar") { await salvar(); await game.settings.set(MODULO, "copiaUma", true); } if (r === "mundo") await salvarMundo(); if (r === "trazer") { const j = await lerArquivo(); if (j) return j.formato === FORMATO_MUNDO ? escolherMundo(j) : escolherTrazer(j); }
}
export function registrarCopiaInit() {
  const r = (k, type, d, x = {}) => game.settings.register(MODULO, k, { scope: "world", config: false, type, default: d, ...x });
  r("copiaQuando", Number, 0); r("copiaAvisado", Number, 0); r("copiaUma", Boolean, false);
  r("copiaLembrar", String, "quinzena", { config: true, name: "Cópia de segurança: lembrar", hint: "De quanto em quanto tempo o Mestre recebe no chat um lembrete, com o botão para baixar a cópia.", choices: Object.fromEntries(Object.entries(LEMBRAR).map(([k, [n]]) => [k, n])) });
}
export function registrarCopiaReady() {
  document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-rotr-copia]"); if (b) { e.preventDefault(); abrirCopia().catch(x => { console.error("rotr | cópia", x); ui.notifications.error(x.message); }); } });
  if (game.users.activeGM?.isSelf) lembrar().catch(e => console.warn("rotr | lembrete da cópia", e)); return { abrir: abrirCopia, salvar, juntar, trazer, escolherTrazer, mundo: { juntar: juntarMundo, salvar: salvarMundo, trazer: trazerMundo, escolher: escolherMundo } };
}
async function lembrar() {
  const t = cfg("copiaQuando"); if (!t) return game.settings.set(MODULO, "copiaQuando", Date.now()); // a conta começa na primeira vez
  if (!hora(cfg("copiaLembrar"), t, cfg("copiaAvisado"), Date.now())) return; const d = Math.floor((Date.now() - t) / 86400000);
  await game.settings.set(MODULO, "copiaAvisado", Date.now()); await ChatMessage.create({ speaker: { alias: "Regras da Casa" }, whisper: game.users.filter(u => u.isGM).map(u => u.id), content: `<div class="rotr-copia-chat"><p><i class="fa-solid fa-floppy-disk"></i> ${cfg("copiaUma") ? `A última cópia de segurança dos módulos tem <b>${d} dias</b>.` : "Ainda não há cópia de segurança dos módulos."}</p><button type="button" data-rotr-copia><i class="fa-solid fa-download"></i> Fazer agora</button></div>` });
}
