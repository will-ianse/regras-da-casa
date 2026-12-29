import test from "node:test"; import assert from "node:assert/strict";
import { DUREZA_IGNORADA, durezaRestante, chaveRuna, textoCurto } from "../../modulos/rotr-durabilidade/scripts/tracos-regras.js";
test("adamante ignora 3/6/9 de Dureza e nunca passa de zero", () => { assert.deepEqual(DUREZA_IGNORADA, { baixo: 3, padrao: 6, alto: 9 }); assert.equal(durezaRestante(5, 9), 0); assert.equal(durezaRestante(14, 6), 8); });
test("runa como traço: chave e texto curto", () => {
  assert.equal(chaveRuna("greaterFlaming"), "rdur-runa-greater-flaming");
  assert.equal(textoCurto("<p>Deals @Damage[1d6[fire]] and @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard]{Off-Guard}; @Check[reflex|dc:25|basic].</p>"), "Deals 1d6 fire and Off-Guard; reflex DC 25.");
  assert.ok(textoCurto("palavra ".repeat(100)).length <= 421);
});
