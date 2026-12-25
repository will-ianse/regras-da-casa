import test from "node:test"; import assert from "node:assert/strict";
import { alternar, faixa, lado } from "../../modulos/rotr-sistemas-casa/scripts/chat/regras.js";
const o = ["a", "b", "c", "d"];
test("selecionar mensagens", () => {
  assert.deepEqual([...alternar(new Set(["a"]), "a")], []); assert.deepEqual(faixa(o, "c", "a"), ["a", "b", "c"]); assert.deepEqual(faixa(o, "sumiu", "b"), ["b"]);
  assert.deepEqual(lado(o, "b", true), ["a", "b"]); assert.deepEqual(lado(o, "b", false), ["b", "c", "d"]); assert.deepEqual(lado(o, "x", true), []);
});
