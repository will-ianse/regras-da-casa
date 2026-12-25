// Construtor de encontros — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirEncontros } from "./janela.js";
export function registrarEncontrosInit() {
  game.keybindings.register(MODULO, "encontrosAbrir", { name: "Construtor de encontros: abrir", editable: [], restricted: true, onDown: () => { abrirEncontros(); return true; } });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && game.user.isGM) g.tools.rotrEncontros = { name: "rotrEncontros", title: "Construtor de encontros", icon: "fa-solid fa-chess-knight", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirEncontros() }; });
}
export const registrarEncontrosReady = () => ({ abrir: abrirEncontros });
