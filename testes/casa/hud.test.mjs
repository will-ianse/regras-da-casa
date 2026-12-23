import test from "node:test"; import assert from "node:assert/strict";
import { iconeDaAcao, TEMAS, VARIAVEIS, variaveisDoTema, faixaDeVida, PADROES } from "../../modulos/regras-casa-combate/scripts/casa/hud-regras.js";
test("ícone pelo custo; arte própria fica", () => {
  assert.match(iconeDaAcao(PADROES[0], "action", 2), /TwoActions/); assert.match(iconeDaAcao(PADROES[1], "passive", null), /Passive/); assert.match(iconeDaAcao(PADROES[0], "reaction"), /Reaction/);
  assert.equal(iconeDaAcao("minha/arte.webp", "action", 1), null); assert.equal(iconeDaAcao("systems/pf2e/icons/actions/OneAction.webp", "action", 1), null);
  assert.match(iconeDaAcao("systems/pf2e/icons/actions/OneAction.webp", "action", 3), /Three/); assert.equal(iconeDaAcao(PADROES[0], "action", null), null);
});
test("temas completos e faixas de vida", () => {
  for (const [k, t] of Object.entries(TEMAS)) if (t.cores) { assert.equal(t.cores.length, VARIAVEIS.length, k); assert.ok(t.cores.every(c => /^#[0-9a-f]{6}$/.test(c))); }
  assert.deepEqual(variaveisDoTema("padrao"), {}); assert.deepEqual([[10, 10], [9, 10], [5, 10], [2, 10], [0, 10]].map(x => faixaDeVida(...x)), ["cheia", "ferida", "baixa", "critica", "zero"]);
});
