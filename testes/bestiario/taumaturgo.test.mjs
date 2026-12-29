import test from "node:test"; import assert from "node:assert/strict";
import { oQueExplorarEnsina as f } from "../../modulos/regras-casa-bestiario/scripts/bestiario/regras.js";
test("Explorar Vulnerabilidade: a maior fraqueza no sucesso, tudo no crítico", () => {
  const i = [{ k: "fraq:fire", bloco: "fraq", valor: 5 }, { k: "fraq:acid", bloco: "fraq", valor: 10 }, { k: "res:cold", bloco: "res", valor: 5 }, { k: "ca", bloco: "lado" }, { k: "imu:_nenhuma", bloco: "imu" }];
  assert.deepEqual(f(i, 2).map(x => x.k), ["fraq:acid"]); assert.equal(f(i, 3).length, 4); assert.deepEqual(f(i, 1), []); assert.deepEqual(f([{ k: "fraq:_nenhuma", bloco: "fraq" }], 2).map(x => x.k), ["fraq:_nenhuma"]);
});
