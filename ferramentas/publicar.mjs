// Monta a pasta dist/: para cada módulo, o <id>.zip e o <id>.json (manifesto) que o Foundry consulta.
// uso: node ferramentas/publicar.mjs <dono/repositório> <etiqueta>
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const [repo, tag] = process.argv.slice(2); if (!repo || !tag) { console.error("uso: publicar.mjs dono/repo etiqueta"); process.exit(1); }
const raiz = path.resolve(import.meta.dirname, ".."), dist = path.join(raiz, "dist"), obra = path.join(raiz, "dist-obra");
for (const p of [dist, obra]) { fs.rmSync(p, { recursive: true, force: true }); fs.mkdirSync(p, { recursive: true }); }
const site = `https://github.com/${repo}`, ultimo = (id) => `${site}/releases/latest/download/${id}.json`, ids = fs.readdirSync(path.join(raiz, "modulos")).filter(d => fs.existsSync(path.join(raiz, "modulos", d, "module.json"))), versoes = {};
for (const id of ids) {
  const de = path.join(raiz, "modulos", id), para = path.join(obra, id), m = JSON.parse(fs.readFileSync(path.join(de, "module.json"), "utf8"));
  if (m.id !== id) throw new Error(`${id}: o id no module.json é ${m.id}`);
  Object.assign(m, { url: site, bugs: `${site}/issues`, readme: `${site}#readme`, manifest: ultimo(id), download: `${site}/releases/download/${tag}/${id}.zip` });
  for (const r of [...(m.relationships?.requires ?? []), ...(m.relationships?.recommends ?? [])]) if (ids.includes(r.id)) r.manifest = ultimo(r.id);
  fs.cpSync(de, para, { recursive: true }); fs.copyFileSync(path.join(raiz, "AVISOS.md"), path.join(para, "AVISOS.md"));
  const txt = JSON.stringify(m, null, 2); fs.writeFileSync(path.join(para, "module.json"), txt); fs.writeFileSync(path.join(dist, `${id}.json`), txt);
  execFileSync("zip", ["-qr", path.join(dist, `${id}.zip`), "."], { cwd: para }); versoes[id] = m.version;
}
fs.writeFileSync(path.join(dist, "versoes.json"), JSON.stringify(versoes, null, 2)); fs.rmSync(obra, { recursive: true });
console.log(versoes);
