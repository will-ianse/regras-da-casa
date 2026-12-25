// Cozinha de monstros — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirCozinha, redesenhar } from "./janela.js";
import { ouvir, bichoDe, caderno } from "./mesa.js";
import { classificar } from "./regras.js";
import { aprenderReceitas, temReceita, mostrarReceita, formularioReceita } from "./receita.js";

export function registrarCozinhaInit() {
  game.settings.register(MODULO, "cozinhaJogadores", { name: "Cozinha: jogadores destrincham e cozinham", hint: "Desligado, só o Mestre usa a cozinha do acampamento; os jogadores ainda veem o caderno de receitas.", scope: "world", config: true, type: Boolean, default: true, onChange: () => redesenhar() });
  game.settings.register(MODULO, "cozinhaReceitas", { scope: "world", config: false, type: Object, default: {}, onChange: () => redesenhar() });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools) g.tools.rotrCozinha = { name: "rotrCozinha", title: "Cozinha do acampamento (monstros na panela)", icon: "fa-solid fa-utensils", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirCozinha() }; });
  for (const h of ["createItem", "updateItem", "deleteItem"]) Hooks.on(h, (i) => { if (i.actor?.type === "party") redesenhar(); });
  for (const h of ["updateToken", "deleteToken", "canvasReady", "updateWorldTime"]) Hooks.on(h, () => redesenhar());
  Hooks.on("updateActor", (a, d) => { if (a.type === "npc" && foundry.utils.hasProperty(d, "system.attributes.hp")) redesenhar(); });
}
export function registrarCozinhaReady() { ouvir(); return { abrir: abrirCozinha, analisar: (a) => classificar(bichoDe(a)), caderno, aprender: aprenderReceitas, tem: temReceita, mostrar: mostrarReceita, formulario: formularioReceita }; }
