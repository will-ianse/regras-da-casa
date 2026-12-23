import test from "node:test"; import assert from "node:assert/strict"; import { palpite, tipoQueVale, todosTipos } from "../../modulos/regras-casa-cidade/scripts/diario/tipos.js"; import * as A from "../../modulos/regras-casa-cidade/scripts/diario/abas.js";
const p = (nome, o = {}) => palpite({ nome, ...o })?.tipo ?? null;
test("palpite pelo nome, número, pasta e texto", () => {
  assert.equal(p("Sessão 8: a mansão"), "sessoes"); assert.equal(p("Carta do Tsuto"), "cartas"); assert.equal(p("41. Boutique de Sandpoint"), "lojas"); assert.equal(p("25. Coisa Qualquer"), "locais"); assert.equal(p("Two Knight Brewery"), "lojas"); assert.equal(p("Mapa de Varisia"), "mapas");
  assert.equal(p("Ameiko", { pastas: ["NPCs", "Sandpoint"] }), "pessoas"); assert.equal(p("xyz", { texto: "<p>Querido irmão,</p>" }), "cartas"); assert.equal(p("xyz"), null); assert.equal(p("Sessão 1", { dica: "missoes" }), "missoes");
});
test("vale o do diário, depois a pasta mais próxima", () => { assert.equal(tipoQueVale("a", ["b"]), "a"); assert.equal(tipoQueVale("", [null, "c", "d"]), "c"); assert.equal(todosTipos([{ id: "x", nome: "X" }]).at(-2).id, "x"); });
test("diário com tipo abre no grupo dele, que some quando esvazia", () => {
  const g = { id: "t-lojas", nome: "Lojas" }; let e = A.abrir(A.estadoVazio(), "a"); e = A.abrir(e, "b", { grupo: g }); assert.equal(e.grupo, "t-lojas"); e = A.abrir(e, "c", { grupo: g }); assert.equal(e.grupos.length, 1); assert.equal(e.abas.find(x => x.id === "a").grupo, null);
  e = A.normalizarEstado(JSON.parse(JSON.stringify(e))); e = A.fechar(A.fechar(e, "b"), "c"); assert.deepEqual(e.grupos, []); assert.equal(e.grupo, null);
  e = A.arrumarPorTipo(A.abrir(e, "a"), u => u === "a" ? g : null); assert.equal(e.abas[0].grupo, "t-lojas"); assert.equal(e.grupo, "t-lojas");
});
