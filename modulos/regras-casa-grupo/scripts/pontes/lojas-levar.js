// Ponte para lojas/levar.js, do módulo regras-casa-cidade. Sem ele instalado, as chamadas não fazem nada.
import { ponte } from "../../../rotr-sistemas-casa/scripts/pontes.js";
export const comerItem = ponte("lojas/levar.js", "comerItem");
export const criarParaLevar = ponte("lojas/levar.js", "criarParaLevar");
export const estragou = ponte("lojas/levar.js", "estragou");
export const feitoEfetivo = ponte("lojas/levar.js", "feitoEfetivo");
export const textoValidade = ponte("lojas/levar.js", "textoValidade");
