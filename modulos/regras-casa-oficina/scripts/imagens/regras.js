// Imagens leves (WebP) — contas puras.
export const MAIOR_LADO = 16383; // limite do formato WebP
export const ehTrocavel = (nome) => /\.(png|jpe?g)$/i.test(String(nome ?? "").split(/[?#]/)[0]);
const ehImagem = (p) => /\.(png|jpe?g|webp)$/i.test(String(p).split(/[?#]/)[0]); // com webp: a volta também passa por aqui
/** PNG animado? (tem o bloco acTL antes dos dados da imagem) */
export function pngAnimado(bytes) {
  if (bytes.length < 16 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return false; const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 8; i + 8 <= bytes.length;) { const t = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]); if (t === "acTL") return true; if (t === "IDAT" || t === "IEND") return false; i += 12 + v.getUint32(i); } return false;
}
/** "arte.png" → "arte.webp"; se já existe outro com esse nome, "arte-2.webp". */
export function novoNome(nome, existentes = []) { const base = String(nome).replace(/\.[^.]+$/, ""), tem = new Set([...existentes].map(x => x.toLowerCase())); let n = `${base}.webp`; for (let i = 2; tem.has(n.toLowerCase()); i++) n = `${base}-${i}.webp`; return n; }
const abrir = (p) => { try { return decodeURIComponent(p); } catch { return p; } };
/** Endereço comum para comparar: sem %20, sem a barra da frente e sem ?123. */
export const chave = (p) => abrir(String(p).split(/[?#]/)[0]).replace(/^\//, "");
/** Arquivo do Mestre? O que é do Foundry, do sistema, de módulos ou de outro site fica de fora. */
export const doMestre = (p) => { const k = chave(p); return ehTrocavel(k) && !/^(https?:|data:|blob:)/i.test(p) && !/^(modules|systems|icons|ui|scripts|sounds|fonts)\//i.test(k) && !k.includes(".."); };
const NO_TEXTO = /(["'(=]|&quot;)([^"'()<>\n]*?\.(?:png|jpe?g|webp))(?=["')?#\s>]|&quot;)/gi;
/** Todos os endereços de imagem dentro de um valor (texto solto, HTML, listas, objetos). */
export function enderecos(v, fn) {
  if (typeof v === "string") { if (!/\.(png|jpe?g|webp)/i.test(v)) return; if (!/[<>"\n]/.test(v) && ehImagem(v)) return void fn(v); for (const m of v.matchAll(NO_TEXTO)) fn(m[2]); return; }
  if (Array.isArray(v)) for (const x of v) enderecos(x, fn); else if (v && typeof v === "object") for (const x of Object.values(v)) enderecos(x, fn);
}
/** Troca os endereços de um texto. mapa: Map(chave → novo). Mantém o jeito de escrever (com ou sem %20). */
export function trocarTexto(s, mapa) {
  const um = (p) => { const n = mapa.get(chave(p)); if (!n) return null; const resto = p.slice(p.split(/[?#]/)[0].length), barra = p.startsWith("/") ? "/" : ""; return barra + (/%[0-9a-f]{2}/i.test(p) || !/ /.test(p) ? n.split("/").map(encodeURIComponent).join("/").replace(/%(2C|40|26|2B|3D|24|3B|3A)/gi, (x) => decodeURIComponent(x)) : n) + resto; };
  if (!/[<>"\n]/.test(s) && ehImagem(s)) return um(s) ?? s; return s.replace(NO_TEXTO, (t, a, p) => a + (um(p) ?? p));
}
/** Só o que muda num objeto, pronto para update(): objetos aninhados com os campos trocados; listas vão inteiras. undefined: nada muda. */
export function mudancas(v, mapa) {
  if (typeof v === "string") { const n = trocarTexto(v, mapa); return n === v ? undefined : n; }
  if (Array.isArray(v)) { let mudou = false; const l = v.map(x => { const n = inteiro(x, mapa); if (n !== x) mudou = true; return n; }); return mudou ? l : undefined; }
  if (v && typeof v === "object") { const r = {}; for (const [k, x] of Object.entries(v)) { const n = mudancas(x, mapa); if (n !== undefined) r[k] = n; } return Object.keys(r).length ? r : undefined; } return undefined;
}
function inteiro(v, mapa) {
  if (typeof v === "string") return trocarTexto(v, mapa); if (Array.isArray(v)) { const l = v.map(x => inteiro(x, mapa)); return l.some((x, i) => x !== v[i]) ? l : v; }
  if (v && typeof v === "object") { let m = false; const r = {}; for (const [k, x] of Object.entries(v)) { r[k] = inteiro(x, mapa); if (r[k] !== x) m = true; } return m ? r : v; } return v;
}
export const peso = (n) => n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
/** Vale a pena? Só troca se ficar pelo menos 5% menor. */
export const compensa = (antes, depois) => depois < antes * 0.95;
