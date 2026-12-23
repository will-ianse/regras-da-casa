// Ponte para essencia/dados.js, do módulo rotr-durabilidade. Sem ele instalado, as chamadas não fazem nada.
import { ponte } from "../../../rotr-sistemas-casa/scripts/pontes.js";
export const lerEssencia = ponte("essencia/dados.js", "lerEssencia");
