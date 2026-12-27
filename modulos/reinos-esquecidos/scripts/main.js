// =============================================================================
// Reinos Esquecidos by Ianse — ponto de entrada
// =============================================================================
import { ID } from "./regras.js";
import { registrarAjustes, carregado, ajuste, guardar, D } from "./dados.js";
import { porNomesDasLinguas } from "./linguas.js";
import { ensinarPolyglot } from "./conversa.js";
import { sincronizarExtras } from "./extras.js";
import { trocarMagias, sincronizarDivindades, esconderGolarion, limparAba, marcarMexidas } from "./divindades.js";
import { sincronizarPovos } from "./povos.js";
import { sincronizarDiarios } from "./livros.js";
import { abrirGuia, AbreAjustes } from "./guia.js";

const raiz = (h) => (h instanceof HTMLElement ? h : h?.[0]);
const botao = (texto, icone, fazer) => { const b = document.createElement("button"); b.type = "button"; b.className = "reinos-botao"; b.innerHTML = `<i class="fa-solid ${icone}"></i> ${texto}`; b.addEventListener("click", (ev) => { ev.preventDefault(); fazer(); }); return b; };

Hooks.once("init", () => {
  registrarAjustes({ aoEsconder: () => esconderGolarion(), aoTrocarPasta: () => sincronizarDivindades({ forcar: true }), aoTrocarMagias: () => trocarMagias().catch(e => console.error("reinos | magias", e)) });
  game.settings.registerMenu(ID, "guia", { name: "Guia dos Reinos", label: "Abrir o guia", hint: "Divindades, povos, línguas e o que ligar ou desligar nesta mesa.", icon: "fa-solid fa-compass", type: AbreAjustes, restricted: true });
  game.modules.get(ID).api = { guia: abrirGuia, divindades: () => D.divindades, refazer: () => sincronizarDivindades({ forcar: true }) };
  marcarMexidas();
  game.keybindings.register(ID, "guia", { name: "Abrir o Guia dos Reinos", editable: [{ key: "KeyG", modifiers: ["Shift"] }], onDown: () => { abrirGuia(); return true; } });
});
// Os nomes entram assim que os arquivos chegam; se o jogo já abriu, as janelas abertas pegam na próxima vez que desenharem
Hooks.once("i18nInit", () => { carregado.then(porNomesDasLinguas).catch(e => console.error("reinos | línguas", e)); });
// Com o Polyglot ligado: nomes e escritas de Faerûn na conversa em idiomas
Hooks.once("ready", () => { carregado.then(ensinarPolyglot).catch(e => console.error("reinos | polyglot", e)); });

// Ícone na barra da esquerda, junto das ferramentas de Tokens, e o atalho Shift+G
Hooks.on("getSceneControlButtons", (controles) => {
  const t = controles.tokens ?? controles.token; if (!t?.tools) return;
  t.tools.reinosGuia = { name: "reinosGuia", title: "Guia dos Reinos (Shift+G)", icon: "fa-solid fa-compass", order: Object.keys(t.tools).length + 1, button: true, visible: true, onChange: () => abrirGuia() };
});

Hooks.on("renderCompendiumDirectory", (app, html) => {
  const el = raiz(html); if (!el || !game.ready) return; limparAba(el);
  const alvo = el.querySelector(".header-actions"); if (alvo && !alvo.querySelector(".reinos-botao")) alvo.append(botao("Guia dos Reinos", "fa-compass", () => abrirGuia()));
});
// A lupa da divindade na ficha abre o guia
Hooks.on("renderCharacterSheetPF2e", (app, html) => {
  const el = raiz(html), lupa = el?.querySelector('[data-action="open-abc-picker"][data-item-type="deity"]'); if (!lupa || !ajuste("escolher")) return;
  lupa.dataset.tooltip = "Escolher no guia dos Reinos"; lupa.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); abrirGuia({ aba: "divindades", ator: app.actor }); }, true);
});

Hooks.once("ready", async () => {
  try {
    esconderGolarion(); ui.compendium?.render();
    await sincronizarDivindades(); await sincronizarExtras(); await sincronizarPovos(); await sincronizarDiarios();
    if (game.user.isGM && game.users.activeGM?.isSelf && !ajuste("avisado")) { await guardar("avisado", true); abrirGuia({ aba: "ajustes" }); }
  } catch (e) { console.error("reinos |", e); }
});
