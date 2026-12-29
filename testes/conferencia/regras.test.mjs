import { test } from "node:test"; import assert from "node:assert/strict";
import { conferir, analisar, norma } from "../../modulos/regras-casa-combate/scripts/conferencia/regras.js";
const d = { nivel: 4, pericias: { athletics: 2, religion: 1, arcana: 0, "undead lore": 0, medicine: 2 }, outros: { perception: 2, fortitude: 1 }, atributos: { str: 3, dex: 1 }, tem: new Set(["power attack", "fury", "shield block", "rogue dedication"].map(norma)), conhecidos: new Set(["intimidating strike", "fury", "maestro", "spirit", "dandy dedication", "celebrity dedication"].map(norma)), conjura: false, foco: false, classes: new Set(["barbarian"]), ancestral: new Set(["dwarf"]), tracosAncestrais: new Set(["dwarf", "elf"]) };
test("lê os pré-requisitos", () => {
  const c = { "expert in Athletics": "ok", "master in Athletics": "falta", "trained in Arcana, Nature, Occultism, or Religion": "ok", "expert in Religion or Undead Lore": "falta", "expert in Perception": "ok", "Strength +3": "ok", "Dexterity 14": "falta", "Strength 16": "ok", "Power Attack": "ok", "fury instinct": "ok", "maestro muse": "falta", "Celebrity Dedication or Dandy Dedication": "falta", "Rogue Dedication or Swashbuckler Dedication": "ok", "ability to cast spells": "falta", "focus pool": "falta", "you aren't unholy": "ver", "Strength +4 or Dexterity +1": "ok", "trained in Athletics; Shield Block": "ok", "trained in at least one skill": "ok", "trained in Arcana or Strength +2": "ok" };
  for (const [t, r] of Object.entries(c)) assert.equal(conferir(t, d), r, t);
});
test("motivos: raridade, nível e outra classe", () => {
  const a = analisar({ raridade: "rare", nivel: 8, categoria: "class", tracos: ["rogue"], prereqs: ["Power Attack", "Intimidating Strike"] }, d); assert.deepEqual(a.motivos.map(m => m.t), ["raro", "nivel", "falta"]); assert.deepEqual(a.ver, ["é de outra classe"]);
  assert.deepEqual(analisar({ raridade: "uncommon", nivel: 1, livre: true, tracos: [], prereqs: [] }, d), { motivos: [], ver: [] });
  assert.deepEqual(analisar({ raridade: "common", nivel: 1, categoria: "ancestry", tracos: ["elf"], prereqs: [] }, d).ver, ["é de outra ancestralidade"]);
});
