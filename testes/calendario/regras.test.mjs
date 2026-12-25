import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../../modulos/rotr-sistemas-casa/scripts/calendario/regras.js";
import { FESTAS, festaDe } from "../../modulos/rotr-sistemas-casa/scripts/calendario/festas.js";
test("29 de Kuthona de 4707 é sábado, e o ano vira no 31", () => { const x = R.ler("2007-12-29", "golarion", 2700); assert.equal(x.texto, "Starday, 29 de Kuthona de 4707"); assert.match(x.nosso, /^sábado, 29 de dezembro/); assert.equal(R.mais("2007-12-31", 1), "2008-01-01"); assert.equal(R.ler("2008-01-01", "golarion", 2700).ano, 4708); });
test("ida e volta da data", () => { assert.equal(R.escrever("golarion", 4707, 12, 29, 2700), "2007-12-29"); assert.equal(R.escrever("golarion", 4707, 2, 30, 2700), null); for (let i = 0; i < 366; i++) { const d = R.mais("2008-01-01", i), f = R.emFaerun(d); assert.ok(f); if (f.dia) assert.equal(R.deFaerun(2008, f.mes, f.dia), d); } });
test("Faerûn: 365 dias, e Shieldmeet só no bissexto", () => { const nomes = (a) => Array.from({ length: R.bissexto(a) ? 366 : 365 }, (_, i) => R.emFaerun(R.mais(`${a}-01-01`, i)).festa).filter(Boolean); assert.deepEqual(nomes(2007), ["Midwinter", "Greengrass", "Midsummer", "Highharvestide", "Feast of the Moon"]); assert.ok(nomes(2008).includes("Shieldmeet")); });
test("grade do mês", () => { const g = R.grade("golarion", 2007, 12); assert.equal(g.dias.filter(Boolean).length, 31); assert.equal(g.dias.indexOf("2007-12-01"), 6); assert.equal(R.grade("faerun", 2008, 7).dias.length, 32); assert.deepEqual(R.vizinho(2007, 12, 1), { ano: 2008, mes: 1 }); assert.deepEqual(R.vizinho(2008, 1, -1), { ano: 2007, mes: 12 }); });
test("eventos: duração, repetição e fim de mês", () => {
  const e = { ini: "2007-12-30", dias: 3 }; assert.ok(R.acontece(e, "2008-01-01")); assert.ok(!R.acontece(e, "2008-01-02"));
  const s = { ini: "2007-12-03", dias: 2, repete: "semana" }; assert.ok(R.acontece(s, "2007-12-11")); assert.ok(!R.acontece(s, "2007-12-12")); assert.ok(!R.acontece(s, "2007-12-02"));
  assert.ok(R.comeca({ ini: "2008-01-31", repete: "mes" }, "2008-02-29")); assert.ok(R.comeca({ ini: "2007-12-31", repete: "ano" }, "2010-12-31"));
  assert.deepEqual(R.entre([{ id: 1, ini: "2007-12-31" }, { id: 2, ini: "2007-12-29" }], "2007-12-29", "2008-01-02").map(x => x.e.id), [1]);
});
test("festas em dias que existem", () => { for (const [m, d] of FESTAS) assert.ok(d <= R.diasNoMes(2007, m)); assert.equal(festaDe("2007-12-31", "golarion").length, 1); assert.equal(festaDe("2007-12-31", "faerun").length, 0); });
