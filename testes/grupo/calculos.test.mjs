import * as c from "../../modulos/regras-casa-grupo/scripts/grupo/calculos.js";
import assert from "node:assert";
const v=c.horariosDaVigilia([["a"],["b"],["c"],["d"]],{inicio:"22:00",horas:8,pessoas:["a","b","c","d"]});
assert.equal(v.totalTxt,"10h40"); assert.equal(v.fim,"08:40"); assert.equal(v.turnos[1].de,"00:40");
const v2=c.horariosDaVigilia([["a"],["b","c"],["d"]],{inicio:"22:00"}); assert.equal(v2.totalTxt,"12h"); assert.equal(v2.turnoTxt,"4h");
const v3=c.horariosDaVigilia([["a"]],{}); assert.deepEqual(v3.impossivel,["a"]);
assert.equal(c.minutosDe("7h05"),425); assert.equal(c.minutosDe("25:00"),null);
const t=c.calcularViagem({distancia:48,pes:30}); assert.equal(t.mph,3); assert.equal(t.milhasDia,24); assert.equal(t.texto,"2 dias");
const t2=c.calcularViagem({distancia:50,pes:30,terreno:"dificil"}); assert.equal(t2.mph,1.5); assert.equal(t2.texto,"4 dias e 1h20");
const t3=c.calcularViagem({distancia:160,unidade:"km",pes:40,horasDia:24}); assert.equal(t3.texto,"1 dia e 1h");
console.log("ok", t3);
{ const p = [{ id: "e" }, { id: "n" }, { id: "w" }], ids = (l) => l.map(a => a.id).join("");
  assert.equal(ids(c.naOrdem(p, [])), "enw"); assert.equal(ids(c.naOrdem(p, ["w", "e"])), "wen"); assert.equal(ids(c.naOrdem(p, ["x", "n"])), "new");
  assert.deepEqual(c.trocarOrdem(["e", "n", "w"], "n", -1), ["n", "e", "w"]); assert.equal(c.trocarOrdem(["e", "n"], "e", -1), null); assert.equal(c.trocarOrdem(["e"], "x", 1), null); }
