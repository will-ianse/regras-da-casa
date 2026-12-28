import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import path from "node:path";
const raiz = fileURLToPath(new URL("../modulos/", import.meta.url));
test("todo arquivo de código dos módulos pode ser lido", () => {
  const js = fs.readdirSync(raiz, { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => path.join(raiz, f)); assert.ok(js.length > 100);
  const ruins = js.filter(f => spawnSync(process.execPath, ["--experimental-default-type=module", "--check", f]).status !== 0); assert.deepEqual(ruins, []);
});
