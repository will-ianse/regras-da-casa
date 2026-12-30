import test from "node:test"; import assert from "node:assert/strict";
import { valeCriticoDaMagia as v, ataqueDaMagia as a } from "../../modulos/regras-casa-combate/scripts/cartas/regras.js";
test("só magia de ataque sem salvamento", () => {
  assert.equal(v({ tracos: ["attack", "fire"], salva: false }), true); assert.equal(v({ tracos: ["fire"], salva: true }), false); assert.equal(v({ tracos: ["attack"], salva: true }), false); assert.equal(v({ tracos: ["attack"], salva: false, grau: "criticalSuccess" }), false); assert.equal(v({ tracos: undefined }), false);
});
const atq = (id, grau, alvo, magia = "M") => ({ id, tipo: "spell-attack-roll", grau, magia, quem: "Q", alvo }), dano = (alvo) => ({ id: "d", tipo: "damage-roll", magia: "M", quem: "Q", alvo });
test("acha o ataque certo", () => {
  const l = [atq("1", "criticalSuccess", "A"), atq("2", "success", "B"), atq("3", "criticalSuccess", "A", "OUTRA")];
  assert.equal(a(l, dano("A")).id, "1"); assert.equal(a(l, dano("B")).id, "2"); assert.equal(a(l, dano(null)).id, "2"); assert.equal(a(l, dano("C")), null); assert.equal(a([], dano("A")), null);
  assert.equal(a([atq("9", "criticalSuccess", null)], dano("A")).id, "9");
});
