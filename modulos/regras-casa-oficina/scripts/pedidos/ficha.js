// Central de pedidos — atalho na aba Ações da ficha do personagem.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirPedidos } from "./janela.js";
import { abrirPedir, podePedir } from "./jogador.js";
export function registrarFicha() {
  game.settings.register(MODULO, "pedidosNaFicha", { name: "Central de pedidos: atalho na ficha", hint: "Um botão no alto da aba Ações da ficha abre a Central já com aquele personagem.", scope: "client", config: true, type: Boolean, default: true, onChange: () => { for (const a of game.actors) if (a.type === "character") a.render(false); } });
  Hooks.on("renderCharacterSheetPF2e", (app, html) => { try { por(app, html instanceof HTMLElement ? html : html?.[0]); } catch (e) { console.warn("rotr | atalho da Central na ficha", e); } });
}
function por(app, el) {
  const a = app.actor, gm = game.user.isGM; if (!el || a?.type !== "character" || a.pack || !a.isOwner || !(gm || podePedir()) || !game.settings.get(MODULO, "pedidosNaFicha")) return;
  const nav = el.querySelector('.tab[data-tab="actions"] nav.actions-nav'); if (!nav || nav.parentElement.querySelector(":scope > .rotr-pedir-ficha")) return;
  const b = document.createElement("button"); b.type = "button"; b.className = "rotr-pedir-ficha"; b.innerHTML = `<i class="fa-solid fa-hand-point-up"></i> ${gm ? "Pedir uma ação ou teste" : "Ações de perícia: pedir ao Mestre"}`;
  b.dataset.tooltip = gm ? "Abre a Central de pedidos só com este personagem" : "Todas as ações de perícia, com a regra e o seu bônus";
  b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (gm) abrirPedidos("acoes", a); else abrirPedir(a); }); nav.after(b);
}
