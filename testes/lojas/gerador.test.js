import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDe, filtrar, sortear, sortearPorCategoria, estoqueEntre, ordenar } from "../../modulos/regras-casa-cidade/scripts/lojas/gerador.js";

const it = (name, type, sys = {}) => ({ name, type, system: { level: { value: sys.nv ?? 0 }, traits: { rarity: sys.rar ?? "common", value: sys.traits ?? [] }, price: { value: sys.preco === undefined ? { gp: 1 } : sys.preco }, category: sys.cat, group: sys.grupo } });
const indice = [
  it("Longsword", "weapon", { nv: 0 }),
  it("Alchemist's Fire", "weapon", { nv: 1, traits: ["bomb"], grupo: "bomb" }),
  it("Leather Armor", "armor"),
  it("Steel Shield", "shield"),
  it("Minor Healing Potion", "consumable", { nv: 1, cat: "potion" }),
  it("Scroll", "consumable", { nv: 1, cat: "scroll" }),
  it("Rope", "equipment"),
  it("Bag of Holding", "backpack", { nv: 4, traits: ["magical"] }),
  it("Arrows", "ammo"),
  it("Rare Thing", "equipment", { rar: "rare" }),
  it("Free Thing", "equipment", { preco: {} }),
  it("High Sword", "weapon", { nv: 9 })
];

test("categoriaDe classifica por tipo, categoria e traço", () => {
  assert.equal(categoriaDe(indice[0]), "armas");
  assert.equal(categoriaDe(indice[1]), "bombas");
  assert.equal(categoriaDe(indice[4]), "pocoes");
  assert.equal(categoriaDe(indice[5]), null);
  assert.equal(categoriaDe(indice[6]), "aventura");
  assert.equal(categoriaDe(indice[7]), "magicos");
  assert.equal(categoriaDe(indice[8]), "municao");
});

test("filtrar respeita categoria, nível, raridade e preço", () => {
  const r = filtrar(indice, { categorias: ["armas", "aventura", "magicos"], nivelMin: 0, nivelMax: 5 });
  assert.deepEqual(r.map(x => x.name).sort(), ["Bag of Holding", "Longsword", "Rope"]);
  const r2 = filtrar(indice, { categorias: ["aventura"], raridades: ["common", "rare"] });
  assert.ok(r2.some(x => x.name === "Rare Thing"));
  assert.ok(!r2.some(x => x.name === "Free Thing"));
});

test("sortear não repete e respeita n", () => {
  const r = sortear([1, 2, 3, 4, 5], 3, () => 0.5);
  assert.equal(r.length, 3);
  assert.equal(new Set(r).size, 3);
  assert.equal(sortear([1, 2], 5).length, 2);
});

test("sortearPorCategoria divide entre as categorias", () => {
  const base = filtrar(indice, { categorias: ["armas", "armaduras", "escudos", "aventura"], nivelMax: 20 });
  const r = sortearPorCategoria(base, 4, ["armas", "armaduras", "escudos", "aventura"], () => 0.3);
  assert.equal(r.length, 4);
  for (const c of ["armas", "armaduras", "escudos", "aventura"]) assert.ok(r.some(x => categoriaDe(x) === c), c);
});

test("estoqueEntre", () => {
  assert.equal(estoqueEntre("", 3), null);
  assert.equal(estoqueEntre(2, 2), 2);
  const v = estoqueEntre(1, 3, () => 0.99);
  assert.equal(v, 3);
});

test("ordenar por categoria e nível", () => {
  const r = ordenar([indice[6], indice[11], indice[0]]);
  assert.deepEqual(r.map(x => x.name), ["Longsword", "High Sword", "Rope"]);
});
