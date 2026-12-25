import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lerMoedas, textoMoedas, dividir, projecaoPublica, reordenar, ordenadas, visivel, inclinacao,
  aceitar, concluir, mudarEstado, escalar, textoRecompensa, folhaDe, missaoNova, muralNovo, prazoDe, venceram, normalizarImportada
} from "../../modulos/regras-casa-cidade/scripts/missoes/regras.js";

test("lerMoedas entende po, pp, pc, pl e número solto como po", () => {
  assert.equal(lerMoedas("15 po"), 1500);
  assert.equal(lerMoedas("2 po 5 pp 3 pc"), 253);
  assert.equal(lerMoedas("1 pl"), 1000);
  assert.equal(lerMoedas("7"), 700);
  assert.equal(lerMoedas("1,5 po"), 150);
  assert.equal(lerMoedas(""), 0);
  assert.equal(lerMoedas("lixo"), 0);
});

test("textoMoedas", () => {
  assert.equal(textoMoedas(1500), "15 po");
  assert.equal(textoMoedas(253), "2 po 5 pp 3 pc");
  assert.equal(textoMoedas(0), "");
});

test("dividir em partes iguais com sobra", () => {
  assert.deepEqual(dividir(1000, 3), { parte: 333, sobra: 1 });
  assert.deepEqual(dividir(500, 0), { parte: 0, sobra: 500 });
});

const dados = () => ({
  murais: {
    a: { id: "a", nome: "Dragão", aberto: true, ordem: 0, folha: "pergaminho", fundo: "" },
    b: { id: "b", nome: "Secreto", aberto: false, ordem: 1, folha: "papel", fundo: "" }
  },
  missoes: {
    m1: { id: "m1", mural: "a", ordem: 1, titulo: "Lobos", oculta: false, notas: "segredo", guia: { uuid: "J.1" }, dificuldade: "dura", estado: "aberta", aceitaPor: [], recompensas: [] },
    m2: { id: "m2", mural: "a", ordem: 0, titulo: "Oculta", oculta: true, estado: "aberta", aceitaPor: [], recompensas: [] },
    m3: { id: "m3", mural: "b", ordem: 0, titulo: "Fechado", oculta: false, estado: "aberta", aceitaPor: [], recompensas: [] }
  }
});

test("projeção pública: só murais abertos, sem ocultas, sem campos do Mestre", () => {
  const p = projecaoPublica(dados());
  assert.deepEqual(Object.keys(p.murais), ["a"]);
  assert.deepEqual(Object.keys(p.missoes), ["m1"]);
  assert.equal(p.missoes.m1.notas, undefined);
  assert.equal(p.missoes.m1.guia, undefined);
  assert.equal(p.missoes.m1.dificuldade, undefined);
  assert.equal(p.missoes.m1.oculta, undefined);
  assert.equal(p.missoes.m1.titulo, "Lobos");
});

test("ordenadas e reordenar", () => {
  const d = dados();
  assert.deepEqual(ordenadas(d.missoes, "a").map(m => m.id), ["m2", "m1"]);
  assert.deepEqual(reordenar(["x", "y", "z"], "z", "x"), ["z", "x", "y"]);
  assert.deepEqual(reordenar(["x", "y", "z"], "x", null), ["y", "z", "x"]);
  assert.deepEqual(reordenar(["x", "y"], "q", "x"), ["q", "x", "y"]);
});

test("visível: encerradas e minhas", () => {
  const m = { estado: "concluida", aceitaPor: [{ tipo: "ator", id: "A" }] };
  assert.equal(visivel(m, { encerradas: false }), false);
  assert.equal(visivel(m, { encerradas: true }), true);
  const ab = { estado: "aceita", aceitaPor: [{ tipo: "ator", id: "A" }] };
  assert.equal(visivel(ab, { minhas: true, meus: ["B"] }), false);
  assert.equal(visivel(ab, { minhas: true, meus: ["A"] }), true);
  assert.equal(visivel({ estado: "aceita", aceitaPor: [{ tipo: "grupo", id: "G" }] }, { minhas: true, meus: ["B"] }), true);
});

test("inclinação estável e pequena", () => {
  const a = inclinacao("abc");
  assert.equal(a, inclinacao("abc"));
  assert.ok(Math.abs(a) <= 2.5);
});

test("aceitar: carimba missão comum, registra só quem está na livre, sem repetir", () => {
  const quem = { tipo: "ator", id: "A", nome: "Thrak" };
  const m = aceitar({ estado: "aberta", aceitaPor: [] }, quem);
  assert.equal(m.estado, "aceita");
  assert.equal(aceitar(m, quem).aceitaPor.length, 1);
  const l = aceitar({ estado: "aberta", livre: true, aceitaPor: [] }, quem);
  assert.equal(l.estado, "aberta");
  assert.equal(l.aceitaPor[0].nome, "Thrak");
});

test("concluir: comum encerra, livre conta entregas e fica aberta", () => {
  assert.equal(concluir({ estado: "aceita" }, 1).estado, "concluida");
  const l = concluir({ estado: "aberta", livre: true, entregas: 2 }, 3);
  assert.equal(l.estado, "aberta");
  assert.equal(l.entregas, 5);
});

test("mudar estado: reabrir mantém quem aceitou; estado inválido dá erro", () => {
  const m = mudarEstado({ estado: "falhou", aceitaPor: [{ id: "A" }] }, "aberta");
  assert.equal(m.estado, "aberta");
  assert.equal(m.aceitaPor.length, 1);
  assert.throws(() => mudarEstado({ estado: "aberta" }, "xyz"));
});

test("escalar e texto da recompensa", () => {
  const r = { moedas: 100, itens: [{ nome: "Poção", qtd: 1 }], texto: "favor" };
  const x = escalar(r, 4);
  assert.equal(x.moedas, 400);
  assert.equal(x.itens[0].qtd, 4);
  assert.equal(r.moedas, 100);
  assert.equal(textoRecompensa(x), "4 po, 4× Poção, favor");
  assert.equal(textoRecompensa({ moedas: 0, itens: [], texto: "" }), "");
});

test("folha da missão: a dela ou a do mural", () => {
  assert.equal(folhaDe({ folha: "" }, { folha: "couro" }), "couro");
  assert.equal(folhaDe({ folha: "papiro" }, { folha: "couro" }), "papiro");
  assert.equal(folhaDe({}, null), "pergaminho");
});

test("novos começam com padrões", () => {
  const m = missaoNova("id1", "a", 3);
  assert.equal(m.estado, "aberta");
  assert.equal(m.ordem, 3);
  assert.equal(m.recompensas.length, 1);
  const mu = muralNovo("b", "Gatinha", 2);
  assert.equal(mu.aberto, false);
  assert.equal(mu.folha, "pergaminho");
});

test("posição automática em grade e tamanho limitado", async () => {
  const { posicaoAuto, limitarCaixa, TAM } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  assert.deepEqual(posicaoAuto(0, 4), { x: 24, y: 28, w: TAM.w, h: TAM.h });
  const p = posicaoAuto(5, 4);
  assert.equal(p.x, 24 + (TAM.w + 24));
  assert.equal(p.y, 28 + (TAM.h + 28));
  assert.deepEqual(limitarCaixa({ x: -10, y: 5.6, w: 50, h: 2000 }), { x: 0, y: 6, w: 140, h: 900 });
});

test("normalizar missão importada", async () => {
  const { normalizarImportada } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  const m = normalizarImportada({
    titulo: "  Orelhas de goblin ", texto: "Daviren paga…", livre: true, nivel: 1,
    quem: "Daviren Hosk", recompensas: [{ moedas: "5 pp", itens: [{ nome: "Healing Potion (Minor)", qtd: 2 }], texto: "favor" }, { moedas: "1 po" }],
    guia: "Guia - Orelhas", notas: "segredo", folha: "couro", escondida: false
  });
  assert.equal(m.titulo, "Orelhas de goblin");
  assert.equal(m.livre, true);
  assert.equal(m.nivel, "1");
  assert.equal(m.quemNome, "Daviren Hosk");
  assert.equal(m.recompensas.length, 2);
  assert.equal(m.recompensas[0].moedas, 50);
  assert.equal(m.recompensas[0].itens[0].qtd, 2);
  assert.equal(m.guiaNome, "Guia - Orelhas");
  assert.equal(m.folha, "couro");
  assert.equal(m.oculta, false);
  const n = normalizarImportada({ titulo: "", recompensa: { moedas: 300 }, folha: "xyz" });
  assert.equal(n.titulo, "Sem título");
  assert.equal(n.recompensas[0].moedas, 30000);
  assert.equal(n.folha, "");
  assert.equal(n.oculta, true);
});

test("avisos: novo, filtro por tipo e importação", async () => {
  const { missaoNova, visivel, normalizarImportada } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  const a = missaoNova("a1", "m", 0, "aviso");
  assert.equal(a.tipo, "aviso");
  assert.equal(a.titulo, "Novo aviso");
  assert.deepEqual(a.recompensas, []);
  assert.equal(missaoNova("x", "m").tipo, "missao");
  assert.equal(visivel(a, { tipo: "missoes" }), false);
  assert.equal(visivel(a, { tipo: "avisos" }), true);
  assert.equal(visivel({ estado: "aberta" }, { tipo: "avisos" }), false);
  assert.equal(visivel({ estado: "aberta" }, { tipo: "tudo" }), true);
  const n = normalizarImportada({ tipo: "aviso", titulo: "Festival" });
  assert.equal(n.tipo, "aviso");
  assert.deepEqual(n.recompensas, []);
  assert.equal(normalizarImportada({ titulo: "x" }).tipo, "missao");
});

test("zoom do quadro pela largura", async () => {
  const { escalaJanela } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  assert.equal(escalaJanela(1040), 1);
  assert.equal(escalaJanela(2080), 2);
  assert.equal(escalaJanela(200), 0.6);
  assert.equal(escalaJanela(9000), 2.5);
});

test("nível escondido dos jogadores (por missão ou pelo mural)", async () => {
  const { projecaoPublica, normalizarImportada } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  const d = {
    murais: { a: { id: "a", aberto: true }, b: { id: "b", aberto: true, nivelOculto: true } },
    missoes: {
      m1: { id: "m1", mural: "a", nivel: "2", nivelOculto: true },
      m2: { id: "m2", mural: "a", nivel: "3" },
      m3: { id: "m3", mural: "b", nivel: "4" }
    }
  };
  const p = projecaoPublica(d);
  assert.equal(p.missoes.m1.nivel, undefined);
  assert.equal(p.missoes.m1.nivelOculto, undefined);
  assert.equal(p.missoes.m2.nivel, "3");
  assert.equal(p.missoes.m3.nivel, undefined);
  assert.equal(p.murais.b.nivelOculto, undefined);
  assert.equal(normalizarImportada({ titulo: "x", nivelOculto: true }).nivelOculto, true);
});

test("mural fechado: jogadores só recebem as missões aceitas", async () => {
  const { projecaoPublica, estadoMural, visivel } = await import("../../modulos/regras-casa-cidade/scripts/missoes/regras.js");
  assert.equal(estadoMural({ aberto: true }), "aberto");
  assert.equal(estadoMural({ aberto: false }), "oculto");
  assert.equal(estadoMural({ estado: "fechado", aberto: false }), "fechado");
  const d = {
    murais: { f: { id: "f", estado: "fechado" }, o: { id: "o", estado: "oculto" } },
    missoes: {
      a: { id: "a", mural: "f", aceitaPor: [{ tipo: "ator", id: "A" }] },
      b: { id: "b", mural: "f", aceitaPor: [] },
      c: { id: "c", mural: "f", tipo: "aviso", aceitaPor: [] },
      d: { id: "d", mural: "o", aceitaPor: [{ tipo: "ator", id: "A" }] }
    }
  };
  const p = projecaoPublica(d);
  assert.deepEqual(Object.keys(p.murais), ["f"]);
  assert.equal(p.murais.f.estado, "fechado");
  assert.deepEqual(Object.keys(p.missoes), ["a"]);
  const m = { estado: "aceita", aceitaPor: [{ tipo: "ator", id: "A" }] };
  assert.equal(visivel(m, { fechado: true, meus: ["B"] }), false);
  assert.equal(visivel(m, { fechado: true, meus: ["A"] }), true);
});

test("prazo com data: quanto falta e o dia do prazo ainda vale", () => {
  const m = { prazoDia: "2007-12-31", estado: "aceita" };
  assert.equal(prazoDe(m, "2007-12-29").texto, "faltam 2 dias"); assert.equal(prazoDe(m, "2007-12-30").texto, "vence amanhã"); assert.equal(prazoDe(m, "2007-12-31").texto, "vence hoje"); assert.equal(prazoDe(m, "2008-01-03").texto, "venceu há 3 dias");
  assert.equal(prazoDe({ ...m, estado: "concluida" }, "2008-01-03"), null); assert.equal(prazoDe({ estado: "aberta" }, "2008-01-03"), null);
});
test("vence uma vez só, quando o dia termina, e só o que está correndo", () => {
  const l = { a: { id: "a", prazoDia: "2007-12-31", estado: "aberta" }, b: { id: "b", prazoDia: "2007-12-31", estado: "concluida" }, c: { id: "c", prazoDia: "2008-01-20", estado: "aceita" } }, v = (de, ate) => venceram(l, de, ate).map(x => x.id);
  assert.deepEqual(v("2007-12-30", "2007-12-31"), []); assert.deepEqual(v("2007-12-31", "2008-01-01"), ["a"]); assert.deepEqual(v("2008-01-01", "2008-01-02"), []); assert.deepEqual(v("2007-12-29", "2008-02-01"), ["a", "c"]);
});
test("data só do Mestre não vai para os jogadores", () => {
  const mu = { ...muralNovo("m", "M"), estado: "aberto" }, x = (o) => ({ ...missaoNova("q", "m"), oculta: false, prazoDia: "2007-12-31", ...o });
  assert.equal(projecaoPublica({ murais: { m: mu }, missoes: { q: x({}) } }).missoes.q.prazoDia, "2007-12-31"); const s = projecaoPublica({ murais: { m: mu }, missoes: { q: x({ prazoDiaOculto: true }) } }).missoes.q; assert.ok(!("prazoDia" in s) && !("prazoDiaOculto" in s));
});
test("importar aceita prazo em dias", () => { assert.equal(normalizarImportada({ prazoDias: 10 }).prazoDias, 10); assert.equal(normalizarImportada({}).prazoDias, null); });
