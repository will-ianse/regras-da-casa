import test from "node:test"; import assert from "node:assert/strict"; import { continuar, naoPode } from "../../modulos/regras-casa-combate/scripts/casa/dividir-regras.js";
test("dividir um Stride uma vez por turno", () => {
  const f = { t: "c:1:0", antes: ["a"], fim: null };
  assert.equal(continuar(f, "c:1:0", ["a"], 2), null); assert.deepEqual(continuar(f, "c:1:0", ["a", "b"], 3), { id: "b", fim: 3 });
  assert.deepEqual(continuar({ ...f, fim: 3 }, "c:1:0", ["a", "b"], 3), { id: "b", fim: 3 }); assert.equal(continuar({ ...f, fim: 3 }, "c:1:0", ["a", "b"], 4), null);
  assert.equal(continuar(f, "c:2:0", ["b"], 2), null); assert.equal(continuar(null, "x", ["b"], 1), null); assert.ok(naoPode("move")); assert.equal(naoPode("attack"), null);
});
