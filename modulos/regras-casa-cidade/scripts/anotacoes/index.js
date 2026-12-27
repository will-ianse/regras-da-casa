// =============================================================================
// Anotações do grupo — registro: atalho, botão na barra de Tokens e atualização ao vivo
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { abrirAnotacoes, redesenharAnotacoes } from "./janela.js";
import { de, porChave } from "./onde.js";

export function registrarAnotacoesInit() {
  if (!ligada("anotacoes")) return;
  game.keybindings.register(MODULO, "abrirAnotacoes", {
    name: "Abrir as anotações do grupo",
    editable: [{ key: "KeyN", modifiers: ["Shift"] }],
    onDown: () => { abrirAnotacoes(); return true; }
  });
}

export function registrarAnotacoesReady() {
  // alguém anotou, editou ou apagou: redesenha o bloco aberto
  Hooks.on("updateUser", (u, mudou) => {
    if (foundry.utils.hasProperty(mudou, `flags.${MODULO}.anotacoes`)) { redesenharAnotacoes(); Hooks.callAll("rotrAnotacoes"); } // o calendário e o mapa mostram as deles
  });
  return { abrir: abrirAnotacoes, de, porChave };
}

Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("anotacoes")) return;
  tokens.tools.rotrAnotacoes = {
    name: "rotrAnotacoes", title: "Anotações do grupo (Shift+N)", icon: "fa-solid fa-feather-pointed",
    order: Object.keys(tokens.tools).length + 1, button: true, visible: true,
    onChange: () => abrirAnotacoes()
  };
});
