// Tradução — telas de módulos de outros autores que só têm inglês no código. Nada deles é alterado:
// a frase em inglês é trocada na tela, a partir de idioma/<id do módulo>.json ({ "frase": "tradução" }, com {} no lugar do que varia).
import { emPortugues, mostrando, nomeNaTela } from "./dados.js";
import { montarFrases, dizer } from "./regras.js";

const MODULOS = { "pf2e-commanderer": { telas: ".pf2e-commanderer, .pf2e-commanderer-dialog, .commanderer-card, .commanderer-settings, .commander-banner-recovery-dialog", solto: "[class*=commander-token-hud], [data-commanderer-banner-remove], [data-commanderer-banner-drop], [data-commanderer-banner-pickup]" } };
const ATRIBUTOS = ["data-tooltip", "title", "aria-label", "placeholder"], limpa = (t) => t.replace(/\s+/g, " ").trim();
let frases = null, telas = "", solto = "";
const pt = (t) => (frases ? dizer(frases, limpa(t), nomeNaTela) : null);
function atributos(el) { for (const a of ATRIBUTOS) { const v = el.getAttribute?.(a), x = v && pt(v); if (x) el.setAttribute(a, x); } }
function trocar(raiz) {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), l = []; let n; while ((n = w.nextNode())) { if (n.nodeValue.trim() && !n.parentElement.closest(".commanderer-description, script, style, textarea")) l.push(n); }
  for (const x of l) { const t = (x.parentElement.previousElementSibling?.tagName === "STRONG" && frases.exatas.get(`strong+${x.nodeValue.trim()}`)) || pt(x.nodeValue); /* "strong+": o rótulo de um número */ if (t) x.nodeValue = x.nodeValue.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + t + b); } atributos(raiz); for (const e of raiz.querySelectorAll(ATRIBUTOS.map(a => `[${a}]`).join(","))) atributos(e);
}
function olhar(html) {
  const el = html instanceof HTMLElement ? html : html?.[0]; if (!frases || !mostrando() || !el?.querySelectorAll) return;
  const janela = el.closest?.(".application") ?? el; if (janela.matches?.(telas) || janela.querySelector?.(telas)) return trocar(janela); for (const e of el.querySelectorAll(telas)) trocar(e); for (const e of el.querySelectorAll(solto)) atributos(e);
}
export async function traduzirOutros() {
  const ids = Object.keys(MODULOS).filter(id => game.modules.get(id)?.active); if (!emPortugues() || !ids.length) return;
  const d = {}; for (const id of ids) try { Object.assign(d, await (await fetch(`modules/regras-casa-traducao/idioma/${id}.json?v=${game.modules.get("regras-casa-traducao")?.version}`)).json()); } catch (e) { console.warn("rotr | tradução de", id, e); }
  frases = montarFrases(d); telas = ids.map(i => MODULOS[i].telas).join(", "); solto = ids.map(i => MODULOS[i].solto).join(", ");
  Hooks.on("renderApplicationV2", (a, html) => olhar(html)); Hooks.on("renderChatMessageHTML", (m, html) => olhar(html));
  const N = ui.notifications, antes = N.notify; N.notify = function (t, ...r) { const x = mostrando() && typeof t === "string" ? pt(t.replace(/<[^>]+>/g, "")) : null; return antes.call(this, x ?? t, ...r); }; // os avisos dele
  for (const li of document.querySelectorAll("#chat .chat-message")) olhar(li);
}
