// =============================================================================
// Livros — o compêndio "Livros da casa" (gerado pelo módulo a partir de
// dados/livros.json, com o que houver nos compêndios instalados) e os itens-livro.
// Item-livro = equipamento com a flag `livro`: { id, tipo, caps: [{ id, nome, itens, pericias, talento }] }
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { filtrarIndice, nivelDe, periciasDoCapitulo, talentoDoCapitulo, precoSugerido, nivelSugerido, noCenario, CENARIOS, pastaDoLivro, repartir } from "./regras.js";
import { cenario, fontesDeLivros } from "./lore.js";

export const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
export const TIPOS = {
  receitas: { nome: "Livro de receitas", icone: "fa-hammer", pasta: "Receitas de crafting", antiga: "Receitas" },
  culinaria: { nome: "Livro de cozinha", icone: "fa-utensils", pasta: "Receitas de cozinha" },
  bestiario: { nome: "Livro de bestiário", icone: "fa-dragon", pasta: "Bestiários" },
  leitura: { nome: "Livro de leitura", icone: "fa-feather", pasta: "Leituras" }
};
const NOME = "livros-da-casa", CAPAS = "icons/sundries/books/";
export const capa = (img) => (!img ? `${CAPAS}book-worn-brown.webp` : img.includes("/") ? img : `${CAPAS}${img}.webp`);
/** Receita de cozinha no formato dos livros. */
export const itemDeReceita = (r) => ({ u: `receita:${r.criatura}--${r.metodo}`, n: r.nome, l: Number(r.nivel) || 0, i: cozinha()?.mostrar(r).img ?? "icons/consumables/food/plate-steak-grilled-brown-green.webp", t: [], r: "common", c: r });
/** A cozinha do módulo do grupo, se estiver ligada. */
export const cozinha = () => game.modules.get(MODULO)?.api?.cozinha ?? null;
export const lerLivro = (item) => item?.getFlag?.(MODULO, "livro") ?? null;
export const packLivros = () => game.packs.get(`world.${NOME}`) ?? null;

// ---- Fontes -------------------------------------------------------------------
const FONTES = { itens: ["pf2e.equipment-srd"], criaturas: ["pf2e.pathfinder-monster-core", "pf2e.pathfinder-monster-core-2"] };
// Assuntos com poucas criaturas procuram também nos outros bestiários gerais (`amplo`)
const AMPLAS = [...FONTES.criaturas, ...["pathfinder-npc-core", "pathfinder-bestiary", "pathfinder-bestiary-2", "pathfinder-bestiary-3", "book-of-the-dead-bestiary", "howl-of-the-wild-bestiary", "battlecry-bestiary", "lost-omens-bestiary", "rage-of-elements-bestiary"].map(p => `pf2e.${p}`)];
const CAMPOS = {
  itens: ["system.traits.value", "system.traits.rarity", "system.level.value", "system.category", "system.usage.value", "system.group", "system.specific"],
  criaturas: ["system.traits.value", "system.traits.rarity", "system.details.level.value"]
};
export const fontesPossiveis = () => game.packs.filter(p => p.metadata.type === "Actor" && p.index.size && !/iconics|pregens|vehicles|hazards/.test(p.collection))
  .map(p => ({ id: p.collection, nome: p.title })).sort((a, b) => a.nome.localeCompare(b.nome));

/** Procura nos compêndios (ou nas fichas do mundo) o que a regra pede. */
export async function procurar(tipo, regra) {
  const que = tipo === "receitas" ? "itens" : "criaturas", out = [];
  for (const id of regra.fontes?.length ? regra.fontes : regra.amplo && que === "criaturas" ? AMPLAS : FONTES[que]) {
    if (id === "mundo") { out.push(...game.actors.filter(a => a.type === "npc").map(a => ({ name: a.name, type: a.type, img: a.img, uuid: a.uuid, system: a.system }))); continue; }
    const pack = game.packs.get(id); if (!pack) continue;
    out.push(...[...await pack.getIndex({ fields: CAMPOS[que] })].map(e => ({ ...e, uuid: e.uuid ?? pack.getUuid(e._id) })));
  }
  return filtrarIndice(out, tipo === "receitas" ? regra : { ...regra, tipos: ["npc"] }).map(resumo);
}
const resumo = (e) => ({ u: e.uuid, n: e.name, l: nivelDe(e), i: e.img, t: [...(e.system?.traits?.value ?? [])], r: e.system?.traits?.rarity ?? "common" });
export const resumoDoDoc = (d) => resumo({ uuid: d._stats?.compendiumSource && d.documentName === "Item" ? d._stats.compendiumSource : d.uuid, name: d.name, img: d.img, system: d.system });

/** Capítulo pronto para guardar (os traços só servem para as contas). */
export function fecharCapitulo(tipo, c) {
  const tracos = c.itens.map(i => i.t ?? []);
  return { id: c.id || foundry.utils.randomID(6), nome: c.nome || "Capítulo", itens: c.itens.map(({ u, n, l, i, t, r, c: rec }) => ({ u, n, l, i, t, r, ...(rec ? { c: rec } : {}) })), ...(typeof c.lore === "string" ? { lore: c.lore } : {}),
    ...(["leitura", "culinaria"].includes(tipo) ? {} : tipo === "bestiario" ? { pericias: periciasDoCapitulo(tracos) } : { talento: talentoDoCapitulo(tracos) }) };
}

/** Dados do Item a partir do livro { id, tipo, nome, img, texto, preco, nivel, caps }. */
export function dadosDoItem(l) {
  const caps = l.caps.filter(c => c.itens.length || l.tipo === "leitura" || c.lore).map(c => fecharCapitulo(l.tipo, c)), niveis = caps.flatMap(c => c.itens.map(i => i.l));
  const nivel = Number.isFinite(l.nivel) ? l.nivel : nivelSugerido(l.tipo, niveis), po = Number.isFinite(l.preco) ? l.preco : Math.round(precoSugerido(l.tipo, niveis) * (l.fator || 1));
  const uso = l.tipo === "culinaria" ? "Quem lê copia as receitas do capítulo para o caderno da cozinha do acampamento." : l.tipo === "leitura" ? "Para ler com calma, de preferência perto do fogo." : l.tipo === "receitas" ? "Cada capítulo estudado por um dia de folga ensina as fórmulas dele." : "Ler um capítulo põe as criaturas no bestiário, com o que se sabe por alto. Estudar (um teste) dá certeza.";
  return {
    name: l.nome, type: "equipment", img: capa(l.img),
    system: {
      level: { value: nivel }, price: { value: { gp: Math.floor(po), sp: Math.round((po % 1) * 10) } }, bulk: { value: 0.1 }, usage: { value: "held-in-two-hands" },
      traits: { value: [], rarity: l.raridade || "common" },
      description: { value: `${l.texto ? `<p><em>${esc(l.texto)}</em></p>` : ""}<p><a class="rotr-livro-abrir"><i class="fa-solid fa-book-open"></i> Abrir o livro</a></p><ul>${caps.map(c => `<li>${esc(c.nome)}${c.itens.length ? ` (${c.itens.length})` : ""}</li>`).join("")}</ul><p>${uso}</p>` }
    },
    flags: { [MODULO]: { livro: { id: l.id, tipo: l.tipo, texto: l.texto ?? "", caps, ...(typeof l.pre === "string" ? { pre: l.pre } : {}), ...(typeof l.autor === "string" ? { autor: l.autor } : {}), ...(l.feito ? { feito: true } : {}), ...(l.pasta ? { pasta: l.pasta } : {}), ...(l.versao ? { versao: l.versao } : {}) } } }
  };
}

// ---- Compêndio -----------------------------------------------------------------
async function garantirPack() {
  const p = packLivros(); if (p) return p;
  return foundry.documents.collections.CompendiumCollection.createCompendium({ label: "Livros da casa", name: NOME, type: "Item" });
}
/** A pasta de um livro: a do tipo e, dentro dela, a do assunto. Cria o que faltar. */
async function pastaDe(pack, l) {
  const t = TIPOS[l.tipo], op = { pack: pack.collection }, cor = { receitas: "#7a4a1e", culinaria: "#8a3b2a", bestiario: "#3f5a34", leitura: "#3b4a6b" }[l.tipo]; let raiz = pack.folders.find(f => f.name === t.pasta && !f.folder);
  if (!raiz) { raiz = t.antiga && pack.folders.find(f => f.name === t.antiga && !f.folder); if (raiz) await raiz.update({ name: t.pasta, color: cor }, op); else raiz = await Folder.implementation.create({ name: t.pasta, type: "Item", color: cor }, op); }
  const sub = pastaDoLivro(l); if (!sub) return raiz; const ja = pack.folders.find(f => f.name === sub && (!f.folder || f.folder.id === raiz.id) && f !== raiz); if (!ja) return Folder.implementation.create({ name: sub, type: "Item", folder: raiz.id }, op); if (ja.folder?.id !== raiz.id) await ja.update({ folder: raiz.id }, op); return ja;
}
/** Põe cada livro na pasta do assunto. Os que o Mestre tirou da pasta do tipo ficam onde ele pôs. */
async function arrumarPastas(pack) {
  const raizes = new Set(Object.values(TIPOS).flatMap(t => [t.pasta, t.antiga]).filter(Boolean)), muda = [];
  for (const d of await pack.getDocuments()) { const l = lerLivro(d); if (!l || d.folder && !raizes.has(d.folder.name) && !(!d.folder.folder && d.folder.name === pastaDoLivro(l))) continue; const p = await pastaDe(pack, l); if (d.folder?.id !== p.id) muda.push({ _id: d.id, folder: p.id }); }
  if (muda.length) await foundry.utils.getDocumentClass("Item").updateDocuments(muda, { pack: pack.collection });
}
/** Grava o livro no compêndio (novo ou no lugar do que tem o mesmo id). */
export async function gravarLivro(l) {
  const pack = await garantirPack(), dados = dadosDoItem(l), ja = (await pack.getDocuments()).find(d => lerLivro(d)?.id === l.id);
  if (ja) {
    const { flags, ...resto } = dados;
    await ja.update({ ...resto, folder: (await pastaDe(pack, l)).id, [`flags.${MODULO}.livro`]: foundry.data.operators.ForcedReplacement.create(flags[MODULO].livro) });
    return ja;
  }
  const Item_ = foundry.utils.getDocumentClass("Item");
  return Item_.create({ ...dados, folder: (await pastaDe(pack, l)).id }, { pack: pack.collection });
}
export const apagarLivro = async (id) => (await packLivros()?.getDocuments() ?? []).find(d => lerLivro(d)?.id === id)?.delete();

export function registrarDadosLivros(aoMudar) {
  game.settings.register(MODULO, "livrosVersao", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.register(MODULO, "livrosFontes", { scope: "world", config: false, type: String, default: "" }); // "modulo:versão|modulo:versão" da última montagem
  game.settings.register(MODULO, "livrosCenario", {
    name: "Livros da casa: mundo da campanha", hint: "Muda as histórias, os nomes, os preços e a raridade dos livros do módulo. Livros que você editou não mudam.",
    scope: "world", config: true, type: String, choices: CENARIOS, default: "golarion", onChange: () => { sincronizarLivros({ forcar: true }).catch(e => console.error("rotr | livros", e)); aoMudar?.(); }
  });
}

/** Mestre ativo, ao abrir o mundo: cria o compêndio e os livros do módulo (ou atualiza se saiu versão nova). */
export async function sincronizarLivros({ forcar = false } = {}) {
  if (!ligada("livros") || !game.users.activeGM?.isSelf) return 0;
  const dados = { versao: 0, livros: [] }, marca = [];
  for (const f of fontesDeLivros()) {
    try { const d = await (await fetch(`modules/${f.mod}/${f.livros}?v=${Date.now()}`)).json(); dados.livros.push(...d.livros); marca.push(`${f.mod}:${d.versao}`); if (f.mod === "regras-casa-bestiario") dados.versao = d.versao; } catch (e) { console.warn(`rotr | livros de ${f.mod}`, e); if (f.mod === MODULO) return 0; }
  }
  const agora = marca.join("|"), antes = game.settings.get(MODULO, "livrosFontes") || `${MODULO}:${game.settings.get(MODULO, "livrosVersao")}`;
  if (!forcar && packLivros() && antes === agora) return 0;
  ui.notifications.info("Montando os livros da casa…");
  const pack = await garantirPack(), cen = cenario(), criar = [], mudar = [];
  const existentes = new Map((await pack.getDocuments()).map(d => [lerLivro(d)?.id, d])), Item_ = foundry.utils.getDocumentClass("Item");
  // Livros do módulo que saíram da lista (e o Mestre não mexeu) saem do compêndio
  const sobra = [...existentes].filter(([id, d]) => lerLivro(d)?.versao && !lerLivro(d).feito && !dados.livros.some(x => x.id === id)).map(([, d]) => d.id);
  if (sobra.length) await Item_.deleteDocuments(sobra, { pack: pack.collection });
  for (const bruto of dados.livros) {
    const def = noCenario(bruto, cen), ja = existentes.get(def.id);
    if (lerLivro(ja)?.feito) continue; // o Mestre mexeu: fica como ele deixou
    let caps = []; for (const [i, c] of def.caps.entries()) caps.push({ id: `c${i + 1}`, nome: c.nome, itens: c.receitas ? c.receitas.map(itemDeReceita) : c.regra ? await procurar(def.tipo, { ...c.regra, ...(c.cen?.[cen] ?? {}) }) : [] });
    if (def.repartir) caps = caps.flatMap(c => repartir(c)).map((c, i) => ({ ...c, id: `c${i + 1}` }));
    if (def.tipo !== "leitura" && !caps.some(c => c.itens.length)) continue;
    const { flags, ...resto } = dadosDoItem({ ...def, caps, versao: dados.versao });
    if (ja) mudar.push({ _id: ja.id, ...resto, [`flags.${MODULO}.livro`]: foundry.data.operators.ForcedReplacement.create(flags[MODULO].livro) });
    else criar.push({ ...resto, flags, folder: (await pastaDe(pack, def)).id });
  }
  if (criar.length) await Item_.createDocuments(criar, { pack: pack.collection });
  if (mudar.length) await Item_.updateDocuments(mudar, { pack: pack.collection });
  await arrumarPastas(pack);
  await game.settings.set(MODULO, "livrosVersao", dados.versao); await game.settings.set(MODULO, "livrosFontes", agora);
  ui.notifications.info(`${criar.length + mudar.length} livros no compêndio "Livros da casa" (${CENARIOS[cen]}).`);
  return criar.length + mudar.length;
}
