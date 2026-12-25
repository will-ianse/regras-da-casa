import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
// A função é pura; o arquivo importa o Foundry, então lemos só ela.
const fonte = fs.readFileSync(new URL("../../modulos/rotr-durabilidade/scripts/sistema.js", import.meta.url), "utf8");
const menosUmVolume = new Function(`return ${fonte.match(/menosUmVolume = (.+);/)[1]}`)();
test("mitril: Volume um passo a menos, 1 vira L", () => {
  assert.equal(menosUmVolume(4), 3); assert.equal(menosUmVolume(2), 1); assert.equal(menosUmVolume(1), 0.1);
  assert.equal(menosUmVolume(0.1), 0.1); assert.equal(menosUmVolume(0), 0);
});
