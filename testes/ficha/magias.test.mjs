import test from "node:test"; import assert from "node:assert/strict";
import { daClasse, dasAparicoes, doArquetipo, doLivro, concedidas, truquesDaDedicacao, arquetipos, esperado, comparar, porNivel, casar, fonteDivina, daEscola, EXTRAS, topo, levarFonte, mudouDeRanque } from "../../modulos/regras-casa-combate/scripts/ficha/magias-regras.js";
const t = (v) => v.join(" ").replace(/( 0)+$/, "");
test("tabelas das classes, nível a nível", () => {
  assert.equal(t(daClasse("bard", 1)), "5 2"); assert.equal(t(daClasse("bard", 7)), "5 3 3 3 2"); assert.equal(t(daClasse("wizard", 18)), "5 3 3 3 3 3 3 3 3 3"); assert.equal(t(daClasse("cleric", 20)), "5 3 3 3 3 3 3 3 3 3 1");
  assert.equal(t(daClasse("sorcerer", 3)), "5 4 3"); assert.equal(t(daClasse("oracle", 2)), "5 4"); assert.equal(t(daClasse("psychic", 1)), "3 1"); assert.equal(t(daClasse("psychic", 8)), "3 2 2 2 2");
  assert.equal(t(daClasse("magus", 5)), "5 2 2 1"); assert.equal(t(daClasse("magus", 20)), "5 2 2 2 2 2 2 2 2 2"); assert.equal(t(daClasse("necromancer", 19)), "5 2 2 2 2 2 2 2 2 2 1"); assert.equal(daClasse("fighter", 5), null);
});
test("animista: as duas listas da tabela", () => { assert.equal(t(daClasse("animist", 3)), "2 2 1"); assert.equal(t(dasAparicoes(9)), "3 1 1 1 1 1"); assert.equal(t(dasAparicoes(10)), "3 2 2 2 1 1"); assert.equal(t(dasAparicoes(11)), "3 2 2 2 2 1 1"); assert.equal(t(dasAparicoes(17)), "4 2 2 2 2 2 2 2 1 1"); assert.equal(t(dasAparicoes(20)), "4 2 2 2 2 2 2 2 2 1 1"); });
test("conjurador flexível", () => { assert.equal(t(daClasse("cleric", 1, { flexivel: true })), "3 2"); assert.equal(t(daClasse("cleric", 2, { flexivel: true, dedicacaoFlexivel: true })), "4 2"); assert.equal(t(daClasse("cleric", 4, { flexivel: true, dedicacaoFlexivel: true })), "5 2 2"); });
test("arquétipos: básico, especialista, mestre e amplitude", () => {
  assert.equal(t(doArquetipo(4, { dedicacao: 2, basico: true })), "2 1"); assert.equal(t(doArquetipo(8, { dedicacao: 2, basico: true })), "2 1 1 1"); assert.equal(t(doArquetipo(8, { dedicacao: 2, basico: true, amplitude: true })), "2 2 1 1");
  assert.equal(t(doArquetipo(20, { dedicacao: 2, basico: true, especialista: true, mestre: true, amplitude: true })), "2 2 2 2 2 2 2 1 1"); assert.equal(t(doArquetipo(2, { dedicacao: 2 })), "2");
  const a = arquetipos([{ slug: "cleric-dedication", nome: "Cleric Dedication", texto: "You can prepare two common cantrips each day from the divine spell list" }, { slug: "fighter-dedication", texto: "martial weapons" }, { slug: "basic-cleric-spellcasting" }, { slug: "divine-breadth" }, { slug: "basic-captivator-spellcasting" }]);
  assert.equal(a.length, 1); assert.deepEqual([a[0].id, a[0].tipo, a[0].trad, a[0].tem], ["cleric", "prepared", "divine", { dedicacao: 2, basico: true, amplitude: true }]);
  assert.equal(truquesDaDedicacao("You can prepare one cantrip each day from your familiar."), 1); assert.equal(truquesDaDedicacao("You gain a spell repertoire with two common cantrips from"), 2); assert.equal(truquesDaDedicacao("one additional cantrip"), 0);
});
test("livro: mago com escola, unificada, magus e bruxa", () => { assert.deepEqual(doLivro("wizard", 1, { escola: true }), { truques: 10, magias: 7 }); assert.equal(doLivro("wizard", 3, { escola: true }).magias, 12); assert.equal(doLivro("wizard", 1, { unificada: true }).magias, 6); assert.deepEqual(doLivro("magus", 2), { truques: 8, magias: 7 }); assert.equal(doLivro("witch", 1).magias, 6); assert.equal(doLivro("cleric", 5), null); });
test("magias concedidas pelo mistério e pela mente", () => {
  const m = "<p>x</p><h2>Granted Spells</h2><p><strong>cantrip:</strong> Ignition <strong>1st:</strong> Breathe Fire <strong>2nd:</strong> Blazing Bolt <strong>3rd:</strong> Fireball</p><p>Revelation Spells <strong>initial:</strong> Aura 1st: nada</p>";
  assert.equal(t(concedidas(m, 1)), "1 1"); assert.equal(t(concedidas(m, 4)), "1 1 1"); assert.equal(t(concedidas("", 4)), "0");
});
test("fonte divina, escola e talentos", () => { assert.equal(t(fonteDivina(4)), "0 0 4"); assert.equal(t(fonteDivina(5)), "0 0 0 5"); assert.equal(fonteDivina(20)[9], 6); assert.equal(t(daEscola(3)), "1 1 1"); assert.equal(t(EXTRAS["cantrip-expansion"].e(5)), "2"); assert.equal(EXTRAS["primal-evolution"].e(7)[4], 1); assert.equal(topo(20), 9); });
test("por fora: só espaço, só magia e para menos", () => { const r = esperado({ espacos: daClasse("bard", 2), magias: daClasse("bard", 2) }, [{ r: 1, q: 1, t: "magia" }, { r: 0, q: 2, t: "tudo" }, { r: 1, q: -9, t: "espaco" }]); assert.equal(t(r.magias), "7 4"); assert.equal(t(r.espacos), "7"); });
test("comparação", () => { const c = comparar([5, 2, 0, 1], [5, 3, 0, 0]); assert.deepEqual([c.falta, c.passou, c.linhas.map(l => l.estado)], [1, 1, ["certo", "falta", "passou"]]); });
test("ganhos por nível", () => { const l = porNivel("wizard", 3); assert.deepEqual(l[1], { nivel: 2, espacos: [[1, 1]], livro: 2 }); assert.deepEqual(l[2].espacos, [[2, 2]]); });
test("casar as listas da ficha com a origem", () => {
  const o = [{ id: "classe", tipo: "prepared", trad: "divine" }, { id: "fonte", tipo: "prepared", trad: "divine", nomes: ["font", "fonte"], soPeloNome: true }], l = [{ id: "a", nome: "Divine Prepared Spells", tipo: "prepared", trad: "divine", soma: 8 }, { id: "b", nome: "Healing Font (Heal)", tipo: "prepared", trad: "divine", soma: 4 }];
  assert.deepEqual(casar(l, o), { b: "fonte", a: "classe" }); assert.deepEqual(casar([l[0]], o), { a: "classe" }); assert.deepEqual(casar(l, o, { a: "nada" }), { a: "nada", b: "fonte" });
  assert.deepEqual(casar([{ id: "x", nome: "Arcane", tipo: "prepared", trad: "arcane", soma: 7 }, { id: "y", nome: "Divine", tipo: "prepared", trad: "divine", soma: 2 }], [{ id: "classe", tipo: "prepared", trad: "arcane" }, { id: "arq:cleric", tipo: "prepared", trad: "divine" }]), { x: "classe", y: "arq:cleric" });
});
test("fonte divina sobe de ranque com as magias", () => {
  const h = (expended = false) => ({ id: "heal", expended }), cabe3 = [0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0], v = levarFonte([[], [h(true), h(), h(), h()], []], cabe3, "heal"); assert.equal(v[1].length, 0); assert.deepEqual(v[2].map(p => [p.id, p.expended]), [["heal", true], ["heal", false], ["heal", false], ["heal", false]]);
  assert.equal(levarFonte([[], [h(), h(), h(), h()]], fonteDivina(5), "heal")[3].filter(p => p.id === "heal").length, 5); assert.equal(levarFonte([[], [{ id: null }]], cabe3, "heal")[2][3].id, "heal");
  assert.deepEqual(mudouDeRanque([0, 4, 0], [0, 0, 4]), [1, 2]); assert.equal(mudouDeRanque([5, 3, 0], [5, 3, 2]), null); assert.equal(mudouDeRanque([0, 4], [0, 4]), null);
});
