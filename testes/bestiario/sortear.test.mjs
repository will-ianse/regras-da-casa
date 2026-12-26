import test from "node:test"; import assert from "node:assert/strict";
import { sortearOpcoes, porTema, temaDe } from "../../modulos/regras-casa-bestiario/scripts/bestiario/regras.js";
const I = [["fraq:fire", "fraq"], ["res:_nenhuma", "res"], ["acao:a", "acao"], ["acao:b", "acao"], ["atq:1", "atq"], ["atqd:1", "atqd"], ["ca", "lado"], ["atr:str", "atr"], ["nome", "nome"], ["traco:x", "traco"]].map(([k, bloco]) => ({ k, bloco, txt: k }));
test("sorteia assuntos diferentes e pula o que não ajuda", () => {
  for (let v = 0; v < 60; v++) { const r = sortearOpcoes(I, {}, 4), t = r.map(k => temaDe(I.find(i => i.k === k))); assert.equal(new Set(r).size, 4); assert.equal(new Set(t).size, 4); assert.ok(!r.some(k => /nenhuma|atr|traco|atqd/.test(k))); }
});
test("não repete o já revelado; pede mais do que há e para", () => { const r = sortearOpcoes(I, { nome: 1, ca: 1 }, 9); assert.deepEqual(r.sort(), ["acao:a", "acao:b", "atq:1", "fraq:fire"]); assert.deepEqual(sortearOpcoes([], {}, 3), []); });
test("sortear outras troca enquanto houver", () => { const r = sortearOpcoes(I, {}, 3, { fora: ["fraq:fire", "ca", "nome"] }); assert.ok(!r.includes("fraq:fire") && !r.includes("ca")); assert.equal(sortearOpcoes(I, {}, 6, { fora: I.map(i => i.k) }).length, 6); });
test("todo item cai num assunto", () => assert.equal(porTema(I).reduce((n, t) => n + t.itens.length, 0), I.length));
