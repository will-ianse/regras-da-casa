// Central de pedidos — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirPedidos, redesenhar } from "./janela.js";
import { ouvir } from "./mesa.js";
export function registrarPedidosInit() {
  game.settings.register(MODULO, "pedidosSalvos", { scope: "world", config: false, type: Array, default: [] });
  game.keybindings.register(MODULO, "pedidosAbrir", { name: "Central de pedidos: abrir", editable: [], restricted: true, onDown: () => { abrirPedidos(); return true; } });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && game.user.isGM) g.tools.rotrPedidos = { name: "rotrPedidos", title: "Central de pedidos (ações, testes, condições)", icon: "fa-solid fa-hand-point-up", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirPedidos() }; });
  ouvir(redesenhar);
}
export const registrarPedidosReady = () => ({ abrir: abrirPedidos });
