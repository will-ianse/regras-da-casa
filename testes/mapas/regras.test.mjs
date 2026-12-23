import test from "node:test"; import assert from "node:assert/strict"; import { createRequire } from "node:module";
import * as R from "../../modulos/rotr-sistemas-casa/scripts/mapas/regras.js";
const Clip = createRequire(import.meta.url)("clipper-lib");
const sala = (x0, y0, x1, y1) => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map((c, i) => ({ id: `w${i}`, c, tipo: "solida" }));
// barrada? de p a q: cruza alguma borda saindo do tijolo (tijolo à direita da borda)
const cruza = (p, q, [a, b, c, d]) => { const s = (x0, y0, x1, y1, x, y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0); const s1 = s(a, b, c, d, ...p), s2 = s(a, b, c, d, ...q); return s1 * s2 < 0 && s(...p, ...q, a, b) * s(...p, ...q, c, d) < 0 ? s1 : 0; };
const barra = (p, q, bs) => bs.some(b => cruza(p, q, b.c) > 0); // s1 > 0: p estava à direita (dentro do tijolo)
test("sala: vê o tijolo inteiro e nada depois", () => {
  const b = R.bordasGrossas(sala(100, 100, 300, 300), 20, Clip); assert.equal(b.length, 8);
  assert.ok(!barra([200, 200], [308, 200], b)); assert.ok(barra([200, 200], [315, 200], b));
  assert.ok(!barra([400, 200], [292, 200], b)); assert.ok(barra([400, 200], [280, 200], b));
});
test("parede em T e ponta solta", () => {
  const b = R.bordasGrossas([...sala(100, 100, 300, 300), { id: "t", c: [200, 100, 200, 300], tipo: "solida" }], 20, Clip);
  assert.ok(barra([150, 200], [250, 200], b)); assert.ok(!barra([150, 200], [208, 200], b)); assert.ok(barra([150, 200], [150, 80], b));
  assert.equal(R.bordasGrossas([{ id: "a", c: [0, 0, 100, 0], tipo: "solida" }], 10, Clip).length, 4);
});
test("porta: a borda na frente dela é separada; janela abre vão", () => {
  const ps = sala(100, 100, 300, 300); ps.splice(1, 1, { id: "a", c: [300, 100, 300, 180], tipo: "solida" }, { id: "p", c: [300, 180, 300, 220], tipo: "porta" }, { id: "b", c: [300, 220, 300, 300], tipo: "solida" });
  const b = R.bordasGrossas(ps, 20, Clip), daPorta = b.filter(x => x.porta === "p" && !x.tampa); assert.equal(daPorta.length, 2);
  const aberta = b.filter(x => x.porta !== "p" || x.tampa), fechada = b.filter(x => !x.tampa);
  assert.ok(barra([200, 200], [350, 200], fechada)); assert.ok(!barra([200, 200], [350, 200], aberta)); assert.ok(!barra([350, 200], [200, 200], aberta));
  // porta aberta colada no canto: nada de ver pelo tijolo do lado
  const q = [...sala(100, 100, 300, 300), { id: "d", c: [300, 300, 400, 300], tipo: "porta" }], k = R.bordasGrossas(q, 20, Clip).filter(x => x.porta !== "d" || x.tampa);
  assert.ok(barra([200, 200], [380, 385], k)); assert.ok(!barra([350, 200], [350, 400], k));
  ps[2].tipo = "vao"; assert.ok(!barra([200, 200], [350, 200], R.bordasGrossas(ps, 20, Clip)));
});
test("sair do tijolo", () => {
  const b = R.bordasGrossas(sala(100, 100, 300, 300), 20, Clip);
  assert.equal(R.sairDoTijolo([200, 200], b), null);
  const p = R.sairDoTijolo([295, 200], b); assert.ok(p[0] < 290); const q = R.sairDoTijolo([305, 200], b); assert.ok(q[0] > 310);
});
test("pintar: une, recorta, faz paredes e não repete a do vizinho", () => {
  const q = (x0, y0, x1, y1, menos) => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], menos });
  assert.equal(R.unirFormas([q(0, 0, 100, 100), q(50, 0, 200, 50)], Clip)[0].length, 6);
  assert.equal(R.unirFormas([q(0, 0, 100, 100), q(40, 40, 60, 60, true)], Clip).length, 2);
  const a = R.paredesDoChao(R.unirFormas([q(0, 0, 100, 100)], Clip), 20, Clip); assert.equal(a.length, 4); assert.equal(Math.max(...a.flat()), 110);
  const b = R.paredesDoChao(R.unirFormas([q(120, 0, 220, 100)], Clip), 20, Clip); assert.equal(R.semRepetir(b, a, 15).length, 3);
});
test("cortar porta", () => {
  assert.deepEqual(R.cortar([0, 0, 200, 0], [33, 5], [33, 5], 50), { antes: null, meio: [0, 0, 58, 0], depois: [58, 0, 200, 0] }); // sem sobra na ponta
  assert.deepEqual(R.cortar([0, 0, 200, 0], [100, 5], [100, 5], 50), { antes: [0, 0, 75, 0], meio: [75, 0, 125, 0], depois: [125, 0, 200, 0] });
  assert.deepEqual(R.cortar([0, 0, 200, 0], [20, 5], [120, 5], 50).meio, [20, 0, 120, 0]);
});
test("balde e contorno", () => {
  const W = 60, H = 40, data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = x > 10 && x < 50 && y > 5 && y < 30 ? 200 : 20; data.set([v, v, v, 255], (y * W + x) * 4); }
  const c = R.simplificar(R.balde({ data, width: W, height: H }, 30, 15, 25, 1), 1); assert.equal(c.length, 4); assert.equal(Math.abs(R.area(c)), 39 * 24);
});
test("pontos, alinhar e diferença", () => {
  const n = R.pontosDe([{ id: "a", c: [0, 0, 100, 0] }, { id: "b", c: [101, 1, 100, 80] }]); assert.equal(n.length, 3); assert.deepEqual(n[1].pontas, [{ id: "a", lado: 1 }, { id: "b", lado: 0 }]);
  assert.deepEqual(R.alinhar([52, 97], [[50, 0], [200, 200]], 5), [50, 97]);
  assert.equal(R.diferenca({ a: { _id: "a", c: [1] } }, { a: { _id: "a", c: [1] } }), null);
  const d = R.diferenca({ a: { _id: "a", c: [1] }, b: { _id: "b" } }, { a: { _id: "a", c: [2] }, z: { _id: "z" } }); assert.equal(d.criou[0]._id, "z"); assert.equal(d.apagou[0]._id, "b"); assert.deepEqual(d.mudou.a, { antes: { c: [1] }, depois: { c: [2] } });
});
