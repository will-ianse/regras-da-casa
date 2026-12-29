import test from "node:test"; import assert from "node:assert/strict";
import * as R from "../../modulos/regras-casa-combate/scripts/acoes/regras.js";
const G = (id, x = {}) => ({ id, cat: "golpe", slug: "strike", nome: "Espada", tipo: "acao", custo: 1, ataque: "normal", ...x });
const at = (id, desc, custo = 2, x = {}) => ({ id, cat: "acao", slug: id, nome: id, tipo: "acao", custo, at: R.lerAtividade(desc), ...x });
const reta = (p) => p.slice(1).reduce((s, q, i) => s + Math.abs(q[0] - p[i][0]), 0), mv = (id, de, ate, x = {}) => ({ id, pts: [[de, 0], [ate, 0]], modo: "walk", vel: 25, medir: reta, ...x });
const D = {
  charge: "<p>With a quick sprint, you dash up to your foe and swing. Stride twice. If you end your movement within melee reach of at least one enemy, you can make a melee Strike against that enemy. You can use Sudden Charge while Burrowing, Climbing, Flying, or Swimming instead of Striding if you have the corresponding movement type.</p>",
  slice: "<p><strong>Requirements</strong> You are wielding two melee weapons.</p>\n<hr />\n<p>You lash out at your foe with both weapons. Make two Strikes, one with each of your two melee weapons, each using your current multiple attack penalty. Both Strikes must have the same target. If the second Strike is made with a weapon that doesn't have the agile trait, it takes a –2 penalty.</p>",
  vicious: "<p>Make a melee Strike. This counts as two attacks when calculating your multiple attack penalty. If this Strike hits, you deal an extra die of weapon damage.</p>",
  draw: "<p>You Interact to draw a weapon, then Strike with that weapon.</p>", skirmish: "<p>Either Step and then Strike, or Strike and then Step.</p>",
  strat: "<p>You assess a foe's weaknesses. Choose a creature you can see and roll a d20. If you Strike the chosen creature later this round, you must use the result of the roll.</p>",
  spellstrike: "<p><strong>Frequency</strong> until recharged</p><hr /><p>You cast a spell that takes 1 or 2 actions to cast. Make a melee Strike with a weapon or unarmed attack. This counts as two attacks for your multiple attack penalty.</p>",
  half: "<p>Stride up to half your Speed and Demoralize a foe.</p>"
};
test("lê o que cada atividade contém", () => {
  const p = (d) => { const a = R.lerAtividade(d); return a && [a.golpe, a.andar, a.passo, a.interagir, a.magia]; };
  assert.deepEqual(p(D.charge), [1, 2, 0, 0, 0]); assert.deepEqual(p(D.slice), [2, 0, 0, 0, 0]); assert.deepEqual(p(D.vicious), [1, 0, 0, 0, 0]); assert.equal(R.lerAtividade(D.vicious).vezes, 2);
  assert.deepEqual(p(D.draw), [1, 0, 0, 1, 0]); assert.deepEqual(p(D.skirmish), [1, 0, 1, 0, 0]); assert.equal(R.lerAtividade(D.strat), null); assert.deepEqual(p(D.spellstrike), [1, 0, 0, 0, 1]);
  const h = R.lerAtividade(D.half); assert.equal(h.andar, 0.5); assert.deepEqual(h.pericias, ["demoralize"]); assert.equal(R.lerAtividade("<p>You gain a +2 bonus to AC.</p>"), null);
});
test("Sudden Charge: dois Andar e um golpe em 2 ações; o segundo golpe já é outro", () => {
  let l = R.incluir([], at("charge", D.charge)); l = R.andar(l, mv("m", 0, 30)); l = R.andar(l, mv("m2", 30, 50)); assert.equal(l.length, 2); assert.equal(R.gastas(l), 2);
  l = R.incluir(l, G("g")); assert.equal(R.gastas(l), 2); assert.equal(l.at(-1).dentro, "charge"); l = R.incluir(l, G("g2")); assert.equal(R.gastas(l), 3); assert.deepEqual(R.penalidade(l), { ataques: 2, normal: -10, agil: -8 });
});
test("passar do limite da atividade cobra o que sobrou", () => { let l = R.incluir([], at("charge", D.charge)); l = R.andar(l, mv("m", 0, 60)); assert.equal(R.gastas(l), 3); });
test("andar: mesmo Stride enquanto não faz outra coisa; desfazer volta um trecho", () => {
  let l = R.andar([], mv("a", 0, 15)); l = R.andar(l, mv("b", 15, 20)); assert.equal(l.length, 1); assert.equal(l[0].pes, 20); assert.equal(R.gastas(l), 1);
  l = R.andar(l, mv("c", 20, 40)); assert.equal(R.gastas(l), 2); l = R.voltarAndar(l, reta); assert.equal(l[0].pes, 20); assert.equal(R.gastas(l), 1);
  l = R.incluir(l, G("g")); l = R.andar(l, mv("d", 20, 25)); assert.equal(l.at(-1).nome, "Step"); assert.equal(R.gastas(l), 3); l = R.voltarAndar(l, reta); assert.equal(l.length, 2);
});
test("entrar, atacar e sair: continua o mesmo Stride, sem custo novo", () => { let l = R.andar([], mv("a", 0, 15)); l = R.incluir(l, G("g")); l = R.andar(l, mv("b", 15, 30, { continua: "a" })); assert.equal(R.gastas(l), 2); assert.equal(l[0].pes, 30); });
test("fora do turno: reação, golpe com reação, ou não conta", () => {
  const f = (e, x) => R.incluir([], e, { vez: false, ...x })[0]; assert.equal(f(G("g")).tipo, "fora"); assert.equal(R.gastas([f(G("g"))]), 0);
  const r = f(G("g"), { reacaoDeGolpe: "Reactive Strike" }); assert.equal(r.tipo, "reacao"); assert.equal(R.penalidade([r]).ataques, 0);
  let l = R.incluir([], { id: "rs", cat: "acao", slug: "reactive-strike", nome: "Reactive Strike", tipo: "reacao", custo: 1, at: R.lerAtividade("<p>Make a melee Strike against the triggering creature.</p>") }, { vez: false }); l = R.incluir(l, G("g"), { vez: false, reacaoDeGolpe: "Reactive Strike" });
  assert.equal(l[1].dentro, "rs"); assert.equal(R.montar(l).reacoes[0].e.id, "rs"); assert.equal(R.montar(l).reacoesDemais, 0);
});
test("bolas: acelerado, excesso e Lento", () => {
  let m = R.montar([G("a"), { ...G("b"), cat: "magia", slug: "x", custo: 2 }], { acelerado: true }); assert.equal(m.bolas[0].ouro, true); assert.equal(m.sobra, 1); assert.equal(m.excesso, 0);
  m = R.montar([{ ...G("b"), cat: "magia", slug: "x", custo: 3 }, G("a")]); assert.equal(m.excesso, 1); assert.equal(m.bolas.at(-1).passou, true);
  const c = R.comeco({ atordoado: 1, lento: 2 }); assert.deepEqual(c.log.map(e => e.custo), [1, 1]); assert.equal(c.atordoadoResta, 0); assert.equal(R.comeco({ atordoado: 5 }).atordoadoResta, 2); assert.equal(R.gastas(R.comeco({ semValor: true, acelerado: true }).log), 4); assert.equal(R.montar(R.comeco({ semValor: true, acelerado: true }).log, { acelerado: true }).excesso, 0);
});
test("golpe de atividade conta em dobro quando ela diz", () => { let l = R.incluir([], at("v", D.vicious)); l = R.incluir(l, G("g")); assert.equal(R.penalidade(l).ataques, 2); assert.equal(R.gastas(l), 2); });
test("tirar leva o que está dentro; Tumble Through entra no andar", () => {
  let l = R.incluir([], at("s", D.slice)); l = R.incluir(l, G("g")); assert.deepEqual(R.faltam(l, l[0]), ["1 golpe"]); assert.equal(R.tirar(l, "s").tirados.length, 2);
  l = R.andar([], mv("a", 0, 15)); l = R.incluir(l, { id: "t", cat: "pericia", slug: "tumble-through", nome: "Tumble", tipo: "acao", custo: 1 }); assert.equal(R.gastas(l), 1);
});
test("mensagens do PF2e", () => {
  const L = (m, i) => R.lerMensagem(m, i), gl = (n, t) => `<h4 class="action"><strong>${t}</strong> <span class="action-glyph">${n}</span></h4>`;
  let r = L({ pf2e: { context: { type: "attack-roll", action: "strike", title: "x", options: ["action:strike"] } } }, { uuid: "w", nome: "Espada", type: "weapon", agil: true }); assert.equal(r.e.cat, "golpe"); assert.equal(r.e.ataque, "agil"); assert.equal(r.e.custo, 1);
  r = L({ flavor: gl(1, "Trip"), pf2e: { context: { type: "skill-check", options: ["action:trip"] } } }); assert.deepEqual([r.e.slug, r.e.nome, r.e.ataque, r.e.custo], ["trip", "Trip", "normal", 1]);
  assert.equal(L({ flavor: "<strong>Perception Check</strong>", pf2e: { context: { type: "perception-check", options: ["check:type:perception"] } } }), null);
  const mg = { uuid: "s", nome: "Fireball", slug: "fireball", type: "spell", tempo: "2" }; assert.equal(L({ content: "chat-card item-card", pf2e: { origin: { type: "spell", rollOptions: [] } } }, mg), null);
  r = L({ pf2e: { origin: { type: "spell", castRank: 3, rollOptions: ["origin:item:cast:actions:2", "origin:action:slug:cast-a-spell"] }, context: { type: "spell-cast", options: [] } } }, mg); assert.deepEqual([r.e.cat, r.e.custo, r.e.rank], ["magia", 2, 3]);
  assert.equal(L({ pf2e: { origin: { rollOptions: ["origin:action:slug:cast-a-spell"] } } }, { ...mg, tempo: "reaction" }).e.tipo, "reacao");
  assert.equal(L({ content: '<div class="pf2e chat-card item-card">', pf2e: { origin: { type: "consumable" } } }, { type: "consumable", nome: "Poção" }), null); assert.equal(L({ content: "Uses Potion", pf2e: { origin: { type: "consumable" } } }, { type: "consumable", nome: "Poção" }).e.custo, 1);
  assert.equal(L({ pf2e: { context: { type: "damage-taken" }, origin: { uuid: "w" } } }).k, "aplicado"); assert.equal(L({ pf2e: { context: { type: "saving-throw" } } }), null);
  assert.equal(L({ flavor: gl("R", "Usa o movimento guardado"), pf2e: {} }).e.tipo, "reacao"); assert.equal(L({ flavor: gl(1, "Movimento guardado") }).e.nome, "Movimento guardado"); assert.equal(L({ content: "oi pessoal" }), null); assert.equal(L({ flavor: gl(1, "x"), semAcao: true }), null);
  assert.equal(L({ pf2e: { context: { type: "attack-roll", isReroll: true, options: ["check:reroll:hero-points"] } } }, { type: "weapon" }).heroi, true);
});
test("dois golpes que contam como dois ataques: são dois, não quatro", () => { let l = R.incluir([], at("ds", D.slice + "<p>This counts as two attacks when calculating your multiple attack penalty.</p>")); l = R.incluir(R.incluir(l, G("a")), G("b")); assert.equal(R.penalidade(l).ataques, 2); });
test("frases mais difíceis", () => {
  const p = (d) => { const a = R.lerAtividade(d); return [a.golpe, a.andar, a.pericias.join()]; };
  assert.deepEqual(p("<p>Stride twice. If you end your movement within your antlers' reach of an enemy, you can Disarm, Shove, or Strike with your antlers.</p>"), [1, 2, "shove,disarm"]);
  assert.deepEqual(p("<p>Stride up to your Speed. During this movement, you can Strike once with each of the two one-handed melee weapons.</p>"), [2, 1, ""]); assert.deepEqual(p("<p>You Stride. You can attempt a melee Strike up to three times at any point during your movement.</p>"), [3, 1, ""]);
  assert.equal(p("<p>Make a melee Strike against each enemy within your melee reach.</p>")[0], 5); assert.deepEqual(p("<p>Make a melee Strike. If it hits and deals damage, you can attempt an Athletics check to [[/act trip]] the creature you hit.</p>"), [1, 0, "trip"]);
  assert.equal(p("<p>You draw a weapon with an Interact action, then Stride. Make a ranged Strike.</p><hr /><p><strong>Special</strong> If you are Raging, that enemy is off-guard against the next Strike you make.</p>")[0], 1);
});
test("de quem é a mensagem: assinatura trocada vale o dono do item, salvaguarda não", () => {
  const o = { actor: "Actor.abc123" };
  assert.deepEqual(R.autorDaMensagem({ speaker: { actor: "x", token: "y" }, pf2e: { origin: o } }), { token: "y", ator: "x" });
  assert.deepEqual(R.autorDaMensagem({ speaker: { alias: "Gamemaster", actor: null, token: null }, pf2e: { origin: o } }), { token: null, ator: "abc123" });
  assert.deepEqual(R.autorDaMensagem({ speaker: {}, pf2e: { origin: { actor: "Scene.s1.Token.t1.Actor.a1" } } }), { token: "t1", ator: "a1" });
  assert.equal(R.autorDaMensagem({ speaker: {}, pf2e: { origin: o, context: { type: "saving-throw" } } }), null);
  assert.equal(R.autorDaMensagem({ speaker: { alias: "Mestre" } }), null);
});
test("Twin Feint são dois golpes; texto em português é reconhecido", () => {
  assert.equal(R.lerAtividade("<p><strong>Requirements</strong> You are wielding two melee weapons, each in a different hand.</p><hr /><p>Make one Strike with each of your two melee weapons, both against the same target.</p>").golpe, 2);
  assert.ok(R.emPortugues("<p>Faça um Golpe corpo a corpo.</p>") && R.emPortugues("<p>Você desfere um ataque</p>")); assert.ok(!R.emPortugues("<p>Make a melee Strike. It counts as two attacks.</p>"));
});
test("cartão da ação e o teste dela contam uma vez só", () => {
  const c = { id: "c", cat: "acao", slug: "exploit-vulnerability", nome: "x", tipo: "acao", custo: 1, at: null }, p = { id: "p", cat: "pericia", slug: "exploit-vulnerability", nome: "x", tipo: "acao", custo: 1 };
  let l = R.incluir(R.incluir([], c), p); assert.equal(R.gastas(l), 1); l = R.incluir(l, { ...p, id: "p2" }); assert.equal(R.gastas(l), 2);
});
