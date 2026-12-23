// =============================================================================
// Movimento fora do turno: o token do jogador para, e uma janela pergunta por quê.
// Opções do mundo: "desfazer" (anda, e o Mestre pode desfazer no chat), "pedir" (só anda se o Mestre permitir), "nao".
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
const SOCKET = `module.${MODULO}`, esc = (s) => foundry.utils.escapeHTML(String(s ?? "")), D = () => foundry.applications.api.DialogV2;
const modo = () => game.settings.get(MODULO, "foraDoTurno"), CAMPOS = ["x", "y", "elevation", "action", "snapped", "explicit", "checkpoint"];
let perguntando = false; const esperando = new Map(), janelas = new Map(); // pedidos meus; pedidos na tela do Mestre

const lugar = (t) => ({ x: t._source.x, y: t._source.y, elevation: t._source.elevation });
const pes = (t, de, ws) => { try { return Math.round((t.object ?? t).measureMovementPath([de, ...ws]).cost ?? 0); } catch { return 0; } };
/** Anda e conta no chat. Reação leva o símbolo: o contador de ações gasta a reação sozinho. */
async function seguir(p, permitido) {
  const t = fromUuidSync(p.t); if (!t) return; const de = lugar(t); if (de.x !== p.de.x || de.y !== p.de.y) return ui.notifications.warn(`${t.name} já saiu do lugar. Arraste de novo.`);
  if (!await t.move(p.ws, { ...p.op, rotrFora: true })) return; const n = p.pes, reacao = p.tipo === "reacao";
  await ChatMessage.implementation.create({
    whisper: [...new Set([game.user.id, ...game.users.filter(u => u.isGM).map(u => u.id)])], speaker: { ...ChatMessage.implementation.getSpeaker({ actor: t.actor, token: t }), alias: t.name },
    flavor: `<h4 class="action"><strong>Andou fora do turno</strong>${reacao ? ' <span class="action-glyph">R</span>' : ""}</h4>`, content: `<p>${n ? `${n} pés, por ` : "Por "}${reacao ? "reação" : "efeito"}${permitido ? `. ${esc(permitido)} permitiu` : ""}.</p>${permitido ? "" : `<button type="button" data-rotr-voltar><i class="fa-solid fa-rotate-left"></i> Desfazer o movimento</button>`}`,
    flags: { [MODULO]: { ...(reacao ? {} : { semAcao: true }), ...(permitido ? {} : { voltar: { t: p.t, de, ate: { x: p.ws.at(-1).x, y: p.ws.at(-1).y } } }) } }
  });
}
/** true = barrado. extra: { guardado, usar, podeGuardar } do movimento guardado. */
export function barrar(t, mov, op, { minhaVez, usando, guardado, usar, podeGuardar }) {
  if (game.user.isGM || op.rotrFora || modo() === "nao" || !t.combatant?.combat?.started || minhaVez || usando) return false;
  if (mov.method === "keyboard") { ui.notifications.warn(`Não é o turno de ${t.name}. Arraste o token para pedir.`); return true; } if (perguntando) return true; perguntando = true;
  const ws = [...mov.passed.waypoints, ...(mov.pending?.waypoints ?? [])].map(w => Object.fromEntries(CAMPOS.map(k => [k, w[k]]))), de = lugar(t), pede = modo() === "pedir";
  const p = { id: foundry.utils.randomID(8), t: t.uuid, nome: t.name, de, ws, pes: pes(t, de, ws), op: { method: mov.method, showRuler: mov.showRuler, ...(op.rotrObst ? { rotrObst: op.rotrObst } : {}) } };
  (async () => {
    const r = await D().wait({ window: { title: "Fora do seu turno" }, rejectClose: false, content: `<p>Não é o turno de <b>${esc(t.name)}</b>.</p>${guardado ? `<p>Você guardou uma ação para andar até <b>${guardado.resta} pés</b>.</p>` : podeGuardar ? "<p>Para andar fora do turno, guarde uma ação antes de passar a vez.</p>" : ""}<p>Alguma coisa deixa andar agora? ${pede ? "O Mestre precisa permitir." : "O Mestre é avisado e pode desfazer."}</p>`,
      buttons: [...(guardado ? [{ action: "guardado", label: "Usar o movimento guardado", icon: "fa-solid fa-person-running", default: true }] : []), { action: "reacao", label: "Reação", icon: "fa-solid fa-bolt" }, { action: "efeito", label: "Efeito (não gasta reação)", icon: "fa-solid fa-wand-sparkles" }, { action: "nao", label: "Ficar", icon: "fa-solid fa-xmark", ...(guardado ? {} : { default: true }) }] });
    if (r === "guardado") return usar(); if (r !== "reacao" && r !== "efeito") return; p.tipo = r; if (!pede) return seguir(p);
    if (!game.users.some(u => u.isGM && u.active)) return ui.notifications.warn("O Mestre precisa estar conectado."); esperando.set(p.id, p); ui.notifications.info("Pedido enviado. Esperando o Mestre."); game.socket.emit(SOCKET, { tipo: "fora-pedido", p });
  })().catch(e => console.error("rotr | fora do turno", e)).finally(() => { perguntando = false; });
  return true;
}
/** Na tela de cada Mestre; vale a primeira resposta. */
async function perguntarMestre(p, uid) {
  const j = new (D())({ window: { title: "Movimento fora do turno", icon: "fa-solid fa-person-running" }, content: `<p><b>${esc(game.users.get(uid)?.name)}</b> quer andar com <b>${esc(p.nome)}</b> fora do turno: ${p.pes ? `<b>${Number(p.pes)} pés</b>, ` : ""}por <b>${p.tipo === "reacao" ? "reação" : "efeito"}</b>.</p>`,
    buttons: [{ action: "sim", label: "Permitir", icon: "fa-solid fa-check", default: true }, { action: "nao", label: "Não", icon: "fa-solid fa-xmark" }], submit: (r) => { janelas.delete(p.id); game.socket.emit(SOCKET, { tipo: "fora-resposta", id: p.id, para: uid, sim: r === "sim", quem: game.user.name }); } });
  janelas.set(p.id, j); await j.render({ force: true }); const t = fromUuidSync(p.t); if (t?.object && t.parent === canvas.scene) canvas.ping?.(t.object.center);
}
function aoReceber(d, uid) {
  if (d?.tipo === "fora-pedido") { const t = fromUuidSync(d.p?.t); if (game.user.isGM && t?.actor?.testUserPermission(game.users.get(uid), "OWNER")) perguntarMestre(d.p, uid); return; }
  if (d?.tipo !== "fora-resposta" || !game.users.get(uid)?.isGM) return; const j = janelas.get(d.id); if (j) { janelas.delete(d.id); j.close({ submitted: true }); } if (d.para !== game.user.id) return;
  const p = esperando.get(d.id); if (!p) return; esperando.delete(d.id); if (d.sim) seguir(p, d.quem).catch(e => console.error("rotr | fora do turno", e)); else ui.notifications.warn(`${d.quem} não permitiu o movimento.`);
}
function ligarBotao(m, html) {
  const f = m.flags?.[MODULO]?.voltar, b = f && html.querySelector("[data-rotr-voltar]"); if (!b) return; if (!game.user.isGM) return b.remove();
  b.addEventListener("click", async () => {
    b.disabled = true; const t = await fromUuid(f.t); if (!t) return ui.notifications.warn("Esse token não existe mais.");
    if ((t._source.x !== f.ate.x || t._source.y !== f.ate.y) && !await D().confirm({ window: { title: "Desfazer o movimento" }, content: `<p><b>${esc(t.name)}</b> já andou depois disso. Voltar mesmo assim para onde estava antes?</p>`, rejectClose: false })) { b.disabled = false; return; }
    await t.move([{ ...f.de, action: "displace" }], { method: "api", rotrFora: true, rotrSemAcao: true, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); await m.delete(); // sem a mensagem, o contador devolve a reação
    await ChatMessage.implementation.create({ whisper: m.whisper, speaker: { alias: t.name }, content: `<p>O Mestre desfez o movimento fora do turno de <b>${esc(t.name)}</b>.</p>`, flags: { [MODULO]: { semAcao: true } } });
  });
}
export function registrarForaDoTurno() {
  game.settings.register(MODULO, "foraDoTurno", { name: "Movimento fora do turno", hint: "Em combate, quando um jogador arrasta o token fora da vez dele sem ter guardado movimento. O Mestre nunca é barrado.", scope: "world", config: true, type: String, default: "desfazer", choices: { desfazer: "Pergunta, deixa andar e o Mestre pode desfazer no chat", pedir: "Só anda se o Mestre permitir", nao: "Livre, sem trava" } });
  Hooks.on("renderChatMessageHTML", ligarBotao); Hooks.once("ready", () => game.socket.on(SOCKET, aoReceber));
}
