// =============================================================================
// Tema das janelas "pergaminho" (cartões, Pessoas que conhecemos, lojas):
// claro ou escuro, escolhido por cada usuário (temas escuros como o Dorako UI)
// =============================================================================

import { MODULO } from "./essencia/config.js";

const aplicar = (v) => document.body.classList.toggle("rotr-tema-escuro", v === "escuro");

export function registrarTema() {
  game.settings.register(MODULO, "temaJanelas", {
    name: "Aparência dos cartões e lojas",
    hint: "Claro (pergaminho) ou escuro. Vale só para você. Também dá para trocar pelo botão ◐ no topo das janelas.",
    scope: "client", config: true, type: String, default: "pergaminho",
    choices: { pergaminho: "Claro (pergaminho)", escuro: "Escuro" },
    onChange: aplicar
  });
  Hooks.once("ready", () => aplicar(game.settings.get(MODULO, "temaJanelas")));
  Hooks.on("renderApplicationV2", (app) => {
    const el = app.element;
    if (!el?.classList?.contains("rotr-cartao")) return;
    const cab = el.querySelector(".window-header");
    if (!cab || cab.querySelector(".rotr-tema-botao")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "header-control icon fa-solid fa-circle-half-stroke rotr-tema-botao";
    b.dataset.tooltip = "Alternar claro / escuro";
    b.addEventListener("click", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const atual = game.settings.get(MODULO, "temaJanelas");
      game.settings.set(MODULO, "temaJanelas", atual === "escuro" ? "pergaminho" : "escuro");
    });
    const fechar = cab.querySelector('[data-action="close"]');
    fechar ? cab.insertBefore(b, fechar) : cab.appendChild(b);
  });
}
