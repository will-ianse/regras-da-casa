import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { montarFrases, dizer } from "../../modulos/regras-casa-traducao/scripts/traducao/regras.js";
test("frases de outros módulos: exatas, com lacunas, e o que não conhece fica", () => {
  const f = montarFrases(JSON.parse(fs.readFileSync(new URL("../../modulos/regras-casa-traducao/idioma/pf2e-commanderer.json", import.meta.url), "utf8")));
  assert.equal(dizer(f, "Level 5 Commander"), "Comandante de nível 5"); assert.equal(dizer(f, "2 of 3 answered"), "2 de 3 responderam"); assert.equal(dizer(f, "Issue Ataque de Pinça"), "Ordenar Ataque de Pinça");
  assert.equal(dizer(f, "Ulka (Level 5) — Commander"), "Ulka (Level 5) — Comandante"); assert.equal(dizer(f, "Ulka (Level 5)"), null); assert.equal(dizer(f, "Level 3"), "Nível 3"); assert.equal(dizer(f, "Nada disto"), null); assert.equal(dizer(f, "Defensive Retreat is not prepared."), "Defensive Retreat não está preparada.");
});
