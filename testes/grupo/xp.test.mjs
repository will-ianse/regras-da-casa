import test from "node:test"; import assert from "node:assert/strict";
import { barra, somar, subirNivel, desfazer } from "../../modulos/regras-casa-grupo/scripts/grupo/xp-regras.js";
test("XP do grupo: soma, avisa uma vez, guarda o que passa e desfaz", () => {
  let r = somar({ xp: 940 }, 80, "Combate"); assert.equal(r.d.xp, 1020); assert.equal(r.passou, true); assert.equal(somar(r.d, 10).passou, false);
  assert.equal(barra(r.d).pronto, true); const n = subirNivel(r.d); assert.equal(n.xp, 20); assert.equal(desfazer(n).xp, 1020); assert.equal(desfazer(desfazer(n)).xp, 940);
  assert.equal(subirNivel({ xp: 50 }).xp, 50);
});
test("tirar mais do que tem para no zero, e desfazer devolve o certo", () => { const { d } = somar({ xp: 30, hist: [] }, -100); assert.equal(d.xp, 0); assert.equal(desfazer(d).xp, 30); assert.deepEqual(desfazer({ xp: 5, hist: [] }), { xp: 5, hist: [] }); });
