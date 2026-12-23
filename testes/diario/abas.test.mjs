import test from "node:test"; import assert from "node:assert/strict"; import * as A from "../../modulos/regras-casa-cidade/scripts/diario/abas.js";
test("grupos de abas", () => {
  let e = A.normalizarEstado({ abas: [{ uuid: "a" }, { uuid: "b" }], ativa: "a" }); assert.equal(e.grupo, null); assert.deepEqual(e.grupos, []);
  e = A.criarGrupo(e, "g", "Lojas"); assert.equal(e.grupo, "g"); assert.equal(e.ativa, null);
  e = A.abrir(e, "c"); assert.equal(e.abas.find(a => a.id === "c").grupo, "g"); e = A.abrir(e, "d"); e = A.abrir(e, "a"); assert.equal(e.grupo, null); assert.equal(e.ativa, "a");
  e = A.focarGrupo(e, "g"); assert.equal(e.ativa, "d"); e = A.fechar(e, "d"); assert.equal(e.ativa, "c"); e = A.fechar(e, "c"); assert.equal(e.ativa, null); assert.equal(e.grupo, "g");
  e = A.porNoGrupo(e, "b", "g"); assert.equal(e.ativa, null); e = A.focarGrupo(e, "g"); assert.equal(e.ativa, "b"); const s = A.normalizarEstado(JSON.parse(JSON.stringify(e))); assert.equal(s.grupo, "g"); assert.equal(s.abas.find(a => a.id === "b").grupo, "g");
  e = A.removerGrupo(e, "g"); assert.equal(e.abas.length, 2); assert.ok(e.abas.every(a => !a.grupo)); assert.equal(e.grupo, null);
});
test("quem desvia para a aba", () => { assert.ok(A.deveDesviar({ pode: true, ligado: true, force: true })); assert.ok(!A.deveDesviar({ pode: false, ligado: true, force: true })); });
