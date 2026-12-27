import test from "node:test"; import assert from "node:assert/strict";
import { calcularPrazo as p, vagasDaOficina, limparAjudantes, urgenciaDaLoja, diariaDoNivel, contratadosUteis as u } from "../../modulos/regras-casa-cidade/scripts/lojas/prazo-regras.js";
test("urgência: tirar todo o trabalho extra custa 50%, e o meio do caminho é proporcional", () => {
  assert.deepEqual(p({ dias: 9 }).opcoes.map(o => [o.dias, Math.round(o.pct)]), [[9, 0], [8, 17], [7, 33], [6, 50]]);
  const longo = p({ dias: 60, corte: 10 }); assert.equal(longo.minimo, 40); assert.equal(longo.dias, 50); assert.equal(longo.pct, 25);
  assert.equal(p({ dias: 60, corte: 99 }).pct, 50); assert.equal(p({ dias: 60, corte: -5 }).dias, 60);
});
test("ajudantes encurtam sem taxa, e a urgência vale sobre o prazo novo", () => {
  assert.equal(p({ dias: 60, deFora: 1 }).dias, 51); assert.equal(p({ dias: 60, deFora: 2 }).dias, 42); assert.equal(p({ dias: 60, deFora: 2 }).pct, 0);
  assert.equal(p({ dias: 60, deFora: 2, corte: 14 }).dias, 28); assert.equal(p({ dias: 60, deFora: 2, corte: 14 }).pct, 50);
  assert.equal(p({ dias: 51, daCasa: 1, deFora: 1 }).dias, 42);
});
test("trabalho de um dia não tem o que cortar; urgência 0 desliga", () => {
  assert.equal(p({ dias: 1 }).folga, 0); assert.equal(p({ dias: 1, deFora: 2 }).dias, 1); assert.equal(p({ dias: 30, urgencia: 0, corte: 5 }).dias, 30);
  assert.equal(urgenciaDaLoja(""), 50); assert.equal(urgenciaDaLoja(undefined), 50); assert.equal(urgenciaDaLoja("0"), 0); assert.equal(urgenciaDaLoja("30"), 30);
});
test("vagas e escolha de ajudantes", () => {
  assert.equal(vagasDaOficina({ usar: true, ajudantes: 0 }), 2); assert.equal(vagasDaOficina({ usar: true, ajudantes: 1 }), 1); assert.equal(vagasDaOficina({ usar: true, ajudantes: 2 }), 0);
  assert.equal(vagasDaOficina({ usar: true, vagas: 0 }), 0); assert.equal(vagasDaOficina({ usar: false }), 0); assert.equal(vagasDaOficina(undefined), 0);
  assert.deepEqual(limparAjudantes(["a", "a", "contratar"], 2), ["a", "contratar"]); assert.deepEqual(limparAjudantes(["contratar", "contratar", "x"], 2), ["contratar", "contratar"]); assert.deepEqual(limparAjudantes(null, 2), []);
  assert.equal(diariaDoNivel(4), 70); assert.equal(diariaDoNivel(99), 4000);
});
test("contratado que não encurta o prazo não cobra", () => {
  assert.equal(u({ dias: 5, deFora: 1 }, 1), 0); assert.equal(u({ dias: 5, deFora: 2 }, 2), 2); assert.equal(u({ dias: 60, deFora: 2 }, 1), 1); assert.equal(u({ dias: 1, deFora: 2 }, 2), 0); assert.equal(u({ dias: 60, deFora: 0 }, 0), 0);
});
