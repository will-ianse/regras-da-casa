import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { conferir, norma, PINOS } from "../../modulos/rotr-sistemas-casa/scripts/viagem/lugares.js";
const D = new URL("../../modulos/reinos-esquecidos/", import.meta.url), m = JSON.parse(fs.readFileSync(new URL("module.json", D))), js = m.flags["rotr-sistemas-casa"].lugares.map(f => JSON.parse(fs.readFileSync(new URL(f, D))));
test("arquivos de lugares: formato, nomes sem repetição e links que existem", () => {
  const todos = js.flatMap(j => { const r = conferir(j); assert.deepEqual(r.erros, []); return r.lugares; }), nomes = new Set(todos.map(l => norma(l.nome))); assert.equal(nomes.size, todos.length);
  for (const l of todos) { assert.ok(l.tipo in PINOS && l.resumo && l.texto.length && l.mestre.length, l.nome); for (const [, a] of [...l.texto, ...l.mestre].join(" ").matchAll(/\[\[([^\]|]+)/g)) assert.ok(nomes.has(norma(a)), `${l.nome}: ${a}`); }
});
