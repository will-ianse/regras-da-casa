import test from "node:test";
import assert from "node:assert";
import * as r from "../../modulos/rotr-sistemas-casa/scripts/registro/regras.js";
const j = (...ps) => ps.reduce((l, p) => r.juntar(l, p), []);
test("PV seguidos somam e anulam", () => {
  assert.deepEqual(j({ k: "pv", de: 20, para: 15 }, { k: "pv", de: 15, para: 12 }), [{ k: "pv", de: 20, para: 12 }]);
  assert.deepEqual(j({ k: "pv", de: 20, para: 15 }, { k: "pv", de: 15, para: 20 }), []);
  assert.equal(r.descrever({ k: "pv", de: 20, para: 12 }).txt, "−8 PV");
});
test("itens: soma, anula, plural", () => {
  assert.deepEqual(j({ k: "item", n: "Corda", q: 1 }, { k: "item", n: "Corda", q: -1 }), []);
  assert.equal(r.descrever({ k: "item", n: "Flecha", q: -3 }).txt, "− Flecha ×3");
});
test("moedas por tipo", () => {
  const p = j({ k: "moeda", d: { gp: -10 } }, { k: "moeda", d: { sp: 5 } }, { k: "moeda", d: { sp: -5 } });
  assert.deepEqual(p, [{ k: "moeda", d: { gp: -10 } }]);
  assert.equal(r.descrever(j({ k: "moeda", d: { gp: -1, sp: 8 } })[0]).txt, "−1 po, +8 pp");
});
test("condições: entrou e subiu, entrou e saiu, mudou, saiu", () => {
  assert.equal(r.descrever(j({ k: "ef", n: "Frightened", s: "+", para: 1 }, { k: "ef", n: "Frightened", s: "~", de: 1, para: 2 })[0]).txt, "+ Frightened 2");
  assert.deepEqual(j({ k: "ef", n: "A", s: "+", para: 1 }, { k: "ef", n: "A", s: "-", de: 1 }), []);
  assert.equal(r.descrever(j({ k: "ef", n: "A", s: "~", de: 2, para: 1 }, { k: "ef", n: "A", s: "-", de: 1 })[0]).txt, "− A 2");
  assert.deepEqual(j({ k: "ef", n: "Prone", s: "-", de: 0 }, { k: "ef", n: "Prone", s: "+", para: 0 }), []);
});
test("poção gasta não repete os usos", () => assert.equal(r.enxugar([{ k: "item", n: "Poção", q: -1 }, { k: "usos", id: "x", n: "Poção", de: 1, para: 0 }]).length, 1));
test("quem vê", () => {
  const l = { p: [{ k: "pv", de: 1, para: 2 }, { k: "ef", n: "?", s: "+", oc: 1 }, { k: "msg" }] };
  assert.equal(r.partesVisiveis(l, { gm: true }).length, 3);
  assert.equal(r.partesVisiveis(l, { dono: true }).length, 1);
  assert.equal(r.partesVisiveis(l, {}).length, 0);
  assert.equal(r.partesVisiveis(l, { gm: true, grupos: { pv: false } }).length, 2);
});
test("dias velhos", () => assert.deepEqual(r.diasVelhos([{ id: "a", dia: "2026-12-01" }, { id: "b", dia: "2026-12-02" }, { id: "c", dia: "2026-12-02" }, { id: "d", dia: "2026-12-03" }], 2), ["a"]));
test("ficha: talento e nível", () => {
  assert.equal(r.descrever({ k: "fic", n: "Fleet", q: 1, c: "talento geral, nível 3" }).txt, "+ Fleet");
  assert.deepEqual(j({ k: "fic", n: "Fleet", q: 1 }, { k: "fic", n: "Fleet", q: -1 }), []);
  assert.deepEqual(j({ k: "nivel", de: 5, para: 6 }, { k: "nivel", de: 6, para: 7 }), [{ k: "nivel", de: 5, para: 7 }]);
  assert.equal(r.grupoDe("fic"), "ficha");
});
