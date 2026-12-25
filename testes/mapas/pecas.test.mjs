import test from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs";
import * as P from "../../modulos/regras-casa-oficina/scripts/mapas/pecas-regras.js";
test("peças: arquivo existe e a luz é conhecida", () => { assert.equal(Object.keys(P.PECAS).length, 50); for (const p of Object.values(P.PECAS)) { assert.ok(existsSync(new URL(`../../modulos/${p.src.replace("modules/", "")}`, import.meta.url)), p.src); assert.ok(!p.luz || p.luz in P.LUZES, p.luz); } });
test("números: os antigos ganham os que sobram", () => { const r = P.numerar([{ id: "a", sort: 1 }, { id: "b", num: 1, sort: 5 }, { id: "c", sort: 9 }]); assert.deepEqual([r.get("a"), r.get("b"), r.get("c")], [2, 1, 3]); });
test("luz acompanha giro e espelho", () => { assert.deepEqual(P.pontoDaLuz({ x: 100, y: 100, w: 100, h: 100, giro: 90 }, [0, .5]), { x: 50, y: 100 }); assert.deepEqual(P.pontoDaLuz({ x: 0, y: 0, w: 100, h: 100, espelho: true }, [.5, 0]), { x: -50, y: 0 }); });
test("encaixar: quadros de 70,4 px viram 70 e o canto cai na grade", () => { const e = P.encaixarGrade({ w: 2816, h: 1408, lado: 70.4, px: 80.4, py: 10 }); assert.deepEqual([e.size, e.width, e.height], [70, 2800, 1400]); assert.equal(e.shiftX, 10); assert.equal(P.encaixarGrade({ w: 1000, h: 1000, lado: 25, px: 0, py: 0 }).size, 50); });
test("acha a grade desenhada num mapa com ruído e paredes", () => {
  const W = 900, H = 700, d = new Uint8ClampedArray(W * H * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; let v = 130 + r() * 30; const nx = (x - 11) % 37.4, ny = (y - 23) % 37.4; if (nx >= 0 && nx < 1 || ny >= 0 && ny < 1) v -= 30; if (x > 300 && x < 330 && y > 100 && y < 500) v = 20; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  const a = P.acharGrade({ data: d, width: W, height: H }); assert.ok(a, "achou"); assert.ok(Math.abs(a.lado - 37.4) < 0.1, `lado ${a.lado}`); const f = (v, o) => { const m = (((v - o) % 37.4) + 37.4) % 37.4; return Math.min(m, 37.4 - m); }; assert.ok(f(a.x, 11) < 2 && f(a.y, 23) < 2, `${a.x} ${a.y}`);
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 100 + r() * 80; assert.equal(P.acharGrade({ data: d, width: W, height: H }), null);
});
