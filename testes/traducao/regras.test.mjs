import test from "node:test"; import assert from "node:assert/strict"; import * as R from "../../modulos/regras-casa-traducao/scripts/traducao/regras.js";
const T = `<p>If it fails, it's @UUID[Compendium.pf2e.conditionitems.Item.xYT]{Slowed 1} and takes @Damage[(2d6+4)[fire],1d6[persistent,fire]] damage. DC @Check[fortitude|dc:20] in [[/gmr 1d4 #Rounds]]{1d4 rounds}.</p>`;
test("protege e devolve comandos, mesmo com colchetes dentro", () => {
  const p = R.proteger(T); assert.equal(p.guardados.length, 4); assert.equal(p.guardados[1], "@Damage[(2d6+4)[fire],1d6[persistent,fire]]"); assert.match(p.texto, /<x0>Slowed 1<\/x0>.*<x1\/>.*<x3>1d4 rounds<\/x3>/); assert.equal(R.devolver(p.texto, p.texto, p.guardados), T);
  const pt = R.devolver(p.texto, "<p>Se falhar, sofre <x1/> de dano e fica <x0>lento 1</x0>. CD <x2/> por <x3>1d4 rodadas</x3>.</p>", p.guardados); assert.match(pt, /@UUID\[Compendium\.pf2e\.conditionitems\.Item\.xYT\]\{lento 1\}/);
});
test("recusa tradução estragada", () => {
  const p = R.proteger(T); for (const ruim of ["", "<p>sem nada</p>", p.texto.replace("<x1/>", ""), p.texto.replace("<x1/>", "<x1/><x1/>"), p.texto.replace("<p>", "<div>"), p.texto.replace("<x1/>", "<x1/> @UUID[x]"), p.texto + "<script>1</script>", p.texto.replace("<p>", "<p onclick=1>")]) assert.equal(R.devolver(p.texto, ruim, p.guardados), null, ruim.slice(0, 60));
});
test("mesma chave com espaços diferentes", () => { assert.equal(R.chave("<p>a  b</p>\n"), R.chave("<p>a b</p>")); assert.notEqual(R.chave("ab"), R.chave("ba")); });
test("só manda o que é inglês", () => {
  for (const s of [T, "<p>30 feet.</p>", "Petrifying Glance", "Jaws", "<p>A basilisk prefers to eat petrified flesh.</p>"]) assert.ok(R.ehIngles(s), s);
  for (const s of ["<p>O basilisco é um réptil de mau humor.</p>", "<p>Uma adaga velha, sem fio.</p>", "2d6", "@UUID[a.b]", "", "<p>12 (3)</p>", "<p>Efeito da poção no alvo</p>"]) assert.ok(!R.ehIngles(s), s);
});
test("lotes e pedido", () => { assert.deepEqual(R.lotes([5, 5, 5].map((n, i) => ({ id: i, texto: "x".repeat(n) })), 10).map(l => l.length), [2, 1]); const p = R.pedido([{ id: "0", tipo: "texto", texto: "the target is off-guard" }]); assert.match(p.system_instruction.parts[0].text, /off-guard = desprevenido/); assert.doesNotMatch(p.system_instruction.parts[0].text, /Thievery/); });
test("lê resposta inteira, com cerca e cortada", () => {
  const r = (t) => R.lerResposta({ candidates: [{ content: { parts: [{ text: "pensando", thought: true }, { text: t }] } }] }); assert.equal(r('[{"id":"0","t":"oi"}]').get("0"), "oi"); assert.equal(r('```json\n[{"id":"0","t":"oi"}]\n```').get("0"), "oi"); const c = r('[{"id":"0","t":"diz \\"oi\\""},{"id":"1","t":"cort'); assert.equal(c.get("0"), 'diz "oi"'); assert.equal(c.size, 1); assert.throws(() => R.lerResposta({ promptFeedback: { blockReason: "SAFETY" } }), /recusou/);
});
test("erros e modelo", () => {
  assert.equal(R.erroDe(429, { error: { details: [{ retryDelay: "8s" }] } }).espera, 8); assert.ok(R.erroDe(429, { error: { details: [{ quotaId: "GenerateRequestsPerDayPerProject" }] } }).para); assert.match(R.erroDe(400, { error: { message: "API key not valid" } }).msg, /chave/);
  assert.equal(R.escolherModelo(["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-pro-preview", "gemini-3.1-flash-image-preview", "gemini-2.5-flash"]), "gemini-3.8-flash"); assert.equal(R.escolherModelo(["gemini-4-carbon", "gemini-pro-latest", "gemini-4-neon", "gemini-3.8-flash", "gemini-4-hydrogen"]), "gemini-4-hydrogen"); assert.equal(R.escolherModelo(["gemini-4-carbon"]), "");
});
test("reservas quando o modelo está lotado", () => { assert.deepEqual(R.reservas(["gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-omni-flash-preview", "gemini-2.5-flash", "gemini-pro-latest"], "gemini-flash-latest"), ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]); });
test("nome devolvido igual volta para tentar de novo", () => { assert.ok(R.nomeIgual("Witticism", "Witticism")); assert.ok(!R.nomeIgual("Goblin", "Goblin", true)); assert.ok(R.nomeIgual("Palm an Object", "Palm an Object", true)); assert.ok(!R.nomeIgual("Trip", "Derrubar")); });
test("marca inventada pelo Gemini some e a palavra fica", () => { assert.equal(R.devolver("<p>You are sickened.</p>", "<p>Você fica <x0>enjoado</x0>.</p>", []), "<p>Você fica enjoado.</p>"); });
test("reservas: melhores primeiro, nunca os pagos", () => { assert.deepEqual(R.reservas(["gemini-3.5-flash-lite", "gemini-4-carbon", "gemini-3.6-flash", "gemini-helium", "gemini-3.1-pro-preview", "gemini-4-hydrogen", "gemini-4-argon"], ""), ["gemini-4-hydrogen", "gemini-3.6-flash", "gemini-helium", "gemini-3.5-flash-lite"]); });
test("nomes já traduzidos entram no pedido", () => { const n = R.termosDoLote([{ tipo: "texto", texto: "<p>Cast <x0>Fireball</x0> or <x1>Nada</x1>.</p>" }], (x) => ({ Fireball: "Bola de Fogo" })[x]); assert.equal(n, "Fireball = Bola de Fogo"); assert.match(R.pedido([{ id: "0", tipo: "texto", texto: "a" }], { nomes: n }).system_instruction.parts[0].text, /Fireball = Bola de Fogo/); });
test("hora de renovar a cota", () => { assert.equal(R.ateRenovar(new Date("2026-12-23T20:00:00Z")), 12 * 3600 + 180); });
import { naTela } from "../../modulos/regras-casa-traducao/scripts/traducao/regras.js";
test("Medium: tamanho é Médio, arquétipo é Médium", () => {
  const n = new Map([["Medium", "Médium"], ["Fire", "Fogo"]]);
  assert.equal(naTela("Medium", n), "Médio"); assert.equal(naTela("Medium", n, { titulo: true }), "Médium"); assert.equal(naTela("Medium", n, { tamanho: true }), "Médio");
  assert.equal(naTela("Large", n), null); assert.equal(naTela("Large", n, { tamanho: true }), "Grande"); assert.equal(naTela("Fire", n), "Fogo");
});

test("daga vira adaga, sem mexer em outras palavras", async () => {
  const { semDaga } = await import("../../modulos/regras-casa-traducao/scripts/traducao/regras.js");
  assert.equal(semDaga("Daga do Clã"), "Adaga do Clã"); assert.equal(semDaga("duas dagas e uma adaga"), "duas adagas e uma adaga"); assert.equal(semDaga("Adaga de Clã"), "Adaga do Clã"); assert.equal(semDaga("Bodagar"), "Bodagar");
});
test("rótulos: acha o que falta e só aceita tradução com as mesmas lacunas", async () => {
  const { planas, rotulosFaltando, rotuloBom, ehRotuloCurto } = await import("../../modulos/regras-casa-traducao/scripts/traducao/regras.js");
  const en = planas({ A: { B: "Level {n}", C: "Hello" }, SF2E: { X: "Laser" }, L: "Hag Lore" });
  assert.deepEqual(rotulosFaltando(en, { "A.C": "Oi" }).map(x => x[0]), ["A.B"]); assert.ok(rotuloBom("Level {n}", "Nível {n}")); assert.ok(!rotuloBom("Level {n}", "Nível")); assert.ok(!ehRotuloCurto("Level {n}"));
});
test("arquivo de idioma: comandos e ligações iguais aos do inglês", async () => {
  const fs = await import("node:fs"); const { planas } = await import("../../modulos/regras-casa-traducao/scripts/traducao/regras.js");
  const pt = planas(JSON.parse(fs.readFileSync(new URL("../../modulos/regras-casa-traducao/idioma/pt-BR.json", import.meta.url))));
  assert.equal(pt["PF2E.TraitHumanoid"], "Humanoide"); assert.equal(pt["PF2E.TraitDeadlyD10"], "Mortal d10"); assert.equal(pt["PF2E.Nationality"], "Nacionalidade"); assert.ok(Object.keys(pt).length > 7500); assert.ok(!Object.values(pt).some(v => /<script|javascript:/i.test(v)));
});
test("nomes por partes e distâncias", () => {
  const n = (x) => ({ "Virtuosic Performer": "Artista Virtuoso", Singing: "Canto" })[x]; assert.equal(R.porPartes("Virtuosic Performer (Singing)", n), "Artista Virtuoso (Canto)"); assert.equal(R.porPartes("Virtuosic Performer (Barkeep)", n), "Artista Virtuoso (Barkeep)"); assert.equal(R.porPartes("120 feet", n), "120 pés"); assert.equal(R.porPartes("touch", n), "toque"); assert.equal(R.porPartes("Outro (Coisa)", n), null);
});
