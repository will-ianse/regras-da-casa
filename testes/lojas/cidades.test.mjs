import test from "node:test";
import assert from "node:assert/strict";
import { cidadeDoTexto, cidadesDasLojas, agruparPorCidade, abrirCidade, fecharCidade } from "../../modulos/regras-casa-cidade/scripts/lojas/cidades-regras.js";
test("cidade pelo texto livre", () => {
  assert.equal(cidadeDoTexto("Porto Velho, Rua do Mercado"), "Porto Velho"); assert.equal(cidadeDoTexto("Vila Alta (área 41)"), "Vila Alta");
  assert.equal(cidadeDoTexto("Rua do Cais, Porto Velho", ["Porto Velho"]), "Porto Velho"); assert.equal(cidadeDoTexto(null), "");
});
test("a escolha do Mestre vence, e escritas diferentes viram uma cidade", () => {
  const c = cidadesDasLojas([{ id: "a", local: "porto velho" }, { id: "b", local: "Porto Velho" }, { id: "c", local: "X" }, { id: "d" }, { id: "e", local: "Porto Velho" }], { c: "Pôrto Velho", e: "" });
  assert.equal(c.get("a"), c.get("b")); assert.equal(c.get("a"), c.get("c")); assert.equal(c.get("d"), ""); assert.equal(c.get("e"), "");
});
test("abertas primeiro, sem cidade no fim", () => {
  const l = [{ id: "a" }, { id: "b" }, { id: "c" }], c = new Map([["a", ""], ["b", "Alfa"], ["c", "Zeta"]]);
  assert.deepEqual(agruparPorCidade(l, c, { c: true }).map(g => g.cidade), ["Zeta", "Alfa", ""]);
});
test("abrir a cidade: só as conhecidas; a outra cidade só fecha se pedido", () => {
  const ab = { x: true, b: true };
  assert.deepEqual(abrirCidade(["a", "b"], { a: true }, ab), { x: true, b: false, a: true });
  assert.deepEqual(abrirCidade(["a", "b"], { a: true }, ab, true), { x: false, b: false, a: true });
  assert.deepEqual(fecharCidade(["b"], ab), { x: true, b: false });
});
