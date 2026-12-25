// =============================================================================
// Pacote do mapa: um .zip com a cena, os diários dos lugares e as imagens, para
// abrir em outra mesa. Quem manda não muda nada na própria mesa.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { juntarZip, lerZip, citados, trocarCaminhos, trocarIds, soltarLinks, nomeLimpo, semCodigo, conferir, extensaoBoa } from "./pacote-regras.js";
import { pesadoDe } from "./pesado.js";
const FP = () => foundry.applications.apps.FilePicker.implementation, url = (p) => foundry.utils.getRoute(p.replace(/^\//, ""));
const semMestre = (html) => { const d = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html"); d.querySelectorAll("section.secret").forEach(e => e.remove()); return d.body.innerHTML; };

/** Diários ligados ao mapa: o dos lugares, os das páginas dos pinos e os das notas. */
export function diariosDa(cena) {
  const v = cena.getFlag(MODULO, "viagem"), ids = new Set(), de = (u) => { const m = /^JournalEntry\.([A-Za-z0-9]{16})/.exec(u ?? ""); if (m) ids.add(m[1]); };
  de(v?.diario); for (const l of v?.lugares ?? []) de(l.pagina); for (const n of cena.notes) if (n.entryId) ids.add(n.entryId); return [...ids].map(i => game.journal.get(i)).filter(Boolean);
}
/** Os dados que vão, já sem o que só faz sentido nesta mesa. */
function dadosPara(cena, { original = false, segredos = true, diarios = null } = {}) {
  const c = cena.toObject(), js = (diarios ?? diariosDa(cena)).map(j => j.toObject()), levados = new Set([c._id, ...js.map(j => j._id)]), f = c.flags?.[MODULO];
  Object.assign(c, { active: false, folder: null, playlist: null, playlistSound: null, journal: null, journalEntryPage: null, tokens: [], ownership: { default: c.ownership?.default ?? 0 } });
  if (f) { delete f.rota; delete f.parteDe; if (!original && f.pesado) for (const x of Object.values(f.pesado)) x.original = null; }
  c.notes = (c.notes ?? []).map(n => levados.has(n.entryId) ? n : { ...n, entryId: null, pageId: null });
  for (const j of js) { j.folder = null; j.ownership = { default: j.ownership?.default ?? 0 }; if (!segredos) for (const p of j.pages) if (p.text?.content) p.text.content = semMestre(p.text.content); }
  return soltarLinks({ cena: c, diarios: js }, levados);
}
const tamanhos = new Map();
async function tamanho(p) { if (!tamanhos.has(p)) { const r = await fetch(url(p), { method: "HEAD" }).catch(() => null); tamanhos.set(p, r?.ok ? Number(r.headers.get("content-length")) || 0 : null); } return tamanhos.get(p); }
/** O que vai no pacote, antes de fazer: { bytes, original, imagens, faltam, modulos, diarios }. */
export async function resumo(cena, op) {
  const d = dadosPara(cena, op), c = citados(d), l = await Promise.all(c.levar.map(async p => [p, await tamanho(p)])), os = Object.values(pesadoDe(cena) ?? {}).map(x => x.original).filter(Boolean), orig = await Promise.all([...new Set(os)].map(tamanho));
  return { bytes: l.reduce((s, [, n]) => s + (n ?? 0), 0), original: orig.reduce((s, n) => s + (n ?? 0), 0), imagens: l.length, faltam: l.filter(([, n]) => n === null).map(([p]) => p), modulos: c.modulos.filter(m => !/^(rotr-|regras-casa-)/.test(m)), diarios: d.diarios.map(j => ({ nome: j.name, paginas: j.pages.length })), lugares: d.cena.flags?.[MODULO]?.viagem?.lugares?.length ?? 0, tokens: cena.tokens.size };
}
/** → { blob, nome, faltaram } */
export async function montar(cena, op = {}, avisar = () => {}) {
  const d = dadosPara(cena, op), c = citados(d), itens = [], arquivos = [], faltaram = [], porArquivo = new Map();
  for (const [i, p] of c.levar.entries()) {
    avisar(`imagem ${i + 1} de ${c.levar.length}`); let chave = p.split("?")[0]; try { chave = decodeURIComponent(chave); } catch { /* fica */ }
    const ja = porArquivo.get(chave); if (ja) { ja.de.push(p); continue; } const r = await fetch(url(p)).catch(() => null); if (!r?.ok) { faltaram.push(p); continue; }
    const dados = new Uint8Array(await r.arrayBuffer()), em = `arquivos/${String(arquivos.length + 1).padStart(3, "0")}-${nomeLimpo(p)}`, a = { em, de: [p], bytes: dados.length }; porArquivo.set(chave, a); arquivos.push(a); itens.push({ nome: em, dados });
  }
  avisar("fechando o pacote"); const cod = new TextEncoder(), json = { tipo: "rotr-mapa", versao: 1, nome: cena.name, foundry: game.release.generation, sistema: game.system.id, modulos: c.modulos, feito: new Date().toISOString().slice(0, 10), arquivos, ...d };
  const leia = `Pacote do mapa "${cena.name}"\r\n\r\nPara abrir: no Foundry, com os módulos "Regras da Casa" ("Base", "Oficina do Mestre" e, para os pinos e as estradas, "Grupo e Viagem") ligados,\r\nvá na aba Cenas e use "Trazer mapa". Não precisa descompactar.\r\n`;
  return { blob: juntarZip([{ nome: "pacote.json", dados: cod.encode(JSON.stringify(json)) }, { nome: "LEIA-ME.txt", dados: cod.encode(leia) }, ...itens]), nome: `mapa-${nomeLimpo(cena.name)}.zip`, faltaram };
}
export function baixar({ blob, nome }) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

// ---- Trazer ------------------------------------------------------------------------------------
export async function abrir(blob) {
  const zip = await lerZip(blob), j = zip.get("pacote.json") ?? zip.get([...zip.keys()].find(k => k.endsWith("/pacote.json"))); if (!j) throw new Error("este arquivo não é um pacote de mapa."); let p; try { p = JSON.parse(new TextDecoder().decode(await j())); } catch (e) { if (/estragado/.test(e.message)) throw e; throw new Error("este arquivo não é um pacote de mapa."); }
  conferir(p); if (p.sistema && p.sistema !== game.system.id) throw new Error(`este mapa é de outro sistema (${p.sistema}).`); if (p.foundry > game.release.generation) throw new Error(`este mapa foi feito no Foundry ${p.foundry}, e esta mesa está no ${game.release.generation}.`);
  const raiz = [...zip.keys()].find(k => k.endsWith("pacote.json")).replace(/pacote\.json$/, "");
  return { p, zip, raiz, jaTem: { cena: game.scenes.get(p.cena._id) ?? null, diarios: p.diarios.map(d => game.journal.get(d._id)).filter(Boolean) }, faltaModulo: (p.modulos ?? []).filter(m => !game.modules.get(m)) };
}
async function criarPasta(alvo) { let ate = ""; for (const x of alvo.split("/")) { ate += (ate ? "/" : "") + x; try { await FP().browse("data", ate); } catch { await FP().createDirectory("data", ate); } } return alvo; }
/** modo: "novo" | "trocar" | "copia". → { cena, diarios, tirados } */
export async function trazer({ p, zip, raiz }, modo = "novo", avisar = () => {}) {
  const ids = new Map(); if (modo === "copia") for (const id of [p.cena._id, ...p.diarios.map(d => d._id)]) ids.set(id, foundry.utils.randomID(16));
  const codigo = (ids.get(p.cena._id) ?? p.cena._id).replace(/[^A-Za-z0-9]/g, "").slice(0, 8), dir = await criarPasta(`worlds/${game.world.id}/mapas-trazidos/${nomeLimpo(p.nome || "mapa").toLowerCase()}-${codigo}`), caminhos = new Map();
  for (const [i, a] of p.arquivos.entries()) {
    avisar(`imagem ${i + 1} de ${p.arquivos.length}`); const ler = zip.get(raiz + a.em), nome = nomeLimpo(a.em); if (!ler || !extensaoBoa(nome)) continue;
    const r = await FP().upload("data", dir, new File([await ler()], nome, { type: ({ webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", gif: "image/gif", avif: "image/avif", mp4: "video/mp4", webm: "video/webm" })[nome.split(".").at(-1)] || "" }), {}, { notify: false }); if (!r?.path) throw new Error(`o Foundry não aceitou o arquivo ${nome}.`); for (const d of a.de) caminhos.set(d, r.path);
  }
  avisar("criando a cena e os textos"); const limpo = semCodigo(p.cena), d = trocarIds(trocarCaminhos({ cena: limpo.cena, diarios: p.diarios }, caminhos), ids);
  const pasta = d.diarios.length ? game.folders.find(f => f.type === "JournalEntry" && f.name === "Mapas") ?? await Folder.create({ name: "Mapas", type: "JournalEntry" }) : null; for (const j of d.diarios) j.folder = pasta?.id ?? null;
  if (modo === "copia") { d.cena.name += " (cópia)"; for (const j of d.diarios) j.name += " (cópia)"; } for (const o of [d.cena, ...d.diarios]) delete o._stats; Object.assign(d.cena, { active: false, folder: null });
  // Trocar: guarda o que havia, para devolver se algo der errado no meio
  const antes = modo === "trocar" ? { cena: game.scenes.get(d.cena._id)?.toObject(), diarios: d.diarios.map(j => game.journal.get(j._id)?.toObject()).filter(Boolean) } : null, op = { keepId: true, keepEmbeddedIds: true, renderSheet: false };
  const tirar = async () => { await game.scenes.get(d.cena._id)?.delete(); for (const j of d.diarios) await game.journal.get(j._id)?.delete(); };
  try { if (antes) await tirar(); const js = d.diarios.length ? await JournalEntry.createDocuments(d.diarios, op) : [], cena = await Scene.create(d.cena, op); if (!cena) throw new Error("o Foundry não aceitou a cena."); return { cena, diarios: js, tirados: limpo.tirados, pasta: dir }; }
  catch (e) { await tirar(); if (antes) { if (antes.diarios.length) await JournalEntry.createDocuments(antes.diarios, op); if (antes.cena) await Scene.create(antes.cena, op); } throw e; }
}
