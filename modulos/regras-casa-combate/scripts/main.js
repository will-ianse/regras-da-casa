// Regras da Casa — Combate e Fichas: movimento, régua, obstáculos e queda, cores do HUD, Paragon e Harrow.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { registrarDeslocamentos, registrarReguaInit } from "./casa/deslocamentos.js";
import { registrarDividirInit, registrarLembrete, apiMovimento } from "./casa/dividir.js";
import { registrarGuardarInit } from "./casa/guardar.js";
import { registrarAcoesTurnoInit, garantirAcoesTurno } from "./casa/acoes-turno.js";
import { registrarCaminhoInit } from "./casa/caminho.js";
import { registrarHudInit, registrarHudReady, registrarIconesSetup } from "./casa/hud.js";
import { registrarAcoesInit, registrarAcoesReady } from "./acoes/index.js";
import { registrarParagonInit, sincronizarParagon } from "./casa/paragon.js";
import { registrarHarrowInit, registrarHarrowReady } from "./harrow/index.js";
import { registrarObstaculosInit, obstaculosDe, extra } from "./mapas/obstaculos.js";
import { registrarPericias } from "./ficha/pericias.js";
import { registrarMagias } from "./ficha/magias.js";
import { registrarGuia, abrirGuia } from "./ficha/guia.js";
import { registrarConferenciaInit, registrarConferenciaReady, abrirConferencia } from "./conferencia/index.js";
import { registrarAjudaInit, registrarAjudaReady } from "./ajuda/index.js";
import { registrarCartasInit, registrarCartasReady } from "./cartas/index.js";
import { registrarMagiaCritica } from "./cartas/magia-critica.js";
import { registrarAtravessar } from "./mapas/atravessar.js";
import "./pontes/comandante.js";
import "./ficha/nome-magias.js";
import { registrarBardo } from "./classes/bardo.js";
import { registrarMagus, abrirMagus } from "./classes/magus.js";

Hooks.once("init", () => {
  registrarParagonInit();
  if (ligada("harrow")) registrarHarrowInit();
  if (ligada("obstaculos")) { registrarObstaculosInit(); registrarAtravessar(); }
  if (ligada("movimento")) { registrarReguaInit(); registrarDividirInit(); registrarGuardarInit(); registrarAcoesTurnoInit(); registrarCaminhoInit(); }
  if (ligada("conferencia")) registrarConferenciaInit(); if (ligada("guiaPericias")) registrarGuia(); if (ligada("pericias")) registrarPericias(); if (ligada("magias")) registrarMagias(); if (ligada("ajuda")) registrarAjudaInit(); if (ligada("cartas")) registrarCartasInit();
  if (ligada("hud")) registrarHudInit(); if (ligada("acoes")) registrarAcoesInit();
});
Hooks.once("setup", () => { if (ligada("hud")) registrarIconesSetup(); });
Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api;
  if (ligada("classes")) { registrarBardo(); registrarMagus(); api.classes = { abrirMagus }; }
  if (ligada("conferencia")) { registrarConferenciaReady(); api.conferencia = { abrir: abrirConferencia }; }
  if (ligada("guiaPericias")) api.guiaPericias = abrirGuia;
  sincronizarParagon().catch(e => console.error("rotr | paragon", e));
  if (ligada("acoes")) api.acoes = registrarAcoesReady();
  if (ligada("hud")) api.hud = registrarHudReady();
  if (ligada("harrow")) api.harrow = registrarHarrowReady();
  if (ligada("obstaculos")) api.mapas = { ...(api.mapas ?? {}), obstaculos: () => obstaculosDe(canvas.scene), custoExtra: extra };
  if (ligada("ajuda")) api.ajuda = registrarAjudaReady();
  if (ligada("criticoMagia")) registrarMagiaCritica(); // antes das cartas: elas partem do dano já dobrado
  if (ligada("cartas")) api.cartas = registrarCartasReady();
  if (ligada("deslocamentos")) registrarDeslocamentos();
  if (ligada("movimento")) { api.movimento = apiMovimento; registrarLembrete(); garantirAcoesTurno().catch(e => console.warn("rotr | ações da casa", e)); }
});
