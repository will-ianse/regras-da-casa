import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { magiasDe, dadosDivindade } from "../../modulos/reinos-esquecidos/scripts/regras.js";
const le = (f) => JSON.parse(fs.readFileSync(new URL(`../../modulos/reinos-esquecidos/dados/${f}.json`, import.meta.url))), { divindades } = le("divindades"), { deuses } = le("magias-nove");
test("sem a opção, três magias; com ela, uma por círculo e as três do PF2e continuam", () => {
  for (const id of Object.keys(deuses)) {
    const d = divindades.find(x => x.id === id); assert.ok(d, id); assert.deepEqual(magiasDe(d), d.magias); const m = magiasDe(d, deuses);
    assert.deepEqual(Object.keys(m).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9], id); assert.equal(new Set(Object.values(m)).size, 9, id); for (const [k, u] of Object.entries(d.magias)) assert.equal(m[k], u);
    assert.deepEqual(dadosDivindade(d, { nove: deuses }).system.spells, m); assert.equal(Object.keys(deuses[id]).some(k => d.magias[k]), false, `${id}: círculo repetido`);
  }
});
