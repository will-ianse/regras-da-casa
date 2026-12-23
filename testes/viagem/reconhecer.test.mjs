import test from "node:test"; import assert from "node:assert/strict"; import * as R from "../../modulos/rotr-sistemas-casa/scripts/viagem/reconhecer.js";
const W = 600, H = 400; const tela = () => new Uint8Array(W * H); const linha = (M, pts, g = 1, traco = 0) => { let s = 0; for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], L = Math.hypot(x1 - x0, y1 - y0); for (let t = 0; t <= L; t += 0.5) { s += 0.5; if (traco && s % (traco * 2) > traco) continue; const x = Math.round(x0 + (x1 - x0) * t / L), y = Math.round(y0 + (y1 - y0) * t / L); for (let j = -g; j <= g; j++) for (let i = -g; i <= g; i++) M[(y + j) * W + x + i] = 1; } } };
test("estrada com cruzamento, galho de letra e nome por cima", () => {
  const M = tela(); linha(M, [[20, 200], [300, 180], [560, 220]]); linha(M, [[300, 180], [320, 40]]); linha(M, [[150, 190], [150, 184]], 0); for (let y = 150; y < 250; y++) for (let x = 420; x < 440; x++) M[y * W + x] = 0; // nome cobre um pedaço
  const l = R.acharCaminhos(M, W, H).filter(x => x.tipo === "estrada"); assert.equal(l.length, 3); const pontas = l.flatMap(x => [x.pts[0], x.pts.at(-1)]); assert.ok(pontas.filter(p => Math.hypot(p[0] - 300, p[1] - 180) < 5).length >= 3); assert.ok(l.some(x => x.pts.some(p => p[0] > 545)));
});
test("tracinhos viram trilha; letras não", () => {
  const M = tela(); linha(M, [[40, 300], [200, 320], [500, 280]], 1, 6); for (let k = 0; k < 9; k++) linha(M, [[60 + k * 11, 60], [60 + k * 11, 72]], 1); const l = R.acharCaminhos(M, W, H); assert.equal(l.length, 1); assert.equal(l[0].tipo, "trilha"); const xs = l[0].pts.map(p => p[0]); assert.ok(Math.min(...xs) < 60 && Math.max(...xs) > 480);
});
test("cores: separa manchas, ignora linhas e guarda curto", () => {
  const q = 4, GW = 60, GH = 40, w = GW * q, h = GH * q, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let c = x < w / 2 ? [100, 150, 210] : [200, 210, 140]; if (Math.hypot(x - 180, y - 80) < 40) c = [70, 110, 50]; if (Math.abs(x - 150) < 2) c = [40, 40, 40]; data.set([...c, 255], (y * w + x) * 4); }
  const F = R.medir({ data, width: w, height: h }, GW, GH, q), { grupos } = R.agrupar(F, 5), g = (x, y) => grupos[y * GW + x], de = []; de[g(5, 5)] = 1; de[g(55, 3)] = 0; de[g(45, 20)] = 2; const T = R.limpar(grupos, GW, GH, de); assert.equal(T[20 * GW + 5], 1); assert.equal(T[20 * GW + 45], 2); assert.equal(T[3 * GW + 57], 0); assert.ok(T.every(v => v < 3)); assert.deepEqual(R.abrir(R.compactar(T), T.length), T); assert.ok(R.compactar(T).length < 700);
  const r = R.retrato(grupos, GW, GH, 5); assert.ok(r[g(5, 5)].grosso > 0.7 && r[g(5, 5)].pontos.length);
});
test("acha a bolinha da cidade", () => { const M = tela(); linha(M, [[20, 200], [560, 200]]); for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) <= 5) M[(200 + y) * W + 300 + x] = 1; const p = R.simboloPerto(M, W, H, 288, 209); assert.ok(Math.hypot(p[0] - 300, p[1] - 200) < 3); assert.equal(R.simboloPerto(M, W, H, 300, 50), null); });
test("rede pequena sem cidade sai; a que chega em cidade ou é grande fica", () => {
  const lugares = Array.from({ length: 12 }, (_, i) => ({ x: 100 + i * 700, y: 100 })), c = (pts, o = {}) => ({ auto: true, nome: "", pts, ...o }), L = 10000;
  const a = c([[100, 110], [300, 300]]), b = c([[300, 300], [500, 500]]), solta = c([[5000, 3000], [5200, 3100]]), grande = c([[1000, 4000], [4000, 4000]]), minha = c([[8000, 3000], [8100, 3000]], { auto: false });
  assert.deepEqual(R.semDestino([a, b, solta, grande, minha], lugares, L), [a, b, grande, minha]); assert.equal(R.semDestino([solta], lugares.slice(0, 3), L).length, 1);
});
test("pântano pinta oval na grade e respeita a água", () => {
  const T = new Uint8Array(400); for (let k = 0; k < 400; k++) if (k % 20 < 10) T[k] = 1; const g = R.pintarCaixas({ w: 20, h: 20, nomes: ["planicie", "agua"], d: R.compactar(T) }, { x: 100, y: 0, w: 200, h: 200 }, [{ x0: 160, y0: 60, x1: 240, y1: 140 }], "pantano"), U = R.abrir(g.d, 400);
  assert.deepEqual(g.nomes, ["planicie", "agua", "pantano"]); assert.equal(U[10 * 20 + 12], 2); assert.equal(U[10 * 20 + 8], 1); assert.equal(U[19 * 20 + 19], 0);
});
