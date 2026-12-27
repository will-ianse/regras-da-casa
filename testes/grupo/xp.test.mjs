import test from "node:test"; import assert from "node:assert/strict";
import { barra, somar, subirNivel, desfazer } from "../../modulos/regras-casa-grupo/scripts/grupo/xp-regras.js";
test("XP do grupo: soma, avisa uma vez, guarda o que passa e desfaz", () => {
  let r = somar({ xp: 940 }, 80, "Combate"); assert.equal(r.d.xp, 1020); assert.equal(r.passou, true); assert.equal(somar(r.d, 10).passou, false);
  assert.equal(barra(r.d).pronto, true); const n = subirNivel(r.d); assert.equal(n.xp, 20); assert.equal(desfazer(n).xp, 1020); assert.equal(desfazer(desfazer(n)).xp, 940);
  assert.equal(subirNivel({ xp: 50 }).xp, 50);
});
test("tirar mais do que tem para no zero, e desfazer devolve o certo", () => { const { d } = somar({ xp: 30, hist: [] }, -100); assert.equal(d.xp, 0); assert.equal(desfazer(d).xp, 30); assert.deepEqual(desfazer({ xp: 5, hist: [] }), { xp: 5, hist: [] }); });

test("subir todos: cada ficha sobe um, e voltar devolve só quem ainda está lá", async () => {
  const { quemSobe, quemVolta, tirarSubida } = await import("../../modulos/regras-casa-grupo/scripts/grupo/xp-regras.js");
  const f = quemSobe([{ id: "a", nome: "A", nivel: 2, pv: 28 }, { id: "b", nome: "B", nivel: 20, pv: 9 }, { id: "c", nome: "C", nivel: 1, pv: 5 }]); assert.deepEqual(f.map(x => [x.id, x.de, x.para]), [["a", 2, 3], ["c", 1, 2]]);
  f[0].pvDepois = 40; let d = subirNivel({ xp: 1100, hist: [] }, 77, f); assert.equal(d.xp, 100); d = somar(d, 30, "depois", 80).d;
  const r = tirarSubida(d, 77); assert.equal(r.d.xp, 1130); assert.equal(r.d.hist.length, 1); assert.equal(tirarSubida(r.d, 77), null);
  assert.deepEqual(quemVolta(r.fichas, [{ id: "a", nivel: 3, pv: 40 }, { id: "c", nivel: 5, pv: 5 }]), [{ id: "a", nome: "A", nivel: 2, pv: 28 }]);
});
