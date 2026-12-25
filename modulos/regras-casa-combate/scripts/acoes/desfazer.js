// Desfazer uma ação: dano aplicado, espaço de magia, foco, uso, consumível, efeito e ponto de herói voltam.
// Quem age anota, no próprio computador, o que gastou perto da mensagem, e guarda isso nela.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { SOCKET, esc, valendo, cfg, mudar, estado, registrarPedido, tirarEfeitos, combatenteDaMensagem, chave } from "./contador.js";
import { tirar } from "./regras.js";
const recentes = []; // { ator, u, p, a, d?, criar?, t }
const guardar = (x) => { const t = Date.now(); while (recentes.length && t - recentes[0].t > 6000) recentes.shift(); recentes.push({ ...x, t }); };
const CAMINHOS = ["system.quantity", "system.uses.value", "system.frequency.value", "system.location.uses.value"];
function aoMudarItem(i, ch, op, uid) {
  if (uid !== game.user.id || !i.actor || op?.rotrAcoes) return; const ator = i.actor.uuid, novo = (p) => foundry.utils.getProperty(ch, p);
  for (const p of CAMINHOS) { const n = novo(p), a = foundry.utils.getProperty(i._source, p) ?? foundry.utils.getProperty(i, p); if (typeof n === "number" && typeof a === "number" && n < a) guardar({ ator, u: i.uuid, p, d: a - n }); }
  if (i.type === "spellcastingEntry") for (const [k, s] of Object.entries(novo("system.slots") ?? {})) {
    const base = `system.slots.${k}`, a = foundry.utils.getProperty(i._source, `${base}.value`) ?? foundry.utils.getProperty(i, `${base}.value`); if (typeof s?.value === "number" && s.value < a) guardar({ ator, u: i.uuid, p: `${base}.value`, d: a - s.value });
    if (s?.prepared) guardar({ ator, u: i.uuid, p: `${base}.prepared`, a: foundry.utils.deepClone(foundry.utils.getProperty(i._source, `${base}.prepared`)) });
  }
}
function aoMudarAtor(a, ch, op, uid) { if (uid !== game.user.id || op?.rotrAcoes) return; const p = "system.resources.focus.value", n = foundry.utils.getProperty(ch, p), v = foundry.utils.getProperty(a, p); if (typeof n === "number" && n < v) guardar({ ator: a.uuid, u: a.uuid, p, d: v - n }); }
function aoApagarItem(i, op, uid) { if (uid === game.user.id && i.actor && i.type === "consumable" && !op?.rotrAcoes) guardar({ ator: i.actor.uuid, u: i.actor.uuid, criar: i.toObject() }); }
function aoCriar(m, op, uid) {
  if (uid !== game.user.id || !valendo() || !m.flags?.pf2e?.origin?.uuid || m.flags.pf2e.context?.type === "damage-taken") return; const ator = combatenteDaMensagem(m)?.actor?.uuid ?? m.actor?.uuid; if (!ator) return;
  setTimeout(() => { const l = recentes.filter(x => x.ator === ator && Math.abs(x.t - m.timestamp) < 2500); if (!l.length || !game.messages.has(m.id)) return; for (const x of l) recentes.splice(recentes.indexOf(x), 1); m.setFlag(MODULO, "gastos", l.map(({ ator: _a, t: _t, ...x }) => x)); }, 900);
}
async function devolver(g) {
  const d = await fromUuid(g.u).catch(() => null); if (!d) return false; if (g.criar) { if (!d.items.has(g.criar._id)) await d.createEmbeddedDocuments("Item", [g.criar], { keepId: true, rotrAcoes: true }); return true; }
  await d.update({ [g.p]: "a" in g ? g.a : (foundry.utils.getProperty(d._source, g.p) ?? foundry.utils.getProperty(d, g.p) ?? 0) + g.d }, { rotrAcoes: true }); return true;
}
/** Tira a ação do contador e devolve o que ela mudou. */
async function desfazer(c, { id, tudo = false }) {
  let tirados = []; const alvo = estado(c).log.find(e => e.id === id); if (!alvo) return;
  await mudar(c, (s) => { const r = tirar(s.log, id); tirados = r.tirados; s.log = r.log; for (const e of tirados) if (e.sustenta && e.item) delete s.sust[chave(e.item)]; return s; });
  if (!tudo && !cfg("acoesDesfazer")) return; const apagar = new Set(), feito = [];
  for (const e of tirados.reverse()) {
    for (const x of e.danos ?? []) { const m = game.messages.get(x), ad = m?.flags?.pf2e?.appliedDamage; if (ad && !ad.isReverted) { const a = await fromUuid(ad.uuid).catch(() => null); if (a?.undoDamage) { await a.undoDamage(ad); feito.push(`${ad.isHealing ? "cura" : "dano"} em ${a.name}`); } } if (m) apagar.add(x); }
    for (const x of [e.msg, ...(e.msgs ?? [])]) { const m = game.messages.get(x); if (!m) continue; for (const g of m.flags?.[MODULO]?.gastos ?? []) if (await devolver(g)) feito.push("o que foi gasto"); if (e.cat !== "sustentar") apagar.add(x); }
    if (e.heroi && c.actor?.type === "character") { const h = c.actor.system.resources.heroPoints; await c.actor.update({ "system.resources.heroPoints.value": Math.min(h.max, h.value + e.heroi) }, { rotrAcoes: true }); feito.push("ponto de herói"); }
    if (e.item && ["acao", "magia", "item"].includes(e.cat)) await tirarEfeitos(c.combat, e.item, e.t - 1500);
  }
  if (apagar.size) await ChatMessage.implementation.deleteDocuments([...apagar], { rotrAcoes: true });
  if (feito.length) ui.notifications.info(`Desfeito: ${alvo.nome}. Voltou: ${[...new Set(feito)].join(", ")}.`); return { nome: alvo.nome, tipo: alvo.tipo, custo: alvo.custo, feito: [...new Set(feito)] };
}
// ---- "Devolver as ações e apagar", no botão direito da mensagem -----------------------------------------
/** O que a mensagem gastou: { c, e } no contador, ou só o que ficou anotado nela. */
function doChat(m) { for (const c of game.combats.filter(x => x.started).flatMap(x => [...x.combatants])) { const e = estado(c).log.find(x => x.msg === m.id || x.msgs?.includes(m.id)); if (e && e.cat !== "sistema") return { c, e }; } return m.flags?.[MODULO]?.gastos?.length ? { c: null, e: null } : null; }
const custoDe = (e) => !e ? "" : e.tipo === "reacao" ? "a reação" : e.tipo === "acao" && e.custo ? `${e.custo} ${e.custo > 1 ? "ações" : "ação"}` : "", nomeDe = (m, e) => e?.nome ?? m.item?.name ?? "essa ação";
async function devolverMensagem(m, quem) {
  const x = doChat(m); if (!x) return ui.notifications.warn("Esta mensagem não gastou nada que dê para devolver."); const nome = nomeDe(m, x.e), de = m.speaker?.alias ?? m.actor?.name ?? "", voltou = [custoDe(x.e)];
  if (x.e) voltou.push(...((await desfazer(x.c, { id: x.e.id, tudo: true }))?.feito ?? [])); else { for (const g of m.flags[MODULO].gastos) if (await devolver(g)) voltou.push("o que foi gasto"); await game.messages.get(m.id)?.delete({ rotrAcoes: true }); }
  const l = [...new Set(voltou.filter(Boolean))].join(", "); if (quem.isGM) return ui.notifications.info(`${nome} foi desfeita${l ? `. Voltou: ${l}` : ""}.`);
  await ChatMessage.implementation.create({ speaker: { alias: de }, content: `<p><i class="fa-solid fa-rotate-left"></i> <b>${esc(quem.name)}</b> voltou atrás em <b>${esc(nome)}</b>${de ? ` (${esc(de)})` : ""}.${l ? ` Voltou: ${esc(l)}.` : ""}</p>`, flags: { [MODULO]: { semAcao: true } } });
}
const donoDa = (m, u) => u.isGM || m.author === u || !!m.actor?.testUserPermission(u, "OWNER");
async function pedirDevolucao(m) {
  if (game.user.isGM && game.users.activeGM?.isSelf) return devolverMensagem(m, game.user); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, { tipo: "acoes-devolver", m: m.id }); if (!game.user.isGM && cfg("acoesDevolver") === "pedir") ui.notifications.info("Pedido enviado. Esperando o Mestre.");
}
const naTela = new Set();
async function aoPedirem(d, uid) {
  if (d?.tipo === "acoes-devolver-nao" && d.para === game.user.id && game.users.get(uid)?.isGM) return ui.notifications.warn(`O Mestre não devolveu ${d.nome}.`);
  if (d?.tipo !== "acoes-devolver" || !game.users.activeGM?.isSelf) return; const m = game.messages.get(d.m), u = game.users.get(uid); if (!m || !u || !donoDa(m, u) || naTela.has(m.id)) return; const modo = cfg("acoesDevolver"); if (u.isGM || modo === "livre") return devolverMensagem(m, u); if (modo !== "pedir") return;
  const x = doChat(m), nome = nomeDe(m, x?.e); if (!x) return; naTela.add(m.id);
  try { const r = await foundry.applications.api.DialogV2.confirm({ window: { title: "Devolver a ação?", icon: "fa-solid fa-rotate-left" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p><b>${esc(u.name)}</b> quer voltar atrás em <b>${esc(nome)}</b>${custoDe(x.e) ? ` e receber de volta ${custoDe(x.e)}` : ""}. A mensagem some do chat, e o que foi gasto volta.</p>`, yes: { label: "Devolver" }, no: { label: "Não" } }); if (r) await devolverMensagem(m, u); else game.socket.emit(SOCKET, { tipo: "acoes-devolver-nao", para: u.id, nome }); } finally { naTela.delete(m.id); }
}
const daLinha = (li) => game.messages.get((li instanceof HTMLElement ? li : li?.[0])?.dataset.messageId);
/** No init: o Foundry monta o menu do chat antes do "ready". */
export function registrarMenuDoChat() {
  Hooks.on("getChatMessageContextOptions", (_a, l) => l.push({ label: game.user.isGM ? "Devolver as ações e apagar" : "Voltar atrás (devolver as ações)", icon: "fa-solid fa-rotate-left", visible: (li) => { if (!valendo()) return false; const m = daLinha(li); return !!m && donoDa(m, game.user) && (game.user.isGM || cfg("acoesDevolver") !== "nao") && !!doChat(m); }, onClick: (_e, li) => { const m = daLinha(li); if (m) pedirDevolucao(m).catch(e => { console.error("rotr | devolver", e); ui.notifications.error(e.message); }); } }));
}
export function registrarDesfazer() {
  game.socket.on(SOCKET, (d, uid) => aoPedirem(d, uid).catch?.(e => console.error("rotr | devolver", e)));
  registrarPedido("desfazer", desfazer); Hooks.on("preUpdateItem", aoMudarItem); Hooks.on("preUpdateActor", aoMudarAtor); Hooks.on("preDeleteItem", aoApagarItem); Hooks.on("createChatMessage", aoCriar);
}
