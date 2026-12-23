// Mapa de viagem — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirViagem, painelAberto, cenaMudou } from "./janela.js";
import { pintar, apagarDesenho } from "./desenho.js";
import { temMapa, rotaDe } from "./dados.js";
import { pintarPinos, escalarPinos, apagarPinos, verNoMapa, importarLugares, abrirLugar } from "./pinos.js";

export function registrarViagemInit() {
  game.settings.register(MODULO, "viagemPinos", { scope: "client", config: false, type: Boolean, default: true, onChange: () => pintarPinos() });
  Hooks.on("getSceneControlButtons", (c) => {
    const g = c.tokens; if (!g?.tools || !(game.user.isGM || temMapa(canvas.scene))) return;
    g.tools.rotrViagem = { name: "rotrViagem", title: "Mapa de viagem (rota, distância e dias)", icon: "fa-solid fa-route", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirViagem() };
  });
  Hooks.on("canvasTearDown", () => { apagarDesenho(); apagarPinos(); });
  Hooks.on("canvasReady", () => { cenaMudou(); pintarPinos(); });
  for (const h of ["updateJournalEntry", "deleteJournalEntry", "deleteJournalEntryPage"]) Hooks.on(h, foundry.utils.debounce(() => { if (canvas.ready) pintarPinos(); }, 300));
  Hooks.on("canvasPan", foundry.utils.throttle(() => { escalarPinos(); const p = painelAberto(); if (p || rotaDe(canvas.scene)) pintar(p); }, 80));
  Hooks.on("updateScene", (s, d) => {
    if (s.id !== canvas.scene?.id) return; const f = d.flags?.[MODULO]; if (!f || !Object.keys(f).some(k => /viagem|rota/.test(k))) return;
    pintarPinos(); const p = painelAberto(); pintar(p); if (!p) { ui.controls?.render?.({ reset: true }); return; } if (!p.ocupado) p.render();
  });
}
export const registrarViagemReady = () => ({ abrir: abrirViagem, verNoMapa, importarLugares, abrirLugar });
