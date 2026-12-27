import test from "node:test"; import assert from "node:assert/strict";
import { comparar, retrato, pastasEmOrdem, partesDentro, conferirMundo } from "../../modulos/rotr-sistemas-casa/scripts/copia/mundo-regras.js";
test("compara sem ligar para marcas internas nem ordem dos campos", () => {
  assert.equal(retrato({ b: 1, a: [{ _stats: 1, x: 2 }] }), retrato({ a: [{ x: 2, _stats: 9 }], b: 1, _stats: {} }));
  const agora = { Actor: { x: { _id: "x", name: "X", hp: 3 } } }, j = { docs: { Actor: [{ _id: "x", name: "X", hp: 5 }, { _id: "y", name: "Y" }] }, compendios: [{ id: "world.p", tipo: "Item", pastas: [], docs: [{ _id: "z", name: "Z" }] }] };
  assert.deepEqual(comparar(j, (t, id, p) => p ? null : agora[t]?.[id]).map(x => [x.nome, x.estado, x.pack]), [["X", "mudou", null], ["Y", "apagado", null], ["Z", "apagado", "world.p"]]);
});
test("pastas: a mãe antes da filha", () => { assert.deepEqual(pastasEmOrdem([{ _id: "c", folder: "b" }, { _id: "b", folder: "a" }, { _id: "a", folder: null }]).map(x => x._id), ["a", "b", "c"]); });
test("dentro do documento: cria, tira e muda", () => { const r = partesDentro([{ _id: "1", n: 1 }, { _id: "2", n: 1 }, { _id: "3", n: 1 }], [{ _id: "1", n: 1 }, { _id: "2", n: 5 }, { _id: "4" }]); assert.deepEqual([r.criar.map(x => x._id), r.tirar, r.mudar.map(x => x._id)], [["4"], ["3"], ["2"]]); });
test("recusa arquivo errado", () => { assert.ok(conferirMundo({})); assert.equal(conferirMundo({ formato: "regras-da-casa-mundo", versao: 1, docs: {} }), ""); });
