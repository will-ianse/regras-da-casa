import test from "node:test"; import assert from "node:assert/strict";
import { lerNome, parear, nomeDoToken, nomesPossiveis, acharImagens, encaixe, sortear } from "../../modulos/regras-casa-oficina/scripts/tokens/regras.js";
const P = "Imagens/Monsters/";
const pares = parear(["goblin-warrior.png", "goblin-warrior-token.png", "goblin-warrior-2.png", "goblin-warrior-2-token.png", "goblin-wife-1.png", "goblin-wife-token%20(1).png", "aldern.png", "aldern-ghoul-cena.png", "guarda.png", "guarda-token.png"].map(f => P + f));
test("nome do arquivo", () => {
  assert.deepEqual(lerNome(P + "goblin-warrior-2-token.png"), { base: "goblin warrior", n: 2, token: true });
  assert.deepEqual(lerNome("a/Ghoul-ca%C3%A7ula.png"), { base: "ghoul cacula", n: 1, token: false });
  assert.deepEqual(lerNome("a/goblin-wife-token (3).png"), { base: "goblin wife", n: 3, token: true });
  assert.deepEqual(lerNome("a/wrathspawntoken.png"), { base: "wrathspawn", n: 1, token: true });
  assert.equal(nomeDoToken("a/goblin%20x-2.png"), "goblin x-2-token.webp");
});
test("pares", () => {
  assert.equal(pares.filter(p => p.base === "goblin warrior" && p.arte && p.token).length, 2);
  const w = pares.find(p => p.base === "goblin wife"); assert.ok(w.arte && w.token);
  const d = parear(["a/ibor.png", "a/ibor.webp"]); assert.equal(d.length, 2); assert.ok(d[1].repetida);
});
test("fichas", () => {
  assert.equal(acharImagens(pares, ["Goblin Warrior"]).pares.length, 2);
  assert.deepEqual(acharImagens(pares, ["Goblin Warrior 2"]).pares.map(p => p.n), [2]);
  assert.equal(acharImagens(pares, ["Guerreiro (Goblin Warrior)"]).certeza, "nome");
  assert.equal(acharImagens(pares, ["Aldern Foxglove"]).certeza, "talvez");
  assert.equal(acharImagens(pares, ["Vigia da Ponte"], [P + "guarda.png"]).certeza, "imagem");
  assert.equal(acharImagens(pares, ["Dragão"]), null);
  assert.deepEqual(nomesPossiveis("Carniçal diarista (elite) (Copy)").map(c => c.base), ["carnical diarista"]);
});
test("encaixe", () => {
  const e = encaixe(1000, 2000, null, false); assert.deepEqual([e.x, e.y, e.w, e.h], [0, 0, 1, 2]);
  const d = encaixe(2000, 1000, null, false); assert.deepEqual([d.x, d.y, d.w], [-0.5, 0, 2]);
  const v = encaixe(2000, 1000, null, true); assert.ok(v.w < 1 && Math.abs(v.y + v.h / 2 - 0.5) < 1e-9);
});
test("sorteio", () => {
  const l = [{ token: "a" }, { token: "b" }, { token: "c" }];
  assert.equal(sortear(l, ["a", "b"]).token, "c"); assert.notEqual(sortear(l, [], "a").token, "a"); assert.equal(sortear([], []), null);
});
import { nomeLivre, caber } from "../../modulos/regras-casa-oficina/scripts/tokens/regras.js";
test("nome livre para a imagem colada", () => {
  assert.equal(nomeLivre([], "Goblin Warrior"), "goblin-warrior.webp");
  assert.equal(nomeLivre(["x/goblin-warrior.webp", "x/goblin-warrior-token.webp", "x/goblin-warrior-2.png"], "Goblin Warrior"), "goblin-warrior-3.webp");
  assert.deepEqual(caber(2000, 1000), { w: 1000, h: 500 }); assert.deepEqual(caber(300, 200), { w: 300, h: 200 });
});
