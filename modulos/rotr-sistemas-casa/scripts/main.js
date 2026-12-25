// =============================================================================
// Regras da Casa — Base: o que os outros módulos da família usam em comum.
// Os outros importam este arquivo primeiro, então os ganchos daqui rodam antes.
// =============================================================================
import { MODULO } from "./essencia/config.js";
import { registrarZoom, registrarSocketZoom, abrirImagem } from "./zoom/zoom.js";
import { registrarTema } from "./tema.js";
import { registrarMorto } from "./morto.js";
import { registrarPartes, ligada, escolherPartes, recarregarTodos, oferecerModulos } from "./partes.js";
import { registrarNovidades, sincronizarNovidades } from "./casa/novidades.js";
import { registrarMestresInit, registrarMestresReady } from "./casa/mestres.js";
import { registrarRegistroInit, registrarRegistroReady } from "./registro/index.js";
import { registrarVozInit, registrarVozReady } from "./voz/index.js";
import { registrarBarraInit, registrarBarraReady } from "./barra/index.js";
import { registrarSelecaoReady } from "./chat/selecionar.js";
import { registrarDestaqueInit, registrarDestaqueReady } from "./destaque/index.js";

Hooks.once("init", () => {
  registrarPartes(); registrarZoom(); registrarNovidades(); registrarMestresInit(); registrarBarraInit();
  if (ligada("registro")) registrarRegistroInit();
  if (ligada("destaque")) registrarDestaqueInit();
  if (ligada("voz")) registrarVozInit();
  registrarMorto(); registrarTema();
});

Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api = { partes: { escolher: escolherPartes, ligada }, recarregarTodos, zoom: { abrir: abrirImagem } };
  registrarSocketZoom(); registrarMestresReady();
  sincronizarNovidades().catch(e => console.warn("rotr | novidades", e));
  if (ligada("registro")) api.registro = registrarRegistroReady();
  if (ligada("destaque")) api.destaque = registrarDestaqueReady();
  if (ligada("voz")) api.voz = registrarVozReady();
  registrarSelecaoReady(api.registro); api.barra = registrarBarraReady();
  oferecerModulos().catch(e => console.warn("rotr | módulos", e));
});
