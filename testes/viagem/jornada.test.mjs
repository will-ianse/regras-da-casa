import test from "node:test"; import assert from "node:assert/strict"; import { jornada, paradas, trechoEntre, ajustarTerrenos, TERRENOS, classeDe, deFabrica, preparar, calcularRota, resumo } from "../../modulos/regras-casa-grupo/scripts/viagem/regras.js";
import { horasSeguras, regrasDe } from "../../modulos/rotr-sistemas-casa/scripts/calendario/clima.js";
test("dia ruim: parar demora mais, seguir cansa", () => {
  const s = (i) => i === 1 ? 4 : 8, p = jornada({ horas: 20, horasDia: 8, seguras: s, parar: true }), q = jornada({ horas: 20, horasDia: 8, seguras: s });
  assert.deepEqual(p.map(d => d.h), [8, 4, 8]); assert.ok(!p.some(d => d.cansado)); assert.deepEqual(q.map(d => [d.h, d.cansado]), [[8, false], [8, true], [4, false]]); assert.deepEqual(jornada({ horas: 0, horasDia: 8 }), []); assert.equal(jornada({ horas: 20, horasDia: 8 }).length, 3);
});
test("horas seguras pelo tempo", () => { const c = (ceu, min, max) => horasSeguras({ ceu, min, max, vento: 0 }); assert.deepEqual([c("limpo", 5, 20), c("garoa", 5, 20), c("chuva", 5, 20), c("limpo", -6, -2), c("limpo", -80, -70), horasSeguras(null), horasSeguras({ subterraneo: true })], [8, 8, 4, 4, 2, 8, 8]); assert.ok(regrasDe({ ceu: "temporal", min: 5, max: 9, vento: 3 }).every(x => x.regra)); });
test("terreno ajustado pelo Mestre muda a conta e volta ao de fábrica", () => {
  const m = () => preparar({ area: { x: 0, y: 0, w: 400, h: 400 }, base: "floresta" }), h = () => resumo(calcularRota(m(), [[10, 200], [390, 200]]), 0.1, 2).horas, a = h(); ajustarTerrenos({ floresta: "normal" }); assert.ok(Math.abs(h() - a / 2) < 0.01); assert.equal(classeDe(TERRENOS.floresta.fator), "normal"); ajustarTerrenos({}); assert.ok(Math.abs(h() - a) < 1e-9); assert.equal(deFabrica("pantano"), "muito");
  const r = calcularRota(m(), [[10, 200], [390, 200]]); assert.deepEqual(trechoEntre(r, 0.1, 2, 0, 5), { terreno: "floresta", caminho: "fora" }); assert.equal(paradas(r, 0.1, 2, jornada({ horas: 38, horasDia: 8 })).length, 4);
});
