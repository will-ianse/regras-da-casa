import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { montarLoja, PORTES, DE_COSTUME, nomeDeLoja } from "../../modulos/regras-casa-cidade/scripts/lojas/modelos-regras.js";
const M = JSON.parse(fs.readFileSync(new URL("../../modulos/regras-casa-cidade/dados/lojas-modelos.json", import.meta.url), "utf8")).modelos;
const rng = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const slugs = [...new Set(M.flatMap(m => m.itens).map(i => i.item?.slug).filter(Boolean))];
const indice = slugs.map((slug, k) => ({ type: "equipment", name: slug, system: { slug, level: { value: k % 12 }, price: { value: { gp: 1 } }, traits: { value: [], rarity: "common" } } }));
test("todo modelo monta em todo tamanho de lugar", () => {
  for (const m of M) for (const porte of Object.keys(PORTES)) {
    const { loja, caixa, faltam } = montarLoja(m, { porte, id: "x", indice, rng });
    assert.deepEqual(faltam, []); assert.ok(loja.itens.length > 3, `${m.id} ${porte}`); assert.ok(caixa.valor > 0);
    assert.equal(new Set(loja.itens.map(i => i.id)).size, loja.itens.length, m.id);
    const s = new Set(loja.secoes.map(x => x.id)); for (const i of loja.itens) assert.ok(s.has(i.secao)); assert.ok(loja.secoes.every(x => !("sorteia" in x) && !("achados" in x)));
  }
});
test("lugar pequeno não vende coisa grande; um pouco acima vira encomenda", () => {
  const m = { ...M[0], secoes: [{ id: "a", nome: "A", pronta: true }], itens: [0, 2, 4, 9].map(nv => ({ id: "i" + nv, secao: "a", nome: "x", tipo: "item", item: { slug: "dagger" }, estoque: 4, nv })) };
  const { loja } = montarLoja(m, { porte: "aldeia", indice, rng });
  assert.deepEqual(loja.itens.map(i => [i.id, i.secao, i.estoque]), [["i0", "a", 2], ["i2", "a", 2], ["i4", "encomenda", undefined]]); assert.equal(loja.itens[2].dias, 13);
});
test("nomes não repetem e as listas de costume existem", () => {
  const m = M[0]; assert.equal(nomeDeLoja(m, m.nomes.slice(1), rng), m.nomes[0]);
  for (const l of Object.values(DE_COSTUME)) for (const id of l) assert.ok(M.some(x => x.id === id), id);
});
import { modeloDoNome, lojaDoNome } from "../../modulos/regras-casa-cidade/scripts/lojas/modelos-regras.js";
test("acha o modelo e a loja pelo nome do lugar", () => {
  assert.deepEqual(["Cervejaria Dois Cavaleiros", "Açougue de Sandpoint", "O Goblin Curioso", "The Way North", "Curtume Rovanky", "Ferraria do Mastim", "Prefeitura"].map(modeloDoNome), ["cervejaria", "acougue", "livraria", "cartografo", "arqueiro", "ferreiro", null]);
  const l = [{ id: "a", nome: "Dragão Enferrujado" }, { id: "b", nome: "Boutique de Sandpoint" }]; assert.equal(lojaDoNome("O Dragão Enferrujado (estalagem)", l).id, "a"); assert.equal(lojaDoNome("Boutique de Sandpoint", l).id, "b"); assert.equal(lojaDoNome("Teatro", l), null);
});
