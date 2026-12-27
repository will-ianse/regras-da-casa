// =============================================================================
// Caderno da Cidade — registro: configuração, atalho, botão na barra, link @Local
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { registrarDadosCidades, cadernos, acharLocal } from "./dados.js";
import { norma } from "../../../rotr-sistemas-casa/scripts/viagem/lugares.js";
import { abrirCidades, abrirCaderno, redesenharCidades } from "./janela.js";
import { conhece } from "./regras.js";

export function registrarCidadesInit() {
  registrarDadosCidades(() => { redesenharCidades(); if (game.ready) ui.controls?.render?.({ reset: true }); });
  // @Local[id]{texto} em diários e mensagens
  CONFIG.TextEditor.enrichers.push({
    pattern: /@Local\[([\w-]+)\](?:\{([^}]+)\})?/g,
    enricher: async (m) => {
      const nome = m[2] ?? acharLocal(m[1])?.local?.nome ?? "local";
      if (!ligada("cidades")) { const s = document.createElement("span"); s.textContent = nome; return s; }
      const a = document.createElement("a");
      a.className = "rotr-cd-link";
      a.dataset.cdLocal = m[1];
      a.innerHTML = `<i class="fa-solid fa-map-location-dot"></i> ${foundry.utils.escapeHTML(nome)}`;
      return a;
    }
  });
  if (!ligada("cidades")) return;
  game.keybindings.register(MODULO, "abrirCidades", {
    name: "Abrir o caderno da cidade",
    editable: [{ key: "KeyU", modifiers: ["Shift"] }],
    onDown: () => { abrirCidades(); return true; }
  });
}

export function registrarCidadesReady() {
  document.body.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("[data-cd-local]");
    if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    abrirCidades(a.dataset.cdLocal);
  });
  // Pessoas e lojas mudaram: o painel aberto mostra o novo
  Hooks.on("updateJournalEntryPage", () => redesenharCidades());
  return { abrir: abrirCidades, abrirCaderno,
    /** O caderno que tem um destes nomes, se este usuário já conhece algo dele. */
    doLugar: (nomes) => { const n = new Set(nomes.map(norma)), c = cadernos().find(x => n.has(norma(x.nome))); return c && (game.user.isGM || (c.locais ?? []).some(l => conhece(l, game.user.id))) ? { id: c.id, nome: c.nome } : null; } };
}

/** O usuário conhece algum local? (para mostrar o botão na barra) */
function conheceAlgum() {
  try { return cadernos().some(c => (c.locais ?? []).some(l => conhece(l, game.user.id))); } catch { return false; }
}

Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("cidades")) return;
  tokens.tools.rotrCidades = {
    name: "rotrCidades", title: "Caderno da Cidade (Shift+U)", icon: "fa-solid fa-map-location-dot",
    order: Object.keys(tokens.tools).length + 1, button: true, visible: game.user.isGM || conheceAlgum(),
    onChange: () => abrirCidades()
  };
});
