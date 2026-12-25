// =============================================================================
// Apagar várias mensagens do chat (só o Mestre). Ctrl + clique numa mensagem, ou o
// botão do chat, começa a escolher; Shift + clique pega a faixa.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { alternar, faixa, lado } from "./regras.js";
let modo = false, sel = new Set(), ultimo = null, registro = null;
const LISTA = ".chat-scroll > ol.chat-log", idDe = (li) => li.dataset.reg ? `r:${li.dataset.reg}` : li.dataset.messageId ? `m:${li.dataset.messageId}` : null;
const linhas = () => document.body.classList.contains("rotr-reg-oculto") ? [] : registro?.linhasNaTela() ?? [];
const ordem = () => [...game.messages.contents.filter(m => m.visible).map(m => ({ id: `m:${m.id}`, t: m.timestamp })), ...linhas().map(l => ({ id: `r:${l.id}`, t: l.t }))].sort((a, b) => a.t - b.t).map(x => x.id);

export function registrarSelecaoReady(reg) {
  if (!game.user.isGM) return; registro = reg;
  document.addEventListener("click", clicar, true);
  document.addEventListener("keydown", (e) => { if (modo && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sair(); } }, true);
  for (const h of ["createChatMessage", "updateChatMessage", "renderChatLog", "changeSidebarTab", "collapseSidebar", "renderChatInput"]) Hooks.on(h, () => setTimeout(() => { porBotao(); if (modo) pintar(); }, 120));
  Hooks.on("deleteChatMessage", (m) => { if (sel.delete(`m:${m.id}`) && modo) pintar(); });
  setTimeout(porBotao, 400);
}
function porBotao() {
  for (const g of document.querySelectorAll("#chat-controls .control-buttons, .chat-controls .control-buttons")) {
    let b = g.querySelector("[data-rotr-sel]");
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.dataset.rotrSel = ""; b.className = "ui-control icon fa-solid fa-list-check"; b.setAttribute("aria-label", "Selecionar mensagens para apagar");
      b.dataset.tooltip = "Selecionar mensagens para apagar<br>(ou Ctrl + clique numa mensagem)"; b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); modo ? sair() : entrar(); }); g.prepend(b);
    }
    b.setAttribute("aria-pressed", String(modo));
  }
}
function clicar(e) {
  if (e.button !== 0) return; const li = e.target.closest?.(`${LISTA} > li`), id = li && idDe(li); if (!id) return;
  if (!modo) { if (!(e.ctrlKey || e.metaKey) || e.target.closest("a, button, input, select, textarea, [data-action], [data-tooltip-class], .dice-roll, summary")) return; modo = true; }
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.shiftKey && ultimo) for (const x of faixa(ordem(), ultimo, id)) sel.add(x); else sel = alternar(sel, id);
  ultimo = id; getSelection()?.removeAllRanges(); porBotao(); pintar();
}
function entrar() { modo = true; porBotao(); pintar(); }
function sair() { modo = false; sel.clear(); ultimo = null; porBotao(); pintar(); }
function pintar() {
  document.body.classList.toggle("rotr-selecionando", modo);
  for (const li of document.querySelectorAll(`${LISTA} > li`)) li.classList.toggle("rotr-sel", modo && sel.has(idDe(li)));
  document.querySelectorAll(".rotr-sel-barra").forEach(x => x.remove()); if (!modo) return;
  for (const rolo of document.querySelectorAll(".chat-scroll")) {
    const b = document.createElement("div"); b.className = "rotr-sel-barra"; const n = sel.size, um = ultimo && sel.has(ultimo);
    b.innerHTML = `<b>${n ? `${n} ${n > 1 ? "escolhidas" : "escolhida"}` : "Clique nas mensagens"}</b>
      <button type="button" data-f="cima" ${um ? "" : "disabled"} data-tooltip="Escolhe da última clicada até a mais antiga"><i class="fa-solid fa-arrow-up"></i> Para cima</button>
      <button type="button" data-f="baixo" ${um ? "" : "disabled"} data-tooltip="Escolhe da última clicada até a mais nova"><i class="fa-solid fa-arrow-down"></i> Para baixo</button>
      <button type="button" data-f="apagar" class="perigo" ${n ? "" : "disabled"}><i class="fa-solid fa-trash"></i> Apagar</button>
      <button type="button" data-f="sair" data-tooltip="Sair sem apagar (Esc)" aria-label="Sair"><i class="fa-solid fa-xmark"></i></button>`;
    b.addEventListener("click", (e) => {
      const f = e.target.closest("[data-f]")?.dataset.f; if (!f) return; e.preventDefault(); e.stopPropagation();
      if (f === "sair") return sair(); if (f === "apagar") return apagar();
      for (const x of lado(ordem(), ultimo, f === "cima")) sel.add(x); pintar();
    });
    rolo.before(b);
  }
}
async function apagar() {
  const msgs = [...sel].filter(x => x[0] === "m").map(x => x.slice(2)).filter(id => game.messages.has(id)), regs = [...sel].filter(x => x[0] === "r").map(x => x.slice(2));
  const partes = [msgs.length && `<b>${msgs.length}</b> ${msgs.length > 1 ? "mensagens" : "mensagem"}`, regs.length && `<b>${regs.length}</b> ${regs.length > 1 ? "linhas" : "linha"} do registro de mudanças`].filter(Boolean); if (!partes.length) return sair();
  const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Apagar do chat", icon: "fa-solid fa-trash" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Apagar ${partes.join(" e ")}? Some para todos e não dá para desfazer.</p>`, yes: { label: "Apagar" }, no: { label: "Cancelar", default: true } });
  if (!ok) return;
  sair();
  if (msgs.length) await ChatMessage.implementation.deleteDocuments(msgs, { rotrEscolhidas: true });
  if (regs.length) await registro?.apagarLinhas(regs);
}
