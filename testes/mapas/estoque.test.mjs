import test from "node:test"; import assert from "node:assert/strict";
import * as E from "../../modulos/regras-casa-oficina/scripts/mapas/estoque-regras.js";
// chão de pedra (duas cores com ruído) e um baú marrom de 40 a 80
function cena(W = 120, H = 120) {
  const data = new Uint8ClampedArray(W * H * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647 * 12 - 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const bau = x >= 40 && x < 80 && y >= 40 && y < 80, linha = x % 30 < 2 || y % 30 < 2, c = bau ? [130, 70, 25] : linha ? [70, 72, 78] : [128, 128, 132], k = (y * W + x) * 4; for (let i = 0; i < 3; i++) data[k + i] = c[i] + r(); data[k + 3] = 255; }
  return { data, width: W, height: H };
}
const cheia = (W, H) => new Uint8Array(W * H).fill(1), soma = (m) => m.reduce((a, b) => a + b, 0);
test("tira o chão sozinho, com rejunte, e deixa o baú", () => {
  const i = cena(), m = E.tirarChao(i, cheia(120, 120), 20); assert.ok(m[60 * 120 + 60]); assert.ok(!m[10 * 120 + 10]); assert.ok(!m[30 * 120 + 100]);
  assert.ok(Math.abs(soma(m) - 1600) < 60, String(soma(m)));
});
test("apagar por cor só leva a mancha ligada ao clique", () => {
  const i = cena(), m = E.apagarCor(i, cheia(120, 120), 60, 60, 20); assert.ok(!m[60 * 120 + 60]); assert.ok(m[10 * 120 + 10]); assert.ok(Math.abs(soma(m) - (14400 - 1600)) < 20);
  const f = cheia(120, 120); assert.equal(E.apagarCor(i, f, -5, 3, 20), f);
});
test("ilhas pequenas saem, a maior fica", () => {
  const m = new Uint8Array(100); m[0] = 1; for (const k of [44, 45, 54, 55]) m[k] = 1; assert.equal(soma(E.limparIlhas(m, 10, 10, 3)), 4); assert.equal(soma(E.limparIlhas(m, 10, 10, 50)), 4);
});
test("borda some para dentro e a caixa acompanha", () => {
  const W = 40, m = new Uint8Array(W * W); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) m[y * W + x] = 1;
  const a = E.transparencia(m, W, W, 0, 0); assert.equal(a[10 * W + 10], 255); assert.equal(a[9 * W + 10], 0);
  assert.deepEqual(E.caixaCheia(E.transparencia(m, W, W, 2, 0), W, W), { x: 12, y: 12, w: 16, h: 16 });
  const s = E.transparencia(m, W, W, 0, 5); assert.ok(s[20 * W + 11] < s[20 * W + 13] && s[20 * W + 20] === 255);
  assert.equal(E.transparencia(cheia(5, 5), 5, 5, 0, 0)[0], 255); assert.equal(E.caixaCheia(new Uint8Array(25), 5, 5), null);
});
test("pincel apaga e devolve", () => { const m = cheia(30, 30); E.pincelar(m, 30, 30, [5, 15], [25, 15], 3, 0); assert.ok(!m[15 * 30 + 15] && m[0]); E.pincelar(m, 30, 30, [5, 15], [25, 15], 3, 1); assert.equal(soma(m), 900); });
test("lista: junta arquivos soltos, esconde os tirados, busca sem acento", () => {
  const l = E.juntar({ "a.webp": { nome: "Baú de ferro", cat: "Baús e tesouro" }, "b.webp": { nome: "Velho", cat: "Outros", fora: true } }, ["a.webp", "b.webp", "mesa_redonda.png", "estoque.json"]);
  assert.deepEqual(l.map(x => x.nome), ["Baú de ferro", "Mesa redonda"]); assert.equal(E.filtrar(l, "bau FERRO").length, 1); assert.equal(E.filtrar(l, "", "Outros").length, 1);
});
test("tamanho pela grade", () => { assert.deepEqual(E.tamanhoNaGrade({ qw: 2, qh: 1 }, 100, 1, 1), { w: 200, h: 100 }); assert.deepEqual(E.tamanhoNaGrade({}, 100, 400, 200), { w: 100, h: 50 }); });
test("fiapos presos ao objeto são cortados, a borda dele não", () => {
  const W = 60, m = new Uint8Array(W * W); for (let y = 20; y < 40; y++) for (let x = 20; x < 40; x++) m[y * W + x] = 1; for (let x = 0; x < W; x++) { m[30 * W + x] = 1; m[31 * W + x] = 1; }
  const n = E.cortarFiapos(m, W, W, 2); assert.ok(!n[30 * W + 5] && !n[30 * W + 50]); assert.ok(n[30 * W + 20] && n[25 * W + 39]); assert.ok(soma(n) > 385 && soma(n) < 415, String(soma(n)));
});
