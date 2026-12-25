// =============================================================================
// Caderno dos personagens — dados. Os achados são páginas de um diário próprio, cada
// uma com a permissão de quem pode ler. O que vem de outro diário entra como cópia,
// sem os blocos de segredo: o original do Mestre não muda.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { TIPOS, palpite, donosDe, quemVe, novosLeitores } from "./regras.js";
import { nomeVisivel } from "../../../rotr-sistemas-casa/scripts/conhecidos/nome.js";
import { todosNPCs, nivelDe } from "../conhecidos/dados.js";
import { cadernos } from "../cidades/dados.js";
import { conhece, tipoDe } from "../cidades/regras.js";
import { dados as dadosMissoes } from "../missoes/dados.js";
const FLAG = "achado", h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
export const jogadores = () => game.users.filter(u => !u.isGM);
export const diario = () => game.journal.find(j => j.getFlag(MODULO, "caderno")) ?? null;
async function garantir() { return diario() ?? JournalEntry.create({ name: "Caderno dos personagens", ownership: { default: 2 }, flags: { [MODULO]: { caderno: true } } }, { renderSheet: false }); }

/** Achados que "quem" pode ler (o Mestre, todos). */
export function achados(quem = game.user) {
  return [...(diario()?.pages ?? [])].filter(p => p.getFlag(MODULO, FLAG)).filter(p => quem.isGM || leitor(p, quem)).map(p => { const f = p.getFlag(MODULO, FLAG); return { id: p.id, pagina: p, titulo: p.name, tipo: f.tipo in TIPOS ? f.tipo : "relato", img: f.img ?? "", dia: f.dia ?? null, em: f.em ?? 0, origem: f.origem ?? null, ver: quemVe(p.ownership), html: p.text?.content ?? "" }; });
}
const leitor = (p, u) => { const v = quemVe(p.ownership); return v.todos || v.usuarios.includes(u.id); };

/** Texto sem o que é só do Mestre: blocos Segredo, trechos marcados e comentários. */
export function semSegredos(html) {
  const d = new DOMParser().parseFromString(`<body>${html ?? ""}</body>`, "text/html"); d.querySelectorAll("section.secret, .secret, [data-visibility=gm], .gm-only, script").forEach(e => e.remove());
  const c = d.createTreeWalker(d.body, NodeFilter.SHOW_COMMENT), l = []; while (c.nextNode()) l.push(c.currentNode); l.forEach(n => n.remove()); return d.body.innerHTML.trim();
}
/** Só o que é do Mestre: os blocos Segredo do original (ou do próprio achado), para ele ler no caderno. */
export async function segredosDe(a) {
  if (!game.user.isGM) return ""; const doc = a.origem ? await fromUuid(a.origem).catch(() => null) : null, html = doc?.documentName === "JournalEntry" ? [...doc.pages].filter(p => p.type === "text").map(p => p.text?.content ?? "").join("") : doc?.documentName === "Item" ? `${doc.system?.description?.value ?? ""}${doc.system?.description?.gm ? `<section class="secret">${doc.system.description.gm}</section>` : ""}` : doc?.text?.content ?? "";
  return [html, a.html].flatMap(t => [...new DOMParser().parseFromString(`<body>${t}</body>`, "text/html").querySelectorAll("section.secret")]).map(e => e.innerHTML).filter((t, i, l) => t.trim() && l.indexOf(t) === i).join("<hr>");
}
/** Um documento (diário, página, item) vira dados de achado. */
export function doDocumento(doc) {
  if (doc.documentName === "JournalEntryPage") return { titulo: doc.name, tipo: palpite(`${doc.name} ${doc.parent?.name ?? ""}`), html: semSegredos(doc.text?.content), img: doc.type === "image" ? doc.src : "", origem: doc.uuid };
  if (doc.documentName === "JournalEntry") { const ps = [...doc.pages].sort((a, b) => a.sort - b.sort), texto = ps.filter(p => p.type === "text"), img = ps.find(p => p.type === "image")?.src ?? ""; return { titulo: doc.name, tipo: palpite(doc.name), html: texto.map(p => (texto.length > 1 ? `<h2>${h(p.name)}</h2>` : "") + semSegredos(p.text?.content)).join(""), img, origem: doc.uuid }; }
  if (doc.documentName === "Item") return { titulo: doc.name, tipo: "objeto", html: doc.isIdentified === false ? "" : semSegredos(doc.system?.description?.value), img: doc.img, origem: doc.uuid };
  return null;
}
export async function criar(d) {
  if (!game.user.isGM) return null; const j = await garantir(), hoje = game.modules.get(MODULO).api?.calendario?.hoje?.() ?? null;
  const [p] = await j.createEmbeddedDocuments("JournalEntryPage", [{ name: d.titulo || "Sem título", type: "text", text: { content: d.html ?? "", format: 1 }, ownership: { default: 0 }, sort: Date.now(), flags: { [MODULO]: { [FLAG]: { tipo: d.tipo ?? "relato", img: d.img ?? "", dia: d.dia ?? hoje, em: Date.now(), origem: d.origem ?? null } } } }], { renderSheet: false }); return p;
}
export async function mudar(id, d) { const p = diario()?.pages.get(id); if (!p || !game.user.isGM) return; const { titulo, html, ...f } = d; await p.update({ ...(titulo != null ? { name: titulo || p.name } : {}), ...(html != null ? { "text.content": html } : {}), ...Object.fromEntries(Object.entries(f).map(([k, v]) => [`flags.${MODULO}.${FLAG}.${k}`, v])) }); }
export const apagar = (id) => game.user.isGM ? diario()?.pages.get(id)?.delete() : null;

/** Entrega o achado: muda quem lê e avisa só quem ganhou acesso agora. */
export async function entregar(id, ver, avisar = true) {
  const p = diario()?.pages.get(id); if (!p || !game.user.isGM) return; const antes = quemVe(p.ownership), quem = novosLeitores(antes, ver, jogadores().map(u => u.id)), t = TIPOS[p.getFlag(MODULO, FLAG)?.tipo] ?? TIPOS.relato;
  await p.update({ ownership: foundry.data?.operators?.ForcedReplacement ? new foundry.data.operators.ForcedReplacement(donosDe(ver, p.ownership)) : donosDe(ver, p.ownership) });
  if (avisar && quem.length) await ChatMessage.create({ speaker: { alias: "Caderno dos personagens" }, whisper: ver.todos && quem.length === jogadores().length ? [] : [...quem, ...game.users.filter(u => u.isGM).map(u => u.id)], content: `<div class="rotr-caderno-chat"><p><i class="fa-solid ${t.icone}"></i> ${t.um} no caderno: <b>${h(p.name)}</b></p><button type="button" data-rotr-caderno="${id}"><i class="fa-solid fa-book-open"></i> Ler</button></div>` });
}

// ---- Notas dos jogadores em cada achado, e o que cada um já leu ---------------------------------
export const notas = (id) => game.users.map(u => ({ u, texto: u.getFlag(MODULO, "cadernoNotas")?.[id] ?? "" })).filter(x => x.texto);
export const anotar = (id, texto) => game.user.setFlag(MODULO, "cadernoNotas", { [id]: String(texto).slice(0, 2000) });
export const lido = (id) => !!game.user.getFlag(MODULO, "cadernoLidos")?.[id];
export const marcarLido = (id) => lido(id) || game.user.isGM ? null : game.user.setFlag(MODULO, "cadernoLidos", { [id]: true });

// ---- O que já mora em outros lugares: lugares, pessoas e missões -------------------------------
const seguro = (fn) => { try { return fn(); } catch (e) { console.warn("rotr | caderno", e); return []; } };
export function lugares(quem = game.user) { return ligada("cidades") ? seguro(() => cadernos().flatMap(c => (c.locais ?? []).filter(l => conhece(l, quem.id, quem.isGM)).map(l => ({ id: l.id, titulo: l.nome, sub: c.nome, icone: tipoDe(l.tipo).icone ?? "fa-location-dot" })))) : []; }
export function pessoas(quem = game.user) { return ligada("conhecidos") ? seguro(() => Object.values(todosNPCs()).filter(n => quem.isGM || nivelDe(n, quem.id) >= 0).map(n => { const nv = quem.isGM ? 3 : nivelDe(n, quem.id); return { id: n.id, titulo: nomeVisivel(n, nv), sub: nv >= 1 ? (n.titulo || n.area || "") : "Só de vista", img: nv === 0 && n.silhueta ? "" : n.img, morto: !!n.morto }; })) : []; }
export function missoes() { return ligada("missoes") ? seguro(() => Object.values(dadosMissoes().missoes ?? {}).filter(m => ["aceita", "concluida"].includes(m.estado)).map(m => ({ id: m.id, titulo: m.titulo, sub: m.estado === "concluida" ? "concluída" : "em andamento", feita: m.estado === "concluida" }))) : []; }
