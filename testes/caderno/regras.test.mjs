import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../../modulos/regras-casa-cidade/scripts/caderno/regras.js";
test("palpite do tipo pelo nome", () => { assert.equal(R.palpite("Carta do Barão"), "carta"); assert.equal(R.palpite("Bilhete no bolso"), "bilhete"); assert.equal(R.palpite("Símbolo na parede"), "simbolo"); assert.equal(R.palpite("Planta do forte"), "mapa"); assert.equal(R.palpite("Encarte velho"), "relato"); });
test("quem vê: ida e volta, sem perder dono", () => { const o = R.donosDe({ todos: false, usuarios: ["a"] }, { default: 2, gm: 3, b: 2 }); assert.deepEqual(o, { gm: 3, default: 0, a: 2 }); assert.deepEqual(R.quemVe(o), { todos: false, usuarios: ["a"] }); });
test("aviso só para quem ganhou acesso", () => { assert.deepEqual(R.novosLeitores({ todos: false, usuarios: ["a"] }, { todos: true, usuarios: [] }, ["a", "b"]), ["b"]); assert.deepEqual(R.novosLeitores({ todos: true, usuarios: [] }, { todos: false, usuarios: ["a"] }, ["a", "b"]), []); });
test("busca sem acento e em qualquer ordem", () => { assert.ok(R.combina("barao carta", "Carta do Barão")); assert.ok(!R.combina("rei", "Carta do Barão")); });
