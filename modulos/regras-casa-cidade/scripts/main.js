// Regras da Casa — Cidade e Diário: lojas, pessoas, caderno da cidade, missões, diário e anotações.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { publicar } from "../../rotr-sistemas-casa/scripts/pontes.js";
import * as levar from "./lojas/levar.js";
import * as pedidos from "./lojas/pedidos.js";
import { registrarLojasInit, registrarLojasReady } from "./lojas/index.js";
import { registrarConhecidosInit, registrarConhecidosReady, aoRenderizarConhecidos } from "./conhecidos/index.js";
import { registrarDiarioInit, registrarDiarioReady, ligarBotoesLaterais } from "./diario/index.js";
import { registrarMissoesInit, registrarMissoesReady } from "./missoes/index.js";
import { registrarAnotacoesInit, registrarAnotacoesReady } from "./anotacoes/index.js";
import { registrarCidadesInit, registrarCidadesReady } from "./cidades/index.js";
import { registrarCadernoInit, registrarCadernoReady } from "./caderno/index.js";
import { registrarArquivo } from "./casa/arquivo.js";

publicar("lojas/levar.js", levar); publicar("lojas/pedidos.js", pedidos);

Hooks.once("init", () => {
  // Atalhos de teclado (mudáveis em Configurar Controles); só os das partes ligadas
  if (ligada("conhecidos")) game.keybindings.register(MODULO, "abrirConhecidos", {
    name: "Abrir Pessoas que conhecemos",
    editable: [{ key: "KeyK", modifiers: ["Shift"] }],
    onDown: () => { game.modules.get(MODULO).api?.conhecidos?.lista?.(); return true; }
  });
  if (ligada("conhecidos")) game.keybindings.register(MODULO, "cartaoDoToken", {
    name: "Cartão de conhecido do token selecionado (Mestre)",
    editable: [{ key: "KeyC", modifiers: ["Shift"] }],
    restricted: true,
    onDown: () => {
      const t = canvas.tokens?.controlled?.[0] ?? canvas.tokens?.hover;
      if (!t) { ui.notifications.warn("Selecione (ou passe o mouse sobre) o token de um NPC."); return true; }
      game.modules.get(MODULO).api?.conhecidos?.cartaoDoToken?.(t);
      return true;
    }
  });
  registrarConhecidosInit(); registrarLojasInit(); registrarDiarioInit(); registrarMissoesInit(); registrarAnotacoesInit(); registrarCidadesInit(); registrarCadernoInit(); registrarArquivo();
});

Hooks.once("ready", async () => {
  const api = game.modules.get(MODULO).api;
  ligarBotoesLaterais();
  if (ligada("conhecidos")) api.conhecidos = registrarConhecidosReady();
  if (ligada("diario")) api.diario = registrarDiarioReady();
  if (ligada("missoes")) api.missoes = registrarMissoesReady();
  if (ligada("anotacoes")) api.anotacoes = registrarAnotacoesReady();
  if (ligada("cidades")) api.cidades = registrarCidadesReady();
  if (ligada("caderno")) api.caderno = registrarCadernoReady();
  if (ligada("lojas")) api.lojas = await registrarLojasReady();
});
Hooks.on("renderChatMessageHTML", (message, html) => { if (ligada("conhecidos")) aoRenderizarConhecidos(message, html); });
