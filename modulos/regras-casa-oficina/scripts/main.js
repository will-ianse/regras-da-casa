// Regras da Casa — Oficina do Mestre: mapas, paredes, névoa e tokens.
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { registrarTokensInit, registrarTokensReady } from "./tokens/index.js";
import { registrarPedidosInit, registrarPedidosReady } from "./pedidos/index.js";
import { registrarEncontrosInit, registrarEncontrosReady } from "./encontros/index.js";
import { registrarWebpInit, registrarWebpReady } from "./imagens/index.js";
import { registrarMapasInit, registrarMapasReady } from "./mapas/index.js";

Hooks.once("init", () => { if (ligada("tokens")) registrarTokensInit(); if (ligada("mapas")) registrarMapasInit(); if (ligada("pedidos")) registrarPedidosInit(); if (ligada("encontros")) registrarEncontrosInit(); if (ligada("webp")) registrarWebpInit(); });
Hooks.once("ready", () => {
  const api = game.modules.get(MODULO).api;
  if (ligada("pedidos")) api.pedidos = registrarPedidosReady();
  if (ligada("encontros")) api.encontros = registrarEncontrosReady();
  if (ligada("webp")) api.imagens = registrarWebpReady();
  if (ligada("tokens")) api.tokens = registrarTokensReady();
  if (ligada("mapas")) api.mapas = { ...(api.mapas ?? {}), ...registrarMapasReady() };
});
