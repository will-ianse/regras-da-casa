// Confere, em todos os módulos, se cada import aponta para um arquivo que existe e exporta o nome pedido,
// e se nenhum módulo importa direto de outro que não seja a Base (para isso existem as pontes).
import { test } from "node:test"; import assert from "node:assert"; import fs from "node:fs"; import path from "node:path";
const raiz = path.resolve(import.meta.dirname, "../modulos"), BASE = "rotr-sistemas-casa";
const js = fs.readdirSync(raiz, { recursive: true }).filter(f => /\/scripts\/.*\.js$/.test(f.replaceAll("\\", "/"))).map(f => path.join(raiz, f));
const exporta = (s, n) => new RegExp(`export\\s+(async\\s+)?(function\\*?|const|let|class)\\s+${n}\\b`).test(s) || new RegExp(`export\\s*\\{[^}]*\\b${n}\\b[^}]*\\}`).test(s) || new RegExp(`export const [^;]*\\b${n}\\s*=`).test(s);
test("imports", () => {
  const erros = [];
  for (const f of js) { const s = fs.readFileSync(f, "utf8"), meu = path.relative(raiz, f).split(path.sep)[0];
    for (const m of s.matchAll(/(?:import\s+([^;"']*?)\s+from\s*|import\s*\(\s*|import\s+)["'](\.[^"']+)["']/g)) {
      const alvo = path.resolve(path.dirname(f), m[2]), dele = path.relative(raiz, alvo).split(path.sep)[0], onde = path.relative(raiz, f);
      if (!fs.existsSync(alvo)) { erros.push(`${onde}: não existe ${m[2]}`); continue; }
      if (dele !== meu && dele !== BASE) erros.push(`${onde}: importa direto de ${dele}`);
      const t = fs.readFileSync(alvo, "utf8"), nomes = m[1]?.match(/\{([^}]*)\}/s)?.[1]; if (nomes) for (const n of nomes.split(",").map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!exporta(t, n)) erros.push(`${onde}: ${n} não sai de ${m[2]}`);
    } }
  assert.deepEqual(erros, []);
});
test("caminhos de arquivos dos módulos", () => {
  const faltam = new Set();
  for (const f of js) for (const m of fs.readFileSync(f, "utf8").replace(/\$\{MODULO\}/g, BASE).matchAll(/["'`]modules\/([a-z-]+)\/([^"'`?$]+\.[a-z]+)/g)) if (!fs.existsSync(path.join(raiz, m[1], m[2]))) faltam.add(`${path.relative(raiz, f)}: ${m[1]}/${m[2]}`);
  assert.deepEqual([...faltam], []);
});
test("nada da campanha nos módulos públicos", () => {
  const achados = [];
  for (const f of fs.readdirSync(raiz, { recursive: true })) if (/campanha|npcs-lote|preparo-|gatinha/.test(f)) achados.push(f);
  assert.deepEqual(achados, []);
});
