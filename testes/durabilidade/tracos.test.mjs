import test from "node:test"; import assert from "node:assert/strict";
import { DUREZA_IGNORADA, durezaRestante } from "../../modulos/rotr-durabilidade/scripts/tracos-regras.js";
test("adamante ignora 3/6/9 de Dureza e nunca passa de zero", () => { assert.deepEqual(DUREZA_IGNORADA, { baixo: 3, padrao: 6, alto: 9 }); assert.equal(durezaRestante(5, 9), 0); assert.equal(durezaRestante(14, 6), 8); });
