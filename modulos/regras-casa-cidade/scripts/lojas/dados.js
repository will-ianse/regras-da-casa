// =============================================================================
// Lojas — dados: catálogos, moedas, compêndio, configurações
// =============================================================================

import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

export const SOCKET = `module.${MODULO}`;
export const PACK_PADRAO = "pf2e.equipment-srd";

const padroes = {};
let ajustesMundo = {};
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function registrarDadosLojas(aoMudar) {
  game.settings.register(MODULO, "lojas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
  game.settings.register(MODULO, "lojasAbertas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
  // cidade escolhida pelo Mestre para cada loja, e as que o grupo já conhece (null = ainda não anotado: vale a que está aberta)
  game.settings.register(MODULO, "lojasCidade", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
  game.settings.register(MODULO, "lojasConhecidas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
  game.settings.register(MODULO, "lojasVersoes", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MODULO, "encomendas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
  game.settings.register(MODULO, "lojaAprovacao", {
    name: "Lojas: pedidos passam pelo Mestre",
    hint: "Ligado: o pedido do jogador chega para você aprovar (com desconto opcional). Desligado: debita e entrega na hora.",
    scope: "world", config: true, type: Boolean, default: true
  });
}

/** Carrega os catálogos que vêm com o módulo (dados/lojas/<id>.json). */
export async function carregarPadroes() {
  if (!campanha.pasta) return; // só com um módulo de campanha ligado
  try { const r = await fetch(`${campanha.pasta}/lojas-ajustes.json`); if (r.ok) ajustesMundo = await r.json(); } catch { /* sem ajustes */ }
  for (const id of campanha.lojas) {
    try {
      const r = await fetch(`${campanha.pasta}/lojas/${id}.json`);
      if (r.ok) padroes[id] = await r.json();
    } catch (e) { console.warn(`${MODULO} | catálogo ${id} não carregou`, e); }
  }
}

export const lojaPadrao = (id) => padroes[id] ?? null;

/** Correções pontuais para lojas criadas no mundo (dados/lojas-ajustes.json), aplicadas uma vez. */
function aplicarAjusteMundo(e, a) {
  for (const [c, v] of Object.entries(a.campos ?? {})) e[c] = foundry.utils.deepClone(v);
  for (const [c, v] of Object.entries(a.camposSeVazio ?? {})) if (e[c] == null || e[c] === "") e[c] = v;
  if (a.artesao) e.artesao = { ...(e.artesao ?? {}), ...a.artesao };
  e.itens ??= []; e.secoes ??= [];
  for (const [iid, patch] of Object.entries(a.itens ?? {})) {
    const k = e.itens.findIndex(x => x.id === iid);
    if (k < 0) continue;
    if (patch === null) e.itens.splice(k, 1); else Object.assign(e.itens[k], patch);
  }
  for (const [iid, patch] of Object.entries(a.itensSeVazio ?? {})) {
    const x = e.itens.find(i => i.id === iid);
    if (x) for (const [c, v] of Object.entries(patch)) if (x[c] == null || x[c] === "") x[c] = v;
  }
  for (const [iid, { de, ...patch }] of Object.entries(a.itensTrocar ?? {})) {
    const x = e.itens.find(i => i.id === iid);
    if (x) for (const [c, v] of Object.entries(patch)) if (x[c] == null || x[c] === "" || x[c] === de) x[c] = v;
  }
  for (const it of a.novosItens ?? []) if (!e.itens.some(x => x.id === it.id)) e.itens.push(foundry.utils.deepClone(it));
  for (const s of a.novasSecoes ?? []) if (!e.secoes.some(x => x.id === s.id)) {
    const { depoisDe, ...sec } = s;
    const pos = depoisDe ? e.secoes.findIndex(x => x.id === depoisDe) : -1;
    e.secoes.splice(pos >= 0 ? pos + 1 : e.secoes.length, 0, sec);
  }
  for (const [sid, patch] of Object.entries(a.secoes ?? {})) {
    const k = e.secoes.findIndex(x => x.id === sid);
    if (k < 0) continue;
    if (patch === null) { if (!e.itens.some(x => x.secao === sid)) e.secoes.splice(k, 1); }
    else Object.assign(e.secoes[k], patch);
  }
}

/**
 * Catálogos do módulo ganham versões (campo "versao"). Se o Mestre já editou a loja
 * no mundo, as seções e itens novos (marcados "desde": N) entram na versão dele,
 * sem mexer no que ele mudou. "ajustes" de cada versão podem ocultar/mover itens,
 * preencher campos vazios, iniciar o caixa e criar uma carta de crédito para o grupo.
 */
export async function atualizarCatalogos() {
  if (!(game.users.activeGM?.isSelf ?? game.user.isGM)) return;
  const editadas = foundry.utils.deepClone(game.settings.get(MODULO, "lojas") ?? {});
  const versoes = foundry.utils.deepClone(game.settings.get(MODULO, "lojasVersoes") ?? {});
  const caixas = foundry.utils.deepClone(game.settings.get(MODULO, "caixas") ?? {});
  let mudouLojas = false, mudouCaixas = false;
  const resumo = [], cartas = [];
  for (const [id, p] of Object.entries(padroes)) {
    const e = editadas[id];
    const vp = Number(p.versao ?? 1);
    const de = Number(versoes[id] ?? e?.versaoPadrao ?? e?.versao ?? (e ? 1 : 0));
    if (de >= vp) continue;
    const aj = Object.entries(p.ajustes ?? {}).filter(([v]) => Number(v) > de).map(([, a]) => a);
    if (e) {
      e.secoes ??= []; e.itens ??= [];
      let n = 0;
      for (const s of p.secoes ?? []) if (Number(s.desde ?? 1) > de && !e.secoes.some(x => x.id === s.id)) {
        // entra logo depois da seção que vem antes dela no padrão
        const k = (p.secoes ?? []).indexOf(s), antes = (p.secoes ?? [])[k - 1]?.id;
        const pos = antes ? e.secoes.findIndex(x => x.id === antes) : -1;
        e.secoes.splice(pos >= 0 ? pos + 1 : e.secoes.length, 0, foundry.utils.deepClone(s));
      }
      for (const it of p.itens ?? []) if (Number(it.desde ?? 1) > de && !e.itens.some(x => x.id === it.id)) { e.itens.push(foundry.utils.deepClone(it)); n++; }
      for (const a of aj) {
        for (const oid of a.ocultar ?? []) { const x = e.itens.find(i => i.id === oid); if (x) x.oculto = true; }
        for (const [oid, sec] of Object.entries(a.mover ?? {})) { const x = e.itens.find(i => i.id === oid); if (x && e.secoes.some(z => z.id === sec)) x.secao = sec; }
        for (const [sid, nome] of Object.entries(a.renomearSecao ?? {})) { const x = e.secoes.find(z => z.id === sid); if (x) x.nome = nome; }
        for (const [c, v] of Object.entries(a.campos ?? {})) if (e[c] == null || e[c] === "") e[c] = v;
      }
      if (!e.categoria && p.categoria) e.categoria = p.categoria;
      e.versaoPadrao = vp;
      mudouLojas = true;
      resumo.push(`${e.nome}: ${n} item(ns) novo(s)`);
    }
    // caixa inicial e dívidas
    const cx = [p.caixaPadrao, ...aj.map(a => a.caixa)].filter(Boolean).at(-1);
    if (cx && !caixas[id]) { caixas[id] = { usar: true, somarVendas: true, ...cx, marca: game.time.worldTime }; mudouCaixas = true; }
    for (const a of aj) if (a.cartaGrupo) cartas.push({ id, valor: a.cartaGrupo });
    versoes[id] = vp;
  }
  for (const [id, a] of Object.entries(ajustesMundo)) {
    const chave = `ajuste:${id}`;
    if (Number(versoes[chave] ?? 0) >= Number(a.versao ?? 1)) continue;
    // "loja" aponta para outra loja (ex.: só o caixa de uma loja já revisada, sem reaplicar a revisão)
    const lid = a.loja ?? id;
    let e = editadas[lid];
    if (!e && padroes[lid]) e = editadas[lid] = foundry.utils.deepClone(padroes[lid]);
    if (!e) continue;
    aplicarAjusteMundo(e, a);
    if (a.caixa && !caixas[lid]?.usar) { caixas[lid] = { usar: true, somarVendas: true, ...a.caixa, marca: game.time.worldTime }; mudouCaixas = true; }
    versoes[chave] = Number(a.versao ?? 1);
    mudouLojas = true;
    resumo.push(`${e.nome}: revisada`);
  }
  if (mudouLojas) await game.settings.set(MODULO, "lojas", editadas);
  if (mudouCaixas) await game.settings.set(MODULO, "caixas", caixas);
  await game.settings.set(MODULO, "lojasVersoes", versoes);
  if (cartas.length) {
    const { criarCarta, cartasDaLoja } = await import("./compras.js");
    const grupo = fundoDoGrupo();
    for (const c of cartas) if (grupo && !cartasDaLoja(c.id).length) { await criarCarta(grupo, loja(c.id), c.valor); resumo.push(`carta de crédito de ${formatarPC(c.valor)} de ${loja(c.id)?.dono} para o grupo`); }
  }
  if (resumo.length) ui.notifications.info(`Lojas atualizadas — ${resumo.join("; ")}.`);
}

export function todasLojas() {
  const editadas = game.settings.get(MODULO, "lojas") ?? {};
  const ids = new Set([...Object.keys(padroes), ...Object.keys(editadas)]);
  return [...ids].map(id => editadas[id] ?? padroes[id]).filter(Boolean);
}
export const ENTRADA_REFORJAR = {
  id: "reforjar", secao: "cuidados", nome: "Reforjar", tipo: "servicoItem", alvo: "equipamento", acao: "reforjar",
  dias: 2, desc: "Refaz um item destruído: volta com todos os PV. Custa metade do preço do item (escudos, um quarto)."
};

export function loja(id) {
  const cat = (game.settings.get(MODULO, "lojas") ?? {})[id] ?? padroes[id] ?? null;
  // lojas que consertam também reforjam (vale para catálogos salvos antes do serviço existir)
  if (cat?.itens?.some(i => i.acao === "reparar") && !cat.itens.some(i => i.acao === "reforjar")) {
    const itens = [...cat.itens];
    itens.splice(itens.findIndex(i => i.acao === "reparar") + 1, 0, ENTRADA_REFORJAR);
    return { ...cat, itens };
  }
  return cat;
}
export async function salvarLoja(cat) {
  const todas = foundry.utils.deepClone(game.settings.get(MODULO, "lojas") ?? {});
  if (cat === null) return;
  todas[cat.id] = cat;
  await game.settings.set(MODULO, "lojas", todas);
}
export async function restaurarLoja(id) {
  const todas = foundry.utils.deepClone(game.settings.get(MODULO, "lojas") ?? {});
  delete todas[id];
  await game.settings.set(MODULO, "lojas", todas);
}
export const lojaAberta = (id) => !!(game.settings.get(MODULO, "lojasAbertas") ?? {})[id];
export async function abrirFecharLoja(id) {
  const a = foundry.utils.deepClone(game.settings.get(MODULO, "lojasAbertas") ?? {});
  a[id] = !a[id];
  if (a[id]) await marcarConhecida(id, true);   // abriu para os jogadores: o grupo passa a conhecer
  await game.settings.set(MODULO, "lojasAbertas", a);
  return a[id];
}
export const abertasAgora = () => game.settings.get(MODULO, "lojasAbertas") ?? {};
/** O grupo conhece a loja? Sem anotação, vale a que está aberta. */
export const conhecidasAgora = () => { const c = game.settings.get(MODULO, "lojasConhecidas") ?? {}, a = abertasAgora(); return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(c)])].map(id => [id, c[id] ?? !!a[id]])); };
export async function marcarConhecida(id, sim) { const c = { ...conhecidasAgora() }; if (c[id] === sim && id in (game.settings.get(MODULO, "lojasConhecidas") ?? {})) return; c[id] = sim; await game.settings.set(MODULO, "lojasConhecidas", c); }

// ---- Moedas (tudo em peças de cobre) ---------------------------------------
export function paraPC(p) {
  if (p == null) return 0;
  if (typeof p === "number") return p;
  return (p.pp ?? 0) * 1000 + (p.gp ?? 0) * 100 + (p.sp ?? 0) * 10 + (p.cp ?? 0);
}
export function formatarPC(cp) {
  cp = Math.max(0, Math.round(cp));
  if (!cp) return "grátis";
  const po = Math.floor(cp / 100), pp = Math.floor((cp % 100) / 10), pc = cp % 10;
  return [po && `${po} po`, pp && `${pp} pp`, pc && `${pc} pc`].filter(Boolean).join(" ");
}
export const emMoedas = (cp) => ({ gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 });
export function saldoPC(actor) {
  const c = actor?.inventory?.currency ?? actor?.inventory?.coins;
  if (!c) return null;
  if (typeof c.copperValue === "number") return c.copperValue;
  return paraPC(c);
}

// ---- Itens do compêndio (por slug, com nome como reserva) -------------------
/** Slug como o PF2e faz a partir do nome ("Crafter's Eyepiece" → "crafters-eyepiece"). */
export const slugDe = (s) => s ? String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "";
const indices = {};
export async function resolverItem(ref) {
  if (!ref) return null;
  if (ref.uuid) {
    const d = await fromUuid(ref.uuid);
    return d ? { uuid: d.uuid, nome: d.name, img: d.img, precoCp: paraPC(d.system?.price?.value), nivel: d.system?.level?.value ?? 0 } : null;
  }
  const pack = game.packs.get(ref.pack ?? PACK_PADRAO);
  if (!pack) return null;
  indices[pack.collection] ??= await pack.getIndex({ fields: ["system.slug", "system.price", "system.level", "img"] });
  const idx = indices[pack.collection];
  let e = ref.slug ? (idx.find(i => i.system?.slug === ref.slug) ?? idx.find(i => slugDe(i.name) === ref.slug || slugDe(i.originalName) === ref.slug)) : null;
  if (!e && ref.nome) e = idx.find(i => norm(i.name) === norm(ref.nome) || norm(i.originalName) === norm(ref.nome));
  if (!e) return null;
  return {
    uuid: e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`,
    nome: e.name, img: e.img,
    precoCp: paraPC(e.system?.price?.value),
    nivel: e.system?.level?.value ?? 0
  };
}

// ---- Personagens -------------------------------------------------------------
export const personagensDoGrupo = () =>
  game.actors.filter(a => a.type === "character" && a.hasPlayerOwner).sort((a, b) => a.name.localeCompare(b.name));
export const fundoDoGrupo = () => game.actors.party ?? game.actors.find(a => a.type === "party");
export function meuPersonagem() {
  if (game.user.character) return game.user.character;
  return personagensDoGrupo().find(a => a.isOwner) ?? null;
}

/** Itens de um personagem que servem de alvo para um serviço (arma, armadura, escudo). */
export function itensAlvo(actor, alvo) {
  if (!actor) return [];
  const tipos = {
    arma: ["weapon"], armadura: ["armor"], escudo: ["shield"],
    armaOuArmadura: ["weapon", "armor", "shield"], equipamento: ["weapon", "armor", "shield"]
  }[alvo] ?? ["weapon", "armor", "shield"];
  return actor.items.filter(i => tipos.includes(i.type) && !i.system?.traits?.value?.includes?.("unarmed"));
}
