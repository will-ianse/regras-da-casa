// =============================================================================
// Quadro de missões — registro: configurações, atalho, botão, link e chat
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { registrarDadosMissoes, dados, publicar } from "./dados.js";
import { abrirMissoes, redesenharMissoes, lateralMissoes } from "./janela.js";
import { aoBotaoLateral } from "../diario/index.js";
import { registrarSocketMissoes, aoRenderizarMissoes } from "./fluxo.js";
import { registrarPrazos } from "./prazo.js";
import { importarMissoes, abrirImportar } from "./importar.js";

export function registrarMissoesInit() {
  registrarDadosMissoes(() => { redesenharMissoes(); if (game.ready) game.modules.get(MODULO).api?.calendario?.redesenhar?.(); if (game.ready) ui.controls?.render?.({ reset: true }); });
  // @Missao[id]{texto} em diários e mensagens
  CONFIG.TextEditor.enrichers.push({
    pattern: /@Missao\[([\w-]+)\](?:\{([^}]+)\})?/g,
    enricher: async (m) => {
      const titulo = m[2] ?? dados().missoes?.[m[1]]?.titulo ?? "missão";
      if (!ligada("missoes")) { const s = document.createElement("span"); s.textContent = titulo; return s; }
      const a = document.createElement("a");
      a.className = "rotr-ms-link";
      a.dataset.msAbrir = m[1];
      a.innerHTML = `<i class="fa-solid fa-scroll"></i> ${foundry.utils.escapeHTML(titulo)}`;
      return a;
    }
  });
  if (!ligada("missoes")) return;
  game.keybindings.register(MODULO, "abrirMissoes", {
    name: "Abrir o quadro de missões",
    editable: [{ key: "KeyM", modifiers: ["Shift"] }],
    onDown: () => { abrirMissoes(); return true; }
  });
}

export function registrarMissoesReady() {
  registrarSocketMissoes();
  registrarPrazos();
  aoBotaoLateral("#rotr-missoes", lateralMissoes);
  // Links @Missao fora do chat (diários, cartões)
  document.body.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("[data-ms-abrir]");
    if (!a || a.closest(".chat-message")) return;
    ev.preventDefault();
    abrirMissoes(a.dataset.msAbrir);
  });
  if (game.user.isGM) publicar().catch(() => {});
  return { abrir: abrirMissoes, importar: importarMissoes, janelaImportar: abrirImportar, murais: () => Object.values(dados().murais).map(m => m.nome) };
}

Hooks.on("renderChatMessageHTML", (m, html) => { if (ligada("missoes")) aoRenderizarMissoes(m, html, abrirMissoes); });

Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("missoes")) return;
  let algumAberto = game.user.isGM;
  try { algumAberto ||= Object.keys(game.settings.get(MODULO, "missoesPublico")?.murais ?? {}).length > 0; } catch { /* antes do init */ }
  tokens.tools.rotrMissoes = {
    name: "rotrMissoes", title: "Quadro de missões", icon: "fa-solid fa-scroll",
    order: Object.keys(tokens.tools).length + 1, button: true, visible: algumAberto,
    onChange: () => abrirMissoes()
  };
});
