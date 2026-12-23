import test from "node:test"; import assert from "node:assert/strict"; import * as O from "../../modulos/rotr-sistemas-casa/scripts/mapas/obst-regras.js";
const eu = { velocidade: 25, escalada: 0, pulo: 3, mestre: false }, ids = (o, q = eu) => O.saidas(o, q).map(s => s.id).join();
test("saídas por altura", () => {
  assert.equal(ids({ altura: 3, custo: 5, cd: 10 }), "passar,saltar,escalar"); assert.equal(ids({ altura: 5, custo: null, cd: 15 }), "alto,escalar");
  assert.equal(ids({ altura: 5, custo: null, cd: 15 }, { ...eu, pulo: 5 }), "saltar,escalar"); assert.equal(ids({ altura: 10, custo: null, cd: 20 }, { ...eu, escalada: 15, mestre: true }), "subir,livre");
  assert.match(O.saidas({ altura: 10, custo: null, cd: 20 }, eu)[0].texto, /2 sucessos/); assert.equal(O.arred5(6), 10); assert.deepEqual(O.passoEscalada(40), { sucesso: 10, critico: 15 }); assert.deepEqual(O.passoEscalada(25), { sucesso: 5, critico: 10 });
});
test("travessias, contorno fechado e custo", () => {
  const q = [[100, 0, 200, 0], [200, 0, 200, 100], [200, 100, 100, 100], [100, 100, 100, 0]], g = O.agrupar([...q, [300, 0, 300, 100]]); assert.deepEqual(g.map(x => [x.segs.length, x.fechado]), [[4, true], [1, false]]);
  const mesa = { id: "m", segs: q, fechado: true, custo: 5 }, muro = { id: "w", segs: [[300, 0, 300, 100]], fechado: false, custo: 7 }, cam = [[50, 50], [150, 50], [250, 50], [350, 50]];
  assert.deepEqual(O.travessias(cam, [mesa, muro]).map(t => [t.passo, t.o.id, t.sai]), [[1, "m", false], [2, "m", true], [3, "w", false]]);
  assert.equal(O.custoExtra(cam, [mesa, muro]), 15); assert.equal(O.custoExtra(cam, [mesa, muro], ["w#0"]), 5); assert.equal(O.custoExtra([...cam, [250, 50]], [muro], ["w#0"]), 10);
  assert.ok(O.cruza([50, 50], [150, 150], [100, 100, 200, 100])); // passa bem na quina
});
test("vãos: buraco, telhado a telhado", () => {
  const v = { id: "v", vao: true, altura: 20, fechado: true, segs: [[100, 0, 200, 0], [200, 0, 200, 100], [200, 100, 100, 100], [100, 100, 100, 0]] }, cam = [75, 125, 175, 225, 275].map(x => [x, 50]);
  assert.deepEqual(O.vaosNoCaminho(cam, [v]).map(({ o, ...x }) => x), [{ passo: 1, de: 0, ate: 3, fundo: 2 }]); assert.equal(O.vaosNoCaminho(cam.slice(0, 3), [v])[0].ate, null);
  const id = (d, q = {}) => O.saidasVao(v, d, { velocidade: 25, pulo: 3, ...q }).map(s => s.id).join();
  assert.equal(id(10), "saltar"); assert.equal(id(15), "longo"); assert.equal(id(15, { velocidade: 30 }), "saltar"); assert.equal(id(30), "longe"); assert.equal(id(null), "entrar,cair"); assert.equal(O.saidasVao(v, 20, { velocidade: 25, pulo: 3 })[0].precisa, 20);
  const m = (a, b) => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 50) * 5; assert.equal(O.custoExtra(cam, [v], ["v#0"], m), -15); assert.equal(O.custoExtra(cam, [v], [], m), 0); assert.equal(O.danoQueda(20), 10); assert.equal(O.danoQueda(5), 0);
});
test("aliados como terreno difícil", () => {
  const a = { x: 100, y: 0, w: 50, h: 50 }; assert.equal(O.custoOcupados([[75, 25], [125, 25], [175, 25]], [a]), 5); assert.equal(O.custoOcupados([[125, 25], [175, 25]], [a]), 0);
});
test("amortecer a queda", () => {
  const am = (t, a) => O.amortecedores(t, a).filter(x => x.auto), q = (h, l) => O.contaQueda(h, l).dano;
  assert.equal(q(10, []), 5); assert.equal(q(30, am(["cat-fall"], 1)), 10); assert.equal(q(30, am(["cat-fall"], 2)), 0); assert.equal(q(40, am(["cat-fall"], 2)), 7); assert.equal(q(500, am(["cat-fall"], 4)), 0);
  assert.equal(q(40, am(["unbreakable-goblin"])), 10); assert.equal(q(100, am(["skyborn-tengu"])), 0); assert.equal(am(["jade-cat"]).length, 0); assert.equal(q(15, [{ menos: 10 }]), 0);
});
test("sair de um vão", () => {
  const v = { id: "v", vao: true, altura: 20, fechado: true, segs: [[100, 0, 200, 0], [200, 0, 200, 100], [200, 100, 100, 100], [100, 100, 100, 0]] }, p = [125, 175, 225].map(x => [x, 50]), m = () => 5;
  assert.deepEqual(O.saindoDeVaos(p, [v]).map(x => x.passo), [2]); assert.equal(O.saindoDeVaos(p.slice(0, 2), [v]).length, 0); assert.equal(O.vaosNoCaminho(p, [v]).length, 0);
  assert.equal(O.custoExtra(p, [v], ["vs#0"], m), -5); assert.equal(O.custoExtra(p, [v], ["v#0"], m), 0);
});
