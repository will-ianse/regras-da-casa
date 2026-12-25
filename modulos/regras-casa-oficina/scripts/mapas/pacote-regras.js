// Pacote do mapa — contas puras: o arquivo .zip e o que vai dentro (sem Foundry).
const TABELA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABELA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const LIMITE = 0xf0000000, le = (n, ...v) => { const b = new DataView(new ArrayBuffer(n)); let p = 0; for (const [t, x] of v) { t === 2 ? b.setUint16(p, x, true) : b.setUint32(p, x, true); p += t; } return new Uint8Array(b.buffer); };
/** itens: [{ nome, dados: Uint8Array }] → Blob de um .zip sem compressão (as imagens já são comprimidas). */
export function juntarZip(itens) {
  const partes = [], centro = [], cod = new TextEncoder(); let pos = 0;
  for (const { nome, dados } of itens) {
    const n = cod.encode(nome), crc = crc32(dados), comum = [[2, 20], [2, 0x0800], [2, 0], [2, 0], [2, 0x5c21], [4, crc], [4, dados.length], [4, dados.length], [2, n.length], [2, 0]];
    partes.push(le(30, [4, 0x04034b50], ...comum), n, dados); centro.push(le(46, [4, 0x02014b50], [2, 20], ...comum, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]), n); pos += 30 + n.length + dados.length; if (pos > LIMITE) throw new Error("o pacote passou de 3,7 GB.");
  }
  const tam = centro.reduce((s, x) => s + x.length, 0); return new Blob([...partes, ...centro, le(22, [4, 0x06054b50], [2, 0], [2, 0], [2, itens.length], [2, itens.length], [4, tam], [4, pos], [2, 0])], { type: "application/zip" });
}
/** Lê o índice de um .zip sem carregar tudo. → Map nome → () => Promise<Uint8Array> */
export async function lerZip(blob) {
  const ler = async (a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer()), v = (u) => new DataView(u.buffer, u.byteOffset, u.byteLength), errado = () => new Error("este arquivo não é um pacote de mapa.");
  const fim = await ler(Math.max(0, blob.size - 65557), blob.size), vf = v(fim); let e = fim.length - 22; while (e >= 0 && vf.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw errado();
  const tam = vf.getUint32(e + 12, true), ini = vf.getUint32(e + 16, true), c = await ler(ini, ini + tam), vc = v(c), r = new Map(), dec = new TextDecoder();
  for (let p = 0; p + 46 <= c.length && vc.getUint32(p, true) === 0x02014b50;) {
    const met = vc.getUint16(p + 10, true), crc = vc.getUint32(p + 16, true), comp = vc.getUint32(p + 20, true), nn = vc.getUint16(p + 28, true), ne = vc.getUint16(p + 30, true), nc = vc.getUint16(p + 32, true), onde = vc.getUint32(p + 42, true), nome = dec.decode(c.subarray(p + 46, p + 46 + nn)).replaceAll("\\", "/");
    r.set(nome, async () => {
      const cab = v(await ler(onde, onde + 30)), d0 = onde + 30 + cab.getUint16(26, true) + cab.getUint16(28, true); let d = await ler(d0, d0 + comp);
      if (met === 8) d = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); else if (met) throw new Error("este .zip usa uma compressão que não sei abrir."); if (crc32(d) !== crc) throw new Error(`"${nome}" veio estragado. Copie o arquivo de novo.`); return d;
    }); p += 46 + nn + ne + nc;
  }
  return r;
}

// ---- Arquivos citados nos dados ------------------------------------------------------------------
const EXT = "webp|png|jpe?g|svg|gif|avif|bmp|mp4|webm|m4v|ogv|ogg|oga|mp3|wav|flac|opus|m4a", CAMINHO = new RegExp(`^[^<>"\\n]+\\.(?:${EXT})(?:\\?[^<>"\\s]*)?$`, "i"), NO_HTML = new RegExp(`(?:src|href|poster)=["']([^"'<>]+\\.(?:${EXT})(?:\\?[^"']*)?)["']`, "gi");
export const extensaoBoa = (n) => new RegExp(`\\.(?:${EXT})$`, "i").test(n);
const FORA = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i, NUCLEO = /^\/?(?:icons|systems|ui|canvas|cards|sounds|fonts)\//;
export function andar(o, fn) { if (typeof o === "string") return fn(o); if (Array.isArray(o)) return o.map(x => andar(x, fn)); if (o && typeof o === "object") return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, andar(v, fn)])); return o; }
/** → { levar: [caminhos], modulos: [ids], fora: [endereços da internet] } */
export function citados(o) {
  const levar = new Set(), modulos = new Set(), fora = new Set(), ve = (p) => { if (/^(data|blob):/i.test(p)) return; if (FORA.test(p)) return void fora.add(p); if (NUCLEO.test(p)) return; const m = /^\/?modules\/([^/]+)\//.exec(p); m ? modulos.add(m[1]) : levar.add(p); };
  andar(o, (s) => { if (CAMINHO.test(s)) ve(s); else if (s.includes("<")) for (const m of s.matchAll(NO_HTML)) ve(m[1]); return s; }); return { levar: [...levar], modulos: [...modulos], fora: [...fora] };
}
/** Troca os caminhos citados: mapa = Map antigo → novo. */
export const trocarCaminhos = (o, mapa) => andar(o, (s) => mapa.get(s) ?? (s.includes("<") ? s.replace(NO_HTML, (t, p) => mapa.has(p) ? t.replace(p, mapa.get(p)) : t) : s));
/** Troca identidades de 16 letras em todos os textos e chaves. ids: Map antiga → nova. */
export const trocarIds = (o, ids) => ids.size ? JSON.parse(JSON.stringify(o).replace(new RegExp([...ids.keys()].join("|"), "g"), x => ids.get(x))) : o;
/** Link para documento que não vai junto vira só o texto dele. levados: Set de ids de cena e diário. */
export const soltarLinks = (o, levados) => andar(o, (s) => s.replace(/@UUID\[(Actor|Item|JournalEntry|Scene|RollTable|Macro|Playlist|Cards)\.([A-Za-z0-9]{16})[^\]]*\](?:\{([^}]*)\})?/g, (t, tipo, id, nome) => levados.has(id) ? t : nome ?? "(outro documento)"));
/** Nome de arquivo sem surpresa. */
export const nomeLimpo = (p) => { let n = p.split("?")[0].split("/").at(-1); try { n = decodeURIComponent(n); } catch { /* fica como está */ } const i = n.lastIndexOf("."); const base = (i < 0 ? n : n.slice(0, i)).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "arquivo"; return base + (i < 0 ? "" : n.slice(i).toLowerCase().replace(/[^.a-z0-9]/g, "")); };
/** Comportamentos de região que rodam código: não entram de um pacote de outra pessoa. */
const CODIGO = new Set(["executeMacro", "executeScript"]);
export function semCodigo(cena) { let n = 0; const regions = (cena.regions ?? []).map(r => ({ ...r, behaviors: (r.behaviors ?? []).filter(b => !CODIGO.has(b.type) || (n++, false)) })); return { cena: { ...cena, regions }, tirados: n }; }
export function conferir(p) { if (p?.tipo !== "rotr-mapa" || !p.cena?.name || !Array.isArray(p.diarios) || !Array.isArray(p.arquivos)) throw new Error("este arquivo não é um pacote de mapa."); if (p.versao > 1) throw new Error("este pacote foi feito por uma versão mais nova dos módulos. Atualize e tente de novo."); return p; }
