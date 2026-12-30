import test from "node:test"; import assert from "node:assert/strict";
import { daClasse, doLivro, vagasPorNivel, vagasDoLivro, distribuir, nivelDe, niveisPossiveis, mudarNivel, anotarTrocas } from "../../modulos/regras-casa-combate/scripts/ficha/magias-regras.js";
const bardo = (n) => vagasPorNivel(Array.from({ length: n }, (_, i) => daClasse("bard", i + 1))), M = (id, r) => ({ id, r, nome: id.toUpperCase(), slug: id });
const nivel3 = [M("a", 1), M("b", 1), M("c", 1), M("d", 2), M("e", 2)];
test("vagas do bardo", () => { const v = bardo(4).filter(v => v.r); assert.deepEqual(v.map(x => [x.nivel, x.r]), [[1, 1], [1, 1], [2, 1], [3, 2], [3, 2], [4, 2]]); assert.deepEqual(niveisPossiveis(bardo(4), 1), [1, 2]); });
test("distribuir respeita o marcado e o resto senta na ordem", () => {
  const d = distribuir(bardo(3), nivel3, { a: 2 }); assert.deepEqual(nivelDe(d), { a: 2, b: 1, c: 1, d: 3, e: 3 }); assert.deepEqual(distribuir(bardo(3), [...nivel3, M("z", 2)]).sobra, ["z"]);
  assert.equal(nivelDe(distribuir(bardo(3), nivel3, { a: 9 })).a, 1); // nível que não existe mais
  assert.deepEqual(mudarNivel(distribuir(bardo(3), nivel3), "a", 1, 2), { a: 2, b: 1, c: 1, d: 3, e: 3 });
});
const base = { quando: {}, saidas: {}, trocas: {} };
test("troca: sai uma antiga, entra outra do mesmo ranque", () => {
  const l = nivel3.filter(m => m.id !== "a"); let e = anotarTrocas(base, { vagas: bardo(3), lista: l, sairam: [M("a", 1)], nivel: 3 }); assert.equal(e.saidas.a.quando, 1); assert.deepEqual(e.trocas, {});
  e = anotarTrocas(e, { vagas: bardo(3), lista: [...l, M("n", 1)], entraram: ["n"], nivel: 3 }); assert.deepEqual(e.saidas, {}); assert.deepEqual(e.trocas.n, { nivel: 3, r: 1, saiu: "A", slug: "a", entrou: "N" }); assert.equal(e.quando.n, 1);
});
test("pôr a nova antes de apagar a antiga dá no mesmo", () => {
  let e = anotarTrocas(base, { vagas: bardo(3), lista: [...nivel3, M("n", 1)], entraram: ["n"], nivel: 3 }); assert.deepEqual(e.trocas, {});
  e = anotarTrocas(e, { vagas: bardo(3), lista: [...nivel3.filter(m => m.id !== "b"), M("n", 1)], sairam: [M("b", 1)], nivel: 3 }); assert.equal(e.trocas.n.saiu, "B");
});
test("corrigir a escolha do próprio nível, ou pôr a mesma de volta, não é troca", () => {
  const l = nivel3.filter(m => m.id !== "d"); let e = anotarTrocas(base, { vagas: bardo(3), lista: l, sairam: [M("d", 2)], nivel: 3 }); assert.deepEqual(e.saidas, {});
  e = anotarTrocas(base, { vagas: bardo(3), lista: nivel3.slice(1), sairam: [M("a", 1)], nivel: 3 }); e = anotarTrocas(e, { vagas: bardo(3), lista: [...nivel3.slice(1), { ...M("a2", 1), slug: "a" }], entraram: ["a2"], nivel: 3 }); assert.deepEqual([e.saidas, e.trocas], [{}, {}]); assert.equal(e.quando.a2, 1);
  assert.deepEqual(anotarTrocas(base, { vagas: bardo(1), lista: [M("a", 1)], sairam: [M("b", 1)], nivel: 1 }).saidas, {});
});
test("magia nova do nível entra na vaga do nível, e subir de nível não mexe nas antigas", () => { const e = anotarTrocas(base, { vagas: bardo(4), lista: [...nivel3, M("n", 2)], entraram: ["n"], nivel: 4 }); assert.equal(e.quando.n, 4); assert.equal(e.quando.d, 3); });
test("mudar de ideia sobre a troca do nível volta a pedir a mesma vaga", () => {
  const t = { quando: { n: 1 }, saidas: {}, trocas: { n: { nivel: 3, r: 1, saiu: "A", slug: "a", entrou: "N" } } }, l = nivel3.slice(1); const e = anotarTrocas(t, { vagas: bardo(3), lista: l, sairam: [M("n", 1)], nivel: 3 }); assert.equal(e.saidas.n.nome, "A"); assert.deepEqual(e.trocas, {});
});
test("livro do mago", () => {
  const v = vagasDoLivro([1, 2, 3].map(n => doLivro("magus", n))); assert.deepEqual([1, 2, 3].map(n => v.filter(x => x.nivel === n && x.r === null).length), [5, 2, 2]); const l = [...Array(7)].map((_, i) => M(`x${i}`, 1)).concat(M("y", 2), M("w", 2), M("k", 1)), d = distribuir(v, l); assert.equal(d.sobra.length, 1); assert.equal(nivelDe(distribuir(v, l, { y: 3 })).y, 3);
});
