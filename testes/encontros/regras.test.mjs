import test from "node:test"; import assert from "node:assert/strict";
import { papelDe, marcaDe, MEDIANAS } from "../../modulos/regras-casa-oficina/scripts/encontros/papeis.js";
import { media, alcanceDe } from "../../modulos/regras-casa-oficina/scripts/encontros/leitura.js";
import { inundar, estreita, posicionar, nivelAjustado, chave } from "../../modulos/regras-casa-oficina/scripts/encontros/posicoes.js";
const base = (n, o = {}) => ({ nivel: n, ca: MEDIANAS[n][0], pv: MEDIANAS[n][1], vel: 25, furt: 0, perto: MEDIANAS[n][4], longe: 0, alcance: 0, magias: 0, truques: 0, apoio: 0, ...o });
test("papéis: casos claros", () => {
  assert.equal(papelDe(base(1, { ca: 18, reacao: true })).papel, "frente"); assert.equal(papelDe(base(1, { vel: 35, furtivo: true })).papel, "flanqueador");
  assert.equal(papelDe(base(2, { longe: 9, perto: 5, alcance: 100 })).papel, "atirador"); assert.equal(papelDe(base(5, { magias: 9, truques: 3, perto: 6 })).papel, "conjurador");
  assert.ok(papelDe(base(3)).segundo, "ficha sem destaque pede conferência"); assert.ok(papelDe(base(3)).motivos.length); assert.ok(papelDe(base(20, {})).papel); assert.ok(papelDe({ ...base(20), nivel: 27 }).papel);
});
test("chefe e lacaio pelo nível do grupo", () => { assert.equal(marcaDe(7, 5), "chefe"); assert.equal(marcaDe(2, 5), "lacaio"); assert.equal(marcaDe(5, 5), null); assert.equal(marcaDe(5, null), null); });
test("média do dano, alcance e elite", () => { assert.equal(media("2d6 + 4"), 11); assert.equal(media("1d4-1"), 1.5); assert.equal(alcanceDe({ system: { range: { increment: 60 } } }), 60); assert.equal(alcanceDe({ system: { traits: { value: ["thrown-20"] } } }), 20); assert.deepEqual([nivelAjustado(0, 1), nivelAjustado(3, 1), nivelAjustado(1, -1)], [2, 4, -1]); });
// Mapa de texto: # parede, E entrada
function mapa(t) {
  const L = t.trim().split("\n").map(x => x.trim()), livre = (x, y) => !!L[y]?.[x] && L[y][x] !== "#", passa = (a, b) => livre(...b) && (a[0] === b[0] || a[1] === b[1] || (livre(a[0], b[1]) && livre(b[0], a[1])));
  let entrada; L.forEach((l, y) => [...l].forEach((c, x) => { if (c === "E") entrada = [x, y]; })); const g = inundar(entrada, passa, 200); let r = g.next(); while (!r.done) r = g.next();
  const ve = (x, y) => { const n = Math.max(Math.abs(x - entrada[0]), Math.abs(y - entrada[1])) * 4; for (let i = 1; i < n; i++) if (!livre(Math.round(entrada[0] + (x - entrada[0]) * i / n), Math.round(entrada[1] + (y - entrada[1]) * i / n))) return 0; return 4; };
  for (const c of r.value.values()) { c.ve = ve(c.x, c.y); c.estreita = estreita(c, passa); } return { cels: r.value, passa, entrada };
}
const SALA = `
####################
#..................#
#..................#
#........##........#
E........##........#
#..................#
#..................#
#...###............#
#...#..............#
####################`;
const gente = [{ id: "f1", papel: "frente" }, { id: "f2", papel: "frente" }, { id: "a", papel: "atirador", alcance: 60 }, { id: "c", papel: "conjurador" }, { id: "q", papel: "flanqueador" }, { id: "x", papel: "frente", marca: "chefe", tam: 2 }];
test("em guarda: frente antes de quem atira; ninguém junto, em parede ou perto demais", () => {
  const { cels, passa, entrada } = mapa(SALA), { pos, avisos } = posicionar(cels, gente, { entrada, passa, min: 30 }); assert.deepEqual(avisos, []);
  const d = (id) => cels.get(chave(...pos[id])).dist; assert.ok(Math.max(d("f1"), d("f2")) < Math.min(d("a"), d("c"))); assert.ok(d("x") > d("f1")); for (const id in pos) assert.ok(d(id) >= 30, id); assert.ok(cels.get(chave(...pos.a)).ve > 0);
  const usa = Object.entries(pos).flatMap(([id, [x, y]]) => id === "x" ? [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] : [[x, y]]).map(c => chave(...c)); assert.equal(new Set(usa).size, usa.length); assert.ok(usa.every(k => cels.has(k)));
});
test("emboscada: todos fora da vista quando há onde; aviso quando não há", () => {
  const m = mapa(SALA), dois = gente.slice(0, 2), r = posicionar(m.cels, dois, { ...m, modo: "emboscada" }); for (const id in r.pos) assert.equal(m.cels.get(chave(...r.pos[id])).ve, 0);
  const a = mapa("..........\nE.........\n.........."); assert.match(posicionar(a.cels, dois, { ...a, modo: "emboscada", min: 15 }).avisos.join(), /escondido/);
});
test("sala pequena avisa e sobra fica de fora; ocupadas são respeitadas", () => {
  const m = mapa("####\nE..#\n####"), r = posicionar(m.cels, gente.slice(0, 4), { ...m }); assert.match(r.avisos.join(), /Pouco espaço/); assert.ok(Object.values(r.pos).some(p => p === null));
  const l = mapa(SALA), p1 = posicionar(l.cels, gente.slice(0, 1), { ...l }).pos.f1, p2 = posicionar(l.cels, gente.slice(0, 1), { ...l, ocupadas: new Set([chave(...p1)]) }).pos.f1; assert.notDeepEqual(p1, p2);
});
test("outra semente muda a sugestão; distraídos ficam em grupos", () => { const m = mapa(SALA), s = (n) => JSON.stringify(posicionar(m.cels, gente, { ...m, semente: n }).pos); assert.ok(new Set([1, 2, 3, 4, 5].map(s)).size > 1); assert.ok(Object.values(posicionar(m.cels, gente, { ...m, modo: "distraidos" }).pos).every(Boolean)); });
