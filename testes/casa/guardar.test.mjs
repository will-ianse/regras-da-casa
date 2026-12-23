import test from "node:test"; import assert from "node:assert/strict"; import { pesGuardados, aindaVale } from "../../modulos/regras-casa-combate/scripts/casa/guardar-regras.js";
test("movimento guardado", () => {
  assert.equal(pesGuardados(30, 50), 15); assert.equal(pesGuardados(25, 50), 10); assert.equal(pesGuardados(25, 100), 25); assert.equal(pesGuardados(20, 10), 5); assert.equal(pesGuardados(0, 50), 0);
  const f = { c: "a", r: 2 }; assert.ok(aindaVale(f, { c: "a", r: 2, minhaVez: true })); assert.ok(aindaVale(f, { c: "a", r: 3, minhaVez: false })); assert.ok(!aindaVale(f, { c: "a", r: 3, minhaVez: true })); assert.ok(!aindaVale(f, { c: "a", r: 4, minhaVez: false })); assert.ok(!aindaVale(f, { c: "b", r: 2 })); assert.ok(!aindaVale(null, { c: "a", r: 2 }));
});
