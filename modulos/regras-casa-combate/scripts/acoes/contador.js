// =============================================================================
// Contador de ações. Só o Mestre ativo grava; os outros pedem pelo canal do módulo.
// Não troca funções do Foundry nem do PF2e: só escuta mensagens, movimento e turno.
//  combatente.flags["rotr-sistemas-casa"].acoes = { r (rodada em que começou), acel, log: [], sust: { [chave]: { item, nome, r } } }
// Com o PF2e Automated Action Tracker ligado, este fica parado: nunca contam os dois.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerMensagem, incluir, andar, voltarAndar, tirar, comeco, montar, REACOES_EXTRAS, ultima, abertaDe, lerAtividade, autorDaMensagem, emPortugues } from "./regras.js";
import { apiMovimento } from "../casa/dividir.js";
import { ajusteSaltos } from "../mapas/obstaculos.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";

export const AAT = "pf2e-auto-action-tracker", SOCKET = `module.${MODULO}`;
export const valendo = () => ligada("acoes") && !game.modules.get(AAT)?.active;
export const cfg = (k) => game.settings.get(MODULO, k);
export const chave = (uuid) => String(uuid).replaceAll(".", "-"); // o Foundry abre em pedaços as chaves com ponto
const mestre = () => !!game.users.activeGM?.isSelf, id = () => foundry.utils.randomID(10);
export const estado = (c) => { const e = c?.getFlag(MODULO, "acoes") ?? {}; return { r: e.r ?? null, acel: !!e.acel, log: e.log ?? [], sust: e.sust ?? {} }; };
export const daVez = (c) => !!c?.combat?.started && c.combat.combatant?.id === c.id;
const lutas = () => game.combats.filter(c => c.started);
/** O combatente de quem fala: pelo token; sem token, pelo ator (o da vez primeiro). */
export function combatenteDe(tokenId, atorId) {
  const cs = lutas().flatMap(c => [...c.combatants]), t = tokenId && cs.find(c => c.tokenId === tokenId); if (t) return t;
  const l = cs.filter(c => atorId && c.actorId === atorId); return l.find(daVez) ?? l[0] ?? null;
}

/** O combatente de uma mensagem, mesmo quando outro módulo trocou a assinatura dela. */
export const combatenteDaMensagem = (m) => { const q = autorDaMensagem({ speaker: m.speaker, pf2e: m.flags?.pf2e }); return q ? combatenteDe(q.token, q.ator) : null; };

// ---- gravar, um por vez -------------------------------------------------------------------------------
const filas = new Map();
/** fn(estado) devolve o estado novo (ou nada para não gravar). */
export function mudar(c, fn) {
  if (!mestre() || !c) return Promise.resolve(); const p = (filas.get(c.uuid) ?? Promise.resolve()).then(async () => {
    if (!c.combat?.combatants.has(c.id)) return; const e = estado(c), n = await fn(foundry.utils.deepClone(e)); if (!n) return;
    const antes = montar(e.log, opcoes(c, e)).excesso; await c.update({ [`flags.${MODULO}.acoes`]: foundry.data.operators.ForcedReplacement.create(n) }, { rotrAcoes: true });
    const depois = montar(n.log, opcoes(c, n)); if (depois.excesso > antes && cfg("acoesAvisaPassou")) avisar(c, `<b>${esc(c.name)}</b> passou das ações do turno: ${esc(depois.bolas.filter(b => b.passou).map(b => b.e.nome).join(", "))}.`);
  }).catch(e => console.error("rotr | contador", e)); filas.set(c.uuid, p); return p;
}
export const esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
export const avisar = (c, html, extra = {}) => ChatMessage.implementation.create({ whisper: [...new Set(game.users.filter(u => u.isGM || c.actor?.testUserPermission(u, "OWNER")).map(u => u.id))], speaker: { alias: "Contador de ações" }, content: `<div class="rotr-acoes-aviso">${html}</div>`, flags: { [MODULO]: { semAcao: true, ...extra } } });

/** O que o personagem tem para gastar. */
export function opcoes(c, e = estado(c)) {
  const a = c.actor, parado = ["stunned", "paralyzed", "unconscious", "petrified"].some(k => a?.hasCondition?.(k)); if (!a || parado) return { acelerado: e.acel, reacoes: [] };
  const max = Math.max(1, Number(a.system.resources?.reactions?.max) || 1), tem = new Set(a.items.filter(i => i.type === "feat" || i.type === "action").map(i => i.slug));
  return { acelerado: e.acel, reacoes: [...Array.from({ length: max }, () => ({ nome: "Reação" })), ...Object.entries(REACOES_EXTRAS).filter(([k]) => tem.has(k)).map(([, [nome, so]]) => ({ nome, so }))] };
}

// ---- mensagens --------------------------------------------------------------------------------------------
// Item com o texto passado para o português na ficha: lê o original do compêndio de onde ele veio.
const originais = new Map(), textoDaFicha = (i) => i?._source?.system?.description?.value ?? "", fonteDe = (i) => i?._stats?.compendiumSource ?? i?.sourceId ?? null;
const faltaOriginal = (i) => ["feat", "action"].includes(i?.type) && !!fonteDe(i) && !originais.has(fonteDe(i)) && emPortugues(textoDaFicha(i));
const textoDe = (i) => (emPortugues(textoDaFicha(i)) && originais.get(fonteDe(i))) || textoDaFicha(i);
async function buscarOriginais(itens) { await Promise.all([...new Set(itens.filter(faltaOriginal).map(fonteDe))].map(async u => { const d = await fromUuid(u).catch(() => null); originais.set(u, textoDaFicha(d)); })); }
function resumo(m) {
  let i = m.item ?? null; if (!i && m.flags?.pf2e?.origin?.uuid) { try { i = fromUuidSync(m.flags.pf2e.origin.uuid); } catch { /* item que já não existe */ } } if (!i) return null;
  const custo = i.actionCost, tipo = i.type === "action" || i.type === "feat" ? custo?.type ?? (["action", "reaction", "free"].includes(i.system.actionType?.value) ? i.system.actionType.value : null) : i.type === "melee" || i.type === "weapon" ? null : custo?.type;
  return { uuid: i.uuid, nome: i.name, slug: i.slug ?? i.name?.slugify?.(), type: i.type, tipoAcao: tipo, acoes: custo?.value ?? null, tempo: i.system.time?.value, agil: !!(i.traits?.has?.("agile") ?? i.system.traits?.value?.includes("agile")), sustenta: !!i.system.duration?.sustained, descricao: textoDe(i) };
}
/** A reação que deixa golpear fora do turno (Reactive Strike e parecidas), se ainda há reação. */
function reacaoDeGolpe(c, e) {
  const m = montar(e.log, opcoes(c, e)), i = c.actor?.items.find(x => ["action", "feat"].includes(x.type) && (/^(reactive-strike|attack-of-opportunity)/.test(x.slug ?? "") || x.actionCost?.type === "reaction" && lerAtividade(textoDe(x))?.golpe)); if (!i) return null;
  return m.reacoes.some(r => !r.e && (!r.so || r.so.includes(i.slug))) ? i.name : null;
}
const apagadas = new Map(); // combatente → { e, onde, t }: a nova rolagem apaga a mensagem antes de criar a outra
async function aoCriar(m) {
  if (!mestre() || !valendo() || !lutas().length) return; if (faltaOriginal(m.item)) await buscarOriginais([m.item]); const item = resumo(m), lido = lerMensagem({ flavor: m.flavor, content: m.content, pf2e: m.flags?.pf2e, tracos: (m.flags?.pf2e?.context?.traits ?? []).map(t => t?.name ?? t), semAcao: !!m.flags?.[MODULO]?.semAcao, spellstrike: m.flags?.[MODULO]?.magus?.acao ?? null }, item); if (!lido) return;
  if (lido.k === "aplicado") { // o dano aplicado fica ligado ao último golpe ou magia com esse item
    const cs = lutas().flatMap(c => [...c.combatants]), achou = cs.map(c => ({ c, e: estado(c).log.findLast(e => e.item && e.item === lido.item) })).filter(x => x.e).sort((a, b) => b.e.t - a.e.t)[0]; if (!achou) return;
    return mudar(achou.c, (s) => { const e = s.log.find(x => x.id === achou.e.id); if (!e) return; (e.danos ??= []).push(m.id); return s; });
  }
  const c = combatenteDaMensagem(m); if (!c) return;
  return mudar(c, (s) => {
    if (lido.refeito) { // mesma ação, outra rolagem
      const g = apagadas.get(c.uuid), serve = (e) => lido.k === "ataque-magia" ? e.cat === "magia" : e.cat === lido.e.cat && e.slug === lido.e.slug; let e = null; clearTimeout(g?.espera); apagadas.delete(c.uuid);
      if (g) e = s.log.find(x => x.id === g.id); e ??= s.log.findLast(serve); if (!e) return;
      if (lido.k === "ataque-magia") e.msgs = [...(e.msgs ?? []).filter(x => x !== g?.msg), m.id]; else e.msg = m.id; if (lido.heroi) e.heroi = (e.heroi ?? 0) + 1; return s;
    }
    if (lido.k === "dano") { const e = s.log.findLast(x => x.item === lido.item && ["golpe", "magia", "item", "acao"].includes(x.cat)); if (!e) return; (e.msgs ??= []).push(m.id); if (e.slug === "force-barrage") e.custo = custoForceBarrage(e); return s; }
    if (lido.k === "ataque-magia") { const e = s.log.findLast(x => x.cat === "magia" && (!lido.item || x.item === lido.item)); if (!e) return; (e.msgs ??= []).push(m.id); if (!e.ataque && e.tipo === "acao") e.ataque = "normal"; return s; }
    if (lido.efeito && ultima(s.log)?.item === lido.e.item) return; // "Usar" do cartão que acabou de contar
    const vez = daVez(c), e = { id: id(), t: Date.now(), msg: m.id, ...lido.e }; if (e.at == null) delete e.at; if (e.slug === "force-barrage") e.custo = 1;
    s.log = incluir(s.log, e, { vez, reacaoDeGolpe: vez || e.cat !== "golpe" ? null : reacaoDeGolpe(c, s) }); if (e.sustenta && e.item) s.sust[chave(e.item)] = { item: e.item, nome: e.nome, r: c.combat.round }; return s;
  });
}
/** Force Barrage: um projétil por rolagem de dano; quantos cabem em cada ação depende do nível da magia. */
const custoForceBarrage = (e) => Math.min(3, Math.max(1, Math.ceil((e.msgs?.length ?? 1) / (1 + Math.floor(((e.rank ?? 1) - 1) / 2)))));
function aoApagar(m, op) {
  if (!mestre() || !valendo() || op?.rotrAcoes) return; const c = lutas().flatMap(x => [...x.combatants]).find(x => estado(x).log.some(e => e.msg === m.id || e.msgs?.includes(m.id))); if (!c) return;
  const e = estado(c).log.find(x => x.msg === m.id); if (!e) { const f = estado(c).log.find(x => x.msgs?.includes(m.id)); if (f) apagadas.set(c.uuid, { id: f.id, msg: m.id, espera: setTimeout(() => apagadas.delete(c.uuid), 4000) }); return; }
  clearTimeout(apagadas.get(c.uuid)?.espera); apagadas.set(c.uuid, { id: e.id, msg: m.id, espera: setTimeout(() => { apagadas.delete(c.uuid); mudar(c, (s) => { s.log = tirar(s.log, e.id).log; return s; }); }, 2500) });
}

// ---- movimento ----------------------------------------------------------------------------------------------
export const velocidade = (t, modo) => { const v = t.actor?.movement?.speeds ?? {}; return v[{ fly: "fly", swim: "swim", climb: "climb", burrow: "burrow" }[modo]]?.value ?? v.land?.value ?? 5; };
const CONTA = new Set(["dragging", "keyboard", "hud", "api"]), NAO_ANDA = new Set(["displace", "blink", "teleport"]);
const medidor = (t) => (pts) => {
  const ws = pts.map(([x, y, elevation, action]) => ({ x, y, elevation, action })); if (ws.length < 2) return 0; const o = t.object, m = (o ?? t).measureMovementPath(ws), extra = game.modules.get(MODULO)?.api?.mapas?.custoExtra;
  return Math.max(0, Math.round(((m.cost ?? m.distance ?? 0) + (o ? ajusteSaltos(t, ws) : extra?.(t, ws) ?? 0)) / 5) * 5);
};
function aoMover(t, mov, op) {
  if (!mestre() || !valendo()) return; const c = t.combatant; if (!daVez(c)) return;
  if (op?.isUndo || mov.method === "undo") return mudar(c, (s) => { s.log = voltarAndar(s.log, medidor(t)); return s; });
  if (!CONTA.has(mov.method) || op?.rotrSemAcao) return; const ps = [mov.origin, ...mov.passed.waypoints]; if (ps.length < 2 || ps.slice(1).every(p => NAO_ANDA.has(p.action))) return;
  const modo = ps.at(-1).action ?? t.movementAction ?? "walk", vel = velocidade(t, modo), pts = ps.map(p => [p.x, p.y, p.elevation ?? 0, p.action ?? modo]), medir = medidor(t); if (medir(pts) > Math.max(200, vel * 4)) return; // o Mestre levou o token para longe
  return mudar(c, (s) => {
    const andares = s.log.filter(e => e.cat === "mover").map(e => e.id), u = ultima(s.log), continua = modo === "walk" && u && u.cat !== "mover" ? apiMovimento.continuar(t, andares, s.log.length) : null;
    s.log = andar(s.log, { id: id(), pts, modo, vel, medir, continua, t: Date.now() }); return s;
  });
}

// ---- turno ------------------------------------------------------------------------------------------------------
const valor = (a, k) => { const i = a?.itemTypes?.condition?.find(x => x.slug === k); return i ? { i, v: i.value ?? i.system?.value?.value ?? null } : null; };
/** O Workbench também diminui o Atordoado no começo do turno: aí a condição fica com ele, e aqui só as ações. */
const workbenchReduz = () => { try { return !!game.modules.get("xdy-pf2e-workbench")?.active && !!game.settings.get("xdy-pf2e-workbench", "autoReduceStunned"); } catch { return false; } };
async function comecar(c) {
  const combate = c.combat, a = c.actor; if (!a || estado(c).r >= combate.round && estado(c).r != null) return; // voltar o turno e avançar de novo não cobra outra vez
  buscarOriginais(a.items.contents); const acel = !!a.hasCondition?.("quickened"), at = valor(a, "stunned"), le = valor(a, "slowed"), semValor = !!at && !at.v, regra = cfg("acoesCondicoes"), z = regra ? comeco({ atordoado: at?.v ?? 0, semValor, lento: le?.v ?? 0, acelerado: acel }) : { log: [], atordoadoResta: null };
  let sust = {}; await mudar(c, (s) => { sust = s.sust; return { r: combate.round, acel, log: z.log.map(e => ({ ...e, t: Date.now() })), sust }; });
  if (regra && at?.v && z.atordoadoResta != null && !workbenchReduz()) await reduzir(at.i, z.atordoadoResta);
  if (cfg("acoesSustentar")) for (const x of Object.values(sust)) if (x.r < combate.round) await perguntarSustentar(c, x.item, x);
}
const reduzir = (i, v) => v > 0 ? i.update({ "system.value.value": v }, { rotrAcoes: true }) : i.delete({ rotrAcoes: true });
async function terminar(c) {
  const s = estado(c), m = montar(s.log, opcoes(c, s)); if (cfg("acoesAvisaSobrou") && s.r != null && m.sobra > 0 && !c.isDefeated) avisar(c, `<b>${esc(c.name)}</b> terminou o turno com ${m.sobra} ${m.sobra > 1 ? "ações sobrando" : "ação sobrando"}.`);
}
function aoVirar(combate, d) {
  if (!mestre() || !valendo() || !("turn" in d || "round" in d)) return;
  if (!combate.started) return; const p = combate.previous, ant = p?.combatantId && combate.combatants.get(p.combatantId), frente = !p?.round || combate.round > p.round || combate.round === p.round && combate.turn > (p.turn ?? -1); if (!frente) return;
  (async () => { if (ant && ant.id !== combate.combatant?.id) await terminar(ant); if (combate.combatant) await comecar(combate.combatant); })().catch(e => console.error("rotr | contador", e));
}
/** Atordoado no meio do próprio turno: tira das ações que restam. */
function aoGanharCondicao(i, op) {
  if (!mestre() || !valendo() || op?.rotrAcoes || i.type !== "condition" || i.slug !== "stunned" || !cfg("acoesCondicoes")) return;
  const c = combatenteDe(i.actor?.token?.id, i.actor?.id); if (!daVez(c) || estado(c).r !== c.combat.round) return; let resta = null;
  mudar(c, (s) => { const sobra = montar(s.log, { acelerado: s.acel }).sobra, v = i.value ?? i.system.value?.value ?? sobra, n = Math.min(v, sobra); if (!n) return; resta = v - n; s.log.push({ id: id(), cat: "sistema", slug: "stunned", nome: "Atordoado", tipo: "acao", custo: n, t: Date.now() }); return s; }).then(() => { if (resta != null && (i.value ?? i.system.value?.value)) return reduzir(i, resta); });
}

// ---- sustentar ----------------------------------------------------------------------------------------------------
const perguntarSustentar = (c, item, x) => avisar(c, `<p><b>${esc(c.name)}</b> está sustentando <b>${esc(x.nome)}</b>.</p><div class="ra-botoes"><button type="button" data-rotr-sust="sim"><i class="fa-solid fa-infinity"></i> Sustentar (1 ação)</button><button type="button" data-rotr-sust="nao">Deixar acabar</button></div>`, { sust: { c: c.uuid, item } });
export function ligarSustentar(m, html) {
  const f = m.flags?.[MODULO]?.sust; if (!f) return; const c = fromUuidSync(f.c), feito = m.flags[MODULO].sustFeito;
  for (const b of html.querySelectorAll("[data-rotr-sust]")) { if (feito) { b.disabled = true; if (b.dataset.rotrSust === feito) b.classList.add("ativo"); } else b.addEventListener("click", () => c ? pedir({ faz: "sustentar", c: f.c, item: f.item, sim: b.dataset.rotrSust === "sim", msg: m.id }) : ui.notifications.warn("Esse combate já acabou.")); }
}
async function sustentar(c, { item, sim, msg }) {
  const m = game.messages.get(msg); if (m?.flags?.[MODULO]?.sustFeito) return; const x = estado(c).sust[chave(item)]; if (!x) return;
  await m?.update({ [`flags.${MODULO}.sustFeito`]: sim ? "sim" : "nao" }); if (sim) return mudar(c, (s) => { s.sust[chave(item)] = { ...x, r: c.combat.round }; s.log = incluir(s.log, { id: id(), cat: "sustentar", slug: "sustain", nome: `Sustentar: ${x.nome}`, tipo: "acao", custo: 1, msg, t: Date.now() }, { vez: daVez(c) }); return s; });
  await mudar(c, (s) => { delete s.sust[chave(item)]; return s; }); await tirarEfeitos(c.combat, item, 0);
}
/** Efeitos que vieram deste item, em quem está no combate. */
export async function tirarEfeitos(combate, item, desde) {
  for (const a of new Set(combate.combatants.map(c => c.actor).filter(Boolean))) { const l = a.itemTypes.effect.filter(i => (i.system.context?.origin?.item === item || i.flags?.pf2e?.origin?.item === item) && (i._stats?.createdTime ?? Infinity) >= desde).map(i => i.id); if (l.length) await a.deleteEmbeddedDocuments("Item", l); }
}

// ---- pedidos dos jogadores -----------------------------------------------------------------------------------------
const FAZ = {
  sustentar, async mao(c, { e }) { const tipo = ["acao", "reacao", "livre"].includes(e.tipo) ? e.tipo : "acao"; await mudar(c, (s) => { s.log = [...s.log, { id: id(), cat: "mao", slug: String(e.nome).slugify(), nome: String(e.nome).slice(0, 80) || "Ação", tipo, custo: tipo === "acao" ? Math.min(3, Math.max(1, Number(e.custo) || 1)) : tipo === "reacao" ? 1 : 0, t: Date.now() }]; return s; }); },
  async concluir(c) { await mudar(c, (s) => { const a = abertaDe(s.log); if (!a) return; s.log = s.log.map(x => x.id === a.id ? { ...x, fechada: true } : x); return s; }); }
};
export const registrarPedido = (nome, fn) => { FAZ[nome] = fn; };
async function executar(p, quem) { const c = await fromUuid(p.c); if (!FAZ[p.faz] || !c?.combat || !(quem?.isGM || c.actor?.testUserPermission(quem, "OWNER"))) return; return FAZ[p.faz](c, p); }
export function pedir(p) { if (mestre()) return executar(p, game.user); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, { tipo: "acoes-pedido", p }); }

export function registrarContador() {
  Hooks.on("createChatMessage", aoCriar); Hooks.on("deleteChatMessage", aoApagar); Hooks.on("moveToken", aoMover); Hooks.on("updateCombat", aoVirar); Hooks.on("createItem", aoGanharCondicao);
  Hooks.on("renderChatMessageHTML", ligarSustentar);
  game.socket.on(SOCKET, (d, uid) => { if (d?.tipo === "acoes-pedido" && mestre()) executar(d.p, game.users.get(uid)); });
  if (mestre() && valendo()) for (const c of lutas()) buscarOriginais(c.combatants.contents.flatMap(x => x.actor?.items.contents ?? []));
  if (mestre() && valendo()) for (const c of lutas()) if (c.combatant && estado(c.combatant).r == null) comecar(c.combatant); // ligado no meio de um combate
}
