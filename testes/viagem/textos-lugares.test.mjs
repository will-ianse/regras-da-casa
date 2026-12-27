import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { conferir, norma, PINOS } from "../../modulos/rotr-sistemas-casa/scripts/viagem/lugares.js";
const D = new URL("../../modulos/reinos-esquecidos/", import.meta.url), m = JSON.parse(fs.readFileSync(new URL("module.json", D))), js = m.flags["rotr-sistemas-casa"].lugares.map(f => JSON.parse(fs.readFileSync(new URL(f, D))));
test("arquivos de lugares: formato, nomes sem repetição e links que existem", () => {
  const todos = js.flatMap(j => { const r = conferir(j); assert.deepEqual(r.erros, []); return r.lugares; }), nomes = new Set(todos.map(l => norma(l.nome))); assert.equal(nomes.size, todos.length);
  for (const l of todos) { assert.ok(l.tipo in PINOS && l.resumo && l.texto.length && l.mestre.length, l.nome); for (const [, a] of [...l.texto, ...l.mestre].join(" ").matchAll(/\[\[([^\]|]+)/g)) assert.ok(nomes.has(norma(a)), `${l.nome}: ${a}`); }
});
test("cidades com população e raças no mesmo padrão, somando 100", () => {
  for (const l of js.flatMap(j => j.lugares)) { const r = l.dados?.["Raças"]; if (!r) { assert.ok(!["cidade", "porto"].includes(l.tipo), `${l.nome} sem raças`); continue; } assert.ok(l.dados["População"], l.nome); const n = [...r.matchAll(/(\d+)%/g)].map(x => Number(x[1])); assert.equal(n.reduce((a, b) => a + b, 0), 100, `${l.nome}: ${r}`); }
});
test("terras: todo pino novo tem lugar no mapa, e nenhum fica em cima de outro", () => {
  const l = js.find(j => /matas, serras/.test(j.mapa)).lugares; assert.ok(l.length > 90); for (const x of l) assert.ok(x.pos?.length === 2 && x.pos.every(v => v > 0 && v < 1), x.nome);
  for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) assert.ok(Math.hypot((l[i].pos[0] - l[k].pos[0]) * 10000, (l[i].pos[1] - l[k].pos[1]) * 7134) > 35, `${l[i].nome} e ${l[k].nome}`);
});
test("lugares com posição não ficam em cima uns dos outros, entre arquivos", () => {
  const l = js.flatMap(j => j.lugares).filter(x => x.pos); assert.ok(l.length > 115);
  for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) assert.ok(Math.hypot((l[i].pos[0] - l[k].pos[0]) * 10000, (l[i].pos[1] - l[k].pos[1]) * 7134) > 35, `${l[i].nome} e ${l[k].nome}`);
});
