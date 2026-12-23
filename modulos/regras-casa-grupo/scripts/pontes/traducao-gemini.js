// Ponte para traducao/gemini.js, do módulo regras-casa-traducao. Sem ele instalado, as chamadas não fazem nada.
import { ponte } from "../../../rotr-sistemas-casa/scripts/pontes.js";
export const perguntar = ponte("traducao/gemini.js", "perguntar");
export const temChave = ponte("traducao/gemini.js", "temChave");
