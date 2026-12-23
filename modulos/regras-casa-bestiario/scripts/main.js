// Regras da Casa — Bestiário e Livros.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { registrarBestiarioInit, registrarBestiarioReady } from "./bestiario/index.js";
import { registrarLivrosInit, registrarLivrosReady } from "./livros/index.js";

Hooks.once("init", () => { registrarBestiarioInit(); if (ligada("livros")) registrarLivrosInit(); });
Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api;
  if (ligada("bestiario")) api.bestiario = registrarBestiarioReady();
  if (ligada("livros")) api.livros = registrarLivrosReady();
});
