import test from "node:test"; import assert from "node:assert/strict"; import { acharCaminho, dobras, maisProximas } from "../../modulos/regras-casa-combate/scripts/casa/caminho-regras.js";
test("desvia de parede, de quadrado caro, e desiste quando não há saída", () => {
  const muro = (a, b) => (b[0] === 5 && b[1] < 8) ? Infinity : 0, r = acharCaminho([2, 2], [8, 2], muro); assert.ok(r); assert.ok(r.celulas.every(c => !(c[0] === 5 && c[1] < 8))); assert.deepEqual(r.celulas.at(-1), [8, 2]); assert.ok(dobras(r.celulas).length < r.celulas.length);
  const reto = acharCaminho([0, 5], [6, 5], () => 0); assert.equal(reto.custo, 30); assert.deepEqual(dobras(reto.celulas), [[6, 5]]);
  const caro = acharCaminho([0, 5], [6, 5], (a, b) => b[0] === 3 && b[1] === 5 ? 30 : 0); assert.ok(caro.celulas.every(c => !(c[0] === 3 && c[1] === 5))); assert.equal(caro.custo, 35);
  assert.equal(acharCaminho([2, 2], [8, 2], (a, b) => b[0] === 5 ? Infinity : 0, { limite: 500 }), null);
});
test("quadrado livre mais próximo", () => {
  assert.equal(maisProximas([5, 5], () => true, () => true).length, 8);
  const l = maisProximas([5, 5], () => true, (c) => Math.max(Math.abs(c[0] - 5), Math.abs(c[1] - 5)) > 1); assert.ok(l.length && l.every(c => Math.max(Math.abs(c[0] - 5), Math.abs(c[1] - 5)) === 2));
  assert.equal(maisProximas([5, 5], () => false, () => true).length, 0);
});
