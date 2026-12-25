import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../../modulos/regras-casa-grupo/scripts/viagem/regras.js"; import * as A from "../../modulos/regras-casa-grupo/scripts/viagem/rios.js";
const area = { x: 0, y: 0, w: 2000, h: 1000 }, mar = { terreno: "agua", pts: [[-1, -1], [400, -1], [400, 1001], [-1, 1001]] };
const rio = { tipo: "rio", nome: "", pts: [[1800, 500], [390, 500]] }, faz = (caminhos, mais = []) => R.preparar({ area, regioes: [mar, ...mais], caminhos });
const m0 = R.preparar({ area, caminhos: [] }).cel; const horas = (r, mph) => R.resumo(r, 0.01, mph).horas;
test("a água corre para o mar, seja qual for a ordem do desenho", () => {
  assert.equal(A.correnteza(faz([rio])).sentido(0), 1); assert.equal(A.correnteza(faz([{ ...rio, pts: rio.pts.toReversed() }])).sentido(0), -1);
  assert.equal(A.correnteza(faz([{ ...rio, sentido: -1 }])).sentido(0), -1); // palavra do Mestre
  const af = { tipo: "rio", pts: [[1200, 505], [1200, 900]] }; assert.equal(A.correnteza(faz([rio, af])).sentido(1), -1); // afluente desce para o rio
});
test("rio que atravessa um lago continua descendo para o mar", () => {
  const lago = { terreno: "agua", pts: [[1000, 420], [1200, 420], [1200, 580], [1000, 580]] }, m = faz([{ tipo: "rio", pts: [[1800, 500], [1205, 500]] }, { tipo: "rio", pts: [[995, 500], [390, 500]] }], [lago]);
  assert.equal(A.correnteza(m).sentido(0), 1); assert.equal(A.correnteza(m).sentido(1), 1);
});
test("sem mar no mapa não se sabe o lado", () => { const m = R.preparar({ area, caminhos: [rio] }); assert.equal(A.correnteza(m).sentido(0), 0); });
test("rio acima demora mais que rio abaixo; no mar vale a velocidade do barco", () => {
  const m = faz([rio]), f = A.fatoresDoRio(3, 3), ida = R.calcularRota(m, [[1700, 500], [700, 500]], { via: "agua", rio: f }), volta = R.calcularRota(m, [[700, 500], [1700, 500]], { via: "agua", rio: f });
  assert.ok(horas(volta, 3) > horas(ida, 3) * 2, `${horas(ida, 3)} ${horas(volta, 3)}`); assert.match(R.resumo(ida, 0.01, 3).trechos[0].nome, /abaixo/); assert.match(R.resumo(volta, 0.01, 3).trechos[0].nome, /acima/);
  const s = R.calcularRota(m, [[100, 100], [100, 900]], { via: "agua", rio: f }); assert.ok(Math.abs(horas(s, 3) - 8 / 3) < 0.1); assert.equal(R.resumo(s, 0.01, 3).trechos[0].nome, "Mar ou lago");
});
test("contra uma água forte a jangada ainda anda, puxada da margem", () => { const f = A.fatoresDoRio(1, 5); assert.ok(f.acima > 0 && f.puxado); assert.equal(A.fatoresDoRio(3, 0).acima, 1); assert.equal(A.fatoresDoRio(3, 0, 0.5).parado, 0.5); });
test("limpar: sai a linha da costa e a segunda margem, fica o rio com a foz", () => {
  const costa = { tipo: "rio", auto: true, pts: [[405, 50], [405, 950]] }, a = { ...rio, auto: true }, margem = { tipo: "rio", auto: true, pts: [[1700, 503], [600, 503]] };
  const l = A.limparRios([costa, a, margem], faz([])); assert.equal(l.length, 1); assert.ok(Math.min(...l[0].pts.map(p => p[0])) < 440); assert.ok(Math.max(...l[0].pts.map(p => p[0])) > 1790);
});
test("tabela de terrenos", () => {
  const t = R.tabelaDeTerrenos("terra", 2.5, 8), p = t.find(x => x.nome === "Pântano"); assert.ok(Math.abs(p.kmh - 2.5 * 1.609 / 3) < 0.01); assert.equal(t[0].nome, "Estrada"); assert.ok(p.trilha > p.kmh);
  const b = R.tabelaDeTerrenos("agua", 3, 24, A.fatoresDoRio(3, 3, 0.5)); assert.ok(b[1].kmh > b[0].kmh && b[2].kmh < b[0].kmh); assert.ok(b[1].kmDia < b[0].kmDia); // atraca à noite
});
test("rio repartido e que para antes da foz ainda leva ao mar", () => {
  const m = faz([{ tipo: "rio", pts: [[1800, 500], [1200, 500]] }, { tipo: "rio", pts: [[1200 - m0 * 2, 500], [400 + m0 * 2, 500]] }]), r = R.calcularRota(m, [[1700, 500], [100, 500]], { via: "agua", rio: A.fatoresDoRio(3, 3) });
  assert.ok(r); const t = R.resumo(r, 0.01, 3).trechos; assert.equal(t.length, 2, t.map(x => x.nome).join("; "));
});
