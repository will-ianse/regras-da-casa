import test from "node:test"; import assert from "node:assert/strict";
import { formulaDeRolar as f } from "../../modulos/rotr-durabilidade/scripts/formula.js";
const T = { slashing: "Cortante", fire: "Fire", piercing: "Piercing", electricity: "Electricity", bludgeoning: "Bludgeoning" };
test("fórmula de leitura do PF2e vira fórmula de rolar", () => {
  assert.equal(f("2d12 + 4 slashing", T), "{(2d12 + 4)[slashing]}"); assert.equal(f("2d12 + 4 cortante", T), "{(2d12 + 4)[slashing]}");
  assert.equal(f("1d4 bludgeoning", T), "{(1d4)[bludgeoning]}");
  assert.equal(f("(2d12 + 4) slashing + 1d6 fire", T), "{((2d12 + 4))[slashing],(1d6)[fire]}");
  assert.equal(f("(1d8 + 4) fire + 1 persistent fire", T), "{((1d8 + 4))[fire],(1)[persistent,fire]}");
  assert.equal(f("(2d6 + 4 + 2d6 precision) piercing + 1d6 electricity", T), "{((2d6 + 4 + 2d6))[piercing],(1d6)[electricity]}");
  assert.equal(f("{(2d6)[fire]}", T), "{(2d6)[fire]}"); assert.equal(f("", T), null); assert.equal(f("2d6 bananas", T), null);
});
