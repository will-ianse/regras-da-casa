import test from "node:test"; import assert from "node:assert/strict"; import { detectar } from "../../modulos/regras-casa-oficina/scripts/mapas/detectar.js";
const W = 400, H = 300, data = new Uint8ClampedArray(W * H * 4); let s = 3; const ale = () => (s = s * 16807 % 2147483647) / 2147483647;
const pinta = (x0, y0, x1, y1, c, r = 25) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const n = (ale() - 0.5) * r; data.set([c[0] + n, c[1] + n, c[2] + n, 255], (y * W + x) * 4); } };
pinta(0, 0, W, H, [90, 140, 70]); pinta(60, 50, 340, 250, [150, 45, 40]); pinta(72, 62, 194, 238, [170, 150, 120]); pinta(206, 62, 328, 238, [170, 150, 120]); pinta(100, 100, 140, 140, [150, 45, 40]);
test("acha as duas salas e ignora a mancha", () => {
  const c = detectar({ data, width: W, height: H }, 12, [[200, 150]], [], 14); assert.equal(c.length, 7 + 0, JSON.stringify(c.map(q => q.map(Math.round))));
  const xs = c.flatMap(q => [q[0], q[2]]); assert.ok(Math.abs(Math.min(...xs) - 66) < 4 && Math.abs(Math.max(...xs) - 334) < 4);
});
