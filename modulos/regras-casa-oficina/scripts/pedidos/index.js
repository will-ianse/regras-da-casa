// Central de pedidos — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirPedidos, redesenhar } from "./janela.js";
import { registrarFicha } from "./ficha.js";
import { ouvir, mandarAcao, rolarAcao } from "./mesa.js";
import { acoesDe } from "./catalogo.js";
import { abrirPedir, podePedir, ouvirJogador } from "./jogador.js";
import { percepcaoDoGrupo, registrarPercepcao } from "./percepcao.js";
export function registrarPedidosInit() {
  game.settings.register(MODULO, "pedidosSalvos", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MODULO, "pedidosJogador", { name: "Central de pedidos: jogadores pedem ações", hint: "Eles escolhem a ação, leem a regra e pedem; você aceita, com a CD que quiser, ou recusa no chat.", scope: "world", config: true, type: Boolean, default: true, onChange: () => { if (game.ready) ui.controls?.render?.({ reset: true }); } });
  game.keybindings.register(MODULO, "pedidosAbrir", { name: "Central de pedidos: abrir", editable: [], onDown: () => { (game.user.isGM ? abrirPedidos : abrirPedir)(); return true; } });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && game.user.isGM) g.tools.rotrPedidos = { name: "rotrPedidos", title: "Central de pedidos (ações, testes, condições)", icon: "fa-solid fa-hand-point-up", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirPedidos() }; else if (g?.tools && podePedir()) g.tools.rotrPedidos = { name: "rotrPedidos", title: "Pedir uma ação ao Mestre", icon: "fa-solid fa-hand-point-up", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirPedir() }; });
  registrarFicha(); ouvir(redesenhar); ouvirJogador(); registrarPercepcao();
}
export const registrarPedidosReady = () => ({ abrir: (aba) => game.user.isGM ? abrirPedidos(aba) : abrirPedir(), acoesDe, mandar: mandarAcao, rolar: rolarAcao, podePedir, pedir: abrirPedir, percepcao: percepcaoDoGrupo });
