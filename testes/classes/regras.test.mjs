import test from "node:test"; import assert from "node:assert/strict";
import { aEstender, feriuComGolpe, cabeNoGolpe, recarrega, desfecho, tiposDaCascata } from "../../modulos/regras-casa-combate/scripts/classes/regras.js";
const E = (x = {}) => ({ slug: "spell-effect-courageous-anthem", origem: "Actor.b", valor: 1, unidade: "rounds", vencido: false, jaFoi: false, ...x });
test("Martial Performance: só o canto do bardo, uma vez por conjuração", () => {
  assert.equal(aEstender([E(), E({ jaFoi: true }), E({ origem: "Actor.x" }), E({ slug: "spell-effect-bless" }), E({ vencido: true })], "Actor.b").length, 1);
  assert.equal(aEstender([E({ origem: null })], "Actor.b").length, 0); assert.equal(aEstender([E({ origem: null })], "Actor.b", { semDono: true }).length, 1); assert.equal(aEstender([E({ slug: "spell-effect-rallying-anthem" })], "Actor.b").length, 1);
});
test("golpe que fere", () => {
  const f = (o = ["action:strike"], d = {}) => ({ context: { type: "damage-taken", options: o }, appliedDamage: { isHealing: false, updates: [{}], ...d } });
  assert.ok(feriuComGolpe(f())); assert.ok(!feriuComGolpe(f([]))); assert.ok(!feriuComGolpe(f(undefined, { updates: [] }))); assert.ok(!feriuComGolpe(f(undefined, { isHealing: true })));
});
test("magias do Spellstrike", () => {
  assert.ok(cabeNoGolpe({ tempo: "2", ataque: true })); assert.ok(cabeNoGolpe({ tempo: "2", salva: "reflex" })); assert.ok(!cabeNoGolpe({ tempo: "2" })); assert.ok(!cabeNoGolpe({ tempo: "3", ataque: true })); assert.ok(!cabeNoGolpe({ tempo: "reaction", salva: "will" })); assert.ok(!cabeNoGolpe({ tempo: "1", salva: "fortitude", foco: true, magus: true })); assert.ok(!cabeNoGolpe({ tempo: "10 minutes", salva: "will" }));
  assert.ok(recarrega({ tempo: "1", foco: true, magus: true })); assert.ok(!recarrega({ tempo: "free", foco: true, magus: true })); assert.ok(!recarrega({ tempo: "1", foco: true }));
});
test("desfecho pelo grau do golpe", () => {
  assert.equal(desfecho(3, { ataque: true }).dobro, true); assert.equal(desfecho(1, { ataque: true }).magia, false); assert.deepEqual([0, 1, 2, 3].map(g => desfecho(g, { salva: "reflex" }).salvamento), [false, true, true, true]); assert.equal(desfecho(1, { salva: "will" }).golpe, false); assert.equal(desfecho(3, { salva: "will" }).dobro, undefined);
  assert.deepEqual(tiposDaCascata(["fire", "healing", "force"], ["fire", "force"]), ["force", "fire"]);
});
import { lerMensagem, penalidade } from "../../modulos/regras-casa-combate/scripts/acoes/regras.js";
test("Spellstrike numa mensagem só: 2 ações e dois ataques", () => {
  const x = lerMensagem({ flavor: "", content: "", pf2e: { context: { type: "attack-roll", options: [] } }, spellstrike: "Spellstrike" }, { type: "weapon", uuid: "a" });
  assert.equal(x.e.custo, 2); assert.equal(x.e.vezes, 2); assert.equal(penalidade([x.e]).normal, -10);
});
