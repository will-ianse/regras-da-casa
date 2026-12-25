// =============================================================================
// Livros — ler e estudar
// Bestiário: ler um capítulo põe as criaturas no bestiário, por alto; o teste de
//   estudo (um só para o capítulo, contra a CD de cada criatura) dá certeza.
// Receitas: um dia de folga por capítulo; o Mestre confirma e as fórmulas entram
//   na aba Fabricação do personagem.
// O jogador pede; quem grava é o Mestre ativo (só ele lê as fichas de NPC).
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { acharPorChave, registrarLeitura, confirmarEstudo, entrada, atorDaEntrada, souGMAtivo } from "../bestiario/dados.js";
import { recordarDoAtor } from "../bestiario/ficha.js";
import { grauDoTeste } from "../bestiario/regras.js";
import { lerLivro, esc, cozinha } from "./dados.js";
import { cenario } from "./lore.js";
import { diaDoJogo, chaveEstudo, tentouHoje, faltam, TALENTOS } from "./regras.js";

const SOCKET = `module.${MODULO}`, OPCAO = "rotr-estudo", BONUS = 2;
const gms = () => game.users.filter(u => u.isGM).map(u => u.id);
const falar = (content, extra = {}) => ChatMessage.create({ speaker: { alias: "Livros" }, content: `<div class="rotr-lv-chat">${content}</div>`, ...extra });
export const nomePericia = (slug) => game.i18n.localize(CONFIG.PF2E.skills?.[slug]?.label ?? slug);
export const hoje = () => diaDoJogo(game.time.worldTime);

/** O usuário pode ler este exemplar? Precisa ser dele, do grupo, ou estar num saque (não na loja, nem no compêndio). */
export function podeLer(item, user = game.user) {
  if (!item) return false; if (user.isGM) return true;
  const a = item.actor; if (!a || item.isIdentified === false) return false;
  if (a.type === "party") return a.testUserPermission(user, "LIMITED");
  if (a.type === "loot") return a.system?.lootSheetType !== "Merchant" && a.testUserPermission(user, "OBSERVER");
  return a.testUserPermission(user, "OWNER");
}
export const personagens = () => (game.user.isGM ? game.actors.party?.members.filter(a => a.type === "character") ?? [] : game.actors.filter(a => a.type === "character" && a.isOwner));
const capitulo = (item, capId) => lerLivro(item)?.caps.find(c => c.id === capId) ?? null;
const marcaDe = (item, capId) => chaveEstudo(lerLivro(item)?.id ?? item.id, capId);

/** Como está cada criatura do capítulo: "nada", "alto" (lida) ou "certo" (estudada). */
export function estadoCriaturas(cap) {
  return cap.itens.map(i => { const e = acharPorChave(i.u); return { ...i, e, estado: e?.estudado >= 2 ? "certo" : e?.formas?.lida ? "alto" : "nada" }; });
}
export const capituloLido = (item, cap) => { const m = marcaDe(item, cap.id); return cap.itens.every(i => acharPorChave(i.u)?.lidoEm?.includes(m)); };

// ---- Ler (bestiário) -------------------------------------------------------------
export async function ler(item, capId, actor) {
  if (!podeLer(item)) return ui.notifications.warn("Este exemplar não está com vocês.");
  const p = { tipo: "livro-ler", item: item.uuid, cap: capId, ator: actor?.id ?? "", uid: game.user.id };
  if (game.user.isGM) return executarLeitura(p);
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado.");
  game.socket.emit(SOCKET, p); ui.notifications.info("Lendo… as criaturas aparecem no bestiário em instantes.");
}
async function executarLeitura({ item: uuid, cap: capId, ator, uid }, { avisar = true } = {}) {
  const item = await fromUuid(uuid), cap = capitulo(item, capId), user = game.users.get(uid);
  if (!cap || !user || !podeLer(item, user) || lerLivro(item).tipo !== "bestiario") return [];
  const feitos = await registrarLeitura(cap.itens.map(i => i.u), { origem: item.name, marca: marcaDe(item, capId) }) ?? [];
  const novas = feitos.filter(f => f.nova), quem = game.actors.get(ator)?.name ?? user.name;
  if (avisar && novas.length) await falar(`<p><i class="fa-solid fa-book-open"></i> <b>${esc(quem)}</b> leu <b>${esc(cap.nome)}</b>, de <em>${esc(item.name)}</em>. No bestiário, por alto:</p>
    <p>${novas.map(f => `<a data-bt-abrir="${f.id}">${esc(f.nome)}</a>`).join(", ")}</p>`);
  return feitos;
}

// ---- Copiar (cozinha) -----------------------------------------------------------------
export async function copiarReceitas(item, capId, actor) {
  if (!podeLer(item)) return ui.notifications.warn("Este exemplar não está com vocês."); if (!cozinha()) return ui.notifications.warn("A cozinha do acampamento está desligada.");
  const p = { tipo: "livro-cozinha", item: item.uuid, cap: capId, ator: actor?.id ?? "", uid: game.user.id }; if (souGMAtivo()) return gravarReceitas(p); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, p);
}
async function gravarReceitas({ item: uuid, cap: capId, ator, uid }) {
  const item = await fromUuid(uuid), cap = capitulo(item, capId), user = game.users.get(uid); if (!cap || !user || !podeLer(item, user) || lerLivro(item).tipo !== "culinaria") return;
  const novas = await cozinha()?.aprender(cap.itens.map(i => i.c).filter(Boolean), item.name) ?? []; if (!novas.length) return;
  await falar(`<p><i class="fa-solid fa-utensils"></i> <b>${esc(game.actors.get(ator)?.name ?? user.name)}</b> copiou <b>${esc(cap.nome)}</b>, de <em>${esc(item.name)}</em>, para o caderno da cozinha:</p><p>${novas.map(esc).join(", ")}.</p>`);
}

// ---- Estudar (bestiário) ----------------------------------------------------------
export async function estudarCriaturas(item, capId, actor, slug) {
  const cap = capitulo(item, capId), stat = actor?.skills?.[slug];
  if (!cap || !podeLer(item)) return; if (!stat) return ui.notifications.warn("Escolha quem vai estudar.");
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado.");
  const chave = marcaDe(item, capId);
  if (!game.user.isGM && tentouHoje(actor.getFlag(MODULO, "estudos"), chave, hoje())) return ui.notifications.warn(`${actor.name} já estudou este capítulo hoje. Tente de novo amanhã (no dia do jogo).`);
  await stat.roll({
    modifiers: [new game.pf2e.Modifier({ slug: "livro-aberto", label: "Com o livro aberto", modifier: BONUS, type: "circumstance" })],
    extraRollOptions: ["action:recall-knowledge", `${OPCAO}:${item.uuid}:${capId}`]
  });
}
async function aoRolar(message) {
  const marca = (message.flags?.pf2e?.context?.options ?? []).find(o => typeof o === "string" && o.startsWith(`${OPCAO}:`));
  if (!marca || !souGMAtivo()) return;
  const [, uuid, capId] = marca.split(":"), item = await fromUuid(uuid), cap = capitulo(item, capId), roll = message.rolls?.[0], actor = game.actors.get(message.speaker?.actor);
  const user = message.author;
  if (!cap || !roll || !actor || !podeLer(item, user)) return;
  await actor.setFlag(MODULO, "estudos", { ...(actor.getFlag(MODULO, "estudos") ?? {}), [marcaDe(item, capId)]: hoje() });
  await executarLeitura({ item: uuid, cap: capId, ator: actor.id, uid: user.id }, { avisar: false }); // estudar inclui ler
  const dado = roll.dice?.[0]?.total ?? 0, por = [[], [], [], []], certos = [];
  for (const { e, estado } of estadoCriaturas(cap)) {
    if (!e || estado === "certo") continue;
    const cd = recordarDoAtor(await atorDaEntrada(e))?.cd; if (!cd) continue;
    const grau = grauDoTeste(roll.total, dado, cd); por[grau].push(e.id);
    if (grau >= 2) certos.push({ id: e.id, grau });
  }
  if (certos.length) await confirmarEstudo(certos, { saber: cenario() === "golarion" }); // a descrição da ficha é a de Golarion
  const nomes = (ids) => ids.map(id => `<a data-bt-abrir="${id}">${esc(entrada(id)?.nomeGrupo || entrada(id)?.revelado?.nome?.txt || "criatura")}</a>`).join(", ");
  const nada = !por.flat().length;
  await falar(`<p><i class="fa-solid fa-graduation-cap"></i> <b>${esc(actor.name)}</b> estudou <b>${esc(cap.nome)}</b>, de <em>${esc(item.name)}</em> (${roll.total}).</p>
    ${nada ? "<p>O grupo já tinha aprendido tudo deste capítulo.</p>" : ""}
    ${por[3].length ? `<p><b>Aprendeu a fundo</b> (também ataques e habilidades): ${nomes(por[3])}</p>` : ""}${por[2].length ? `<p><b>Agora sabe com certeza</b>: ${nomes(por[2])}</p>` : ""}
    ${por[1].length || por[0].length ? `<p>Continua por alto: ${nomes([...por[1], ...por[0]])}. Pode tentar de novo em outro dia.</p>` : ""}`, { whisper: message.whisper ?? [] });
  if (por[0].length) await falar(`<p><b>Falha crítica</b> de ${esc(actor.name)} com ${nomes(por[0])}: o personagem entendeu errado. Se quiser, conte uma informação falsa.</p>`, { whisper: gms() });
}

// ---- Estudar (receitas) ------------------------------------------------------------
export const faltaAprender = (cap, actor) => faltam(cap.itens.map(i => i.u), actor?.system?.crafting?.formulas ?? []);
export const talentoQueFalta = (cap, actor) => (cap.talento && actor && !actor.itemTypes.feat.some(f => f.slug === cap.talento || f.system?.slug === cap.talento) ? TALENTOS[cap.talento] : null);

export async function estudarReceitas(item, capId, actor) {
  const cap = capitulo(item, capId);
  if (!cap || !podeLer(item)) return ui.notifications.warn("Este exemplar não está com vocês."); if (!actor) return ui.notifications.warn("Escolha quem vai estudar.");
  const n = faltaAprender(cap, actor).length; if (!n) return ui.notifications.info(`${actor.name} já sabe tudo deste capítulo.`);
  if (!game.user.isGM) {
    await falar(textoPedido(item, cap, actor, n), { whisper: gms(), flags: { [MODULO]: { livroPedido: { item: item.uuid, cap: capId, ator: actor.id, uid: game.user.id } } } });
    return ui.notifications.info("Pedido enviado: o Mestre confirma o dia de folga.");
  }
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Estudar receitas", icon: "fa-solid fa-hammer" }, classes: ["rotr-dlg"], position: { width: 430 }, rejectClose: false,
    content: `<p><b>${esc(actor.name)}</b> passa um dia de folga estudando <b>${esc(cap.nome)}</b> e aprende ${n} fórmula(s).</p>`,
    buttons: [{ action: "so", label: "Aprender", icon: "fa-solid fa-check", default: true }, { action: "dia", label: "Aprender e avançar 1 dia", icon: "fa-solid fa-forward" }, { action: "nao", label: "Cancelar" }]
  });
  if (r === "so" || r === "dia") await aprender(item, cap, actor, r === "dia");
}
const textoPedido = (item, cap, actor, n) => `<p><i class="fa-solid fa-hammer"></i> <b>${esc(actor.name)}</b> quer passar <b>1 dia de folga</b> estudando <b>${esc(cap.nome)}</b>, de <em>${esc(item.name)}</em>: ${n} fórmula(s).</p>
  <div class="rotr-lv-botoes" data-lv-pedido><button type="button" data-lv="so"><i class="fa-solid fa-check"></i> Aprovar</button><button type="button" data-lv="dia"><i class="fa-solid fa-forward"></i> Aprovar e avançar 1 dia</button><button type="button" data-lv="nao"><i class="fa-solid fa-xmark"></i> Recusar</button></div>`;

async function aprender(item, cap, actor, avancar) {
  const novas = faltaAprender(cap, actor); if (!novas.length) return ui.notifications.info(`${actor.name} já sabe tudo deste capítulo.`);
  await actor.update({ "system.crafting.formulas": [...foundry.utils.deepClone(actor._source.system.crafting?.formulas ?? []), ...novas.map(uuid => ({ uuid }))] });
  if (avancar) await game.time.advance(86400);
  const nomes = cap.itens.filter(i => novas.includes(i.u)).map(i => esc(i.n)).join(", "), t = talentoQueFalta(cap, actor);
  await falar(`<p><i class="fa-solid fa-hammer"></i> <b>${esc(actor.name)}</b> estudou <b>${esc(cap.nome)}</b> por um dia e aprendeu ${novas.length} fórmula(s) (aba Fabricação):</p><p>${nomes}</p>${t ? `<p><small>Para fabricar, ainda precisa do talento ${esc(t)}.</small></p>` : ""}`);
}
async function responder(message, acao) {
  const p = message.getFlag(MODULO, "livroPedido"); if (!p || p.feito) return;
  const item = await fromUuid(p.item), cap = capitulo(item, p.cap), actor = game.actors.get(p.ator), user = game.users.get(p.uid);
  if (acao !== "nao" && (!cap || !actor || !podeLer(item, user) || !actor.testUserPermission(user, "OWNER"))) return ui.notifications.warn("O livro ou o personagem não está mais lá.");
  await message.update({ [`flags.${MODULO}.livroPedido.feito`]: acao });
  if (acao === "nao") return falar(`<p>O Mestre disse que agora não dá para ${esc(actor?.name ?? "o personagem")} passar o dia estudando.</p>`, { whisper: [p.uid] });
  await aprender(item, cap, actor, acao === "dia");
}

export function registrarEstudo() {
  game.socket.on(SOCKET, (p) => { if (["livro-ler", "livro-cozinha"].includes(p?.tipo) && souGMAtivo()) (p.tipo === "livro-ler" ? executarLeitura(p) : gravarReceitas(p)).catch(e => console.error("rotr | livro", e)); });
  Hooks.on("createChatMessage", (m) => { aoRolar(m).catch(e => console.error("rotr | estudo", e)); });
  Hooks.on("renderChatMessageHTML", (m, html) => {
    const cx = (html instanceof HTMLElement ? html : html?.[0])?.querySelector("[data-lv-pedido]"); if (!cx) return;
    const p = m.getFlag(MODULO, "livroPedido");
    if (p?.feito || !game.user.isGM) { cx.innerHTML = p?.feito ? `<em>${p.feito === "nao" ? "Recusado" : "Aprovado"}</em>` : ""; return; }
    cx.addEventListener("click", (ev) => { const b = ev.target.closest("[data-lv]"); if (!b) return; ev.preventDefault(); cx.querySelectorAll("button").forEach(x => { x.disabled = true; }); responder(m, b.dataset.lv); });
  });
}
