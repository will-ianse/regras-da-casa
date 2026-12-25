// =============================================================================
// Construtor de encontros — dados e o que mexe na cena. Só o Mestre.
// Os encontros guardados moram num diário escondido (como os eventos do Mestre no
// calendário): os jogadores não veem, mas o Foundry manda o documento ao navegador.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { medir } from "./leitura.js";
import { papelDe, marcaDe, PAPEIS } from "./papeis.js";
import { nivelAjustado } from "./posicoes.js";

const VAZIO = () => ({ encontros: [], papeis: {} });
const diario = () => game.journal.find(j => j.getFlag(MODULO, "encontros")) ?? null;
export function dados() { try { return { ...VAZIO(), ...JSON.parse(diario()?.getFlag(MODULO, "encontros") ?? "{}") }; } catch { return VAZIO(); } }
let fila = Promise.resolve();
export function gravar(fn) {
  const r = fila.then(async () => {
    const d = dados(), res = await fn(d), texto = JSON.stringify(d), j = diario();
    if (j) await j.setFlag(MODULO, "encontros", texto); else await JournalEntry.create({ name: "Encontros (Mestre)", ownership: { default: 0 }, flags: { [MODULO]: { encontros: texto } }, pages: [{ name: "Leia-me", type: "text", text: { content: "<p>Guarda os encontros da Oficina do Mestre. Não apague.</p>" } }] }, { renderSheet: false });
    return res;
  });
  fila = r.catch(e => { console.error("rotr | encontros", e); ui.notifications.error("Encontros: não deu para gravar (veja o console)."); }); return r;
}
export const novo = () => ({ id: foundry.utils.randomID(10), nome: "Encontro novo", itens: [], modo: "guarda", min: 30, grupo: null, cena: null, entrada: null, area: null, pos: {}, posto: null });
export const guardar = (e) => gravar(d => { const i = d.encontros.findIndex(x => x.id === e.id), c = foundry.utils.deepClone({ ...e, em: Date.now() }); if (i < 0) d.encontros.push(c); else d.encontros[i] = c; });
export const apagar = (id) => gravar(d => { d.encontros = d.encontros.filter(x => x.id !== id); });
/** Papel que o Mestre escolheu para esta criatura, sempre que ela aparecer. null = volta ao palpite. */
export const lembrarPapel = (chave, papel) => gravar(d => { if (papel in PAPEIS) d.papeis[chave] = papel; else delete d.papeis[chave]; });

// ---- Grupo e conta de XP (a conta é a do PF2e) --------------------------------------------------
export function grupoDe(e) { if (e?.grupo) return { ...e.grupo, mao: true }; const l = (game.actors.party?.members ?? []).filter(a => a.type === "character").map(a => Number(a.level) || 1); return l.length ? { n: l.length, nivel: Math.round(l.reduce((s, x) => s + x, 0) / l.length) } : null; }
const PERIGO = { trivial: "trivial", low: "baixo", moderate: "moderado", severe: "severo", extreme: "extremo" };
export function conta(e) {
  const g = grupoDe(e); if (!g || !e.itens.length || !game.pf2e?.gm?.calculateXP) return null; const vezes = (l, f) => l.flatMap(i => Array(i.qtd).fill(f(i)));
  const r = game.pf2e.gm.calculateXP(g.nivel, g.n, vezes(e.itens.filter(i => i.tipo !== "hazard"), i => nivelAjustado(i.nivel, i.ajuste)), vezes(e.itens.filter(i => i.tipo === "hazard"), i => ({ level: i.nivel, isComplex: i.complexo, system: { details: { level: { value: i.nivel }, isComplex: i.complexo } } })), { proficiencyWithoutLevel: false });
  return { xp: r.xpPerPlayer, perigo: r.rating, nome: PERIGO[r.rating] ?? r.rating };
}

// ---- Criaturas --------------------------------------------------------------------------------
export const chaveDaFicha = (a) => a._stats?.compendiumSource ?? a.uuid;
export function itemDe(a, extra = {}) {
  if (!["npc", "hazard"].includes(a?.type)) return null; const t = a.prototypeToken, perigo = a.type === "hazard", m = perigo ? null : medir(a);
  return { id: foundry.utils.randomID(8), uuid: a.uuid, chave: chaveDaFicha(a), nome: a.name, img: t?.texture?.src || a.img, tipo: a.type, complexo: !!a.system.details?.isComplex, nivel: a.level ?? 0, tam: Math.max(1, Math.ceil(t?.flags?.pf2e?.linkToActorSize !== false ? a.system.traits?.size?.tokenDimensions?.width ?? t?.width ?? 1 : t?.width ?? 1)), qtd: 1, ajuste: 0, alcance: m?.alcance ?? 0, auto: perigo ? null : papelDe(m), papel: null, tokens: [], ...extra };
}
export const papelAtual = (i, papeis) => i.tipo === "hazard" ? null : i.papel ?? papeis[i.chave] ?? i.auto?.papel ?? "frente";
/** Uma unidade por token: { id: "item#n", item, papel, marca, tam… }. */
export function unidades(e, papeis = dados().papeis) { const g = grupoDe(e); return e.itens.flatMap(i => Array.from({ length: i.qtd }, (_, n) => ({ id: `${i.id}#${n}`, item: i, n, nome: i.nome, papel: papelAtual(i, papeis), marca: i.tipo === "hazard" ? null : marcaDe(nivelAjustado(i.nivel, i.ajuste), g?.nivel), tam: i.tam, alcance: i.alcance, perigo: i.tipo === "hazard" }))); }

/** Tokens de monstros já escolhidos na cena viram linhas do encontro (sem criar nada). */
export function dosTokens(e, tokens) {
  const ja = new Set(e.itens.flatMap(i => i.tokens)); let n = 0;
  for (const t of tokens) { const a = t.actor; if (!a || ja.has(t.id) || a.hasPlayerOwner || a.system.details?.alliance === "party") continue; const mesmo = e.itens.find(i => i.tokens.length && i.uuid === (t.baseActor?.uuid ?? a.uuid) && i.nivel === a.level); if (mesmo) { mesmo.tokens.push(t.id); mesmo.qtd++; } else { const i = itemDe(a, { uuid: t.baseActor?.uuid ?? a.uuid, tokens: [t.id], tam: Math.max(1, Math.ceil(t.width)) }); if (!i) continue; e.itens.push(i); } n++; }
  return n;
}

// ---- Na cena ----------------------------------------------------------------------------------
async function fichaDoMundo(i) {
  const a = await fromUuid(i.uuid); if (!a) throw new Error(`A ficha de ${i.nome} não existe mais.`); if (!a.pack) return a;
  const nome = "Criaturas dos encontros", pasta = game.folders.find(f => f.type === "Actor" && f.name === nome) ?? await Folder.create({ name: nome, type: "Actor" });
  return game.actors.find(x => x.folder === pasta && x._stats?.compendiumSource === a.uuid) ?? game.actors.importFromCompendium(game.packs.get(a.pack), a.id, { folder: pasta.id }, { renderSheet: false });
}
export const nossos = (e, cena = canvas.scene) => cena.tokens.filter(t => t.getFlag(MODULO, "encontro") === e.id);
export const emCombate = (e) => nossos(e).some(t => t.combatant);
/** Cria os tokens escondidos nos lugares escolhidos. Os que já eram da cena só mudam de lugar. */
export async function porNaCena(e) {
  const cena = canvas.scene, s = cena.grid.size, us = unidades(e).filter(u => e.pos[u.id]), criar = [], mover = [], ajustes = new Map();
  for (const u of us) {
    const [x, y] = e.pos[u.id], i = u.item, velho = i.tokens[u.n]; if (velho) { if (cena.tokens.has(velho)) mover.push({ _id: velho, x: x * s, y: y * s }); continue; }
    const a = await fichaDoMundo(i), solto = i.qtd > 1 || i.ajuste, t = await a.getTokenDocument({ x: x * s, y: y * s, hidden: true, ...(solto ? { actorLink: false } : {}) }, { parent: cena }), o = t.toObject();
    delete o._id; foundry.utils.setProperty(o, `flags.${MODULO}.encontro`, e.id); foundry.utils.setProperty(o, `flags.${MODULO}.encontroUnidade`, u.id); if (canvas.level?.id && "level" in o) o.level = canvas.level.id; criar.push(o); if (i.ajuste) ajustes.set(u.id, i.ajuste);
  }
  const velhos = nossos(e).map(t => t.id); if (velhos.length) await cena.deleteEmbeddedDocuments("Token", velhos);
  const feitos = criar.length ? await cena.createEmbeddedDocuments("Token", criar) : []; if (mover.length) await cena.updateEmbeddedDocuments("Token", mover, { animate: false, teleport: true });
  for (const t of feitos) { const a = ajustes.get(t.getFlag(MODULO, "encontroUnidade")); if (a) await t.actor?.applyAdjustment?.(a > 0 ? "elite" : "weak"); } // o Foundry pode devolver em outra ordem
  return { feitos: feitos.length, movidos: mover.length };
}
export async function tirarDaCena(e) { const l = nossos(e).map(t => t.id); if (l.length) await canvas.scene.deleteEmbeddedDocuments("Token", l); return l.length; }
export const daCena = (e) => { const ids = new Set(e.itens.flatMap(i => i.tokens)); return canvas.scene.tokens.filter(t => t.getFlag(MODULO, "encontro") === e.id || ids.has(t.id)); };
/** Uma mensagem só, para os Mestres, com a iniciativa de todos os monstros. */
async function avisarIniciativas(c, ids) {
  const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), g = new Map(); for (const x of ids.map(i => c.combatants.get(i)).filter(x => x?.initiative != null)) { const l = g.get(x.name) ?? []; l.push(x.initiative); g.set(x.name, l); }
  const l = [...g].map(([n, v]) => [n, v.sort((a, b) => b - a)]).sort((a, b) => b[1][0] - a[1][0]); if (l.length) await ChatMessage.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id), speaker: { alias: "Iniciativa" }, content: `<div class="rotr-inic"><b>Iniciativa dos monstros</b><ul>${l.map(([n, v]) => `<li>${h(n)} <b>${v.join(", ")}</b></li>`).join("")}</ul></div>` });
}
/** Revela, põe todos no combate (com o grupo que estiver na cena) e rola a iniciativa dos monstros. */
export async function comecar(e, { revelar = true } = {}) {
  const cena = canvas.scene, l = daCena(e); if (!l.length) return null;
  if (revelar) await cena.updateEmbeddedDocuments("Token", l.filter(t => t.hidden).map(t => ({ _id: t.id, hidden: false })));
  const Classe = getDocumentClass("Combat"); let c = game.combats.viewed; if (!c || (c.scene && c.scene.id !== cena.id)) c = await Classe.create({ scene: cena.id, active: true });
  const pcs = cena.tokens.filter(t => !t.hidden && t.actor?.type === "character" && t.actor.hasPlayerOwner), tem = new Set(c.combatants.map(x => x.tokenId)), entra = [...pcs, ...l].filter(t => !tem.has(t.id) && t.actor?.type !== "hazard" || (t.actor?.type === "hazard" && t.actor.system.details?.isComplex && !tem.has(t.id)));
  if (entra.length) await c.createEmbeddedDocuments("Combatant", entra.map(t => ({ tokenId: t.id, sceneId: cena.id, actorId: t.actorId, hidden: t.hidden })));
  const ids = new Set(l.map(t => t.id)), rolar = c.combatants.filter(x => ids.has(x.tokenId) && x.initiative === null).map(x => x.id); if (rolar.length) { await c.rollInitiative(rolar, { skipDialog: true, createMessage: false }); await avisarIniciativas(c, rolar); } ui.sidebar?.changeTab?.("combat", "primary"); return c;
}
