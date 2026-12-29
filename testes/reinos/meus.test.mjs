import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import * as R from "../../modulos/reinos-esquecidos/scripts/regras.js";
const ler = (n) => JSON.parse(fs.readFileSync(new URL(`../../modulos/reinos-esquecidos/dados/${n}.json`, import.meta.url), "utf8"));
const L = ler("linguas"), D = ler("divindades").divindades, P = ler("povos");
test("texto do item volta a ser campos, em todas as divindades e povos", () => {
  for (const d of D) { const x = R.lerDescricao(R.descricaoDivindade(d)); for (const k of ["texto", "titulo", "areas", "editos", "anatemas", "simbolo", "animal", "cores", "grau", "tend", "nota"]) assert.equal(x[k], (d[k] ?? "").trim(), `${d.id} ${k}`); assert.equal(x.extra, ""); }
  for (const p of P.povos) { const x = R.lerDescricao(R.descricaoPovo(p), ["texto", "onde", "linguas", "idade", "nomes", "nota"]); for (const k of Object.keys(x)) assert.equal(x[k], p[k] ?? "", `${p.id} ${k}`); }
  assert.equal(R.lerDescricao("<p>a</p><p><strong>Anátemas</strong> x</p><p>solto</p>").extra, "<p>solto</p>");
});
test("mudar na ficha guarda só o que mudou", () => {
  const bane = D.find(d => d.id === "bane"), s = R.dadosDivindade(bane).system, op = { nome: "Bane", img: R.emblemaDe("bane"), base: bane, listas: [R.magiasDe(bane)] };
  assert.deepEqual(R.mudancasDaFicha(s, op), {});
  const y = structuredClone(s); y.description.value = y.description.value.replace("</strong> " , "</strong> Novo "); y.spells = { 1: "x" }; const m = R.mudancasDaFicha(y, { ...op, img: "minha.png" });
  assert.deepEqual(Object.keys(m).sort(), ["img", "magiasMinhas", "titulo"]); const j = R.comMinhas(D, { bane: m, "minha-1": { nova: true, nome: "Zé" } });
  assert.equal(j.length, D.length + 1); const b = j.find(d => d.id === "bane"); assert.ok(b.meu); assert.deepEqual(R.magiasDe(b, { bane: { 9: "z" } }), { 1: "x" }); assert.equal(R.dadosDivindade(b).img, "minha.png");
});
test("raças: sem repetidas e sem as de Golarion", () => {
  const na = (k, e) => R.racaNaLista(k, P.povos, P.semPar, e);
  for (const k of ["a:human", "a:elf", "a:goblin", "a:kobold", "h:anvil-dwarf", "p:gnoll", "p:krinth"]) assert.ok(na(k), k); for (const k of ["a:kholo", "a:conrasu", "h:rock-dwarf", "h:nephilim", "h:duskwalker", "p:krinth-antigo"]) assert.ok(!na(k), k);
  assert.ok(na("a:leshy", { "a:leshy": true })); assert.match(R.motivoDaRaca("h:nephilim", P.povos, P.semPar), /Tiefling, Aasimar/);
});
test("línguas: conhecidas no topo, cada uma num grupo só, e as escondidas fora da lista", () => {
  const g = R.guiaDasLinguas(L); assert.equal(g[0].linguas[0].id, "common"); for (const k of ["chthonian", "diabolic", "jotun", "pyric"]) assert.ok(g[0].linguas.some(x => x.id === k));
  const t = g.flatMap(x => x.linguas.map(y => y.id)); assert.equal(new Set(t).size, t.length); assert.equal(t.length, Object.keys(L.novas).length + Object.keys(L.nomes).length);
  const r = R.raridadesDeFaerun(["elven", "nexalan", "varisian"], L); assert.deepEqual(r.unavailable, ["nexalan", "varisian"]); assert.deepEqual(R.raridadesDeFaerun(["nexalan"], L, []).uncommon, ["nexalan"]);
});
