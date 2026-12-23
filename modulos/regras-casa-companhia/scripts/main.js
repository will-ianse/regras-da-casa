// Regras da Casa — Casas de Companhia: livro da casa, estadias com bênçãos e editor.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { campanha } from "../../rotr-sistemas-casa/scripts/pontes.js";
import { registrarSocketEstadia, aoRenderizarEstadia } from "./estabelecimentos/fluxo.js";
import { abrirPedido, abrirAprovacao } from "./estabelecimentos/janelas.js";
import { abrirLivro } from "./estabelecimentos/livro.js";
import { EditorCasa, abrirEditor } from "./estabelecimentos/editor.js";
import { carregarCasas } from "./estabelecimentos/modelo.js";
import { aoApagarItem, aoUsarAcaoEstadia } from "./estabelecimentos/beneficios.js";

Hooks.once("init", () => {
  if (ligada("casa")) game.keybindings.register(MODULO, "abrirCasa", {
    name: "Abrir o livro da casa de companhia",
    editable: [{ key: "KeyL", modifiers: ["Shift"] }],
    onDown: () => { abrirLivro(); return true; }
  });
  game.settings.registerMenu(MODULO, "editorMenu", {
    name: "Editor da Casa",
    label: "Abrir o Editor da Casa",
    hint: "Edite cortesãs, especialidades, serviços, acomodações, textos, preços, imagens e efeitos. Crie novas casas (ex.: Magnimar).",
    icon: "fa-solid fa-pen-ruler",
    type: EditorCasa,
    restricted: true
  });
  game.settings.register(MODULO, "casasEditadas", {
    scope: "world", config: false, type: Object, default: {},
    onChange: () => carregarCasas()
  });
  game.settings.register(MODULO, "casaAtiva", {
    scope: "world", config: false, type: String, default: "",
    onChange: () => ui.controls?.render?.({ reset: true })
  });
  game.settings.register(MODULO, "casaAberta", {
    name: "Casa de companhia aberta",
    hint: "Mostra o coração (livro da casa aberta) na barra de ferramentas de Tokens para os jogadores. Desligue quando o grupo estiver longe. A casa aberta é escolhida no Editor da Casa.",
    scope: "world", config: true, type: Boolean, default: !!campanha.casas,
    onChange: () => ui.controls?.render?.({ reset: true })
  });
  game.settings.register(MODULO, "tetoPV", {
    name: "Teto de PV temporários das estadias",
    hint: "As fontes de PV temporários (noite, Chá, Banho, Rose…) somam, mas não passam deste percentual do PV máximo do personagem.",
    scope: "world", config: true, type: String, default: "50",
    choices: { "25": "25% do PV máximo", "50": "50% do PV máximo", "75": "75% do PV máximo", "100": "100% do PV máximo", "0": "Sem teto" }
  });
  game.settings.register(MODULO, "debitarMoedas", {
    name: "Debitar moedas das estadias",
    hint: "Valor padrão da opção de debitar o custo da estadia na janela de aprovação.",
    scope: "world", config: true, type: Boolean, default: true
  });
});
Hooks.once("ready", () => {
  if (!ligada("casa")) return;
  game.modules.get(MODULO).api.estadia = { abrir: abrirLivro, pedidoSimples: abrirPedido, editor: abrirEditor };
  registrarSocketEstadia(); carregarCasas();
});
Hooks.on("renderChatMessageHTML", (message, html) => { if (ligada("casa")) aoRenderizarEstadia(message, html, abrirAprovacao); });
Hooks.on("deleteItem", (item) => { if (ligada("casa")) aoApagarItem(item); });
Hooks.on("createChatMessage", (message) => { if (ligada("casa")) aoUsarAcaoEstadia(message); });

// ---- Barra de ferramentas (esquerda) → grupo Tokens → coração --------------
Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("casa")) return;
  tokens.tools.rotrGatinha = {
    name: "rotrGatinha",
    title: "Casa de Companhia (livro)",
    icon: "fa-solid fa-heart",
    order: Object.keys(tokens.tools).length + 1,
    button: true,
    visible: game.user.isGM || game.settings.get(MODULO, "casaAberta"),
    onChange: () => abrirLivro()
  };
});
