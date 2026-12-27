import test from "node:test"; import assert from "node:assert/strict";
import { bonusAid as b, grauNaDupla as g, somarAids, opcoesAid, converterAid } from "../../modulos/rotr-durabilidade/scripts/forja-aid.js";
test("Aid comum e Aid do parceiro", () => {
  assert.deepEqual([[0], [1], [2, 4], [3, 2], [3, 3], [3, 4]].map(x => b(...x)), [-1, 0, 1, 2, 3, 4]);
  assert.deepEqual([[0], [1], [2, 4], [3, 2], [3, 3], [3, 4]].map(([x, r]) => b(x, r, { dupla: true })), [-1, 0, 2, 3, 4, 5]);
});
test("no mesmo compasso", () => {
  assert.equal(g(2, 3), 3); assert.equal(g(2, 5), 3); assert.equal(g(2, 2), 2); assert.equal(g(1, 3), 1); assert.equal(g(0, 5), 0);
  assert.equal(g(3, -1), 2); assert.equal(g(2, -1), 1); assert.equal(g(1, -1), 0); assert.equal(g(0, -1), 0); assert.equal(g(1, 0), 1); assert.equal(g(2, undefined), 2);
  assert.equal(g(2, 5, { compasso: false }), 2); assert.equal(g(2, -1, { compasso: false }), 2);
});
test("vários ajudantes, seletor e troca", () => {
  assert.equal(somarAids({ 0: 3, 1: -1 }), 2); assert.equal(somarAids({ 0: 1, 1: 2 }), 2); assert.equal(somarAids(), 0);
  assert.deepEqual(opcoesAid().map(o => o[0]), ["", "-1", "0", "1", "2", "3", "4"]); assert.deepEqual(opcoesAid({ dupla: true }).map(o => o[0]), ["", "-1", "0", "2", "3", "4", "5"]);
  assert.equal(converterAid("1", true), "2"); assert.equal(converterAid("5", false), "4"); assert.equal(converterAid("-1", true), "-1"); assert.equal(converterAid("", true), "");
});
