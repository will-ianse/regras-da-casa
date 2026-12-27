import { test } from "node:test";
import assert from "node:assert/strict";
import { lerNotas, notaNova, visiveis, filtrar, agruparPorDia, chaveDia, autores } from "../../modulos/regras-casa-cidade/scripts/anotacoes/regras.js";

const U = (id, notas) => ({ id, nome: `U${id}`, notas });
const dia = (d, h = 12) => new Date(2026, 11, d, h).getTime();

test("lerNotas tolera vazio e lixo", () => {
  assert.deepEqual(lerNotas(undefined), {});
  assert.deepEqual(lerNotas("xx"), {});
  assert.deepEqual(lerNotas('{"a":{"id":"a","texto":"oi"}}').a.texto, "oi");
});

test("nota nova", () => {
  const n = notaNova("n1", "  Achamos o mapa  ", "eu", { personagem: "Thrak", agora: 5 });
  assert.equal(n.texto, "Achamos o mapa");
  assert.equal(n.vis, "eu");
  assert.equal(n.criado, 5);
  assert.equal(notaNova("n2", "x", "qualquer").vis, "todos");
});

test("visíveis: privadas só do autor e do Mestre", () => {
  const us = [U("a", { 1: { id: "1", texto: "pub", vis: "todos", criado: 1 }, 2: { id: "2", texto: "priv", vis: "eu", criado: 2 } }),
              U("b", { 3: { id: "3", texto: "dele", vis: "todos", criado: 3 } })];
  assert.deepEqual(visiveis(us, "b", false).map(n => n.id).sort(), ["1", "3"]);
  assert.deepEqual(visiveis(us, "a", false).map(n => n.id).sort(), ["1", "2", "3"]);
  assert.deepEqual(visiveis(us, "gm", true).map(n => n.id).sort(), ["1", "2", "3"]);
  assert.equal(visiveis(us, "b", false).find(n => n.id === "1").autor, "a");
});

test("filtrar por autor, só minhas, privadas e busca sem acento", () => {
  const l = [
    { id: "1", autor: "a", vis: "todos", texto: "A Ameiko sumiu" },
    { id: "2", autor: "b", vis: "eu", texto: "Suspeito do Tsuto" },
    { id: "3", autor: "a", vis: "eu", texto: "Goblins na ponte", titulo: "Ponte" }
  ];
  assert.deepEqual(filtrar(l, { autor: "a" }).map(n => n.id), ["1", "3"]);
  assert.deepEqual(filtrar(l, { minhas: true, eu: "b" }).map(n => n.id), ["2"]);
  assert.deepEqual(filtrar(l, { privadas: true }).map(n => n.id), ["2", "3"]);
  assert.deepEqual(filtrar(l, { busca: "ameikó" }).map(n => n.id), ["1"]);
  assert.deepEqual(filtrar(l, { busca: "ponte goblins" }).map(n => n.id), ["3"]);
});

test("agrupar por dia, mais novas primeiro ou mais antigas", () => {
  const l = [{ id: "a", criado: dia(10, 9) }, { id: "b", criado: dia(12, 8) }, { id: "c", criado: dia(10, 20) }];
  const g = agruparPorDia(l);
  assert.equal(g.length, 2);
  assert.equal(g[0].dia, chaveDia(dia(12)));
  assert.deepEqual(g[1].notas.map(n => n.id), ["c", "a"]);
  const g2 = agruparPorDia(l, "antigas");
  assert.equal(g2[0].dia, chaveDia(dia(10)));
  assert.deepEqual(g2[0].notas.map(n => n.id), ["a", "c"]);
});

test("autores com contagem", () => {
  const l = [{ autor: "a" }, { autor: "a" }, { autor: "b" }];
  assert.deepEqual(autores(l), [{ id: "a", n: 2 }, { id: "b", n: 1 }]);
});

test("anotação presa a lugar ou data", async () => {
  const { lerOnde, chaveOnde, separar } = await import("../../modulos/regras-casa-cidade/scripts/anotacoes/regras.js");
  assert.equal(lerOnde({ k: "data", iso: "ontem" }), null); assert.equal(lerOnde({ k: "lugar", cena: "a" }), null);
  const t = { k: "lugar", cena: "c", id: "t", nome: "Triboar" }, d1 = { k: "data", iso: "0835-01-05" }, d2 = { k: "data", iso: "2026-01-05" };
  assert.equal(notaNova("x", "oi", "todos", { onde: t }).onde.nome, "Triboar"); assert.ok(!("onde" in notaNova("x", "oi")));
  const l = [{ id: "1", criado: 1, onde: t }, { id: "2", criado: 2 }, { id: "3", criado: 3, onde: d1 }, { id: "4", criado: 4, onde: d2 }, { id: "5", criado: 5, onde: t }], s = separar(l);
  assert.deepEqual([s.gerais.length, s.lugares.length, s.lugares[0].notas.map(n => n.id).join(), s.datas.map(x => x.onde.iso).join()], [1, 1, "5,1", "2026-01-05,0835-01-05"]);
  assert.equal(filtrar(l, { onde: chaveOnde(t) }).length, 2); assert.equal(filtrar(l, { busca: "triboar", extra: (o) => o.nome ?? "" }).length, 2);
});
