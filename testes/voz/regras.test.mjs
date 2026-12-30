import test from "node:test"; import assert from "node:assert/strict";
import { opcoes, assinatura, tipoDeFala } from "../../modulos/rotr-sistemas-casa/scripts/voz/regras.js";
const atores = [{ id: "e", nome: "Ethan", tipo: "character", dono: true, jogador: true }, { id: "a", nome: "Ameiko", tipo: "npc", dono: true, jogador: false }, { id: "g", nome: "Goblin", tipo: "npc", dono: true, jogador: false }, { id: "b", nome: "Baú", tipo: "loot", dono: true, jogador: false }, { id: "x", nome: "Alheio", tipo: "npc", dono: false, jogador: false }];
const tokens = [{ id: "t1", nome: "Goblin feio", ator: "g" }, { id: "t2", nome: "Goblin feio", ator: "g" }, { id: "t3", nome: "Ethan", ator: "e" }, { id: "t4", nome: "Baú", ator: "b" }];
test("Mestre: cena primeiro, personagens dos jogadores à parte, sem repetir nem baús", () => {
  const g = opcoes({ mestre: true, atores, tokens }); assert.deepEqual(g.map(x => [x.nome, x.l.map(y => y.v)]), [["Nesta cena", ["t:t1"]], ["Personagens dos jogadores", ["t:t3"]], ["Outros", ["a:a"]]]);
  assert.deepEqual(opcoes({ mestre: true, atores, tokens, busca: "améi" }).map(x => x.l[0].nome), ["Ameiko"]);
});
test("assinatura: o Mestre fala como ele mesmo, NPC leva ficha e token", () => {
  assert.deepEqual(assinatura(null, { cena: "s", usuario: "Mestre" }), { scene: "s", token: null, actor: null, alias: "Mestre" });
  assert.deepEqual(assinatura({ ator: "a", token: "t", cena: "s", nome: "Ameiko" }, { cena: "s", usuario: "Mestre" }), { scene: "s", token: "t", actor: "a", alias: "Ameiko" });
  assert.equal(assinatura({ ator: "a", token: null, nome: "Ameiko" }, { cena: "s", usuario: "M" }).scene, null);
});
test("o que é fala, gesto e o que fica com o Foundry", () => {
  for (const [t, r] of [["<p>oi</p>", "fala"], ["/ic oi", "fala"], ["<p>/em sorri</p>", "gesto"], ["/me sorri", "gesto"], ["/r 1d6", null], ["/w Daika oi", null], ["/ooc oi", null], ["/emboscada", null]]) assert.equal(tipoDeFala(t), r, t);
});
test("língua da fala: a escolhida enquanto a pessoa souber, senão Comum", async () => {
  const { linguaDaFala: f } = await import("../../modulos/rotr-sistemas-casa/scripts/voz/regras.js"), sabe = (...l) => (x) => l.includes(x);
  assert.equal(f({ escolhida: null, comum: "common", sabe: sabe("adlet", "common") }), "common"); assert.equal(f({ escolhida: "elven", comum: "common", sabe: sabe("elven", "common") }), "elven");
  assert.equal(f({ escolhida: "elven", comum: "common", sabe: sabe("common") }), "common"); assert.equal(f({ escolhida: null, comum: "common", sabe: sabe("goblin") }), null);
});
