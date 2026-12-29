// Regras da Casa — Tradução com o Gemini (a chave fica só no navegador de quem a colou).
import "../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../rotr-sistemas-casa/scripts/partes.js";
import { publicar } from "../../rotr-sistemas-casa/scripts/pontes.js";
import * as gemini from "./traducao/gemini.js";
import { registrarTraducaoInit, registrarTraducaoReady } from "./traducao/index.js";

publicar("traducao/gemini.js", gemini);
Hooks.once("init", () => { if (ligada("traducao")) registrarTraducaoInit(); });
Hooks.once("ready", async () => { if (ligada("traducao")) game.modules.get(MODULO).api.traducao = await registrarTraducaoReady(); Hooks.callAll("rotrTraducaoMudou"); });
