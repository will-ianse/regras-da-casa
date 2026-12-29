import { test } from "node:test"; import assert from "node:assert/strict";
import { ACOES, PERICIAS } from "../../modulos/regras-casa-combate/scripts/ficha/guia-textos.js";
test("guia das perícias: toda ação citada existe, e nenhuma sobra", () => { const usadas = new Set(Object.values(PERICIAS).flatMap(p => [...p.sem, ...p.com])); assert.equal(Object.keys(PERICIAS).length, 17); for (const u of usadas) assert.ok(ACOES[u], u); for (const k of Object.keys(ACOES)) { assert.ok(usadas.has(k), k); assert.match(ACOES[k][0], /^\w{16}$/); } });
