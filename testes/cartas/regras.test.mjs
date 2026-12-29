import test from "node:test"; import assert from "node:assert/strict"; import * as R from "../../modulos/regras-casa-combate/scripts/cartas/regras.js";
const C = (n) => `@UUID[Compendium.pf2e.conditionitems.Item.AJh5ex99aV6VTggg]{${n}}`, O = (n) => `@UUID[Compendium.pf2e.other-effects.Item.5gX3PZztMecmWxX9]{${n}}`, curto = (r) => r.acoes.map(a => `${a.se ? "?" : ""}${a.quem}:${R.descrever(a)}`);
test("parte certa para cada ataque", () => {
  assert.equal(R.parteDe("H", { tipos: ["slashing"] }), "Slashing"); assert.equal(R.parteDe("H", { tipos: ["slashing"], opcoes: ["item:group:bomb"] }), "Bomb or Spell"); assert.equal(R.parteDe("H", { tipo: "spell-attack-roll" }), "Bomb or Spell"); assert.equal(R.parteDe("H", { tipos: ["fire"] }), "Bomb or Spell"); assert.equal(R.parteDe("H", { tipos: ["fire", "piercing"] }), "Piercing");
  assert.equal(R.parteDe("F", {}), "Melee"); assert.equal(R.parteDe("F", { opcoes: ["item:ranged"] }), "Ranged"); assert.equal(R.parteDe("F", { desarmado: true }), "Unarmed"); assert.equal(R.parteDe("F", { distancia: false, opcoes: ["item:ranged"] }), "Melee"); assert.equal(R.parteDe("F", { magia: true }), "Spell");
});
test("lê dano, condições, prazo e de quem é", () => {
  let r = R.ler(`<p>Normal damage. <strong>Crit Effect:</strong> The target is knocked ${C("Prone")}. The target is also ${C("Clumsy 2")} until healed.</p>`, "H"); assert.equal(r.mult, 1); assert.ok(r.opcional && !r.resto); assert.deepEqual(curto(r), ["alvo:prone", "alvo:clumsy 2, até ser curado"]);
  r = R.ler(`Triple damage. The target is ${C("Off-Guard")} until the end of its next turn.`, "H"); assert.equal(r.mult, 3); assert.deepEqual(curto(r), ["alvo:off-guard, até o fim do próximo turno do alvo"]);
  r = R.ler(`You gain a ${O("+2 circumstance bonus to attack rolls")} until the end of your next turn.`, "H"); assert.deepEqual(curto(r), ["eu:+2 em ataques, até o fim do próximo turno do atacante"]);
  r = R.ler("Crit Effect: 1d8 persistent bleed damage.", "H"); assert.deepEqual(curto(r), ["alvo:1d8 de dano persistente (sangramento)"]);
  r = R.ler("The bomb deals an additional @Damage[1d8[force]] damage.", "H"); assert.deepEqual(curto(r), ["alvo:1d8 de dano (força)"]);
});
test("o que depende de teste ou de um se não entra no Aplicar de uma vez", () => {
  let r = R.ler(`The target must succeed at a @Check[fortitude] or be ${C("Paralyzed")} until healed.`, "H"); assert.ok(r.acoes[0].se); assert.equal(r.teste, "fortitude");
  r = R.ler(`Attempt a @Check[fortitude] saving throw. If you succeed, you're ${C("Stunned 1")}. If you fail, you're ${C("Stunned 2")}.`, "F"); assert.deepEqual(curto(r), ["?eu:stunned 1", "?eu:stunned 2"]);
  r = R.ler("Triple damage to dragons. Double damage to all other creatures.", "H"); assert.equal(r.mult, 2); assert.ok(r.resto);
  r = R.ler(`All creatures are ${C("Concealed")} to the target.`, "H"); assert.equal(r.acoes.length, 0);
});
test("falha crítica: age em quem errou, a não ser que fale do alvo", () => { assert.equal(R.ler(`You are ${C("Slowed 1")} until the end of your next turn.`, "F").acoes[0].quem, "eu"); assert.equal(R.ler(`The target is ${C("Quickened")} for 2 rounds.`, "F").acoes[0].quem, "alvo"); });
test("carta em partes, CD, monte e prazo", () => {
  const p = R.partesDaCarta("<h1>Um</h1>\n<blockquote>\n<p>a</p>\n</blockquote>\n<p><code>Melee</code></p><h1>Dois</h1><blockquote><p>b</p></blockquote><p><code>Spell</code></p>"); assert.deepEqual(p, { Melee: { titulo: "Um", html: "<p>a</p>" }, Spell: { titulo: "Dois", html: "<p>b</p>" } });
  assert.equal(R.comCD("@Check[will] @Check[flat|dc:5]", 21), "@Check[will|dc:21] @Check[flat|dc:5]");
  let u = []; const v = new Set(); for (let i = 0; i < 53; i++) { const t = R.tirar(53, u); u = t.usadas; v.add(t.carta); } assert.equal(v.size, 53); const t = R.tirar(53, u); assert.equal(t.usadas.length, 2); assert.notEqual(t.carta, u.at(-1));
  assert.equal(R.duracao({ fim: "alvo" }, { vez: 20, alvo: 12 }).value, 0); assert.equal(R.duracao({ fim: "alvo" }, { vez: 12, alvo: 20 }).value, 1); assert.equal(R.duracao({ curado: true }).unit, "unlimited");
});

import { condicaoDoTriplo, fatorDaCarta, trocarFator } from "../../modulos/regras-casa-combate/scripts/cartas/regras.js";
test("triplo com condição", () => {
  assert.deepEqual(condicaoDoTriplo("<p>Triple damage to animals, beasts, and fey. Double damage to all other creatures.</p>"), { tracos: ["animal", "beast", "fey"] });
  assert.deepEqual(condicaoDoTriplo("Triple damage if the attack was ranged or thrown attack. Double"), { distancia: true }); assert.deepEqual(condicaoDoTriplo("If this is a fire bomb or spell, the target takes triple damage and x."), { tipos: ["fire"] });
  assert.deepEqual(condicaoDoTriplo("If the bomb or spell deals acid, cold, electricity, fire or sonic damage, it deals triple damage."), { tipos: ["acid", "cold", "electricity", "fire", "sonic"] }); assert.equal(condicaoDoTriplo("Triple damage. The target is prone."), null);
  const c = { tracos: ["fey"] }; assert.equal(fatorDaCarta(2, c, { tracos: ["fey"] }).fator, 3); assert.equal(fatorDaCarta(2, c, { tracos: ["human"] }).fator, 2); assert.equal(fatorDaCarta(2, c, { tracos: null }).sabe, false); assert.equal(fatorDaCarta(3, null, {}).fator, 3); assert.equal(fatorDaCarta(3, null, {}, 1).fator, 1); assert.equal(fatorDaCarta(2, { distancia: true }, { distancia: true }).fator, 3);
});
test("troca só o dobro do crítico", () => {
  const t = { operator: "+", operands: [{ operator: "*", operands: [{ number: 2 }, { term: { x: 1 } }], options: { crit: 2 } }, { number: 7 }] }, r = trocarFator(t, 3);
  assert.equal(r.trocou, true); assert.equal(r.termo.operands[0].operands[0].number, 3); assert.equal(r.termo.operands[0].options.crit, 3); assert.equal(r.termo.operands[1].number, 7); assert.equal(t.operands[0].operands[0].number, 2); assert.equal(trocarFator({ number: 2 }, 3).trocou, false);
});
test("o que vem depois de Crit Effect concorre com a especialização da arma", () => {
  const C = (id, n) => `@UUID[Compendium.pf2e.conditionitems.Item.${id}]{${n}}`, r = R.ler(`Triple damage. The target is ${C("a", "Fatigued")}. <strong>Crit Effect:</strong> The target is ${C("b", "Stunned 1")}.`, "H");
  assert.equal(r.opcional, true); assert.equal(r.mult, 3); assert.deepEqual(r.acoes.map(a => !!a.esp), [false, true]);
  assert.equal(R.ler(`Normal damage. The target is ${C("a", "Prone")}.`, "H").acoes[0].esp, undefined);
});
test("regra de dobrar os dados: metade no normal, mais uma parte no triplo", () => {
  const t = { operator: "+", operands: [{ operator: "+", operands: [{ faces: 8, number: 4, results: [1, 2, 3, 4].map(x => ({ result: x })), options: { flavor: "doubled" } }, { operator: "*", operands: [{ number: 2 }, { number: 4 }] }] }, { faces: 10, number: 1, results: [{ result: 9 }], options: {} }] };
  const a = trocarFator(t, 3, () => 5).termo.operands, b = trocarFator(t, 1).termo.operands;
  assert.deepEqual(a[0].operands[0].results.map(x => x.result), [1, 2, 3, 4, 5, 5]); assert.equal(a[0].operands[0].number, 6); assert.equal(a[0].operands[1].operands[0].number, 3); assert.equal(a[1].number, 1);
  assert.deepEqual(b[0].operands[0].results.map(x => x.result), [1, 2]); assert.equal(b[0].operands[0].options.flavor, undefined); assert.equal(b[0].operands[1].operands[0].number, 1); assert.equal(t.operands[0].operands[0].number, 4);
});
test("dobrar os dados de uma magia", () => {
  const t = { class: "ArithmeticExpression", operator: "+", operands: [{ class: "Die", faces: 6, number: 2, results: [{ result: 1 }, { result: 2 }] }, { class: "NumericTerm", number: 3 }] }, r = R.multiplicarDados(t, 2, () => 6);
  assert.deepEqual(r.operands[0].results.map(x => x.result), [1, 2, 6, 6]); assert.equal(r.operands[0].number, 4); assert.equal(r.operands[0].options.flavor, "doubled"); assert.equal(r.operands[1].operands[0].number, 2);
  assert.equal(trocarFator(r, 3, () => 5).termo.operands[0].results.length, 6);
});
