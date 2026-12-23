import test from "node:test"; import assert from "node:assert/strict"; import * as P from "../../modulos/regras-casa-oficina/scripts/mapas/pesado-regras.js";
test("versão leve e pedaços cobrem tudo", () => {
  assert.deepEqual(P.tamanhoLeve(10000, 7134), { w: 4096, h: 2922, k: 0.4096 }); assert.equal(P.tamanhoLeve(4500, 3000).k, 1);
  const l = P.pedacos(10000, 7134); assert.equal(l.length, 20); for (const [x, y] of [[0, 0], [9999, 7133], [5000, 3567], [2000, 1783]]) assert.ok(l.some(p => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h)); assert.ok(l.every(p => p.x + p.w <= 10000 && p.y + p.h <= 7134));
});
test("corta em cima da grade, com sobra", () => {
  assert.deepEqual(P.cortes(1050, 2, 100), [0, 500, 1050]); const l = P.partes({ x: 300, y: 200, w: 1000, h: 800 }, 2, 2, 100, 100, 1);
  assert.deepEqual(l.map(p => p.nome), ["A1", "A2", "B1", "B2"]); assert.deepEqual(l[0].area, { x: 300, y: 200, w: 600, h: 500 }); assert.deepEqual(l[3].area, { x: 700, y: 500, w: 600, h: 500 }); assert.deepEqual(l[3].miolo, { x: 800, y: 600, w: 500, h: 400 });
});
test("parede aparada e movida", () => { const r = { x: 100, y: 100, w: 200, h: 200 }; assert.deepEqual(P.aparar([0, 200, 400, 200], r), [0, 100, 200, 100]); assert.equal(P.aparar([0, 0, 50, 400], r), null); assert.deepEqual(P.aparar([150, 150, 180, 150], r), [50, 50, 80, 50]); });
test("regiões", () => {
  assert.deepEqual(P.deslocar({ type: "polygon", points: [10, 20, 30, 40] }, -10, -20).points, [0, 0, 20, 20]); assert.equal(P.deslocar({ type: "grid", offsets: [] }, 1, 1), null);
  assert.deepEqual(P.caixa({ type: "circle", x: 50, y: 50, radius: 10 }), [40, 40, 20, 20]); assert.deepEqual(P.deslocar({ type: "emanation", base: { type: "point", x: 5, y: 5 }, radius: 3 }, 1, 2).base, { type: "point", x: 6, y: 7 });
});
