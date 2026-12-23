import { test } from "node:test";
import assert from "node:assert/strict";
import {
  numeroDoNome, atoresNoTexto, lojasNoTexto, juntar, conhece, ordenarLocais, combina,
  zoomEm, caber, permissaoLiberada, fotoPermissao, ninguemConhece, tipoPeloNome, localNovo
} from "../../modulos/regras-casa-cidade/scripts/cidades/regras.js";

test("numeroDoNome tira o número do começo", () => {
  assert.deepEqual(numeroDoNome("25. Serraria de Sandpoint"), { numero: 25, nome: "Serraria de Sandpoint" });
  assert.deepEqual(numeroDoNome("41 - Boutique"), { numero: 41, nome: "Boutique" });
  assert.deepEqual(numeroDoNome("Área 12: Catedral"), { numero: 12, nome: "Catedral" });
  assert.deepEqual(numeroDoNome("Velha Luz"), { numero: null, nome: "Velha Luz" });
  assert.deepEqual(numeroDoNome("1000 Olhos"), { numero: null, nome: "1000 Olhos" });
});

test("atoresNoTexto acha links de ator em todas as formas", () => {
  const html = `<p>@UUID[Actor.abcdefghijklmnop]{Ibor} e @Actor[ABCDEFGHIJKLMNOP] e <a data-uuid="Actor.zzzzzzzzzzzzzzzz">Z</a> e @UUID[Actor.abcdefghijklmnop]</p>`;
  assert.deepEqual(atoresNoTexto(html), ["abcdefghijklmnop", "ABCDEFGHIJKLMNOP", "zzzzzzzzzzzzzzzz"]);
  assert.deepEqual(atoresNoTexto(""), []);
});

test("lojasNoTexto acha @Loja", () => {
  assert.deepEqual(lojasNoTexto("@Loja[savah]{Arsenal} e @Loja[savah] @Loja[vinder]"), ["savah", "vinder"]);
});

test("juntar soma o automático com os ajustes", () => {
  assert.deepEqual(juntar(["a", "b"], ["c", "a"], ["b"]), ["a", "c"]);
  assert.deepEqual(juntar(), []);
});

test("conhece: todos, por jogador e visão do Mestre", () => {
  const l = { revelado: { todos: false, usuarios: ["u1"] } };
  assert.equal(conhece(l, "u1"), true);
  assert.equal(conhece(l, "u2"), false);
  assert.equal(conhece(l, "u2", true), true);
  assert.equal(conhece({ revelado: { todos: true } }, "u9"), true);
  assert.equal(ninguemConhece(l.revelado), false);
  assert.equal(ninguemConhece({ todos: false, usuarios: [] }), true);
});

test("ordenarLocais: número, depois nome; sem número no fim", () => {
  const r = ordenarLocais([{ numero: null, nome: "B" }, { numero: 25, nome: "S" }, { numero: 3, nome: "C" }, { numero: null, nome: "A" }]);
  assert.deepEqual(r.map(l => l.nome), ["C", "S", "A", "B"]);
});

test("combina busca sem acento em número e nome", () => {
  const l = { numero: 25, nome: "Serraria de Sandpoint", tipo: "loja" };
  assert.equal(combina(l, "serraria 25"), true);
  assert.equal(combina(l, "SERRÁRIA"), true);
  assert.equal(combina(l, "catedral"), false);
  assert.equal(combina(l, ""), true);
});

test("zoomEm mantém o ponto sob o cursor", () => {
  const cam = { x: 0, y: 0, z: 1 };
  const n = zoomEm(cam, 2, 100, 50);
  assert.deepEqual(n, { z: 2, x: -100, y: -50 });
  assert.equal(zoomEm(cam, 100, 0, 0).z, 6);
});

test("caber centraliza a imagem na área", () => {
  assert.deepEqual(caber(1000, 500, 500, 500), { z: 0.5, x: 0, y: 125 });
});

test("permissaoLiberada parte da foto e só aumenta", () => {
  const foto = fotoPermissao({ default: 0, gm: 3, u2: 1 });
  assert.deepEqual(foto, { default: 0, usuarios: { gm: 3, u2: 1 } });
  assert.deepEqual(permissaoLiberada(foto, { todos: false, usuarios: ["u1", "u2"] }), { default: 0, gm: 3, u2: 2, u1: 2 });
  assert.deepEqual(permissaoLiberada(foto, { todos: true, usuarios: [] }), { default: 2, gm: 3, u2: 1 });
  assert.deepEqual(permissaoLiberada(fotoPermissao({ default: 3 }), { todos: true }), { default: 3 });
});

test("tipoPeloNome adivinha pelo nome", () => {
  assert.equal(tipoPeloNome("Catedral de Sandpoint"), "templo");
  assert.equal(tipoPeloNome("O Dragão Enferrujado"), "taverna");
  assert.equal(tipoPeloNome("Boutique de Sandpoint"), "loja");
  assert.equal(tipoPeloNome("Guarnição de Sandpoint"), "governo");
  assert.equal(tipoPeloNome("A Velha Luz"), "marco");
  assert.equal(tipoPeloNome("Algo"), "outro");
});

test("localNovo começa escondido e fora do mapa", () => {
  const l = localNovo("x", { nome: "A", numero: 1 });
  assert.equal(l.x, null);
  assert.equal(l.revelado.todos, false);
  assert.deepEqual(l.revelado.usuarios, []);
});
