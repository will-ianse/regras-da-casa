// =============================================================================
// Quando um módulo da mesa esconde os deuses do PF2e (marca skipABC no compêndio deles), somem junto as
// bênçãos e maldições desses deuses: aba de compêndios, navegador do PF2e e Quick Insert. Só na tela, nada é gravado.
// =============================================================================
const BENCAOS = "pf2e.boons-and-curses", doSistema = (p) => p?.metadata?.packageType === "system";
/** Compêndios que não devem aparecer agora. Lista vazia quando ninguém esconde os deuses. */
export function escondidos() {
  const deuses = game.packs.filter(p => doSistema(p) && p.documentName === "Item" && p.metadata.flags?.pf2e?.skipABC === true && p.index.size && p.index.every(i => i.type === "deity")).map(p => p.collection);
  return deuses.length ? [...deuses, BENCAOS] : [];
}
const deles = (uuid, l) => l.some(c => String(uuid ?? "").startsWith(`Compendium.${c}.`));

function navegador() {
  const b = game.pf2e?.compendiumBrowser; if (typeof b?.loadedPacks !== "function" || b._rotrDeuses) return; b._rotrDeuses = true; const antes = b.loadedPacks;
  b.loadedPacks = function (aba) { const l = escondidos(); return antes.call(this, aba).filter(c => !l.includes(c)); };
}
/** O índice do Quick Insert é refeito de vez em quando: a troca vai na classe, uma vez só. */
function buscaRapida() {
  const p = globalThis.QuickInsert?.searchLib && Object.getPrototypeOf(globalThis.QuickInsert.searchLib); if (typeof p?.search !== "function" || p._rotrDeuses) return; p._rotrDeuses = true; const antes = p.search;
  p.search = function (texto, filtro, max) { const l = escondidos(); return l.length ? antes.call(this, texto, (i) => !deles((i?.item ?? i)?.uuid, l) && (!filtro || filtro(i)), max) : antes.call(this, texto, filtro, max); };
}
function aba() { const el = ui.compendium?.element, l = escondidos(); for (const x of (el instanceof HTMLElement ? el : el?.[0])?.querySelectorAll(`[data-pack="${BENCAOS}"]`) ?? []) x.classList.toggle("rotr-pacote-escondido", l.includes(BENCAOS)); }

Hooks.once("ready", () => { navegador(); setTimeout(() => { buscaRapida(); aba(); }, 1500); });
for (const h of ["QuickInsert:IndexCompleted", "renderSearchAppV2"]) Hooks.on(h, buscaRapida); // a lista dele só nasce depois da primeira abertura
Hooks.on("renderCompendiumDirectory", () => { if (game.ready) aba(); });
Hooks.on("updateSetting", (s) => { if (/\.esconder$/.test(s.key)) setTimeout(() => { const t = game.pf2e?.compendiumBrowser?.tabs?.feat; if (t?.isInitialized) t.isInitialized = false; aba(); }, 300); });
