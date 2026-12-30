// =============================================================================
// Quem fala no chat (parte "voz") — substitui o Speak As.
// Vale SÓ para o que é digitado: ações, magias e rolagens das fichas continuam
// assinadas pelo personagem, para o contador de ações e os outros módulos saberem de quem são.
// O Mestre começa sempre como ele mesmo, mesmo com um token selecionado.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { ligada } from "../partes.js";
import { opcoes, assinatura, tipoDeFala } from "./regras.js";
import { registrarLingua } from "./lingua.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? "")), ler = (k) => game.settings.get(MODULO, k);
const valendo = () => ligada("voz") && !game.modules.get("speak-as")?.active;
let escolha = "", barra = null, lista = null; // "" = eu ; "t:id" token da cena ; "a:id" ator

export function registrarVozInit() {
  game.settings.register(MODULO, "vozVolta", { name: "Chat: voltar a ser você depois de cada fala", hint: "Escolheu falar como um NPC, a próxima mensagem sai com o nome dele e a escolha volta para você sozinha.", scope: "client", config: true, type: Boolean, default: false });
}
const cena = () => canvas?.scene ?? game.scenes?.viewed ?? null, meuPersonagem = () => game.user.isGM ? null : game.user.character ?? null;
/** { ator, token, cena, nome, img, jogador } de quem está escolhido, ou null para a própria pessoa. */
function quem() {
  const s = cena(), doAtor = (a) => { if (!a?.isOwner) return null; const t = s?.tokens.find(t => t.actorId === a.id && t.actorLink) ?? (a.isToken ? a.token : null); return { ator: a.id, token: t?.id ?? null, cena: s?.id, nome: t?.name ?? a.prototypeToken?.name ?? a.name, img: a.img, jogador: a.hasPlayerOwner }; };
  if (escolha.startsWith("t:")) { const t = s?.tokens.get(escolha.slice(2)); if (t?.actor?.isOwner) return { ator: t.actor.id, token: t.id, cena: s.id, nome: t.name, img: t.actor.img, jogador: t.actor.hasPlayerOwner }; escolha = ""; }
  if (escolha.startsWith("a:")) { const r = doAtor(game.actors.get(escolha.slice(2))); if (r) return r; escolha = ""; }
  return escolha === "eu" ? null : doAtor(meuPersonagem());
}
function escolher(v) { escolha = v; fechar(); pintar(); }
function pintar() {
  if (!barra) return; const q = quem(), alerta = game.user.isGM && q; barra.classList.toggle("outro", !!alerta); barra.classList.toggle("jogador", !!(alerta && q.jogador));
  barra.innerHTML = `<button type="button" class="rv-quem" data-tooltip="Escolher quem fala no que você digita. Ações e rolagens das fichas não mudam.">${q?.img ? `<img src="${esc(q.img)}" alt="">` : `<i class="fa-solid ${game.user.isGM ? "fa-crown" : "fa-user"}"></i>`}<span>Falando como <b>${esc(q?.nome ?? game.user.name)}</b></span><i class="fa-solid fa-chevron-up"></i></button>${alerta ? `<button type="button" class="rv-volta" data-tooltip="Voltar a falar como ${esc(game.user.name)}" aria-label="Voltar"><i class="fa-solid fa-xmark"></i></button>` : ""}`;
  barra.querySelector(".rv-quem").addEventListener("click", (ev) => { ev.preventDefault(); lista ? fechar() : abrir(); }); barra.querySelector(".rv-volta")?.addEventListener("click", (ev) => { ev.preventDefault(); escolher(""); });
}
function fechar() { lista?.remove(); lista = null; document.removeEventListener("pointerdown", fora, true); }
const fora = (ev) => { if (!ev.target.closest(".rotr-voz, .rotr-voz-lista")) fechar(); };
function abrir() {
  lista = Object.assign(document.createElement("div"), { className: "rotr-voz-lista" }); lista.innerHTML = `<input type="search" placeholder="Procurar…" autocomplete="off"><div class="rv-itens"></div>`;
  const r = barra.getBoundingClientRect(), itens = lista.querySelector(".rv-itens"), busca = lista.querySelector("input"); Object.assign(lista.style, { left: `${r.left}px`, width: `${r.width}px`, bottom: `${window.innerHeight - r.top + 4}px`, maxHeight: `${Math.max(160, Math.min(420, r.top - 12))}px` });
  const atores = game.actors.map(a => ({ id: a.id, nome: a.name, img: a.img, tipo: a.type, dono: a.isOwner, jogador: a.hasPlayerOwner })), tokens = (cena()?.tokens ?? []).map(t => ({ id: t.id, nome: t.name, img: t.actor?.img, ator: t.actorId }));
  const desenhar = () => {
    const g = opcoes({ mestre: game.user.isGM, atores, tokens, busca: busca.value }), linha = (o) => `<button type="button" data-v="${esc(o.v)}">${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : ""}<span>${esc(o.nome)}</span></button>`;
    itens.innerHTML = (busca.value.trim() ? "" : `<button type="button" data-v="eu"><i class="fa-solid ${game.user.isGM ? "fa-crown" : "fa-user"}"></i><span>${esc(game.user.name)}${game.user.isGM ? "" : " (fora do personagem)"}</span></button>`) + g.map(x => `<h4${x.jogador ? ` class="jogador"` : ""}>${x.nome}</h4>${x.l.map(linha).join("")}`).join("") || "<p>Ninguém com esse nome.</p>"; if (g.some(x => x.mais)) itens.insertAdjacentHTML("beforeend", "<p>Tem mais gente: digite o nome para achar.</p>");
  };
  itens.addEventListener("click", (ev) => { const b = ev.target.closest("[data-v]"); if (b) { ev.preventDefault(); escolher(b.dataset.v); } });
  busca.addEventListener("input", desenhar); busca.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Escape") fechar(); if (ev.key === "Enter") { ev.preventDefault(); itens.querySelector("[data-v]")?.click(); } });
  document.body.append(lista); desenhar(); busca.focus(); document.addEventListener("pointerdown", fora, true);
}
/** A caixa de texto do Foundry muda de lugar (barra lateral, avisos, janela solta): a barra vai junto. */
function encaixar() {
  const caixa = document.getElementById("chat-message"); if (!caixa) return; if (!barra) { barra = Object.assign(document.createElement("div"), { className: "rotr-voz" }); pintar(); }
  if (caixa.previousElementSibling !== barra) { fechar(); caixa.before(barra); }
}
/**
 * No Foundry 14, fala digitada só leva o personagem com o botão "Em personagem" ligado, e com ele ligado
 * quem não tem personagem não consegue falar. Aqui o botão deixa de importar: a assinatura certa é posta
 * na hora de criar a mensagem, sem barrar os outros módulos que escutam o chat.
 */
let pendente = null;
function aoDigitar(_log, texto, dados) {
  if (!valendo()) return; const q = quem(), a = assinatura(q, { cena: cena()?.id ?? null, usuario: game.user.name }), tipo = tipoDeFala(texto); pendente = null;
  if (tipo) { pendente = { a, q, tipo, ate: Date.now() + 3000 }; dados.speaker = { ...a, token: a.token ?? (a.actor ? null : "0".repeat(16)) }; } // token de mentira, só para o Foundry deixar passar; aoCriar põe a assinatura certa
  else dados.speaker = a;
  if (q && escolha && escolha !== "eu" && ler("vozVolta")) setTimeout(() => escolher(""), 0);
}
function aoCriar(m, _d, op) {
  const p = pendente; if (!p || !m.isAuthor || m.isRoll) return; pendente = null; if (Date.now() > p.ate) return; const E = CONST.CHAT_MESSAGE_STYLES;
  m.updateSource({ speaker: p.a, ...(p.tipo === "gesto" ? {} : { style: p.q ? E.IC : E.OOC }) }); op.chatBubble = !!p.q?.token;
}
export function registrarVozReady() {
  registrarLingua();
  if (!valendo()) return { escolher: () => {}, quem: () => null };
  Hooks.on("chatMessage", aoDigitar); Hooks.on("preCreateChatMessage", aoCriar); const jaja = foundry.utils.debounce(encaixar, 30); for (const h of ["renderChatInput", "renderChatLog", "changeSidebarTab", "collapseSidebar", "closeChatLog"]) Hooks.on(h, jaja);
  for (const h of ["canvasReady", "updateToken", "updateActor", "deleteToken", "deleteActor", "updateUser"]) Hooks.on(h, foundry.utils.debounce(() => pintar(), 150));
  encaixar(); return { escolher, quem };
}
