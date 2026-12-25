// =============================================================================
// Reinos Esquecidos — os povos de Faerûn: heranças e ancestralidades do PF2e com
// o nome de cá, copiadas do compêndio do sistema (regras iguais, texto dos Reinos)
// =============================================================================
import { ID, GRUPOS_POVOS, descricaoPovo } from "./regras.js";
import { D, ajuste, guardar } from "./dados.js";

const NOME = "povos-de-faerun";
export const packPovos = () => game.packs.get(`world.${NOME}`) ?? null;
/** O item do PF2e que serve de base: { item, ancestralidade } (uuid). */
async function base(p) {
  const achar = async (pack, slug) => { const k = game.packs.get(pack), i = [...await k.getIndex({ fields: ["system.slug"] })].find(x => x.system?.slug === slug); return i ? k.getDocument(i._id) : null; };
  return achar(p.tipo === "h" ? "pf2e.heritages" : "pf2e.ancestries", p.slug);
}
export async function sincronizarPovos({ forcar = false } = {}) {
  if (!game.users.activeGM?.isSelf || (!forcar && packPovos() && ajuste("versaoPovos") >= D.versaoPovos)) return 0;
  const p = packPovos() ?? await foundry.documents.collections.CompendiumCollection.createCompendium({ label: "Povos de Faerûn", name: NOME, type: "Item" });
  const Item_ = foundry.utils.getDocumentClass("Item"), op = { pack: p.collection, reinos: true };
  const grupos = Object.values(GRUPOS_POVOS).filter(n => n !== GRUPOS_POVOS.humanos), sem = grupos.filter(n => !p.folders.some(f => f.name === n));
  if (sem.length) await foundry.utils.getDocumentClass("Folder").createDocuments(sem.map(name => ({ name, type: "Item", sorting: "a" })), { pack: p.collection });
  const tem = new Map((await p.getDocuments()).map(d => [d.getFlag(ID, "povo"), d])), criar = [], mudar = [];
  for (const x of D.povos.filter(x => x.tipo !== "n")) {
    const b = await base(x); if (!b) { console.warn("reinos | povo sem par no PF2e", x.id, x.slug); continue; }
    const f = b.toObject(); delete f._id; delete f.folder;
    const dados = { ...f, name: x.nome, folder: p.folders.find(g => g.name === GRUPOS_POVOS[x.grupo])?.id ?? null, flags: { [ID]: { povo: x.id } }, system: { ...f.system, description: { ...f.system.description, value: `${descricaoPovo(x)}<hr>${x.regra ? `<p>${x.regra}</p>` : f.system.description.value}` }, ...(x.tracos ? { slug: x.id, traits: { ...f.system.traits, value: x.tracos } } : {}) } };
    let ja = tem.get(x.id); if (ja && ja.type !== dados.type) { if (ja.getFlag(ID, "mexido")) await ja.update({ name: `${ja.name} (a sua versão antiga)`, [`flags.${ID}.povo`]: `${x.id}-antigo` }, op); else await ja.delete(op); ja = null; } // deixou de ser povo e virou herança (ou o contrário)
    if (!ja) criar.push(dados); else if (!ja.getFlag(ID, "mexido")) mudar.push({ _id: ja.id, name: dados.name, folder: dados.folder, "system.description.value": dados.system.description.value });
  }
  if (criar.length) await Item_.createDocuments(criar, op);
  if (mudar.length) await Item_.updateDocuments(mudar, op);
  await guardar("versaoPovos", D.versaoPovos);
  if (criar.length) ui.notifications.info(`Reinos Esquecidos: ${criar.length} povos no compêndio "Povos de Faerûn".`);
  return criar.length + mudar.length;
}
export async function docDoPovo(id) {
  const x = D.povos.find(p => p.id === id), k = packPovos(); if (!x) return null; if (x.tipo === "n") return base(x);
  const i = k && [...await k.getIndex({ fields: [`flags.${ID}.povo`] })].find(d => d.flags?.[ID]?.povo === id); return i ? k.getDocument(i._id) : null;
}
/** Põe o povo na ficha. Herança de um povo que a pessoa ainda não é leva a ancestralidade junto. */
export async function darPovo(ator, id) {
  const doc = await docDoPovo(id); if (!doc || !ator?.isOwner) return ui.notifications.warn("Não consegui pôr este povo na ficha.");
  const docs = [doc], anc = doc.type === "heritage" ? doc.system.ancestry?.slug : null;
  if (anc && ator.ancestry?.slug !== anc) { const a = await base({ tipo: "a", slug: anc }); if (a) docs.unshift(a); }
  const novos = docs.map(d => { const f = d.toObject(); delete f._id; delete f.folder; f._stats = { ...(f._stats ?? {}), compendiumSource: d.uuid }; return f; });
  const saem = [...(novos.some(n => n.type === "ancestry") ? [ator.ancestry] : []), ...(novos.some(n => n.type === "heritage") || novos.some(n => n.type === "ancestry") ? [ator.heritage] : [])].filter(Boolean);
  if (saem.length && !await foundry.applications.api.DialogV2.confirm({ window: { title: "Trocar de povo" }, content: `<p>${foundry.utils.escapeHTML(ator.name)} deixa de ser ${saem.map(i => foundry.utils.escapeHTML(i.name)).join(" e ")}. Continuar?</p>`, rejectClose: false })) return;
  for (const n of novos) await ator.createEmbeddedDocuments("Item", [n]);
  ui.notifications.info(`${ator.name}: ${D.povos.find(p => p.id === id).nome}.`);
}
