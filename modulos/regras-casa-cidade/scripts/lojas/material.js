// =============================================================================
// Lojas — encomenda com material (ex.: espada longa de ferro frio)
//   • Arma, armadura ou escudo fabricado (com prazo) pode ser pedido num material
//     da mesma família do material comum do item (metal, madeira, couro, tecido).
//   • Quanto gasta, preço e prazo vêm da calculadora de forja da Durabilidade.
//   • A matéria-prima sai do estoque da loja (lingotes e pedaços do compêndio da
//     Durabilidade à venda na loja) e, se faltar, da ficha de quem recebe o item.
// =============================================================================

import { resolverItem } from "./dados.js";
import { tempoDoDoc } from "./forja.js";
import { decimos, decimosDaForma, planoLinha, descontoJogadorPC, consumir } from "./material-plano.js";

const DUR = "rotr-durabilidade";
const TIPOS = ["weapon", "armor", "shield"];

export const apiDur = () => { const m = game.modules.get(DUR); return m?.active ? m.api : null; };
const entrada = (cat, id) => cat?.itens?.find(i => i.id === id) ?? null;
const flagCompendio = (doc) => doc?.flags?.[DUR]?.compendio ?? null;

/** Documento do item de uma entrada da loja. */
export async function docDaEntrada(e) {
  if (!e?.item) return null;
  const r = await resolverItem(e.item);
  return r ? fromUuid(r.uuid).catch(() => null) : null;
}

/** A entrada pode ser encomendada em outro material? (arma/armadura/escudo fabricado, com prazo) */
/** A loja faz encomenda em material? Escolha do editor; sem escolha, sim se vende matéria-prima da Durabilidade. */
export function trabalhaComMateriais(cat) {
  if (typeof cat?.materiais === "boolean") return cat.materiais;
  return (cat?.itens ?? []).some(e => e.item && JSON.stringify(e.item).includes(DUR));
}

export function aceitaMaterial(e, doc, cat = null) {
  const A = apiDur();
  if (cat && !trabalhaComMateriais(cat)) return false;
  return !!(A?.forja && A.materiais && e?.tipo === "item" && !e.magia && e.acao == null && Number(e.dias) > 0
    && e.estoque == null && doc && TIPOS.includes(doc.type));
}

/** Cópia temporária do item, já no material escolhido (não grava nada). */
function noMaterial(doc, id) {
  const src = doc.toObject();
  foundry.utils.setProperty(src, `flags.${DUR}.material`, id);
  return new CONFIG.Item.documentClass(src);
}

/** Lingotes e pedaços à venda na loja → Map(material → fontes). */
export async function fontesDaLoja(cat) {
  const out = new Map();
  for (const e of cat?.itens ?? []) {
    if (!e.item || !JSON.stringify(e.item).includes(DUR)) continue;
    const doc = await docDaEntrada(e);
    const f = flagCompendio(doc), dec = decimosDaForma(f?.forma);
    if (!f?.material || !dec) continue;
    if (!out.has(f.material)) out.set(f.material, []);
    out.get(f.material).push({ id: e.id, dec, tem: e.estoque == null ? Infinity : Number(e.estoque) || 0, nome: e.nome });
  }
  return out;
}

/** Lingotes e pedaços na ficha → Map(material → fontes). */
export function fontesDoAtor(ator) {
  const out = new Map();
  for (const it of ator?.items ?? []) {
    const f = flagCompendio(it), dec = decimosDaForma(f?.forma);
    if (!f?.material || !dec) continue;
    if (!out.has(f.material)) out.set(f.material, []);
    out.get(f.material).push({ id: it.id, dec, tem: Number(it.system?.quantity ?? 1) || 0, nome: it.name });
  }
  return out;
}

const somaDec = (fontes) => (fontes ?? []).reduce((s, f) => s + (f.tem === Infinity ? Infinity : f.tem * f.dec), 0);

/** Materiais que dá para escolher: da mesma família do item, que a loja ou a ficha têm. */
export function opcoesMaterial(doc, daLoja, doAtor) {
  const A = apiDur();
  const fam = A?.materiais?.doItem?.(doc)?.familia;
  if (!fam) return [];
  const ids = new Set([...daLoja.keys(), ...doAtor.keys()]);
  return [...ids].map(id => A.materiais.material(id)).filter(m => m && !m.comum && m.familia === fam)
    .map(m => ({ id: m.id, nome: A.materiais.nome?.(m) ?? m.base, naLoja: somaDec(daLoja.get(m.id)), seus: somaDec(doAtor.get(m.id)) }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/** Preço a mais, matéria-prima e prazo do item no material escolhido. */
export function infoMaterial(cat, doc, id) {
  const A = apiDur();
  const m = A?.materiais?.material(id);
  if (!m || !doc) return null;
  const tmp = noMaterial(doc, id);
  const chassi = A.forja.etapasDoItem(tmp).find(x => x.chassi);
  if (!chassi?.mp) return null;
  // Mesma conta da calculadora de forja: valor do chassi = preço do PF2e + parte do material
  const v = tmp._source?.system?.price?.value ?? {};
  const precoBase = Number(v.gp ?? 0) + Number(v.sp ?? 0) / 10 + Number(v.cp ?? 0) / 100 + Number(v.pp ?? 0) * 10;
  const addPO = Math.max(0, Number(chassi.valor) - precoBase);
  const t = tempoDoDoc(cat, tmp);
  return {
    id, nome: A.materiais.nome?.(m) ?? m.base, material: m, nivel: chassi.nivel,
    addCp: Math.round((Number(addPO) || 0) * 100),
    precisaDec: decimos(chassi.mp.volume), porVolume: Number(chassi.mp.porVolume) || 0,
    mp: chassi.mp, dias: t?.dias ?? null, impedimentos: t?.impedimentos ?? [], avisos: t?.avisos ?? []
  };
}

/** Preço a mais (pc, por unidade) de uma linha com material. */
export async function extraMaterialPC(e, linha, cat) {
  if (!linha?.material) return 0;
  const doc = await docDaEntrada(e);
  if (!aceitaMaterial(e, doc, cat)) return 0;
  return infoMaterial(cat, doc, linha.material)?.addCp ?? 0;
}

/**
 * Plano do pedido inteiro, na ordem das linhas (a 2ª espada usa o que sobrou da 1ª).
 * → array alinhado às linhas: null ou { info, plano, desconto, ator, daLoja, doJogador }
 */
export async function planoDoPedido(cat, linhas) {
  const loja = await fontesDaLoja(cat);
  const atores = new Map();
  const out = [];
  for (const l of linhas ?? []) {
    const e = entrada(cat, l.entrada);
    const doc = l.material ? await docDaEntrada(e) : null;
    const info = doc && aceitaMaterial(e, doc, cat) ? infoMaterial(cat, doc, l.material) : null;
    if (!info) { out.push(null); continue; }
    const ator = game.actors.get(l.para) ?? null;
    if (!atores.has(l.para)) atores.set(l.para, fontesDoAtor(ator));
    const fj = atores.get(l.para).get(l.material) ?? [], fl = loja.get(l.material) ?? [];
    const plano = planoLinha({ precisaDec: info.precisaDec, qtd: l.qtd || 1, loja: fl, jogador: fj, meusPrimeiro: !!l.meusPrimeiro });
    loja.set(l.material, consumir(fl, plano.daLoja));
    atores.get(l.para).set(l.material, consumir(fj, plano.doJogador));
    const nomeDe = (lista) => (u) => ({ ...u, nome: lista.find(f => f.id === u.id)?.nome ?? "?" });
    out.push({
      info, plano, ator,
      desconto: descontoJogadorPC(plano.decJogadorUtil, plano.precisa, info.porVolume),
      daLoja: plano.daLoja.map(nomeDe(fl)), doJogador: plano.doJogador.map(nomeDe(fj))
    });
  }
  return out;
}

/** "1× Lingote… da loja; 2× Pedaço… seus" */
export function textoPlano(x) {
  if (!x) return "";
  const lista = (us) => us.map(u => `${u.qtd}× ${u.nome}`).join(", ");
  const partes = [];
  if (x.daLoja.length) partes.push(`${lista(x.daLoja)} da loja`);
  if (x.doJogador.length) partes.push(`${lista(x.doJogador)} de ${x.ator?.name ?? "quem recebe"}`);
  return partes.join("; ");
}

/** Falta matéria-prima? Texto para avisar (ou ""). */
export function textoFalta(x) {
  if (!x?.plano?.falta) return "";
  const f = x.plano.falta, lg = Math.floor(f / 10), pd = f % 10;
  const pl = (n, nome) => `${n} ${n > 1 ? nome.split(" ").map(w => `${w}s`).join(" ") : nome}`;
  const qto = [lg ? pl(lg, x.info.mp.nome ?? "lingote") : "", pd ? pl(pd, x.info.mp.nomePedaco ?? "pedaço") : ""].filter(Boolean).join(" e ");
  return `Falta ${qto || `${f / 10} de Volume`} de ${x.info.nome}: traga para a ficha de ${x.ator?.name ?? "quem recebe"}.`;
}

/** Mestre: tira da ficha os lingotes e pedaços que o jogador entregou. */
export async function consumirDoJogador(planos) {
  for (const x of planos ?? []) {
    if (!x?.ator || !x.doJogador.length) continue;
    const apagar = [], mudar = [];
    for (const u of x.doJogador) {
      const it = x.ator.items.get(u.id);
      if (!it) continue;
      const resto = Number(it.system?.quantity ?? 1) - u.qtd;
      resto > 0 ? mudar.push({ _id: it.id, "system.quantity": resto }) : apagar.push(it.id);
    }
    if (mudar.length) await x.ator.updateEmbeddedDocuments("Item", mudar);
    if (apagar.length) await x.ator.deleteEmbeddedDocuments("Item", apagar);
  }
}

/** Dados do item entregue: material do PF2e (ferro frio, prata… com as regras do sistema) + material da Durabilidade. */
export function aplicarMaterialNoItem(dados, materialId) {
  const A = apiDur();
  const m = A?.materiais?.material(materialId);
  if (!m) return dados;
  const pf = A.materiais.pf2eDe?.(m);
  if (pf) foundry.utils.setProperty(dados, "system.material", pf);
  foundry.utils.setProperty(dados, `flags.${DUR}.material`, m.id);
  dados.name = `${dados.name} — ${A.materiais.nome?.(m) ?? m.base}`;
  return dados;
}

/** Nome do material para chats e encomendas. */
export const nomeDoMaterial = (id) => { const A = apiDur(), m = A?.materiais?.material(id); return m ? (A.materiais.nome?.(m) ?? m.base) : ""; };

