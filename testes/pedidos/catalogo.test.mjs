import test from "node:test"; import assert from "node:assert/strict";
import { TODAS, ACOES, PERICIAS, DEFESAS, modoFinal, placar, conta } from "../../modulos/regras-casa-oficina/scripts/pedidos/catalogo.js";
test("catálogo: sem repetição, com defesas e perícias válidas", () => { assert.equal(TODAS.size, Object.values(ACOES).flat().length); for (const x of TODAS.values()) { assert.ok(PERICIAS[x.stat]); if (x.defesa) assert.ok(DEFESAS[x.defesa]); } });
test("modo do pedido", () => { assert.equal(modoFinal("regras", true), "cego"); assert.equal(modoFinal("regras", false), "publico"); assert.equal(modoFinal("privado", true), "privado"); });
test("placar: vale o último teste; tokens iguais não se misturam", () => {
  const quem = [{ uuid: "Actor.a", actor: "a" }, { uuid: "S.T.1.Actor.g", actor: "g", token: true }, { uuid: "S.T.2.Actor.g", actor: "g", token: true }];
  const l = placar(quem, [{ uuid: "Actor.a", actor: "a", total: 9, grau: "failure" }, { uuid: "Actor.a", actor: "a", total: 25, grau: "success" }, { uuid: "S.T.1.Actor.g", actor: "g", total: 3, grau: "criticalFailure" }]);
  assert.equal(l[0].r.total, 25); assert.equal(l[1].r.total, 3); assert.equal(l[2].r, null); assert.deepEqual(conta(l), { faltam: 1, passou: 1, falhou: 1 });
});
