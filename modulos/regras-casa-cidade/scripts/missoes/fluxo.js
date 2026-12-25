// =============================================================================
// Quadro de missões — aceitar (pedido do jogador, aprovação no chat) e concluir
// (recompensa paga direto na ficha do personagem ou do grupo)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { SOCKET, dados, missao, gravar, souGMAtivo } from "./dados.js";
import { aceitar, largar, concluir, mudarEstado, escalar, textoRecompensa, textoMoedas, dividir, ESTADOS } from "./regras.js";

const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const D = () => foundry.applications.api.DialogV2;
const grupo = () => game.actors.party ?? game.actors.find(a => a.type === "party") ?? null;
const personagens = () => game.actors.filter(a => a.type === "character" && a.hasPlayerOwner).sort((a, b) => a.name.localeCompare(b.name));
const emMoedas = (cp) => ({ gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 });
const gms = () => game.users.filter(u => u.isGM).map(u => u.id);
const linkMissao = (m) => `<a class="rotr-ms-link" data-ms-abrir="${m.id}"><i class="fa-solid fa-scroll"></i> ${h(m.titulo)}</a>`;
export const nomesDe = (m) => (m.aceitaPor ?? []).map(q => q.nome).join(", ");

/** Quem pode aceitar: os personagens do usuário (Mestre: todos) e o grupo. */
function opcoesDeQuem() {
  const lista = (game.user.isGM ? personagens() : personagens().filter(a => a.isOwner))
    .map(a => ({ tipo: "ator", id: a.id, nome: a.name }));
  const g = grupo();
  lista.push({ tipo: "grupo", id: g?.id ?? "grupo", nome: g?.name ?? "O grupo" });
  return lista;
}

async function escolherQuem(titulo, texto) {
  const ops = opcoesDeQuem();
  const r = await D().wait({
    window: { title: titulo, icon: "fa-solid fa-handshake" }, classes: ["rotr-dlg"], position: { width: 380 },
    content: `<p>${texto}</p><select name="quem" style="width:100%">${ops.map((o, i) => `<option value="${i}">${h(o.nome)}${o.tipo === "grupo" ? " (o grupo todo)" : ""}</option>`).join("")}</select>`,
    buttons: [
      { action: "ok", label: "Confirmar", icon: "fa-solid fa-check", default: true, callback: (ev, b) => ops[Number(b.form.elements.quem.value)] },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  return r && typeof r === "object" ? r : null;
}

// ---- Aceitar ----------------------------------------------------------------------
/** Jogador: pede para aceitar. O Mestre recebe o pedido no chat. */
export async function pedirAceite(id) {
  const m = missao(id);
  if (!m || m.tipo === "aviso") return;
  if (game.user.isGM) return marcarAceita(id);
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado para registrar.");
  if (m.livre) {
    // missão contínua: entra direto, só para o grupo lembrar (o Mestre recebe um aviso)
    const quem = await escolherQuem("Pegar missão contínua", `Quem fica com <b>${h(m.titulo)}</b>? Ela continua no cartaz e fica marcada para vocês lembrarem.`);
    if (!quem) return;
    game.socket.emit(SOCKET, { tipo: "missoes-pegar", id, quem, uid: game.user.id });
    return ui.notifications.info("Missão marcada.");
  }
  const quem = await escolherQuem("Aceitar missão", `Quem aceita <b>${h(m.titulo)}</b>? O Mestre confirma no chat.`);
  if (!quem) return;
  game.socket.emit(SOCKET, { tipo: "missoes-pedido", id, quem, uid: game.user.id });
  ui.notifications.info("Pedido enviado ao Mestre.");
}

/** Jogador: larga uma missão contínua que um personagem dele tinha pegado. */
export async function largarLivre(id) {
  const m = missao(id);
  if (!m?.livre) return;
  const meus = game.actors.filter(a => a.type === "character" && a.isOwner).map(a => a.id);
  const quem = (m.aceitaPor ?? []).find(q => q.tipo === "ator" && meus.includes(q.id));
  if (!quem) return;
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado para registrar.");
  game.socket.emit(SOCKET, { tipo: "missoes-largar", id, quem, uid: game.user.id });
}

/** Mestre ativo: cartão no chat com Aprovar / Recusar. */
export async function receberPedido(p) {
  const m = dados().missoes[p.id];
  if (!m) return;
  const usuario = game.users.get(p.uid)?.name ?? "Um jogador";
  await ChatMessage.create({
    whisper: gms(), speaker: { alias: "Quadro de missões" },
    content: `<div class="rotr-ms-chat"><p><i class="fa-solid fa-scroll"></i> <b>${h(p.quem?.nome)}</b> quer aceitar ${linkMissao(m)}.<br><small>Pedido de ${h(usuario)}.</small></p>
      <p class="rotr-ms-botoes"><button type="button" data-ms-aprovar="1"><i class="fa-solid fa-check"></i> Aprovar</button>
      <button type="button" data-ms-recusar="1"><i class="fa-solid fa-xmark"></i> Recusar</button></p></div>`,
    flags: { [MODULO]: { pedidoMissao: { id: p.id, quem: p.quem, uid: p.uid } } }
  });
}

async function fecharCartao(msg, texto) {
  const p = msg.getFlag(MODULO, "pedidoMissao");
  await msg.update({ content: `<div class="rotr-ms-chat"><p><i class="fa-solid fa-scroll"></i> <b>${h(p.quem?.nome)}</b> → ${h(dados().missoes[p.id]?.titulo ?? "missão")}: ${texto}</p></div>`,
    [`flags.${MODULO}.pedidoMissao.feito`]: true });
}

async function aprovarPedido(msg) {
  const p = msg.getFlag(MODULO, "pedidoMissao");
  if (!p || p.feito) return;
  const m = await registrarAceite(p.id, p.quem);
  await fecharCartao(msg, m ? "<b>aprovado</b>." : "a missão não existe mais.");
}

async function recusarPedido(msg) {
  const p = msg.getFlag(MODULO, "pedidoMissao");
  if (!p || p.feito) return;
  await fecharCartao(msg, "<b>recusado</b>.");
  const m = dados().missoes[p.id];
  if (p.uid) ChatMessage.create({ whisper: [p.uid, ...gms()], speaker: { alias: "Quadro de missões" },
    content: `<p><i class="fa-solid fa-scroll"></i> O pedido de <b>${h(p.quem?.nome)}</b> para ${m ? linkMissao(m) : "a missão"} não foi aceito.</p>` });
}

async function registrarAceite(id, quem, uid = null) {
  const m = await gravar((d) => { const x = d.missoes[id]; if (!x) return null; d.missoes[id] = { ...aceitar(x, quem), atualizado: Date.now() }; return d.missoes[id]; });
  // contínua: aviso discreto (Mestre e quem pegou); comum: aviso para todos
  if (m) ChatMessage.create({ speaker: { alias: "Quadro de missões" }, whisper: m.livre ? [...gms(), ...(uid ? [uid] : [])] : [],
    content: `<p><i class="fa-solid fa-handshake"></i> <b>${h(quem.nome)}</b> ${m.livre ? "pegou a missão contínua" : "aceitou"} ${linkMissao(m)}.</p>` });
  return m;
}

async function receberLargar(p) {
  const m = await gravar((d) => { const x = d.missoes[p.id]; if (!x) return null; d.missoes[p.id] = { ...largar(x, p.quem), atualizado: Date.now() }; return d.missoes[p.id]; });
  if (m) ChatMessage.create({ speaker: { alias: "Quadro de missões" }, whisper: [...gms(), p.uid],
    content: `<p><i class="fa-solid fa-hand"></i> <b>${h(p.quem?.nome)}</b> largou ${linkMissao(m)}.</p>` });
}

/** Mestre: marca como aceita direto, por quem escolher. */
export async function marcarAceita(id) {
  const m = missao(id);
  if (!m || !game.user.isGM) return;
  const quem = await escolherQuem("Marcar como aceita", `Quem aceitou <b>${h(m.titulo)}</b>?`);
  if (quem) await registrarAceite(id, quem);
}

/** Mestre: tira alguém da missão. */
export async function tirarQuem(id, idx) {
  await gravar((d) => { const x = d.missoes[id]; const q = x?.aceitaPor?.[idx]; if (q) d.missoes[id] = { ...largar(x, q), atualizado: Date.now() }; });
}

export async function definirEstado(id, estado) {
  await gravar((d) => { if (d.missoes[id]) d.missoes[id] = { ...mudarEstado(d.missoes[id], estado), atualizado: Date.now() }; });
  const m = dados().missoes[id];
  if (m && !m.oculta && m.tipo !== "aviso" && (estado === "falhou" || estado === "aberta"))
    ChatMessage.create({ speaker: { alias: "Quadro de missões" },
      content: `<p><i class="fa-solid ${ESTADOS[estado].icone}"></i> ${linkMissao(m)}: ${estado === "falhou" ? "<b>falhou</b>." : "<b>reaberta</b>."}</p>` });
}

// ---- Concluir e pagar -------------------------------------------------------------
export async function concluirMissao(id) {
  const m = missao(id);
  if (!m || !game.user.isGM) return;
  const recs = (m.recompensas ?? []).filter(r => textoRecompensa(r));
  const atores = (m.aceitaPor ?? []).filter(q => q.tipo === "ator" && game.actors.get(q.id));
  const pcs = personagens();
  const g = grupo();
  const opRec = recs.length > 1
    ? `<p><b>Recompensa paga</b></p>${recs.map((r, i) => `<label class="rotr-ms-op"><input type="radio" name="rec" value="${i}" ${i ? "" : "checked"}> ${h(textoRecompensa(r))}</label>`).join("")}`
    : recs.length ? `<p><b>Recompensa:</b> ${h(textoRecompensa(recs[0]))}</p>` : `<p><i>Sem recompensa definida (só muda o estado).</i></p>`;
  const opDest = recs.length ? `<p><b>Vai para</b></p>
    <label class="rotr-ms-op"><input type="radio" name="dest" value="grupo" ${atores.length ? "" : "checked"} ${g ? "" : "disabled"}> o fundo do grupo${g ? ` (${h(g.name)})` : " (sem ficha de grupo)"}</label>
    <label class="rotr-ms-op"><input type="radio" name="dest" value="dividir" ${atores.length ? "checked" : "disabled"}> dividido entre quem aceitou${atores.length ? ` (${h(atores.map(a => a.nome).join(", "))})` : ""}</label>
    <label class="rotr-ms-op"><input type="radio" name="dest" value="um" ${!atores.length && !g ? "checked" : ""}> um personagem: <select name="um">${pcs.map(a => `<option value="${a.id}">${h(a.name)}</option>`).join("")}</select></label>
    <label class="rotr-ms-op"><input type="radio" name="dest" value="nada"> não pagar pelo módulo</label>` : "";
  const qtd = m.livre ? `<p><label><b>Quantidade entregue</b> <input type="number" name="vezes" value="1" min="1" style="width:70px"></label> <small>(a recompensa é multiplicada)</small></p>` : "";
  const r = await D().wait({
    window: { title: m.livre ? `Registrar entrega — ${m.titulo}` : `Concluir — ${m.titulo}`, icon: "fa-solid fa-circle-check" },
    classes: ["rotr-dlg", "rotr-ms-dlg"], position: { width: 480 },
    content: `${qtd}${opRec}${opDest}`,
    buttons: [
      { action: "ok", label: m.livre ? "Registrar entrega" : "Concluir", icon: "fa-solid fa-check", default: true,
        callback: (ev, b) => { const f = b.form.elements; return { rec: Number(f.rec?.value ?? 0), dest: f.dest?.value ?? "nada", um: f.um?.value, vezes: Number(f.vezes?.value ?? 1) || 1 }; } },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!r || typeof r !== "object") return;
  const rec = recs.length ? escalar(recs[r.rec] ?? recs[0], m.livre ? r.vezes : 1) : null;
  let resumo = "";
  if (rec && r.dest !== "nada") {
    try { resumo = await pagar(rec, r.dest, { atores, um: game.actors.get(r.um), g }); }
    catch (e) { console.error(`${MODULO} | missões`, e); ui.notifications.error("Não deu para pagar toda a recompensa (veja o console)."); }
  }
  await gravar((d) => { const x = d.missoes[id]; if (x) d.missoes[id] = { ...concluir(x, r.vezes), atualizado: Date.now(), concluidaEm: Date.now() }; });
  Hooks.callAll("rotrMissaoConcluida", { id, titulo: m.titulo, vezes: r.vezes });
  const titulo = m.livre ? `Entrega registrada${r.vezes > 1 ? ` (${r.vezes}×)` : ""}` : "Missão concluída";
  ChatMessage.create({ speaker: { alias: "Quadro de missões" },
    whisper: m.oculta ? gms() : [],
    content: `<div class="rotr-ms-chat"><p><i class="fa-solid fa-circle-check"></i> <b>${titulo}:</b> ${linkMissao(m)}</p>${rec ? `<p>Recompensa: ${h(textoRecompensa(rec))}${resumo ? `<br><small>${resumo}</small>` : ""}</p>` : ""}</div>` });
}

/** Paga moedas e cria os itens. Devolve um resumo (HTML) de quem recebeu o quê. */
async function pagar(rec, dest, { atores, um, g }) {
  const partes = [];
  const darMoedas = async (ator, cp) => { if (cp > 0 && ator?.inventory?.addCurrency) { await ator.inventory.addCurrency(emMoedas(cp)); partes.push(`${h(ator.name)}: ${textoMoedas(cp)}`); } };
  const darItens = async (ator) => {
    if (!ator || !rec.itens?.length) return;
    const criar = [];
    for (const it of rec.itens) {
      const src = it.uuid ? await fromUuid(it.uuid) : null;
      if (!src) { ui.notifications.warn(`Item não encontrado: ${it.nome}`); continue; }
      const o = src.toObject(); delete o._id;
      if (o.system?.quantity != null) o.system.quantity = it.qtd ?? 1;
      criar.push(o);
    }
    if (criar.length) { await ator.createEmbeddedDocuments("Item", criar); partes.push(`${h(ator.name)}: ${h(rec.itens.map(i => (i.qtd ?? 1) > 1 ? `${i.qtd}× ${i.nome}` : i.nome).join(", "))}`); }
  };
  const alvos = atores.map(q => game.actors.get(q.id)).filter(Boolean);
  if (dest === "dividir" && alvos.length) {
    const { parte, sobra } = dividir(rec.moedas ?? 0, alvos.length);
    for (const a of alvos) await darMoedas(a, parte);
    await darMoedas(g ?? alvos[0], sobra);
    await darItens(g ?? alvos[0]);
  } else {
    const alvo = dest === "um" ? um : g;
    if (!alvo) { ui.notifications.warn("Ninguém para receber a recompensa."); return ""; }
    await darMoedas(alvo, rec.moedas ?? 0);
    await darItens(alvo);
  }
  return partes.join(" · ");
}

// ---- Chat ----------------------------------------------------------------------------
export function aoRenderizarMissoes(message, html, abrir) {
  const el = html instanceof HTMLElement ? html : html?.[0];
  if (!el) return;
  el.querySelectorAll("[data-ms-abrir]").forEach(a => a.addEventListener("click", (ev) => { ev.preventDefault(); abrir(a.dataset.msAbrir); }));
  const p = message.getFlag?.(MODULO, "pedidoMissao");
  if (!p) return;
  el.querySelectorAll("[data-ms-aprovar], [data-ms-recusar]").forEach(b => {
    if (!game.user.isGM || p.feito) { b.disabled = true; return; }
    b.addEventListener("click", (ev) => { ev.preventDefault(); b.disabled = true; (b.dataset.msAprovar ? aprovarPedido : recusarPedido)(message); });
  });
}

export function registrarSocketMissoes() {
  game.socket.on(SOCKET, (p) => {
    if (!souGMAtivo()) return;
    if (p?.tipo === "missoes-pedido") receberPedido(p);
    else if (p?.tipo === "missoes-pegar") { const m = dados().missoes[p.id]; if (m?.livre) registrarAceite(p.id, p.quem, p.uid); }
    else if (p?.tipo === "missoes-largar") receberLargar(p);
  });
}
