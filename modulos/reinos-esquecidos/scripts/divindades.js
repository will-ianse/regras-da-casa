// =============================================================================
// Reinos Esquecidos — o compêndio "Divindades de Faerûn" (itens "deity" do PF2e),
// esconder as de Golarion (só na memória: desligou o módulo, volta tudo) e escolher
// =============================================================================
import { ID, PANTEOES, dadosDivindade, imagemNova, magiasDe, simbolosDaPasta } from "./regras.js";
import { D, ajuste, guardar, carregado, nove } from "./dados.js";

const NOME = "divindades-de-faerun", raiz = (h) => (h instanceof HTMLElement ? h : h?.[0]);
export const pack = () => game.packs.get(`world.${NOME}`) ?? null;
const deus = (doc) => doc?.getFlag?.(ID, "deus") ?? doc?.flags?.[ID]?.deus;

async function simbolos() {
  const pasta = ajuste("pasta"); if (!pasta) return {};
  try { return simbolosDaPasta((await foundry.applications.apps.FilePicker.implementation.browse("data", pasta)).files, D.divindades); } catch (e) { console.warn("reinos | pasta de símbolos", e); return {}; }
}
/** Mestre ativo: cria o compêndio ou põe em dia. O que o Mestre mudou à mão fica como está. */
export async function sincronizarDivindades({ forcar = false } = {}) {
  await carregado; if (!game.users.activeGM?.isSelf) return 0;
  if (!forcar && pack() && ajuste("versaoDivindades") >= D.versaoDivindades) { // em dia, a não ser que outro módulo tenha trazido um deus novo
    const tem = new Set([...await pack().getIndex({ fields: [`flags.${ID}.deus`] })].map(i => i.flags?.[ID]?.deus)); if (D.divindades.every(d => tem.has(d.id))) return 0;
  }
  ui.notifications.info("Reinos Esquecidos: montando as divindades…");
  const p = pack() ?? await foundry.documents.collections.CompendiumCollection.createCompendium({ label: "Divindades de Faerûn", name: NOME, type: "Item" });
  const Pasta = foundry.utils.getDocumentClass("Folder"), Item_ = foundry.utils.getDocumentClass("Item"), op = { pack: p.collection, reinos: true };
  const faltam = Object.values(PANTEOES).filter(n => !p.folders.some(f => f.name === n));
  if (faltam.length) await Pasta.createDocuments(faltam.map(name => ({ name, type: "Item", sorting: "a" })), { pack: p.collection });
  const pastas = Object.fromEntries(Object.entries(PANTEOES).map(([k, n]) => [k, p.folders.find(f => f.name === n)?.id ?? null]));
  const minhas = ajuste("meus")?.deuses ?? {}, existe = new Map((await p.getDocuments()).map(d => [deus(d), d])), imgs = await simbolos(), criar = [], mudar = []; for (const k of Object.keys(minhas)) if (minhas[k].img) delete imgs[k]; // a imagem que o Mestre escolheu no guia vale mais
  for (const d of D.divindades) {
    const dados = dadosDivindade(d, { img: imgs[d.id], versao: D.versaoDivindades, nove: nove() }), ja = existe.get(d.id);
    if (!ja) criar.push({ ...dados, folder: pastas[d.panteao] });
    else if (ja.getFlag(ID, "mexido")) { const img = imgs[d.id] && ja.img !== imgs[d.id] ? imgs[d.id] : imagemNova(ja.img, d); if (img) mudar.push({ _id: ja.id, img }); }
    else mudar.push({ _id: ja.id, ...dados, system: { ...dados.system, spells: foundry.data.operators.ForcedReplacement.create(dados.system.spells) } });
  }
  if (criar.length) await Item_.createDocuments(criar, op);
  if (mudar.length) await Item_.updateDocuments(mudar, op);
  await guardar("versaoDivindades", D.versaoDivindades); await magiasNasFichas(); await imagensNasFichas(imgs);
  ui.notifications.info(`Reinos Esquecidos: ${criar.length + mudar.length} divindades no compêndio "Divindades de Faerûn".`);
  return criar.length + mudar.length;
}
const igual = (a, b) => { const k = Object.keys(a ?? {}).filter(x => a[x]), z = Object.keys(b); return k.length === z.length && z.every(x => a[x] === b[x]); };
/** Trocou entre três e nove magias: refaz o compêndio e as divindades que já estão nas fichas. O que foi mudado à mão fica. */
export async function trocarMagias() { await carregado; if (!game.users.activeGM?.isSelf) return; await sincronizarDivindades({ forcar: true }); }
/** Põe em dia as divindades das fichas que ainda têm uma lista nossa (de três, de nove ou de uma versão anterior). */
async function magiasNasFichas() {
  let n = 0;
  for (const a of game.actors) for (const i of a.itemTypes?.deity ?? []) {
    const d = D.divindades.find(x => x.id === deus(i)); if (!d) continue; const quer = magiasDe(d, nove()), tem = i._source.system.spells;
    if (igual(tem, quer) || !(igual(tem, magiasDe(d)) || igual(tem, magiasDe(d, D.nove)) || (d.antigas ?? []).some(x => igual(tem, x)))) continue;
    await i.update({ "system.spells": foundry.data.operators.ForcedReplacement.create(quer) }); n++;
  }
  if (n) ui.notifications.info(`Reinos Esquecidos: ${n} ${n === 1 ? "ficha atualizada" : "fichas atualizadas"} com as magias da divindade.`);
}
/** Troca o emblema antigo das divindades que já estão nas fichas. Imagem que o Mestre escolheu à mão fica. */
async function imagensNasFichas(imgs) {
  for (const a of game.actors) for (const i of a.itemTypes?.deity ?? []) {
    const d = D.divindades.find(x => x.id === deus(i)), img = d && imagemNova(i.img, d, imgs[d.id]); if (img) await i.update({ img });
  }
}
export function marcarMexidas() {
  Hooks.on("preUpdateItem", (item, mud, op) => { if ([`world.${NOME}`, "world.povos-de-faerun"].includes(item.pack) && !op.reinos && ["name", "img", "system"].some(k => k in mud)) foundry.utils.setProperty(mud, `flags.${ID}.mexido`, true); });
}

/** Compêndios do sistema que só têm divindades: fora da lista de escolha e da aba de compêndios. */
const deGolarion = () => game.packs.filter(p => p.metadata.packageType === "system" && p.documentName === "Item" && p.index.size && p.index.every(i => i.type === "deity"));
export function esconderGolarion(sim = ajuste("esconder")) {
  for (const p of deGolarion()) { p.metadata.flags ??= {}; p.metadata.flags.pf2e = { ...(p.metadata.flags.pf2e ?? {}), skipABC: !!sim }; }
  const aba = raiz(ui.compendium?.element); if (aba) limparAba(aba);
}
export function limparAba(el) {
  const sim = ajuste("esconder"); for (const p of deGolarion()) el.querySelectorAll(`[data-pack="${p.collection}"]`).forEach(l => l.classList.toggle("reinos-escondido", sim));
}

/** A divindade no compêndio, pelo id dos dados. */
export async function docDa(id) { const p = pack(); if (!p) return null; const i = [...await p.getIndex({ fields: [`flags.${ID}.deus`] })].find(x => x.flags?.[ID]?.deus === id); return i ? p.getDocument(i._id) : null; }
export async function darDivindade(ator, id) {
  const doc = await docDa(id); if (!doc || !ator?.isOwner) return ui.notifications.warn("Não consegui pôr esta divindade na ficha.");
  const fonte = doc.toObject(); delete fonte._id; delete fonte.folder; fonte._stats = { ...(fonte._stats ?? {}), compendiumSource: doc.uuid };
  await ator.createEmbeddedDocuments("Item", [fonte]);
  ui.notifications.info(`${ator.name} agora segue ${doc.name}.`);
}
