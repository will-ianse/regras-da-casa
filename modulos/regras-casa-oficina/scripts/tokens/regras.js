// =============================================================================
// Oficina de tokens — regras puras (sem Foundry): nomes de arquivo, encaixe da
// arte no círculo e casamento entre fichas e imagens.
// =============================================================================

/** Palavras que dizem o tipo da imagem, não o nome da criatura. */
const MARCAS = new Set(["retrato", "portrait", "arte"]);
const SOBRAS = new Set(["elite", "weak", "fraco", "fraca", "copy", "copia"]);

export const palavras = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

const decodificar = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
export const nomeArquivo = (url) => decodificar(String(url ?? "").split("?")[0].split("/").pop());
export const pastaDe = (url) => decodificar(String(url ?? "").split("?")[0]).split("/").slice(0, -1).join("/");
export const semExtensao = (n) => n.replace(/\.[a-z0-9]+$/i, "");

/** "goblin-warrior-2-token.png" → { base: "goblin warrior", n: 2, token: true } (sem número = 1). */
export function lerNome(url) {
  // "wrathspawntoken" (sem o traço) também vale
  let ws = palavras(semExtensao(nomeArquivo(url))).flatMap(w => /^.{3,}token$/.test(w) ? [w.slice(0, -5), "token"] : [w]);
  const token = ws.includes("token");
  ws = ws.filter(w => w !== "token" && !MARCAS.has(w));
  let n = 1;
  if (ws.length > 1 && /^\d{1,2}$/.test(ws.at(-1))) n = Number(ws.pop());
  return { base: ws.join(" "), n, token };
}

/** Junta cada arte com o token dela (mesma pasta, mesmo nome e número). */
export function parear(urls) {
  const pares = new Map();
  for (const url of urls) {
    const { base, n, token } = lerNome(url);
    if (!base) continue;
    const chave = `${pastaDe(url)}|${base}|${n}`;
    const p = pares.get(chave) ?? { base, n, arte: null, token: null };
    if (token) p.token ??= url;
    else if (p.arte) { pares.set(`${chave}|${url}`, { base, n, arte: url, token: null, repetida: true }); continue; }
    else p.arte = url;
    pares.set(chave, p);
  }
  return [...pares.values()];
}

/** Nome do arquivo novo: ao lado da arte, com "-token". */
export const nomeDoToken = (urlArte) => `${semExtensao(nomeArquivo(urlArte))}-token.webp`;

/** Nome livre para uma arte nova: "Goblin Warrior" → goblin-warrior.webp, depois goblin-warrior-2.webp… */
export function nomeLivre(urls, nome) {
  const base = palavras(nome).join("-") || "imagem", usados = new Set(urls.map(lerNome).filter(x => x.base === palavras(nome).join(" ")).map(x => x.n));
  let n = 1; while (usados.has(n)) n++; return `${base}${n > 1 ? `-${n}` : ""}.webp`;
}
/** Tamanho que cabe em "maximo", sem aumentar. */
export function caber(w, h, maximo = 1000) { const r = Math.min(1, maximo / Math.max(w, h)); return { w: Math.max(1, Math.round(w * r)), h: Math.max(1, Math.round(h * r)) }; }

/** Nomes que a ficha pode ter: "Caçula (Ghoul)", "Chefe X / Warchief X" → todos, sem elite/copy. */
export function nomesPossiveis(...nomes) {
  const saida = new Map();
  for (const nome of nomes.filter(Boolean)) {
    const partes = [nome, nome.replace(/\([^)]*\)/g, " "), ...[...nome.matchAll(/\(([^)]*)\)/g)].map(m => m[1])].flatMap(s => s.split("/"));
    for (const p of partes) {
      const ws = palavras(p).filter(w => !SOBRAS.has(w));
      let n = null;
      if (ws.length > 1 && /^\d{1,2}$/.test(ws.at(-1))) n = Number(ws.pop());
      const base = ws.join(" ");
      if (base && !saida.has(base)) saida.set(base, { base, n });
    }
  }
  return [...saida.values()];
}

/**
 * Imagens de uma ficha. `atuais`: imagens que ela já usa (se estão na pasta, o nome delas manda).
 * Devolve { certeza: "imagem" | "nome" | "talvez", pares } ou null.
 */
export function acharImagens(pares, nomes, atuais = []) {
  const uteis = pares.filter(p => !p.repetida);
  const pegar = (base, n, pasta) => {
    const g = uteis.filter(p => p.base === base && (!pasta || pastaDe(p.arte ?? p.token) === pasta));
    const so = n ? g.filter(p => p.n === n) : g;
    return (so.length ? so : g).sort((a, b) => a.n - b.n);
  };
  const possiveis = nomesPossiveis(...nomes);
  const limpas = atuais.filter(Boolean).map(u => decodificar(String(u).split("?")[0]));
  const usado = pares.find(p => [p.arte, p.token].some(u => u && limpas.includes(decodificar(u))));
  if (usado) {
    if (usado.repetida) return { certeza: "imagem", pares: [usado] };
    // o nome da ficha bate com o da imagem: traz as variações; senão, só a imagem que ela já usa
    const igual = possiveis.find(c => c.base === usado.base);
    return { certeza: "imagem", pares: igual ? pegar(usado.base, igual.n, pastaDe(usado.arte ?? usado.token)) : [usado] };
  }
  for (const c of possiveis) { const g = pegar(c.base, c.n); if (g.length) return { certeza: "nome", pares: g }; }
  // Parecido: um nome é o começo do outro ("aldern" / "Aldern Foxglove")
  let melhor = null;
  for (const c of possiveis) for (const p of uteis) {
    const a = c.base.split(" "), b = p.base.split(" "), menor = Math.min(a.length, b.length);
    if (a.slice(0, menor).join(" ") !== b.slice(0, menor).join(" ") || a.slice(0, menor).join("").length < 4) continue;
    const nota = menor * 10 - Math.abs(a.length - b.length);
    if (!melhor || nota > melhor.nota) melhor = { nota, base: p.base };
  }
  return melhor ? { certeza: "talvez", pares: pegar(melhor.base) } : null;
}

export const AJUSTE_PADRAO = { zoom: 1, x: 0, y: 0, espelhar: false, brilho: 100, contraste: 100, fundo: "", sai: false, saiDe: 0.55, tracos: [] }; // sai: figura por cima da borda; saiDe: a altura de onde ela começa a sair; tracos: pinceladas do Mestre

/**
 * Onde desenhar a arte num token de lado 1. Automático: a arte cobre o círculo; em pé, começa
 * do alto (rosto); recorte transparente deitado (bicho) cabe inteiro.
 * `area`: parte da imagem com conteúdo { x, y, w, h } em pixels; `vazada`: tem fundo transparente.
 */
export function encaixe(largura, altura, area, vazada, aj = AJUSTE_PADRAO) {
  const { x: ax, y: ay, w: aw, h: ah } = area ?? { x: 0, y: 0, w: largura, h: altura };
  const alvo = vazada ? 0.84 : 1;
  const escala = alvo / (vazada && aw > ah ? Math.max(aw, ah) : Math.min(aw, ah));
  const topo = (1 - alvo) / 2;
  let x = 0.5 - (ax + aw / 2) * escala;
  let y = ah > aw ? topo - ay * escala : 0.5 - (ay + ah / 2) * escala;
  const z = aj.zoom || 1;
  x = 0.5 + (x - 0.5) * z + (aj.x || 0);
  y = 0.5 + (y - 0.5) * z + (aj.y || 0);
  return { x, y, w: largura * escala * z, h: altura * escala * z };
}

/** Escolhe a imagem menos usada na cena (empate: sorteio), fugindo da atual se der. */
export function sortear(lista, usadas = [], atual = null, acaso = Math.random) {
  if (!lista?.length) return null;
  const outras = atual && lista.length > 1 ? lista.filter(v => v.token !== atual) : lista;
  const conta = (v) => usadas.filter(u => u === v.token).length;
  const min = Math.min(...outras.map(conta));
  const vale = outras.filter(v => conta(v) === min);
  return vale[Math.floor(acaso() * vale.length)];
}
