// Ponte para lojas/levar.js, do módulo regras-casa-cidade. Sem ele instalado, as chamadas não fazem nada.
import { ponte } from "../../../rotr-sistemas-casa/scripts/pontes.js";
export const itemDoBotao = ponte("lojas/levar.js", "itemDoBotao");
