// Regras da Casa — Oficina do Mestre: mapas, paredes, névoa e tokens.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { registrarTokensInit, registrarTokensReady } from "./tokens/index.js";
import { registrarMapasInit, registrarMapasReady } from "./mapas/index.js";

Hooks.once("init", () => { if (ligada("tokens")) registrarTokensInit(); if (ligada("mapas")) registrarMapasInit(); });
Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api;
  if (ligada("tokens")) api.tokens = registrarTokensReady();
  if (ligada("mapas")) api.mapas = { ...(api.mapas ?? {}), ...registrarMapasReady() };
});
