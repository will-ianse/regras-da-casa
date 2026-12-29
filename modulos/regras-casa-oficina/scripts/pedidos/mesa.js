// =============================================================================
// Central de pedidos — o pedido no chat, a rolagem e o placar.
// O pedido é uma mensagem com a marca "pedido"; cada teste leva a opção
// "rotr-pedido:<id>", e o placar é montado lendo as mensagens.
// =============================================================================
import { MODULO, CD_POR_NIVEL } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { DEFESAS, GRAUS, MODOS, TODAS, CONDICOES, modoFinal, placar, conta } from "./catalogo.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), sinal = (n) => `${n >= 0 ? "+" : ""}${n}`, mestres = () => game.users.filter(u => u.isGM).map(u => u.id);

/** Atores que podem ser chamados: o grupo, ou os tokens selecionados. */
export const doGrupo = () => (game.actors.party?.members ?? []).filter(a => a.type === "character");
export const selecionados = () => [...new Map((canvas.tokens?.controlled ?? []).map(t => t.actor).filter(a => a?.getStatistic).map(a => [a.uuid, a])).values()];
export const estatistica = (a, slug) => slug === "perception" ? a.perception : a.getStatistic?.(slug) ?? a.saves?.[slug] ?? a.skills?.[slug] ?? null;
export const bonus = (a, slug) => { const s = estatistica(a, slug); return s ? s.check?.mod ?? s.mod ?? null : null; };

/** Texto da regra, do compêndio de ações do PF2e. */
const indices = {}, OUTRO = { "disable-device": "disable-a-device" };
export async function regraDe(slug) {
  slug = OUTRO[slug] ?? slug; if (!slug) return "";
  for (const id of ["pf2e.actionspf2e", "pf2e.feats-srd"]) {   // Tirada Espirituosa é um talento
    const p = game.packs.get(id); if (!p) continue; const i = (await (indices[id] ??= p.getIndex({ fields: ["system.slug"] }))).find(x => x.system?.slug === slug); if (i) return (await p.getDocument(i._id))?.system?.description?.value ?? "";
  }
  return "";
}

/** CD do pedido: { modo: "nada" | "numero" | "nivel" | "alvo", n, nivel, ajuste, alvo (uuid; sem ele, o marcado), sem (nem a CD da regra) }. */
export function resolverCD(cd, acao) {
  if (cd.sem) return null;
  if (cd.modo === "numero") return Number(cd.n) > 0 ? { valor: Math.floor(cd.n), de: "" } : null;
  if (cd.modo === "nivel") { const n = Math.min(20, Math.max(-1, Number(cd.nivel) || 0)); return { valor: CD_POR_NIVEL[String(n)] + (Number(cd.ajuste) || 0), de: `nível ${n}` }; }
  if (cd.modo === "alvo") { const t = cd.alvo ? fromUuidSync(cd.alvo) : [...game.user.targets][0]?.document, s = acao?.defesa && t?.actor ? estatistica(t.actor, acao.defesa) : null; if (s) return { valor: s.dc?.value ?? 10 + (s.mod ?? 0), de: `${DEFESAS[acao.defesa]} de ${t.name}`, alvo: t.uuid }; }
  return acao?.cd ? { valor: acao.cd, de: "da regra" } : null;
}

/** Texto da CD que o pedido vai usar, para mostrar antes de mandar. */
export function previaCD(cd, defesas = DEFESAS) {
  if (cd.modo === "numero") return Number(cd.n) > 0 ? `CD ${Math.floor(cd.n)}` : ""; if (cd.modo === "nivel") { const base = resolverCD({ ...cd, ajuste: 0 }), fim = resolverCD(cd); return fim.valor === base.valor ? `CD ${fim.valor}` : `CD ${base.valor} ${cd.ajuste > 0 ? "+" : "−"} ${Math.abs(cd.ajuste)} = ${fim.valor}`; }
  if (cd.modo === "alvo") { const t = [...game.user.targets][0]?.document; return t?.actor ? ["fortitude", "reflex", "will", "perception"].map(k => [k, estatistica(t.actor, k)]).filter(x => x[1]).map(([k, s]) => `${defesas[k]} ${s.dc?.value ?? 10 + (s.mod ?? 0)}`).join(" · ") : ""; } return "";
}

/** Cartão com a regra e o botão de rolar, posto pelo dono do personagem (Guia das perícias). A CD é a do alvo marcado, ou a da regra. */
export async function mandarAcao(ator, { stat, acao }) {
  if (!ator?.isOwner) return null; const c = resolverCD({ modo: acao.defesa && game.user.targets.size === 1 ? "alvo" : "nada" }, acao), texto = await regraDe(acao.slug), m = acao.secreto ? "cego" : "publico";
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: ator }), content: cartao({ titulo: acao.nome, sub: `${h(estatistica(ator, stat)?.label ?? DEFESAS[stat] ?? stat)}${acao.secreto ? " · o resultado é secreto" : ""}`, texto, aberto: true }), flags: { [MODULO]: { pedido: { stat, slug: acao.slug, variante: acao.variante ?? null, nome: acao.nome, modo: m, cd: c, mostrarCD: false, quem: [quemE(ator)] } } } });
}
/** Rola a ação sem cartão antes. */
export const rolarAcao = (ator, { stat, acao }) => rolarCom({ stat, slug: acao.slug, variante: acao.variante ?? null, nome: acao.nome, modo: acao.secreto ? "cego" : "publico", mostrarCD: false, cd: resolverCD({ modo: acao.defesa && game.user.targets.size === 1 ? "alvo" : "nada" }, acao) }, ator, null);
const quemE = (a) => ({ uuid: a.uuid, actor: a.id, token: a.isToken, nome: a.token?.name ?? a.name });
const cartao = ({ titulo, sub, texto, aberto = false }) => `<div class="rotr-pedido"><h3>${h(titulo)}</h3><p class="pd-sub">${sub}</p><div class="pd-botoes" data-rotr-pedido></div>${texto ? `<details${aberto ? " open" : ""}><summary>Regra da ação</summary>${texto}</details>` : ""}</div>`;
export async function pedir({ stat, acao = null, nome, quem, modo, cd, mostrarCD = false, regra = false }) {
  if (!game.user.isGM) return; if (!quem.length) return ui.notifications.warn("Escolha para quem é o pedido: o grupo ou os tokens selecionados.");
  const m = modoFinal(modo, acao?.secreto), c = resolverCD(cd, acao), titulo = nome ?? acao?.nome ?? DEFESAS[stat] ?? stat, texto = regra && acao ? await regraDe(acao.slug) : "";
  const donos = game.users.filter(u => !u.isGM && quem.some(a => a.testUserPermission(u, "OWNER"))).map(u => u.id);
  return ChatMessage.create({
    speaker: { alias: "Mestre" }, whisper: m === "publico" && donos.length ? [] : [...new Set([...mestres(), ...donos])],
    content: cartao({ titulo, sub: `${acao ? `${h(DEFESAS[stat] ?? stat)} · ` : ""}${MODOS[m][0].toLowerCase()}${mostrarCD && c ? ` · <b>CD ${c.valor}</b>` : ""}`, texto }),
    flags: { [MODULO]: { pedido: { stat, slug: acao?.slug ?? null, variante: acao?.variante ?? null, nome: titulo, modo: m, cd: c, mostrarCD, quem: quem.map(quemE) } } }
  });
}
export const pedidoDe = (msg) => msg?.getFlag(MODULO, "pedido") ?? null;
export const pedidos = () => game.messages.contents.filter(pedidoDe).slice(-20).reverse();
const opcao = (id) => `rotr-pedido:${id}`;
export function resultados(msg) {
  const p = pedidoDe(msg), o = opcao(msg.id), rs = game.messages.contents.filter(m => m.flags?.pf2e?.context?.options?.includes?.(o) && m.rolls?.length).map(m => ({ id: m.id, uuid: m.actor?.uuid ?? null, actor: m.speaker.actor, total: m.rolls[0].total, grau: m.flags.pf2e.context.outcome ?? null })); return placar(p.quem, rs);
}

// ---- Rolar ------------------------------------------------------------------------------------
let esperando = null;
/** Rola o teste do pedido com este ator. direto: sem a caixa de opções. */
export async function rolarPedido(msg, ator, direto = false) { const p = pedidoDe(msg); if (p) return rolarCom(p, ator, opcao(msg.id), direto); }
async function rolarCom(p, ator, op, direto = false) {
  if (!ator || !(ator.isOwner || game.user.isGM)) return; const ops = op ? [op] : [], dc = p.cd ? { value: p.cd.valor, visible: !!p.mostrarCD } : null, s = estatistica(ator, p.stat);
  if (!s) return ui.notifications.warn(`${ator.name} não tem ${DEFESAS[p.stat] ?? p.stat}.`); if (esperando) return; esperando = { ator: ator.id, op, modo: p.modo };
  const ev = direto ? new MouseEvent("click", { shiftKey: !!game.user.settings?.showCheckDialogs }) : undefined, act = p.slug && game.pf2e.actions.get(p.slug), alvo = p.cd?.alvo ? fromUuidSync(p.cd.alvo)?.object : null;
  try {
    if (act?.use && !["escape", "grab-an-edge"].includes(p.slug)) await act.use({ actors: [ator], statistic: p.stat, ...(p.variante ? { variant: p.variante } : {}), ...(dc ? { difficultyClass: dc } : {}), rollOptions: ops, ...(alvo ? { target: alvo } : {}), event: ev });
    else await s.roll({ dc, title: p.slug ? p.nome : undefined, extraRollOptions: [...ops, ...(p.slug ? [`action:${p.slug}`] : [])], ...(alvo ? { target: alvo.actor } : {}), ...(direto ? { skipDialog: true } : {}) });
  } finally { esperando = null; }
}
/** Quem vê o resultado é o que o Mestre pediu, e não a escolha do chat de cada um. */
function acertarModo(m) {
  if (!esperando || m.speaker?.actor !== esperando.ator || !m.rolls?.length || !m.flags?.pf2e?.context) return;
  const gm = mestres(); m.updateSource({ blind: esperando.modo === "cego", whisper: esperando.modo === "publico" ? [] : esperando.modo === "cego" ? gm : [...new Set([...gm, game.user.id])] });
}

// ---- Cartão no chat --------------------------------------------------------------------------
export function pintarCartao(msg, el) {
  const caixa = el.querySelector?.("[data-rotr-pedido]"), alvo = msg.getFlag(MODULO, "pedidoRef") ? game.messages.get(msg.getFlag(MODULO, "pedidoRef")) : msg, p = pedidoDe(alvo); if (!caixa) return; if (!p) { caixa.textContent = "Este pedido já foi apagado."; return; }
  const gm = game.user.isGM; caixa.replaceChildren(...resultados(alvo).map(l => {
    const a = fromUuidSync(l.uuid), meu = a?.isOwner, g = GRAUS[l.r?.grau], b = document.createElement(meu ? "button" : "span"); if (meu) { b.type = "button"; b.addEventListener("click", (e) => { e.preventDefault(); rolarPedido(alvo, a); }); }
    const mod = meu && a ? bonus(a, p.stat) : null; b.className = `pd-um ${l.r ? "rolou" : ""}`; b.innerHTML = `<i class="fa-solid ${l.r ? "fa-check" : meu ? "fa-dice-d20" : "fa-hourglass-half"}"></i> ${h(l.nome)}${mod != null ? ` ${sinal(mod)}` : ""}${gm && l.r ? ` <b>${l.r.total}</b>${g ? ` <small class="g${g[1]}">${g[0]}</small>` : ""}` : ""}`; return b;
  }));
}
const repintar = foundry.utils.debounce(() => { for (const li of document.querySelectorAll("[data-message-id]")) { const m = game.messages.get(li.dataset.messageId); if (m && li.querySelector("[data-rotr-pedido]")) pintarCartao(m, li); } }, 80);

/** Lembra por mensagem particular quem ainda não rolou. */
export async function lembrar(msg) {
  const p = pedidoDe(msg), l = resultados(msg).filter(x => !x.r).map(x => fromUuidSync(x.uuid)).filter(Boolean), us = game.users.filter(u => !u.isGM && u.active && l.some(a => a.testUserPermission(u, "OWNER"))); if (!us.length) return ui.notifications.info("Nenhum jogador conectado está devendo este teste.");
  await ChatMessage.create({ whisper: us.map(u => u.id), speaker: { alias: "Mestre" }, content: `<div class="rotr-pedido"><p>Falta rolar: <b>${h(p.nome)}</b></p><div class="pd-botoes" data-rotr-pedido></div></div>`, flags: { [MODULO]: { pedidoRef: msg.id } } }); ui.notifications.info(`Lembrete enviado a ${us.map(u => u.name).join(", ")}.`);
}
/** Rola pelos que são do Mestre e ainda não rolaram. */
export async function rolarNPCs(msg) { for (const l of resultados(msg)) { const a = fromUuidSync(l.uuid); if (!l.r && a && !a.hasPlayerOwner) await rolarPedido(msg, a, true); } }

// ---- Condições --------------------------------------------------------------------------------
export const valorDe = (a, slug) => { const l = a.itemTypes?.condition?.filter(c => c.slug === slug) ?? []; return l.length ? Math.max(...l.map(c => c.value ?? 1)) : 0; };
export async function mudarCondicao(atores, slug, passo, { rodadas = 0 } = {}) {
  const valorada = CONDICOES.find(c => c[0] === slug)?.[2];
  for (const a of atores) {
    if (passo < 0) { if (valorada) await a.decreaseCondition(slug); else await a.decreaseCondition(slug, { forceRemove: true }); continue; }
    if (rodadas > 0) { await comDuracao(a, slug, valorada ? passo : null, rodadas); continue; }
    if (valorada) for (let i = 0; i < passo; i++) await a.increaseCondition(slug); else if (!valorDe(a, slug)) await a.increaseCondition(slug);
  }
}
export const tirarCondicao = async (atores, slug) => { for (const a of atores) if (valorDe(a, slug)) await a.decreaseCondition(slug, { forceRemove: true }); };
async function comDuracao(a, slug, valor, rodadas) {
  const c = game.pf2e.ConditionManager.getCondition(slug), nome = CONDICOES.find(x => x[0] === slug)?.[1] ?? c.name;
  await a.createEmbeddedDocuments("Item", [{ name: `${nome}${valor ? ` ${valor}` : ""} (${rodadas} ${rodadas > 1 ? "rodadas" : "rodada"})`, type: "effect", img: c.img, system: { duration: { value: rodadas, unit: "rounds", expiry: "turn-start", sustained: false }, tokenIcon: { show: true }, description: { value: `<p>${h(nome)}, posto pela Central de pedidos.</p>` },
    rules: [{ key: "GrantItem", uuid: c.sourceId ?? c.uuid ?? `Compendium.pf2e.conditionitems.Item.${c.id}`, allowDuplicate: true, onDeleteActions: { grantee: "restrict" }, ...(valor ? { alterations: [{ mode: "override", property: "badge-value", value: valor }] } : {}) }] } }]);
}
export async function danoPersistente(atores, formula, tipo, cd = 15) {
  if (!Roll.validate(formula)) return ui.notifications.warn("Fórmula inválida. Exemplo: 1d6"); const f = game.pf2e.ConditionManager.getCondition("persistent-damage").toObject(); f.system.persistent = { formula, damageType: tipo, dc: cd, criticalHit: false };
  for (const a of atores) await a.createEmbeddedDocuments("Item", [f]);
}
/** Consequência: põe a condição em quem falhou (e um valor maior em quem falhou criticamente). */
export async function aplicarAosQueFalharam(msg, slug, valor, critico) {
  const l = resultados(msg).map(x => ({ a: fromUuidSync(x.uuid), g: GRAUS[x.r?.grau]?.[1] })).filter(x => x.a && (x.g === 0 || x.g === 1)); for (const x of l) await mudarCondicao([x.a], slug, x.g === 0 ? critico : valor); return l.map(x => x.a.token?.name ?? x.a.name);
}

export function ouvir(mudou) {
  Hooks.on("preCreateChatMessage", acertarModo); Hooks.on("renderChatMessageHTML", (m, el) => pintarCartao(m, el));
  const viu = (m) => { if (pedidoDe(m) || m.flags?.pf2e?.context?.options?.some?.(o => String(o).startsWith("rotr-pedido:"))) { repintar(); mudou(); } }; for (const k of ["createChatMessage", "deleteChatMessage", "updateChatMessage"]) Hooks.on(k, viu);
}
export { TODAS, conta };
