// Compêndio "Regras de viagem e clima": criado no mundo pelo Mestre ativo e posto em dia a cada versão.
import { MODULO } from "../essencia/config.js";
import { REGRAS, VERSAO, ENTRADA, idDaPagina, htmlDe } from "./textos.js";
const NOME = "regras-de-viagem", pack = () => game.packs.get(`world.${NOME}`) ?? null;
export const uuidDaRegra = (k) => pack() ? `Compendium.world.${NOME}.JournalEntry.${ENTRADA}.JournalEntryPage.${idDaPagina(k)}` : null;
export function registrarRegrasInit() { game.settings.register(MODULO, "regrasViagemVersao", { scope: "world", config: false, type: Number, default: 0 }); }
async function sincronizar() {
  if (!game.users.activeGM?.isSelf || pack() && game.settings.get(MODULO, "regrasViagemVersao") >= VERSAO) return;
  const p = pack() ?? await foundry.documents.collections.CompendiumCollection.createCompendium({ label: "Regras de viagem e clima", name: NOME, type: "JournalEntry", ownership: { PLAYER: "OBSERVER", ASSISTANT: "OWNER" } });
  const pages = REGRAS.map((r, i) => ({ _id: idDaPagina(r.k), name: r.nome, type: "text", sort: (i + 1) * 100000, text: { content: htmlDe(r), format: 1 }, ownership: { default: -1 } })), velho = await p.getDocument(ENTRADA).catch(() => null); if (velho) await velho.delete();
  await JournalEntry.implementation.create({ _id: ENTRADA, name: "Regras de viagem e clima", pages, ownership: { default: 2 } }, { pack: p.collection, keepId: true, keepEmbeddedIds: true, renderSheet: false }); await game.settings.set(MODULO, "regrasViagemVersao", VERSAO);
}
/** Abre a página da regra; sem o compêndio (jogo sem Mestre ainda, por exemplo), mostra o texto numa janela. */
export async function abrirRegra(k) {
  const r = REGRAS.find(x => x.k === k); if (!r) return; const e = await pack()?.getDocument(ENTRADA).catch(() => null); if (e?.pages.get(idDaPagina(k))) return e.sheet.render(true, { pageId: idDaPagina(k) });
  return foundry.applications.api.DialogV2.prompt({ window: { title: r.nome }, classes: ["rotr-dlg"], position: { width: 560 }, rejectClose: false, content: await foundry.applications.ux.TextEditor.implementation.enrichHTML(htmlDe(r)), ok: { label: "Fechar" } });
}
export function registrarRegrasReady() {
  document.body.addEventListener("click", (ev) => { const a = ev.target.closest?.("[data-regra]"); if (!a) return; ev.preventDefault(); ev.stopPropagation(); abrirRegra(a.dataset.regra).catch(e => console.error("rotr | regras", e)); }, true);
  sincronizar().catch(e => console.warn("rotr | compêndio de regras", e)); return { abrir: abrirRegra, uuid: uuidDaRegra, lista: REGRAS.map(r => ({ k: r.k, nome: r.nome })) };
}
