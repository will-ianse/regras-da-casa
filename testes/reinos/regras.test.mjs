import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import * as R from "../../modulos/reinos-esquecidos/scripts/regras.js";
const ler = (n) => JSON.parse(fs.readFileSync(new URL(`../../modulos/reinos-esquecidos/dados/${n}.json`, import.meta.url), "utf8"));
const L = ler("linguas"), D = ler("divindades").divindades, T = ler("termos"), M = JSON.parse(fs.readFileSync(new URL("../../modulos/reinos-esquecidos/module.json", import.meta.url), "utf8"));
test("línguas: o que não tem par fica indisponível", () => {
  const r = R.raridadesDeFaerun(["common", "elven", "varisian", "taldane", "wildsong", "chondathan", "netherese"], L);
  assert.deepEqual(r.unavailable, ["taldane", "varisian"]); assert.deepEqual(r.secret, ["wildsong"]); assert.deepEqual(r.rare, ["netherese"]); assert.equal(r.commonLanguage, null);
  assert.equal(R.rotulosDasLinguas(L)["PF2E.Actor.Creature.Language.chthonian"], "Abissal"); assert.equal(R.rotulosDasLinguas(L, "en")["REINOS.Lingua.illuskan"], "Illuskan");
  assert.deepEqual(Object.keys(M.flags["reinos-esquecidos"]["pf2e-homebrew"].languages), Object.keys(L.novas));
});
test("divindades completas, com emblema e nomes traduzidos", () => {
  assert.equal(new Set(D.map(d => d.id)).size, D.length);
  for (const d of D) {
    assert.ok(R.PANTEOES[d.panteao] && R.TENDENCIAS[d.tend], d.id); assert.ok(fs.existsSync(new URL(`../../modulos/reinos-esquecidos/emblemas/${d.id}.svg`, import.meta.url)), d.id);
    assert.equal(d.dominios.length, 4); for (const k of [...d.dominios, ...d.alternativos]) assert.ok(T.dominios[k], k);
    assert.ok(T.armas[d.arma], d.arma); assert.ok(T.pericias[d.pericia]); for (const u of Object.values(d.magias)) assert.match(u, /^Compendium\.pf2e\.spells-srd\.Item\.\w{16}$/);
    const i = R.dadosDivindade(d); assert.equal(i.type, "deity"); if (!d.san) assert.equal(i.system.sanctification, null);
  }
});
test("filtros e símbolos da pasta", () => {
  assert.ok(R.combina(D.find(d => d.id === "selune"), { texto: "selune lua" })); assert.ok(!R.combina(D.find(d => d.id === "bane"), { lado: "sagrado" }));
  assert.deepEqual(R.simbolosDaPasta(["x/Sel%C3%BBne.png", "x/leia.txt", "x/moradin.webp"], D), { moradin: "x/moradin.webp", selune: "x/Sel%C3%BBne.png" });
});
test("livros: todo capítulo tem texto", () => {
  const l = ler("livros").livros, t = ler("livros-lore").livros;
  for (const b of l) b.caps.forEach((c, i) => assert.ok(R.htmlDoCapitulo(t[b.id].caps[`c${i + 1}`]).length > 300, `${b.id} ${c.nome}`));
});
test("bênçãos, maldições e avatares: seis por deus, ids únicos", () => {
  const e = ler("extras"), f = (i) => i.flags["reinos-esquecidos"], todos = [...e.intercessoes, ...e.avatares]; assert.equal(new Set(todos.map(i => i._id)).size, todos.length);
  for (const { id } of D) assert.equal(new Set(e.intercessoes.filter(i => f(i).deus === id).map(i => f(i).intercessao + f(i).grau)).size, 6);
  for (const i of todos) { assert.match(i._id, /^[A-Za-z0-9]{16}$/); assert.ok(fs.existsSync(new URL(`../../modulos/reinos-esquecidos/${i.img.replace("modules/reinos-esquecidos/", "")}`, import.meta.url)), i.img); }
});
test("povos: completos, com busca e texto", () => {
  const P = ler("povos").povos; assert.ok(P.length > 50);
  for (const p of P) { assert.ok(R.GRUPOS_POVOS[p.grupo], p.id); assert.match(p.slug, /^[a-z-]+$/); assert.ok(R.descricaoPovo(p).length > 200, p.id); if (p.grupo === "humanos") assert.equal(p.tipo, "n"); }
  assert.ok(R.combinaPovo(P.find(p => p.id === "duergar"), "subterraneo")); assert.ok(!R.combinaPovo(P.find(p => p.id === "gnoll"), "elfo"));
});
test("cada escrita de Faerûn tem uma letra no Polyglot", () => { const l = JSON.parse(fs.readFileSync(new URL("../../modulos/reinos-esquecidos/dados/linguas.json", import.meta.url))); const sem = [...Object.values(l.novas), ...Object.values(l.nomes)].filter(x => !R.fonteDaEscrita(x[3])).map(x => x[3]); assert.deepEqual([...new Set(sem)], sem.length ? ["Nenhuma"] : []); });
