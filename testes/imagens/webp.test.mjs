import test from "node:test"; import assert from "node:assert/strict"; import * as W from "../../modulos/regras-casa-oficina/scripts/imagens/regras.js";
test("só as imagens do Mestre entram", () => {
  for (const p of ["worlds/teste/a.png", "tokens/Meu%20Token.JPG", "/fotos/x.jpeg?123"]) assert.ok(W.doMestre(p), p);
  for (const p of ["modules/x/a.png", "systems/pf2e/a.png", "icons/svg/a.png", "https://site.com/a.png", "data:image/png;base64,xx.png", "a.webp", "", null]) assert.ok(!W.doMestre(p), String(p));
});
test("acha e troca em campo, HTML, lista e com %20, sem mexer no resto", () => {
  const doc = { img: "tokens/Meu Token.png", outra: "tokens/Meu Token.pngx", txt: '<p>veja a.png <img src="tokens/Meu%20Token.png" alt="x"> e <b style="background:url(mapas/m.jpg)">oi</b></p>', l: [{ a: 1, src: "mapas/m.jpg?77" }, { a: 2 }], n: 5, z: null };
  const v = []; W.enderecos(doc, (x) => v.push(x)); assert.deepEqual(v, ["tokens/Meu Token.png", "tokens/Meu%20Token.png", "mapas/m.jpg", "mapas/m.jpg?77"]);
  const m = new Map([["tokens/Meu Token.png", "tokens/Meu Token.webp"], ["mapas/m.jpg", "mapas/m.webp"]]), d = W.mudancas(doc, m);
  assert.deepEqual(d, { img: "tokens/Meu Token.webp", txt: '<p>veja a.png <img src="tokens/Meu%20Token.webp" alt="x"> e <b style="background:url(mapas/m.webp)">oi</b></p>', l: [{ a: 1, src: "mapas/m.webp?77" }, { a: 2 }] }); assert.equal(W.mudancas({ a: "b.png" }, m), undefined);
  const volta = new Map([...m].map(([a, b]) => [b, a])); assert.deepEqual(W.mudancas({ img: d.img, txt: d.txt }, volta), { img: doc.img, txt: doc.txt });
});
test("acentos e parênteses no nome", () => { const m = new Map([["a/Dragão (2).png", "a/Dragão (2).webp"]]); assert.equal(W.trocarTexto("a/Dragão (2).png", m), "a/Dragão (2).webp"); assert.equal(W.trocarTexto("a/Drag%C3%A3o%20(2).png", m), "a/Drag%C3%A3o%20(2).webp"); });
test("nome novo não passa por cima de outro; PNG animado é reconhecido", () => {
  assert.equal(W.novoNome("arte.final.png", ["ARTE.FINAL.webp"]), "arte.final-2.webp"); assert.equal(W.novoNome("a.jpg"), "a.webp");
  const bloco = (t, n = 0) => [0, 0, 0, n, ...[...t].map(c => c.charCodeAt(0)), ...Array(n + 4).fill(0)], sig = [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10];
  assert.ok(W.pngAnimado(new Uint8Array([...sig, ...bloco("IHDR", 13), ...bloco("acTL", 8), ...bloco("IDAT")]))); assert.ok(!W.pngAnimado(new Uint8Array([...sig, ...bloco("IHDR", 13), ...bloco("IDAT")]))); assert.ok(W.compensa(100, 90) && !W.compensa(100, 97));
});
