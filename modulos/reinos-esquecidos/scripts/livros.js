// =============================================================================
// Reinos Esquecidos — livros de história. Com o módulo da casa, eles entram na
// estante de lá (pela marca no module.json). Sem ele, viram diários num compêndio.
// =============================================================================
import { ID, htmlDoCapitulo } from "./regras.js";
import { ajuste, guardar, casa } from "./dados.js";

const NOME = "livros-dos-reinos", ler = async (n) => (await fetch(`modules/${ID}/dados/${n}.json?v=${Date.now()}`)).json();
export const packLivros = () => game.packs.get(`world.${NOME}`) ?? null;

export async function sincronizarDiarios({ forcar = false } = {}) {
  if (casa() || !game.users.activeGM?.isSelf) return 0;
  const [lista, textos] = await Promise.all([ler("livros"), ler("livros-lore")]);
  if (!forcar && packLivros() && ajuste("versaoLivros") >= lista.versao) return 0;
  ui.notifications.info("Reinos Esquecidos: montando os livros de história…");
  const p = packLivros() ?? await foundry.documents.collections.CompendiumCollection.createCompendium({ label: "Livros dos Reinos", name: NOME, type: "JournalEntry" });
  const J = foundry.utils.getDocumentClass("JournalEntry"), velhos = p.index.map(i => i._id); if (velhos.length) await J.deleteDocuments(velhos, { pack: p.collection });
  const pagina = (name, content, sort) => ({ name, type: "text", text: { content, format: 1 }, sort, title: { show: true, level: 1 } });
  await J.createDocuments(lista.livros.map(l => {
    const t = textos.livros[l.id] ?? { caps: {} }, autor = t.autor?.["*"] ?? "";
    return { name: l.nome, pages: [pagina("Prefácio", `${autor ? `<p><em>${foundry.utils.escapeHTML(autor)}</em></p>` : ""}${htmlDoCapitulo(t.pre)}`, 0), ...l.caps.map((c, i) => pagina(c.nome, htmlDoCapitulo(t.caps[`c${i + 1}`]), (i + 1) * 100))], flags: { [ID]: { livro: l.id } } };
  }), { pack: p.collection });
  await guardar("versaoLivros", lista.versao);
  return lista.livros.length;
}
