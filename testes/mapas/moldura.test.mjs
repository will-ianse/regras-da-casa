import test from "node:test"; import assert from "node:assert/strict"; import { pegaDe, puxar, prender } from "../../modulos/regras-casa-oficina/scripts/mapas/moldura.js";
const A = { x: 0, y: 0, w: 1000, h: 800 }, q = { x: 100, y: 100, w: 200, h: 100 };
test("acha canto, lado, meio e fora", () => { assert.deepEqual([[100, 100], [300, 200], [300, 130], [220, 200], [200, 150], [500, 500]].map(p => pegaDe(q, p, 8)), ["no", "se", "l", "s", "meio", null]); });
test("puxa cantos e lados, vira e não sai do mapa", () => {
  assert.deepEqual(puxar(q, "se", [300, 200], [350, 260], A), { x: 100, y: 100, w: 250, h: 160 }); assert.deepEqual(puxar(q, "so", [100, 200], [50, 250], A), { x: 50, y: 100, w: 250, h: 150 }); assert.deepEqual(puxar(q, "ne", [300, 100], [320, 50], A), { x: 100, y: 50, w: 220, h: 150 });
  assert.deepEqual(puxar(q, "l", [300, 150], [40, 400], A), { x: 40, y: 100, w: 60, h: 100 }); assert.deepEqual(puxar(q, "s", [200, 200], [900, 2000], A), { x: 100, y: 100, w: 200, h: 700 }); assert.deepEqual(puxar(q, "meio", [150, 150], [-900, 5000], A), { x: 0, y: 700, w: 200, h: 100 });
  assert.deepEqual(prender({ x: -50, y: 700, w: 100, h: 500 }, A), { x: 0, y: 700, w: 50, h: 100 });
});
