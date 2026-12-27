import test from "node:test"; import assert from "node:assert/strict";
import { bonusDe, juntar, mudanca, refazer, grauDe } from "../../modulos/regras-casa-combate/scripts/ajuda/regras.js";
const A = (...l) => l.map(bonus => ({ bonus })), circ = (modifier, x = {}) => ({ type: "circumstance", modifier, enabled: true, ...x });
test("bônus por grau e proficiência", () => { assert.deepEqual([0, 1, 2, 3].map(g => bonusDe(g, 1)), [-1, 0, 1, 2]); assert.deepEqual([2, 3, 4].map(r => bonusDe(3, r)), [2, 3, 4]); });
test("dois ajudando: vale o maior, e a pior penalidade", () => { assert.deepEqual(juntar(A(1, 2, -1)), { bonus: 2, pena: -1 }); assert.equal(mudanca(A(1, 2)), 2); assert.equal(mudanca(A(1, 2, -1)), 1); assert.equal(mudanca(A(1, 2), [], true), 3); });
test("bônus de circunstância que já estava na rolagem conta", () => { assert.equal(mudanca(A(1), [circ(2)]), 0); assert.equal(mudanca(A(3), [circ(2)]), 1); assert.equal(mudanca(A(2), [circ(2, { enabled: false })]), 2); assert.equal(mudanca(A(-1), [circ(-2)]), 0); assert.equal(mudanca([], [circ(2)]), 0); });
test("o grau muda com a ajuda", () => { assert.deepEqual(refazer({ total: 19, cd: 20, dado: 10, resultado: "failure", semAjuste: "failure" }, 1), { total: 20, antes: 1, grau: 2 }); assert.equal(refazer({ total: 19, cd: null, dado: 10 }, 1).grau, null); });
test("respeita o ajuste que a rolagem já tinha", () => assert.equal(refazer({ total: 21, cd: 20, dado: 10, resultado: "criticalSuccess", semAjuste: "success" }, 1).grau, 3));
test("20 e 1 naturais", () => { assert.equal(grauDe(15, 20, 20), 2); assert.equal(grauDe(25, 20, 1), 1); });
