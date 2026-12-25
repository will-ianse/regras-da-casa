// Regras da Casa — Grupo e Viagem: ficha do grupo, estoque, mapa de viagem e cozinha.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { registrarEstoqueInit, registrarEstoqueReady } from "./casa/estoque.js";
import { registrarGrupoInit, registrarGrupoReady } from "./grupo/index.js";
import { registrarViagemInit, registrarViagemReady } from "./viagem/index.js";
import { registrarSaqueInit, registrarSaqueReady } from "./saque/index.js";
import { registrarCozinhaInit, registrarCozinhaReady } from "./cozinha/index.js";

Hooks.once("init", () => {
  registrarEstoqueInit(); registrarGrupoInit();
  if (ligada("viagem")) registrarViagemInit();
  if (ligada("cozinha")) registrarCozinhaInit();
  if (ligada("saque")) registrarSaqueInit();
});
Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api;
  Object.assign(api, registrarEstoqueReady());
  if (ligada("grupo")) api.grupo = registrarGrupoReady();
  if (ligada("viagem")) api.viagem = registrarViagemReady();
  if (ligada("cozinha")) api.cozinha = registrarCozinhaReady();
  if (ligada("saque")) api.saque = registrarSaqueReady();
});
