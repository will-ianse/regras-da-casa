// =============================================================================
// Ficha do grupo — ações que mexem em fichas de outros (estoque, montarias,
// pontos de herói, vigília). Jogador pede ao Mestre ativo por socket; o Mestre
// confere se o jogador pode e executa.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { companheirosDe } from "./dados.js";

const SOCKET = `module.${MODULO}`;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const souMestre = () => game.users.activeGM?.isSelf;

/** Fichas que fazem parte do grupo: o ator do grupo, os personagens e os companheiros. */
export function fichasDoGrupo(party = game.actors.party) {
  if (!party) return [];
  return [party, ...(party.members ?? []), ...companheirosDe(party).map(c => game.actors.get(c.actorId)).filter(Boolean)];
}

/** O usuário pode tirar/pôr itens nesta ficha? Estoque e companheiros: qualquer um do grupo. Personagem: só o dono. */
function podeMexer(ator, user, party) {
  if (!ator || !user) return false;
  if (user.isGM) return true;
  if (!fichasDoGrupo(party).some(a => a.id === ator.id)) return false;
  return ator.type === "character" ? ator.testUserPermission(user, "OWNER") : true;
}

/** Pede (ou faz, se for o Mestre ativo) uma ação do grupo. */
function pedir(tipo, dados) {
  const p = { tipo, ...dados, uid: game.user.id };
  if (souMestre()) return executar(p);
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado para mexer na ficha do grupo.");
  game.socket.emit(SOCKET, p);
}

// ---- Mover itens ------------------------------------------------------------------
/** Move qtd unidades de um item para outra ficha (com o conteúdo, se for recipiente). */
export function moverItem(itemUuid, destinoId, qtd = null, party = game.actors.party) {
  return pedir("grupo-mover", { item: itemUuid, destino: destinoId, qtd, party: party?.id });
}

async function executarMover({ item: uuid, destino, qtd, uid, party: pid }) {
  const user = game.users.get(uid), party = game.actors.get(pid) ?? game.actors.party;
  const item = await fromUuid(uuid), alvo = game.actors.get(destino);
  if (!item?.actor || !alvo || item.actor.id === alvo.id) return;
  if (!podeMexer(item.actor, user, party) || !podeMexer(alvo, user, party)) return avisarUsuario(uid, "Você não pode mexer nessa ficha.");
  const q = Math.max(1, Math.min(Number(qtd) || Number(item.quantity ?? item.system?.quantity ?? 1), Number(item.quantity ?? item.system?.quantity ?? 1)));
  const de = item.actor.name;
  await item.actor.transferItemToActor(alvo, item, q, undefined, false);
  ChatMessage.create({ content: `<p><i class="fa-solid fa-right-left"></i> <strong>${esc(user?.character?.name ?? user?.name)}</strong> passou ${q > 1 ? `${q}× ` : ""}<em>${esc(item.name)}</em> de ${esc(de)} para ${esc(alvo.name)}.</p>`, whisper: game.users.filter(u => u.isGM || u.id === uid).map(u => u.id) });
}

// ---- Ponto de herói ------------------------------------------------------------
export function passarHeroi(deId, paraId) { return pedir("grupo-heroi", { de: deId, para: paraId }); }

async function executarHeroi({ de, para, uid }) {
  const user = game.users.get(uid), a = game.actors.get(de), b = game.actors.get(para);
  if (!a || !b || a.id === b.id) return;
  if (!user?.isGM && !game.settings.get(MODULO, "heroiTroca")) return avisarUsuario(uid, "O Mestre desligou a troca de pontos de herói.");
  if (!user?.isGM && !a.testUserPermission(user, "OWNER")) return;
  const ha = a.system.resources?.heroPoints, hb = b.system.resources?.heroPoints;
  if (!ha || !hb || ha.value <= 0) return avisarUsuario(uid, `${a.name} não tem ponto de herói.`);
  if (hb.value >= hb.max) return avisarUsuario(uid, `${b.name} já está com o máximo de pontos de herói.`);
  await a.update({ "system.resources.heroPoints.value": ha.value - 1 });
  await b.update({ "system.resources.heroPoints.value": hb.value + 1 });
  ChatMessage.create({ content: `<p><i class="fa-solid fa-hand-holding-heart"></i> <strong>${esc(a.name)}</strong> passou um ponto de herói para <strong>${esc(b.name)}</strong>.</p>` });
}

// ---- Vigília ------------------------------------------------------------------------
export function definirVigilia(vigilia, party = game.actors.party) { return pedir("grupo-vigilia", { vigilia, party: party?.id }); }

async function executarVigilia({ vigilia, party: pid }) {
  const party = game.actors.get(pid) ?? game.actors.party;
  if (!party || !Array.isArray(vigilia?.turnos)) return;
  const atual = party.getFlag(MODULO, "vigilia") ?? {};
  const inicio = typeof vigilia.inicio === "string" ? vigilia.inicio.slice(0, 5) : (atual.inicio ?? "22:00");
  const horas = Number.isFinite(Number(vigilia.horas)) && Number(vigilia.horas) > 0 ? Math.min(24, Number(vigilia.horas)) : (atual.horas ?? 8);
  await party.setFlag(MODULO, "vigilia", { turnos: vigilia.turnos.map(t => (t ?? []).filter(id => typeof id === "string")).slice(0, 8), inicio, horas });
}

// ---- Folga (atividades de downtime) ---------------------------------------------
export function definirFolga(atorId, dados, party = game.actors.party) { return pedir("grupo-folga", { ator: atorId, dados, party: party?.id }); }

async function executarFolga({ ator, dados, uid, party: pid }) {
  const user = game.users.get(uid), party = game.actors.get(pid) ?? game.actors.party, a = game.actors.get(ator);
  if (!party || !a) return;
  if (!user?.isGM && !a.testUserPermission(user, "OWNER")) return avisarUsuario(uid, "Só quem controla o personagem escolhe a folga dele.");
  const atual = foundry.utils.deepClone(party.getFlag(MODULO, "folga") ?? {});
  if (dados === null) delete atual[ator];
  else atual[ator] = { acao: String(dados?.acao ?? "").slice(0, 200), dias: Math.max(0, Math.min(365, Number(dados?.dias) || 0)), nota: String(dados?.nota ?? "").slice(0, 300) };
  await party.setFlag(MODULO, "folga", atual);
}

// ---------------------------------------------------------------------------------
function avisarUsuario(uid, txt) {
  if (uid === game.user.id) return ui.notifications.warn(txt);
  ChatMessage.create({ content: `<p>${esc(txt)}</p>`, whisper: [uid] });
}

async function executar(p) {
  try {
    if (p.tipo === "grupo-mover") return await executarMover(p);
    if (p.tipo === "grupo-heroi") return await executarHeroi(p);
    if (p.tipo === "grupo-vigilia") return await executarVigilia(p);
    if (p.tipo === "grupo-folga") return await executarFolga(p);
  } catch (e) { console.error(`${MODULO} | ficha do grupo`, e); avisarUsuario(p.uid, `Não deu certo: ${e.message ?? e}`); }
}

export function registrarSocketGrupo() {
  game.socket.on(SOCKET, (p) => { if (typeof p?.tipo === "string" && p.tipo.startsWith("grupo-") && souMestre()) executar(p); });
}
