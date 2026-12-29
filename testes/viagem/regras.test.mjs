import test from "node:test"; import assert from "node:assert/strict"; import * as R from "../../modulos/regras-casa-grupo/scripts/viagem/regras.js";
const area = { x: 0, y: 0, w: 1200, h: 800 }, perto = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m ?? ""} ${a} ≠ ${b}`);
const km = (r) => r.segs.reduce((s, x) => s + x.px, 0);
test("campo aberto vai em linha reta", () => { const r = R.calcularRota(R.preparar({ area }), [[100, 100], [1000, 600]]); perto(km(r), Math.hypot(900, 500), 3); assert.equal(R.resumo(r, 0.1, 2.5).trechos.length, 1); });
test("estrada vale mais que a floresta", () => {
  const m = R.preparar({ area, base: "floresta", caminhos: [{ tipo: "estrada", nome: "Estrada do Rei", pts: [[100, 400], [100, 200], [1000, 200], [1000, 400]] }] });
  const r = R.calcularRota(m, [[100, 400], [1000, 400]]), s = R.resumo(r, 0.1, 3); assert.deepEqual(s.trechos.map(t => t.nome), ["Estrada do Rei"]); perto(s.milhas, 130, 1.5); perto(s.horas, 130 / 3, 0.6);
  const reto = R.calcularRota(R.preparar({ area, base: "floresta" }), [[100, 400], [1000, 400]]); perto(R.resumo(reto, 0.1, 3).horas, 60, 0.5);
});
test("água barra a pé, contorna; de barco só pela água", () => {
  const lago = [{ terreno: "agua", pts: [[500, 0], [700, 0], [700, 600], [500, 600]] }], m = R.preparar({ area, regioes: lago });
  const r = R.calcularRota(m, [[300, 300], [900, 300]]); assert.ok(km(r) > 850 && km(r) < 980, km(r)); for (const p of r.pts) assert.notEqual(m.terrenoEm(...p), "agua");
  const b = R.calcularRota(m, [[490, 50], [710, 550]], { via: "agua" }); assert.ok(b && km(b) < 600);
  assert.equal(R.calcularRota(R.preparar({ area, regioes: [{ terreno: "agua", pts: [[500, -1], [700, -1], [700, 801], [500, 801]] }] }), [[300, 300], [900, 300]]), null);
});
test("ponte: a estrada atravessa a água", () => {
  const m = R.preparar({ area, regioes: [{ terreno: "agua", pts: [[500, -1], [700, -1], [700, 801], [500, 801]] }], caminhos: [{ tipo: "estrada", nome: "Ponte", pts: [[450, 400], [750, 400]] }] });
  const r = R.calcularRota(m, [[300, 300], [900, 300]]); assert.ok(r); assert.ok(R.resumo(r, 1, 3).trechos.some(t => t.nome === "Ponte")); assert.ok(km(r) < 700);
});
test("encruzilhada troca de estrada; trilha melhora um degrau", () => {
  const m = R.preparar({ area, base: "montanha", caminhos: [{ tipo: "estrada", nome: "A", pts: [[100, 400], [1100, 400]] }, { tipo: "trilha", nome: "B", pts: [[600, 100], [600, 700]] }] });
  const s = R.resumo(R.calcularRota(m, [[100, 400], [600, 100]]), 1, 1); assert.deepEqual(s.trechos.map(t => t.nome), ["A", "B"]); perto(s.trechos[1].fator, 0.5, 1e-9); perto(s.milhas, 800, 8);
});
test("dias de viagem e acampamentos", () => {
  const r = R.calcularRota(R.preparar({ area }), [[0, 400], [1000, 400]]); const a = R.acampamentos(r, 0.1, 2.5, 8); assert.equal(a.length, 4); perto(a[0].p[0], 200, 2); assert.equal(R.acampamentos(r, 0.1, 2.5, 24).length, 0);
});
test("passa pelos pontos do meio", () => { const r = R.calcularRota(R.preparar({ area }), [[100, 100], [600, 700], [1100, 100]]); assert.ok(r.pts.some(p => p[0] === 600 && p[1] === 700)); });
test("segue uma linha curva do desenho", () => {
  const W = 300, H = 200, data = new Uint8ClampedArray(W * H * 4); let s = 7; const ale = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = Math.abs(y - (100 + 60 * Math.sin(x / 40))) < 2 ? [120, 60, 30] : [210, 200, 160], n = (ale() - .5) * 20; data.set([c[0] + n, c[1] + n, c[2] + n, 255], (y * W + x) * 4); }
  const l = R.seguirLinha({ data, width: W, height: H }, [12, 118], [280, 100 + 60 * Math.sin(7)]); let pior = 0; for (const [x, y] of l) pior = Math.max(pior, Math.abs(y - (100 + 60 * Math.sin(x / 40)))); assert.ok(pior < 6, pior); assert.ok(l.length > 8);
});
test("seguir a linha é rápido em pedaço grande", () => {
  const W = 800, H = 800, data = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; data.set(Math.abs(y - 400 - 250 * Math.sin(x / 90)) < 2 ? [138, 59, 34, 255] : [216, 207, 160, 255], i * 4); }
  const t = Date.now(); R.seguirLinha({ data, width: W, height: H }, [5, 414], [790, 400 + 250 * Math.sin(790 / 90)]); assert.ok(Date.now() - t < 2500, `${Date.now() - t} ms`);
});
test("começa na bolinha da cidade, com nome escrito do lado", () => {
  const W = 500, H = 300, data = new Uint8ClampedArray(W * H * 4), y0 = (x) => 150 + 70 * Math.sin(x / 60);
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, cid = Math.hypot(x - 30, y - y0(30)) < 5 || Math.hypot(x - 460, y - y0(460)) < 5, txt = (Math.abs(x - 55) < 20 || Math.abs(x - 470) < 20) && Math.abs(y - (x < 200 ? y0(30) : y0(460)) + 14) < 4 && x % 4 < 2; data.set(cid || txt ? [17, 17, 17, 255] : Math.abs(y - y0(x)) < 1.6 ? [138, 59, 34, 255] : [216, 207, 160, 255], i * 4); }
  const l = R.seguirLinha({ data, width: W, height: H }, [30, y0(30)], [460, y0(460)]); let pior = 0; for (const [x, y] of l) pior = Math.max(pior, Math.abs(y - y0(x))); assert.ok(pior < 7 && l.length > 8, `${pior} ${l.length}`);
});
test("sem linha nenhuma vai reto", () => { const data = new Uint8ClampedArray(200 * 200 * 4).fill(200); assert.equal(R.seguirLinha({ data, width: 200, height: 200 }, [10, 10], [190, 190]).length, 2); });
test("quanto da rota já ficou para trás", async () => { const { caminhado } = await import("../../modulos/regras-casa-grupo/scripts/viagem/regras.js"); const r = { segs: [{ px: 100, fator: 1 }, { px: 100, fator: 0.5 }] }; assert.equal(caminhado(r, 0.1, 5, 2), 10); assert.equal(caminhado(r, 0.1, 5, 4), 15); assert.equal(caminhado(r, 0.1, 5, 99), 20); assert.equal(caminhado(r, 0.1, 5, 0), 0); });
