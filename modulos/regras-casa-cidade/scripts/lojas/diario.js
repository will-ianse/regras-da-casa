// =============================================================================
// Importa um diário pronto (dados/diarios/<id>.json) e liga as lojas aos cartões
// =============================================================================

import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todosNPCs, salvarNPC } from "../conhecidos/dados.js";

export async function importarDiario(id) {
  if (!game.user.isGM) return;
  const r = await fetch(`${campanha.pasta}/diarios/${id}.json`);
  if (!r.ok) return ui.notifications.error(`Diário "${id}" não encontrado no módulo.`);
  const dados = await r.json();
  const N = CONST.DOCUMENT_OWNERSHIP_LEVELS;

  let pasta = game.folders.find(f => f.type === "JournalEntry" && f.name === dados.pasta);
  if (!pasta && dados.pasta) pasta = await Folder.create({ name: dados.pasta, type: "JournalEntry" });

  let diario = game.journal.find(j => j.getFlag(MODULO, "diario") === id) ?? game.journal.getName(dados.nome);
  if (!diario) {
    diario = await JournalEntry.create({
      name: dados.nome, folder: pasta?.id, ownership: { default: N.OBSERVER },
      flags: { [MODULO]: { diario: id } }
    });
  }
  const criar = [], atualizar = [];
  for (const [i, p] of dados.paginas.entries()) {
    const dadosPag = {
      name: p.nome, type: "text", sort: (i + 1) * 100,
      text: { content: p.html, format: 1 },
      ownership: p.mestre ? { default: N.NONE } : { default: N.INHERIT ?? -1 },
      title: { show: true, level: 1 }
    };
    const existente = diario.pages.getName(p.nome);
    if (existente) atualizar.push({ _id: existente.id, ...dadosPag });
    else criar.push(dadosPag);
  }
  if (atualizar.length) await diario.updateEmbeddedDocuments("JournalEntryPage", atualizar);
  if (criar.length) await diario.createEmbeddedDocuments("JournalEntryPage", criar);

  // Liga NPCs do "Pessoas que conhecemos" à loja e à página
  const ligados = [];
  for (const v of dados.vincular ?? []) {
    const n = Object.values(todosNPCs()).find(x => x.nome === v.npc);
    if (!n) continue;
    const pag = v.pagina ? diario.pages.getName(v.pagina) : null;
    const novo = foundry.utils.deepClone(n);
    novo.loja ??= {};
    if (v.catalogo) novo.loja.catalogo = v.catalogo;
    if (pag) { novo.loja.paginaUuid = pag.uuid; novo.loja.paginaNome = `${diario.name} › ${pag.name}`; }
    await salvarNPC(novo);
    ligados.push(v.npc);
  }
  ui.notifications.info(`${dados.nome}: ${criar.length} página(s) nova(s), ${atualizar.length} atualizada(s)${ligados.length ? `; lojas ligadas: ${ligados.join(", ")}` : ""}.`);
  diario.sheet.render(true);
  return diario;
}
