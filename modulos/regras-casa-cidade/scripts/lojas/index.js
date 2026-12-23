// =============================================================================
// Lojas — registro (a durabilidade mora no módulo rotr-durabilidade)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { registrarDadosLojas, carregarPadroes, loja, atualizarCatalogos } from "./dados.js";
import { apiDurabilidade } from "./durabilidade.js";
import { registrarSocketLojas, aoRenderizarPedido, aoRenderizarAceite, aoRenderizarReembolso, processarPedido, entregarEncomenda, avisarProntas } from "./pedidos.js";
import { abrirEditorLoja, novaLoja } from "./editor.js";
import { abrirLoja, escolherLoja } from "./janela.js";
import { janelaModelos } from "./modelos.js";
import { importarDiario } from "./diario.js";
import { registrarLevarInit, registrarLevarReady } from "./levar.js";
import { registrarCaixa, abrirCaixa, caixaAtual, moverCaixa } from "./caixa.js";
import { registrarCompras, registrarSocketCompras, pagarCartas } from "./compras.js";

function atualizarJanelas() {
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.rotrLoja && app.rendered) app.render();
  }
}

export function registrarLojasInit() {
  game.settings.register(MODULO, "lojasAbas", {
    name: "Lojas com abas (Mestre)",
    hint: "Abre as lojas numa janela só, com uma aba por loja (separada do Diário). Vale só para o Mestre. Desligado, cada loja abre na sua janela.",
    scope: "client", config: true, type: Boolean, default: true
  });
  registrarDadosLojas(atualizarJanelas);
  registrarLevarInit();
  registrarCaixa(atualizarJanelas);
  registrarCompras(atualizarJanelas);

  // @Loja[dragao]{Abrir o cardápio} em diários e mensagens
  CONFIG.TextEditor.enrichers.push({
    pattern: /@Loja\[([\w-]+)\](?:\{([^}]+)\})?/g,
    enricher: async (m) => {
      if (!ligada("lojas")) { const s = document.createElement("span"); s.textContent = m[2] ?? loja(m[1])?.nome ?? m[1]; return s; }
      const a = document.createElement("a");
      a.className = "rotr-loja-link";
      a.dataset.rotrLoja = m[1];
      a.innerHTML = `<i class="fa-solid fa-store"></i> ${foundry.utils.escapeHTML(m[2] ?? `Abrir ${loja(m[1])?.nome ?? "a loja"}`)}`;
      return a;
    }
  });

  if (ligada("lojas")) game.keybindings.register(MODULO, "abrirLojas", {
    name: "Abrir as lojas",
    editable: [{ key: "KeyJ", modifiers: ["Shift"] }],
    onDown: () => { escolherLoja(); return true; }
  });
}

export async function registrarLojasReady() {
  await carregarPadroes();
  atualizarCatalogos().catch(e => console.warn(`${MODULO} | catálogos`, e));
  registrarSocketLojas();
  registrarSocketCompras();
  registrarLevarReady();
  // Aviso automático quando uma encomenda fica pronta (o tempo do mundo anda)
  Hooks.on("updateWorldTime", () => { avisarProntas().catch(e => console.warn(`${MODULO} | encomendas`, e)); if (game.user.isGM) atualizarJanelas(); });
  avisarProntas().catch(() => {});
  document.body.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("[data-rotr-loja]");
    if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    abrirLoja(a.dataset.rotrLoja, a.dataset.rotrAba || null);
  });
  return {
    abrir: abrirLoja, escolher: escolherLoja, editar: abrirEditorLoja, nova: novaLoja, prontas: janelaModelos, processar: processarPedido, entregar: entregarEncomenda,
    importarDiario, caixa: { abrir: abrirCaixa, ver: caixaAtual, mover: moverCaixa, pagarCartas },
    get durabilidade() { return apiDurabilidade(); }
  };
}

Hooks.on("renderChatMessageHTML", (message, html) => { if (ligada("lojas")) { aoRenderizarPedido(message, html); aoRenderizarAceite(message, html); aoRenderizarReembolso(message, html); } });

Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("lojas")) return;
  tokens.tools.rotrLojas = {
    name: "rotrLojas", title: "Lojas", icon: "fa-solid fa-store",
    order: Object.keys(tokens.tools).length + 1, button: true, visible: true,
    onChange: () => escolherLoja()
  };
});
