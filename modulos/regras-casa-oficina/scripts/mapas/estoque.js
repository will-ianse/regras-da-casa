// Estoque de remendos — arquivos. Fica fora do mundo, numa pasta comum: vale em todas as mesas deste Foundry.
//  regras-da-casa/estoque/<imagem>  e  estoque.json = { v: 1, itens: { [arquivo]: { nome, cat, qw, qh, em, fora? } } }
import { juntar } from "./estoque-regras.js";
import { PECAS } from "./pecas-regras.js";
import { novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
export const PASTA = "regras-da-casa/estoque", INDICE = "estoque.json";
const FP = () => foundry.applications.apps.FilePicker.implementation;

async function criarPasta() { let p = ""; for (const x of PASTA.split("/")) { p += (p ? "/" : "") + x; try { await FP().browse("data", p); } catch { await FP().createDirectory("data", p); } } }
const enviar = async (nome, blob) => { const r = await FP().upload("data", PASTA, new File([blob], nome, { type: blob.type }), {}, { notify: false }); if (!r?.path) throw new Error("o Foundry não aceitou o arquivo."); return r.path; };
export const endereco = (i) => i.src ?? `${PASTA}/${encodeURIComponent(i.arquivo)}`;

async function lerIndice() {
  const r = await fetch(foundry.utils.getRoute(`${PASTA}/${INDICE}`), { cache: "no-store" }); if (r.status === 404) return { v: 1, itens: {} };
  if (!r.ok) throw new Error(`não consegui ler a lista do estoque (${r.status}).`);
  const d = await r.json().catch(() => null); if (!d?.itens) throw new Error("a lista do estoque está estragada; nada foi mudado."); return d; // nunca grava por cima de uma lista que não leu
}
/** Todos os itens, mais as imagens postas à mão na pasta. */
export async function listar() {
  let arquivos = [], vazia = false; try { arquivos = (await FP().browse("data", PASTA)).files.map(f => decodeURIComponent(f.split("/").pop())); } catch { vazia = true; }
  const itens = vazia ? {} : (await lerIndice()).itens, casa = Object.fromEntries(Object.entries(PECAS).map(([k, p]) => [k, { ...p, ...(itens[k] ?? {}) }]));
  return juntar({ ...itens, ...casa }, arquivos);
}
let fila = Promise.resolve();
/** Uma mudança por vez, sempre em cima do que está gravado. */
function mudarIndice(fn) {
  const p = fila.then(async () => { await criarPasta(); const d = await lerIndice(), r = await fn(d.itens); await enviar(INDICE, new Blob([JSON.stringify(d)], { type: "application/json" })); Hooks.callAll("rotrEstoque"); return r; });
  fila = p.catch(() => {}); return p;
}
export const mudarItem = (arquivo, dados) => mudarIndice((l) => { l[arquivo] = { ...(l[arquivo] ?? { em: Date.now() }), ...dados }; });

const EXT = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/avif": "avif", "image/gif": "gif", "image/svg+xml": "svg" };
const nomear = (nome, tipo) => `${(nome || "recorte").slugify({ strict: true }).slice(0, 40) || "recorte"}-${foundry.utils.randomID(6)}.${EXT[tipo] ?? "webp"}`;
export const emBlob = (c) => new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error("o navegador não gerou a imagem.")), "image/webp", 0.95));
/** Guarda uma imagem nova. `troca`: o item que ela substitui na lista (a imagem velha continua na pasta, para as cenas que já a usam). */
export async function guardarNoEstoque(blob, { nome, cat, qw, qh, ...resto }, troca) {
  await criarPasta(); const arquivo = nomear(nome, blob.type), src = await enviar(arquivo, blob), item = { nome, cat, qw, qh, ...resto, em: Date.now(), ...(src.startsWith("http") ? { src } : {}) };
  await mudarIndice((l) => { l[arquivo] = item; if (troca) l[troca] = { ...(l[troca] ?? {}), fora: true }; }); return { arquivo, ...item };
}
export const aceita = (f) => !!EXT[f.type];

/** Imagem num canvas (para carimbar ou retocar). */
export async function abrirImagem(src, maximo = Infinity) {
  const r = await fetch(/^(https?:|data:|blob:)/.test(src) ? src : foundry.utils.getRoute(src)); if (!r.ok) throw new Error("não achei a imagem na pasta.");
  const url = URL.createObjectURL(await r.blob()); try {
    const img = new Image(); img.src = url; await img.decode(); const w = img.naturalWidth || 512, h = img.naturalHeight || 512, k = Math.min(1, maximo / Math.max(w, h)), c = novoCanvas(w * k, h * k), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); return c;
  } finally { URL.revokeObjectURL(url); }
}
