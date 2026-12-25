import test from "node:test"; import assert from "node:assert/strict";
import { faixa, faixaPV, qualidadeCA, estimar, chavesDoEstudo, relato, familiaDoNome, maisVelhos, herdar, pistasDoVelho } from "../../modulos/regras-casa-bestiario/scripts/bestiario/estimativas.js";
import { montarVisao, FORMAS, ENSINA_PADRAO } from "../../modulos/regras-casa-bestiario/scripts/bestiario/regras.js";
import { periciasDoCapitulo, talentoDoCapitulo, filtrarIndice, precoSugerido, diaDoJogo, faltam, chaveEstudo, tentouHoje, secaoDoCenario, lerTexto, escreverTexto, nomeNoCenario, noCenario } from "../../modulos/regras-casa-bestiario/scripts/livros/regras.js";
const ficha = [{ k: "nivel", bloco: "nivel", txt: "Nível 3", valor: 3 }, { k: "ca", bloco: "lado", txt: "19" }, { k: "pv", bloco: "lado", txt: "45" },
  { k: "fort", bloco: "lado", salv: true, txt: "+12" }, { k: "ref", bloco: "lado", salv: true, txt: "+9" }, { k: "von", bloco: "lado", salv: true, txt: "+6" },
  { k: "fraq:fire", bloco: "fraq", txt: "Fogo 5" }, { k: "res:physical", bloco: "res", txt: "Físico 5 (exceto prata)" }, { k: "imu:_nenhuma", bloco: "imu", txt: "Nenhuma" },
  { k: "desl:land", bloco: "desl", txt: "Terrestre 25 pés" }, { k: "percepcao", bloco: "sent", txt: "Percepção +8" }, { k: "atq:1", bloco: "atq", txt: "garra" }, { k: "acao:1", bloco: "acao", txt: "Rugido" }];
test("faixas sempre contêm o valor e não mudam", () => {
  for (let v = 1; v < 400; v += 7) for (const s of ["a", "b", "Compendium.x"]) { const [a, b] = faixa(v, 4, s); assert.ok(a <= v && v <= b && b - a === 4); const [c, d] = faixaPV(v, s); assert.ok(c <= v && v <= d, `${v} ${c} ${d}`); assert.deepEqual(faixaPV(v, s), [c, d]); }
});
test("qualidade da CA", () => { assert.equal(qualidadeCA(19, 3), "alta"); assert.equal(qualidadeCA(22, 3), "muito alta"); assert.equal(qualidadeCA(18, 3), "média"); assert.equal(qualidadeCA(16, 3), "baixa"); assert.equal(qualidadeCA(15, -1), "alta"); });
test("estimar não entrega números", () => {
  const e = Object.fromEntries(estimar(ficha, { quem: "x" }).map(i => [i.k, i.txt]));
  assert.match(e.ca, /^alta, \d+ a \d+$/); assert.equal(e["fraq:fire"], "Fogo (quanto?)"); assert.equal(e["res:physical"], "Físico (exceto prata) (quanto?)"); assert.equal(e["imu:_nenhuma"], "Nenhuma conhecida");
  assert.equal(e.fort, "forte"); assert.equal(e.ref, "médio"); assert.equal(e.von, "fraco"); assert.equal(e["desl:land"], "Terrestre, uns 20 a 30 pés"); assert.ok(!("percepcao" in e) && !("atq:1" in e));
});
test("visão: revelado vence a estimativa", () => {
  const est = Object.fromEntries(estimar(ficha).map(i => [i.k, i]));
  const j = montarVisao(null, { ca: ficha[1] }, false, est).por; assert.equal(j.ca.txt, "19"); assert.ok(!j.ca.aprox); assert.ok(j.pv.aprox);
  const g = montarVisao(ficha, { ca: ficha[1] }, true, est).por; assert.equal(g.pv.txt, "45"); assert.ok(!g.pv.rev && g.pv.est.txt); assert.ok(!g.ca.est);
  assert.deepEqual(chavesDoEstudo(ficha, est, 1), []); assert.ok(chavesDoEstudo(ficha, est, 2).includes("atq:1") && !chavesDoEstudo(ficha, est, 2).includes("acao:1")); assert.ok(chavesDoEstudo(ficha, est, 3).includes("acao:1")); assert.ok(FORMAS.lida && ENSINA_PADRAO.lida.includes("nome"));
});
test("famílias", () => {
  assert.deepEqual(familiaDoNome("Horned Dragon (Young)"), { base: "horned dragon", idade: 1, conjurador: false }); assert.equal(familiaDoNome("Young Red Dragon").base, "red dragon"); assert.equal(familiaDoNome("Goblin Warrior"), null); assert.ok(familiaDoNome("Horned Dragon (Adult, Spellcaster)").conjurador);
  const l = ["Horned Dragon (Ancient)", "Horned Dragon (Adult, Spellcaster)", "Horned Dragon (Adult)", "Omen Dragon (Adult)"].map(nome => ({ nome })); assert.deepEqual(maisVelhos("Horned Dragon (Young)", l).map(x => x.idade), [2, 3]);
  assert.match(pistasDoVelho(2, ficha), /^Adulto: defesa .*fraqueza provável: Fogo; resistência provável: Físico/);
  const h = herdar("Red Dragon (Adult)", ficha, [{ revelado: { nome: { txt: "Red Dragon (Young)" } }, estimado: { "fraq:fire": {}, "res:cold": {} } }]); assert.deepEqual(h.map(i => i.txt), ["provavelmente Fogo"]);
});
test("livros", () => {
  assert.deepEqual(periciasDoCapitulo([["animal"], ["animal"], ["beast"]]), ["nature"]); assert.deepEqual(periciasDoCapitulo([["undead"]]), ["religion"]); assert.equal(talentoDoCapitulo([["alchemical"], ["alchemical", "snare"], ["alchemical"]]), "alchemical-crafting"); assert.equal(talentoDoCapitulo([["dwarf"], []]), null);
  const ix = [["A (x)", 1, ["dwarf"]], ["A (y)", 2, ["dwarf"]], ["B", 9, ["dwarf"]], ["C", 1, ["elf"]]].map(([name, l, t]) => ({ name, type: "weapon", system: { level: { value: l }, traits: { value: t, rarity: "common" } } }));
  assert.deepEqual(filtrarIndice(ix, { tracos: ["dwarf"], nivel: [0, 5] }).map(e => e.name), ["A (x)", "A (y)"]); assert.equal(filtrarIndice(ix, { tracos: ["dwarf"], nivel: [0, 5], unico: true }).length, 1);
  assert.equal(precoSugerido("receitas", [1, 1, 3]), 4); assert.equal(diaDoJogo(-1), -1); assert.equal(diaDoJogo(86400), 1); assert.deepEqual(faltam(["a", "b", "b"], [{ uuid: "a" }]), ["b"]);
  assert.equal(chaveEstudo("a.b", "c1"), "a_b-c1"); assert.ok(tentouHoje({ k: -5 }, "k", -5)); assert.ok(!tentouHoje(undefined, "k", 1));
});
test("quanto mais forte ou rara, menos se sabe", () => {
  assert.deepEqual([relato(1), relato(6), relato(12), relato(20), relato(6, "uncommon"), relato(2, "rare"), relato(18, "rare")], [3, 2, 1, 0, 1, 2, 0]);
  const forte = (n, r) => estimar([{ k: "nivel", bloco: "nivel", valor: n }, ...(r ? [{ k: "raridade", slug: r }] : []), ...ficha.slice(1)], { quem: "z" });
  const n = [2, 7, 12, 20].map(x => forte(x).length); assert.ok(n[0] >= n[1] && n[1] > n[2] && n[2] > n[3], n.join()); const lenda = Object.fromEntries(forte(20).map(i => [i.k, i.txt])); assert.ok(!/\d/.test(lenda.ca) && !/\d/.test(lenda.pv) && !lenda.nivel);
  assert.equal(familiaDoNome("Omen Archdragon").base, familiaDoNome("Omen Dragon (Young)").base); assert.equal(familiaDoNome("Omen Archdragon").idade, 4);
});
test("textos e cenários", () => {
  const sec = { t: [["", "a"], ["G", "g"], ["F", "f"]], r: [["F", "oi", "Zé"]], a: [["G", "caiu", "4606 AR"]] };
  assert.deepEqual(secaoDoCenario(sec, "faerun"), { t: [["", "a"], ["F", "f"]], r: [["F", "oi", "Zé"]] }); assert.ok(secaoDoCenario(sec, "golarion").a);
  const bruto = "Um parágrafo.\n! 4606 AR | Caiu a estrela\n> Eu vi — não ouvi. — Zé\n? Nota de fora"; const l = lerTexto(bruto);
  assert.deepEqual(l.r, [["", "Eu vi — não ouvi.", "Zé"]]); assert.deepEqual(l.a, [["", "Caiu a estrela", "4606 AR"]]); assert.equal(escreverTexto(l), bruto);
  assert.equal(nomeNoCenario("Kholo Hunter", "faerun"), "Gnoll Hunter"); assert.equal(nomeNoCenario("Kholo Hunter", "golarion"), "Kholo Hunter"); assert.deepEqual(noCenario({ a: 1, cen: { faerun: { a: 2 } } }, "faerun"), { a: 2 });
});
test("livros: repartir capítulos e pasta do assunto", async () => {
  const { repartir, pastaDoLivro } = await import("../../modulos/regras-casa-bestiario/scripts/livros/regras.js"), itens = Array.from({ length: 40 }, (_, i) => ({ u: `${i}`, n: `x${i}`, l: i % 5 }));
  const r = repartir({ nome: "C", itens }); assert.equal(r.length, 3); assert.equal(r.reduce((s, c) => s + c.itens.length, 0), 40); assert.match(r[0].nome, /nível 0 a 1/); assert.equal(repartir({ nome: "C", itens: itens.slice(0, 15) }).length, 1);
  assert.equal(pastaDoLivro({ id: "runas-1-1" }), "Runas"); assert.equal(pastaDoLivro({ id: "runas-1-1", pasta: "Minha" }), "Minha"); assert.equal(pastaDoLivro({ id: "esp-escudos-1" }), "Armaduras e escudos com nome");
});
