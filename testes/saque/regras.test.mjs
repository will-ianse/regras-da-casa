import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../../modulos/regras-casa-grupo/scripts/saque/regras.js";
const b = (o) => ({ tracos: [], nivel: 1, tamanho: "med", ...o });
test("tipo do corpo", () => { assert.equal(R.tipoDe(b({ tracos: ["humanoid", "undead"] })), "morto"); assert.equal(R.tipoDe(b({ tracos: ["goblin", "humanoid"] })), "gente"); assert.equal(R.tipoDe(b({ tracos: ["animal"] }), "inseto"), "bicho"); assert.equal(R.tipoDe(b({ tracos: ["animal"] }), "fera"), "fera"); });
test("moedas: a soma de 1000 XP em gente dá a fatia pedida do nível", () => {
  assert.equal(R.moedasDe("gente", 3, 3, 100, 0.5) * 25, R.MOEDAS_NIVEL[3] * 100); assert.equal(R.moedasDe("fera", 3, 3), 0); assert.equal(R.moedasDe("gente", -1, 6), 0);
  assert.deepEqual(R.trocar(1234), { gp: 12, sp: 3, cp: 4 });
});
test("dividir não perde nem cria cobre", () => { const p = R.dividir({ gp: 10, cp: 1 }, 3); assert.equal(p.reduce((s, m) => s + R.emCobre(m), 0), 1001); assert.deepEqual(R.dividir({ gp: 1 }, 0), []); });
test("lista do Mestre e bugigangas sem repetir", () => {
  const l = R.lerLista("Coisa geral | x | 2\n# gente\nAnel | bonito | 1,5\nPente"); assert.equal(l.todos[0][3], 2); assert.equal(l.gente[0][3], 1.5); assert.equal(l.gente.length, 2);
  const ja = new Set(); for (let i = 0; i < 60; i++) R.bugigangasDe("gente", 2, "mar", l, () => 0.1, ja, 100); assert.equal(ja.size, 12 + 2 + 1 + 3);
});
test("couro: rendimento e material", () => {
  assert.deepEqual(R.couroDe("grg", 2), { pele: 5, retalho: 0 }); assert.deepEqual(R.couroDe("lg", 3), { pele: 1, retalho: 5 }); assert.deepEqual(R.couroDe("sm", 1), { pele: 0, retalho: 1 }); assert.deepEqual(R.couroDe("med", 0), { pele: 0, retalho: 0 });
  assert.equal(R.materialDaPele(b({ nivel: 8, tracos: ["dragon"] })), "couro-dragao-padrao"); assert.equal(R.materialDaPele(b({ nivel: 6 })), "couro-monstro"); assert.equal(R.materialDaPele(b({ nivel: 3 })), null);
  assert.equal(R.temPele(b({ tamanho: "tiny" }), "fera"), false); assert.equal(R.temPele(b({}), "inseto"), false);
});
test("quantidade: chance zero não dá bugiganga; couro acompanha", () => { assert.equal(R.bugigangasDe("gente", 1, "", {}, Math.random, new Set(), 0).length, 0); assert.deepEqual(R.couroDe("grg", 2, 0.5), { pele: 2, retalho: 5 }); assert.deepEqual(R.couroDe("sm", 2, 0.5), { pele: 0, retalho: 1 }); assert.ok(R.QUANTO.pouco.moedas < R.QUANTO.muito.moedas); });

test("glândulas: molde pela criatura e pelo nível, sem passar dele", () => {
  assert.equal(R.moldeDe("poison", 7, "Black Scorpion"), "Giant Scorpion Venom"); assert.equal(R.moldeDe("poison", 1, "Giant Scorpion"), "Giant Centipede Venom");
  assert.equal(R.moldeDe("acid", 11, "Black Dragon"), "Acid Flask (Greater)"); assert.equal(R.moldeDe("fire", -1), "Alchemist's Fire (Lesser)"); assert.equal(R.moldeDe("force", 5), null);
  assert.equal(R.dosesDe("med", 0), 0); assert.equal(R.dosesDe("med", 1), 1); assert.equal(R.dosesDe("lg", 2), 2); assert.equal(R.dosesDe("huge", 3), 4);
});
test("corpo notável sempre dá uma bugiganga; dragão tem moedas", () => { assert.equal(R.bugigangasDe("dragao", 11, "", {}, Math.random, new Set(), 0, true).length, 1); });
