// Tradução — o arquivo de traduções do mundo, o que há para traduzir em cada documento e a troca na tela.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { chave, ehIngles, naTela, TAMANHOS } from "./regras.js";
const FP = () => foundry.applications.apps.FilePicker.implementation, PASTA = () => `worlds/${game.world.id}/traducoes`, ARQ = "pt-br.json";
let mapa = { t: new Map(), n: new Map() };
export const quantas = () => ({ textos: mapa.t.size, nomes: mapa.n.size });
export const mostrando = () => { try { return game.settings.get(MODULO, "traducaoVer"); } catch { return false; } };
export const nomeDe = (n) => mapa.n.get(String(n).trim()) ?? null;
export const textoDe = (k) => mapa.t.get(k) ?? null;

async function ler() { try { const r = await fetch(foundry.utils.getRoute(`${PASTA()}/${ARQ}?v=${Date.now()}`)); return r.ok ? await r.json() : null; } catch { return null; } }
/** Só busca o arquivo se este mundo já tem traduções. */
export async function carregar() { if (!game.settings.get(MODULO, "traducaoVersao")) return; const d = await ler(); if (d) mapa = { t: new Map(Object.entries(d.t ?? {})), n: new Map(Object.entries(d.n ?? {})) }; }
/** Junta traduções novas às do arquivo (que outro Mestre pode ter mudado) e avisa todo mundo. */
export async function guardar(novas) {
  if (!game.user.isGM) return; const d = (await ler()) ?? { v: 1, t: {}, n: {} }; Object.assign(d.t ??= {}, novas.t ?? {}); Object.assign(d.n ??= {}, novas.n ?? {});
  for (const k of ["t", "n"]) for (const [c, v] of Object.entries(d[k])) if (!v) delete d[k][c]; // vazio = voltar ao original
  try { await FP().browse("data", PASTA()); } catch { try { await FP().createDirectory("data", PASTA()); } catch { /* já existe */ } }
  const r = await FP().upload("data", PASTA(), new File([JSON.stringify(d)], ARQ, { type: "application/json" }), {}, { notify: false }); if (!r?.path) throw new Error("o Foundry não gravou o arquivo de traduções.");
  mapa = { t: new Map(Object.entries(d.t)), n: new Map(Object.entries(d.n)) }; await game.settings.set(MODULO, "traducaoVersao", Date.now());
}
export const arquivo = () => ({ v: 1, t: Object.fromEntries(mapa.t), n: Object.fromEntries(mapa.n) });

// ---- pedaços de um texto --------------------------------------------------------------
/** Os blocos de um HTML (parágrafos, listas, tabelas); os muito grandes são abertos. */
function* blocos(raiz) {
  for (const n of raiz.childNodes) {
    if (n.nodeType === 3) { if (n.textContent.trim()) yield n; continue; } if (n.nodeType !== 1) continue;
    if (n.outerHTML.length > 6000 && n.children.length > 1) yield* blocos(n); else yield n;
  }
}
/** Muitas habilidades de monstro e condições só apontam para um texto do idioma do sistema (@Localize[…]): abre esse texto, para poder traduzir. */
const RE_LOCAL = /(?:<p>\s*)?@Localize\[([\w.-]+)\](?:\s*<\/p>)?/g;
function comLocal(html, fundo = 0) {
  if (fundo > 3 || typeof html !== "string" || !html.includes("@Localize[")) return html;
  return html.replace(RE_LOCAL, (tudo, k) => { const t = game.i18n.localize(k); if (!t || t === k) return tudo; const abre = /^<p>/.test(tudo), fecha = /<\/p>$/.test(tudo); if (abre !== fecha) return tudo; const x = comLocal(t, fundo + 1); return abre && !/<(p|ul|ol|hr|h\d|table|div|section)\b/i.test(x) ? `<p>${x}</p>` : x; });
}
const abrir = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t; };
const cru = (n) => n.nodeType === 3 ? n.textContent : n.outerHTML.replaceAll("&amp;", "&");
export const pedacos = (html) => html ? [...blocos(abrir(comLocal(html)).content)].map(cru) : [];
/** O HTML com o que já foi traduzido, ou null se não há nada. */
export function traduzir(html) {
  if (!mapa.t.size || typeof html !== "string" || html.length < 3) return null; const t = abrir(comLocal(html)); let achou = false;
  for (const n of [...blocos(t.content)]) { const x = mapa.t.get(chave(cru(n))); if (!x) continue; achou = true; const novo = abrir(x).content; n.replaceWith(novo); } return achou ? t.innerHTML : null;
}

// ---- o que há em cada documento --------------------------------------------------------------
const doSistema = (d) => !!d && (/^pf2e\./.test(d.pack ?? "") || /^Compendium\.pf2e\./.test(d._stats?.compendiumSource ?? d.sourceId ?? ""));
/** Partes de um documento: [{ tipo: "nome" | "texto", texto }] (tudo, traduzido ou não). */
export function partes(doc) {
  const o = [], texto = (h) => { for (const p of pedacos(h)) if (ehIngles(p)) o.push({ tipo: "texto", texto: p }); }, nome = (n, ok) => { n = String(n ?? "").trim(); if (ok && n && ehIngles(n)) o.push({ tipo: "nome", texto: n }); };
  if (!doc) return o;
  const item = (i, dono) => { const s = i._source?.system ?? i.system, d = s?.description ?? {}; if (i.type !== "deity") nome(i.name, doSistema(i) || dono || ehIngles(d.value ?? "")); texto(d.value); texto(d.gm); };
  if (doc.documentName === "Actor") { const s = doc._source?.system ?? doc.system, meu = doSistema(doc) || ehIngles(s?.details?.publicNotes ?? ""); if (doc.type !== "character") nome(doc.name, meu); texto(s?.details?.publicNotes); if (typeof s?.details?.description === "string") texto(s.details.description); for (const i of doc.items) item(i, meu && doc.type !== "character"); }
  else if (doc.documentName === "Item") item(doc, false);
  else if (doc.documentName === "JournalEntry") for (const p of doc.pages) texto(p.text?.content); else if (doc.documentName === "JournalEntryPage") texto(doc.text?.content);
  return o;
}
export const jaTem = (p) => p.tipo === "nome" ? mapa.n.has(p.texto) : mapa.t.has(chave(p.texto));
/** O que falta traduzir numa lista de documentos, sem repetir. */
export function faltam(docs) { const vistos = new Set(), o = []; for (const d of docs) for (const p of partes(d)) { const k = `${p.tipo}|${p.tipo === "nome" ? p.texto : chave(p.texto)}`; if (vistos.has(k) || jaTem(p)) continue; vistos.add(k); o.push(p); } return o; }

// ---- na tela -----------------------------------------------------------------------------------
const PULA = "input, textarea, select, option, prose-mirror, [contenteditable=true], .editor-content, .rt-corrigir, .rotr-original, script, style";
/** Nomes de deuses não se traduzem ("Bane" também é uma magia): janelas dos Reinos e do Panteão, e o lugar da divindade na ficha. */
const DEUSES = "[id^=reinos], [class*=reinos], [class*=panteao], [data-item-type=deity], .deity, .rl-deuses";
/** Onde aparece o nome de um item e onde aparece um tamanho. */
const TITULO = "[data-item-id], [data-entry-id], [data-uuid], .directory-item, .compendium, .item-name, .window-title, .item-sheet header, .chat-message header, .chat-message h3, .chat-message h4", TAMANHO = ".traits, .tags, .tag, tagify-tags, [class*=size], [data-trait], [data-tooltip*=ActorSize]";
/** Troca nomes inteiros (títulos, linhas da ficha). O original fica no title. */
export function trocarNomes(raiz) {
  if (!mapa.n.size || !mostrando() || !raiz?.querySelectorAll) return; const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), l = []; let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.trim(), p = n.parentElement; if (t.length < 2 || t.length > 89 || !(mapa.n.has(t) || Object.hasOwn(TAMANHOS, t)) || p?.closest(PULA) || p?.closest(DEUSES)) continue;
    const x = Object.hasOwn(TAMANHOS, t) ? naTela(t, mapa.n, { tamanho: !!p?.closest(TAMANHO), titulo: !p?.closest(TAMANHO) && !!p?.closest(TITULO) }) : mapa.n.get(t); if (x) l.push([n, t, x]);
  }
  for (const [no, t, x] of l) { no.nodeValue = no.nodeValue.replace(t, () => x); if (!no.parentElement.title && !no.parentElement.dataset.tooltip) no.parentElement.title = t; }
}
export function ligarTela() {
  const T = foundry.applications.ux.TextEditor.implementation, antes = T.enrichHTML; if (T._rotrTraducao) return; T._rotrTraducao = true;
  const emPt = (html) => { try { return mostrando() ? traduzir(html) ?? html : html; } catch (e) { console.warn("rotr | tradução", e); return html; } };
  // Com o libWrapper, entra na fila dele (mesmo alvo do Toolbelt); sem ele, troca direto
  let pelaFila = false; try { if (game.modules.get("lib-wrapper")?.active && globalThis.libWrapper) { libWrapper.register("regras-casa-traducao", "CONFIG.ux.TextEditor.enrichHTML", function (original, html, ...resto) { return original(emPt(html), ...resto); }, "WRAPPER"); pelaFila = true; } } catch (e) { console.warn("rotr | tradução", e); }
  if (!pelaFila) T.enrichHTML = function (html, op) { return antes.call(this, emPt(html), op); };
  const no = (h) => h instanceof HTMLElement ? h : h?.[0]; for (const h of ["renderActorSheet", "renderItemSheet", "renderChatMessageHTML"]) Hooks.on(h, (a, html) => { if (a?.item?.type !== "deity") trocarNomes(no(html)); }); Hooks.on("renderApplicationV2", (a, html) => { if (!/^rotr-traducao/.test(a.id)) trocarNomes(no(html)); });
}
export function redesenharTudo() {
  for (const a of Object.values(ui.windows ?? {})) if (a.actor || a.item || a.document) a.render(false); for (const a of foundry.applications.instances.values()) if (a.document && a.rendered) a.render(); ui.chat?.render?.({ force: true });
}
