import test from "node:test"; import assert from "node:assert/strict";
import { alvos, sugerir, digitando, achar, chamados, ehMinha, mudouVida, frase } from "../../modulos/rotr-sistemas-casa/scripts/chamar/regras.js";
const U = [{ id: "g", nome: "Ana", mestre: true, ativo: true }, { id: "a", nome: "João", personagem: "Érico Martelo", ativo: true }, { id: "b", nome: "Bia", personagem: "Lia Vento", ativo: false }, { id: "c", nome: "Caio", personagem: null, ativo: true }];
const L = alvos(U, "g"), J = alvos(U, "a");
test("quem pode ser chamado", () => {
  assert.deepEqual(L.map(a => a.nome), ["Érico Martelo", "Lia Vento", "Caio", "Todos"]); // o único Mestre não chama a si mesmo
  assert.deepEqual(J.find(a => a.nome === "Todos").ids, ["b", "c"]); assert.deepEqual(J.find(a => a.nome === "Mestre").ids, ["g"]);
});
test("primeiro nome repetido só chama pelo nome inteiro", () => {
  const l = alvos([{ id: "1", nome: "X", personagem: "Lia Vento" }, { id: "2", nome: "Y", personagem: "Lia Sol" }], "g");
  assert.deepEqual(chamados("@Lia vem", l), []); assert.deepEqual(chamados("@lia sol vem", l), ["2"]); assert.deepEqual(chamados("@Y", l), ["2"]);
});
test("achar no texto", () => {
  assert.deepEqual(chamados("oi @erico, e @LIA VENTO!", L), ["a", "b"]); assert.deepEqual(chamados("@Érico Martelo", L), ["a"]); assert.deepEqual(chamados("@E\u0301rico", L), ["a"]);
  assert.deepEqual(chamados("mail@erico.com joao@caio", L), []); assert.deepEqual(chamados("@Caiote", L), []); assert.deepEqual(chamados("@Check[athletics] @UUID[Actor.x]{Lia}", L), []);
  assert.deepEqual(chamados("@todos venham", L), ["a", "b", "c"]); const [x] = achar("ei @Lia Vento.", L); assert.deepEqual([x.de, x.ate], [3, 13]);
  assert.deepEqual(chamados("", L), []); assert.deepEqual(chamados("@", L), []);
});
test("sugestões", () => {
  assert.equal(sugerir(L, "").length, 4); assert.deepEqual(sugerir(L, "").at(-1).nome, "Lia Vento"); assert.equal(sugerir(L, "mart")[0].nome, "Érico Martelo"); assert.equal(sugerir(L, "bia")[0].nome, "Lia Vento"); assert.equal(sugerir(L, "zzz").length, 0);
});
test("o que está sendo digitado", () => {
  assert.equal(digitando("oi @eri"), "eri"); assert.equal(digitando("@"), ""); assert.equal(digitando("@Érico Mar"), "Érico Mar"); assert.equal(digitando("a@b"), null); assert.equal(digitando("@UUID[Actor"), null); assert.equal(digitando("sem nada"), null); assert.equal(digitando("@a b c d e"), null);
});
test("aviso de combate", () => {
  assert.equal(ehMinha({ meu: false, dono: true, deOutro: true }), false); assert.equal(ehMinha({ meu: false, dono: true }), true);
  assert.deepEqual(mudouVida({ isHealing: false, shield: { damage: 3 }, updates: [{ path: "system.attributes.hp.value", value: 5 }, { path: "system.attributes.hp.temp", value: 2 }] }), { vida: 7, escudo: 3, cura: false });
  assert.equal(frase({ t: "dano", voce: "você", vida: 7, escudo: 3 }), "Você perdeu 7 de vida. O escudo segurou 3"); assert.equal(frase({ t: "ataque", quem: "Goblin", voce: "Lia" }), "Goblin atacou Lia"); assert.equal(frase({ t: "efeito", nome: "Assustado 2", voce: "você" }), "Você está com Assustado 2");
});
