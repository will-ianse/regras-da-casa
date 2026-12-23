// Ponte para essencia/catalogo.js, do módulo rotr-campanha. Sem ele instalado, as chamadas não fazem nada.
import { ponte } from "../../../rotr-sistemas-casa/scripts/pontes.js";
export const buscarNoCatalogo = ponte("essencia/catalogo.js", "buscarNoCatalogo");
