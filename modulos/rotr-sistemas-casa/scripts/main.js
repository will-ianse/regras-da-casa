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
import { registrarChamarInit, registrarChamarReady } from "./chamar/index.js";
import { registrarBarraInit, registrarBarraReady } from "./barra/index.js";
import { registrarGuiaIA, abrirGuiaIA } from "./guia-ia/janela.js";
import { registrarOlharInit } from "./olhar/index.js";
import { registrarSelecaoReady } from "./chat/selecionar.js";
import { registrarCalendarioInit, registrarCalendarioReady } from "./calendario/index.js";
import { registrarRegrasInit, registrarRegrasReady } from "./regras-mesa/index.js";
import { registrarCopiaInit, registrarCopiaReady } from "./copia/index.js";
import { usarAcaoRapida } from "./acao-rapida.js";
import "./deuses-antigos.js";
import { registrarDestaqueInit, registrarDestaqueReady } from "./destaque/index.js";

Hooks.once("init", () => {
  registrarPartes(); registrarZoom(); registrarNovidades(); registrarMestresInit(); registrarBarraInit(); registrarGuiaIA(); registrarRegrasInit(); registrarCopiaInit();
  if (ligada("registro")) registrarRegistroInit();
  if (ligada("destaque")) registrarDestaqueInit();
  if (ligada("voz")) registrarVozInit();
  if (ligada("chamar")) registrarChamarInit();
  if (ligada("calendario")) registrarCalendarioInit();
  if (ligada("olhar")) registrarOlharInit();
  registrarMorto(); registrarTema();
});

Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api = { partes: { escolher: escolherPartes, ligada }, recarregarTodos, zoom: { abrir: abrirImagem }, guiaIA: { abrir: abrirGuiaIA }, acaoRapida: usarAcaoRapida };
  registrarSocketZoom(); registrarMestresReady();
  sincronizarNovidades().catch(e => console.warn("rotr | novidades", e));
  if (ligada("registro")) api.registro = registrarRegistroReady();
  if (ligada("destaque")) api.destaque = registrarDestaqueReady();
  if (ligada("voz")) api.voz = registrarVozReady();
  if (ligada("chamar")) api.chamar = registrarChamarReady();
  if (ligada("calendario")) api.calendario = registrarCalendarioReady();
  if (ligada("calendario") || ligada("viagem")) api.regras = registrarRegrasReady();
  api.copia = registrarCopiaReady();
  registrarSelecaoReady(api.registro); api.barra = registrarBarraReady();
  oferecerModulos().catch(e => console.warn("rotr | módulos", e));
});
