// Peças prontas da casa e o que um remendo pode trazer junto: luz e teto. Sem Foundry.
/** Luzes prontas: alcance em pés (clara / penumbra), como as fontes de luz do PF2e. */
export const LUZES = {
  vela: { nome: "Vela", bright: 0, dim: 10, color: "#ffb45a", alpha: 0.15, anim: ["torch", 2, 2] }, candelabro: { nome: "Candelabro", bright: 10, dim: 20, color: "#ffb45a", alpha: 0.15, anim: ["torch", 2, 2] },
  tocha: { nome: "Tocha", bright: 20, dim: 40, color: "#ff9a45", alpha: 0.18, anim: ["torch", 3, 4] }, lampiao: { nome: "Lampião", bright: 30, dim: 60, color: "#ffc66b", alpha: 0.15, anim: ["torch", 1, 2] },
  fogueira: { nome: "Fogueira", bright: 20, dim: 40, color: "#ff7a2a", alpha: 0.2, anim: ["torch", 5, 6] }, cristalAzul: { nome: "Brilho azul", bright: 10, dim: 20, color: "#4aa8ff", alpha: 0.18, anim: ["pulse", 2, 3] },
  cristalRoxo: { nome: "Brilho roxo", bright: 10, dim: 20, color: "#a55cff", alpha: 0.18, anim: ["pulse", 2, 3] }, cogumelo: { nome: "Brilho verde", bright: 5, dim: 15, color: "#4fe0b0", alpha: 0.15, anim: ["pulse", 1, 3] }
};
/** Onde a luz fica: o centro da peça mais o desvio (em partes do tamanho), girado e espelhado com ela. */
export function pontoDaLuz({ x, y, w, h, giro = 0, espelho = false }, [dx, dy] = [0, 0]) { const g = giro * Math.PI / 180, a = dx * w * (espelho ? -1 : 1), b = dy * h; return { x: Math.round(x + a * Math.cos(g) - b * Math.sin(g)), y: Math.round(y + a * Math.sin(g) + b * Math.cos(g)) }; }
// arquivo, nome, categoria, largura e altura em quadrados, luz, teto, desvio da luz
const LISTA = [
  ["arvore-verde", "Árvore", "Natureza", 3, 3, "", 1],
  ["arvore-grande", "Árvore grande", "Natureza", 5, 5, "", 1],
  ["arvore-outono", "Árvore de outono", "Natureza", 3, 3, "", 1],
  ["arvore-florida", "Árvore florida", "Natureza", 3, 3, "", 1],
  ["macieira", "Macieira", "Natureza", 3, 3, "", 1],
  ["pinheiro", "Pinheiro", "Natureza", 3, 3, "", 1],
  ["arvore-seca", "Árvore seca", "Natureza", 3, 3, "", 1],
  ["arbusto", "Arbusto", "Natureza", 1, 1, "", 0],
  ["arbusto-flores", "Arbusto com flores", "Natureza", 1, 1, "", 0],
  ["arbusto-seco", "Arbusto seco", "Natureza", 1, 1, "", 0],
  ["capim", "Capim", "Natureza", 1, 1, "", 0],
  ["toco", "Toco", "Natureza", 1, 1, "", 0],
  ["tronco-caido", "Tronco caído", "Natureza", 3, 1, "", 0],
  ["pedra", "Pedra", "Natureza", 1, 1, "", 0],
  ["pedra-grande", "Pedra grande", "Natureza", 2, 2, "", 0],
  ["pedras-pequenas", "Pedras pequenas", "Natureza", 1, 1, "", 0],
  ["cogumelos-luminosos", "Cogumelos luminosos", "Natureza", 1, 1, "cogumelo", 0],
  ["tocha-de-parede", "Tocha de parede", "Luz e fogo", 1, 1, "tocha", 0, [0, 0.09]],
  ["poste-de-luz", "Poste de luz", "Luz e fogo", 1, 1, "lampiao", 0],
  ["lampiao", "Lampião", "Luz e fogo", 0.5, 0.5, "lampiao", 0],
  ["velas", "Velas", "Luz e fogo", 0.5, 0.5, "vela", 0],
  ["candelabro", "Candelabro", "Luz e fogo", 1, 1, "candelabro", 0],
  ["fogueira", "Fogueira", "Luz e fogo", 1, 1, "fogueira", 0],
  ["fogueira-apagada", "Fogueira apagada", "Luz e fogo", 1, 1, "", 0],
  ["braseiro", "Braseiro", "Luz e fogo", 1, 1, "tocha", 0],
  ["lareira", "Lareira", "Luz e fogo", 3, 1, "fogueira", 0, [0, 0.35]],
  ["cristal-azul", "Cristal azul", "Luz e fogo", 1, 1, "cristalAzul", 0],
  ["cristal-roxo", "Cristal roxo", "Luz e fogo", 1, 1, "cristalRoxo", 0],
  ["barril", "Barril", "Móveis", 1, 1, "", 0],
  ["barris", "Barris", "Móveis", 2, 2, "", 0],
  ["caixote", "Caixote", "Móveis", 1, 1, "", 0],
  ["caixotes", "Caixotes", "Móveis", 2, 2, "", 0],
  ["sacos", "Sacos", "Móveis", 1, 1, "", 0],
  ["bau", "Baú", "Baús e tesouro", 1, 1, "", 0],
  ["mesa-redonda", "Mesa redonda", "Móveis", 2, 2, "", 0],
  ["mesa-comprida", "Mesa comprida", "Móveis", 3, 1.5, "", 0],
  ["cadeira", "Cadeira", "Móveis", 0.8, 0.8, "", 0],
  ["banco", "Banco", "Móveis", 2, 0.6, "", 0],
  ["cama", "Cama", "Móveis", 1.2, 2.1, "", 0],
  ["estante", "Estante de livros", "Móveis", 2, 0.6, "", 0],
  ["tapete-vermelho", "Tapete vermelho", "Decoração", 3, 2, "", 0],
  ["tapete-azul", "Tapete azul", "Decoração", 3, 2, "", 0],
  ["poco", "Poço", "Estruturas", 1.6, 1.6, "", 0],
  ["telhado-de-palha", "Telhado de palha", "Estruturas", 5, 4, "", 1],
  ["telhado-de-telha", "Telhado de telha", "Estruturas", 5, 4, "", 1],
  ["telhado-de-ardosia", "Telhado de ardósia", "Estruturas", 5, 4, "", 1],
  ["tenda-crua", "Tenda", "Estruturas", 3, 3, "", 1],
  ["tenda-listrada", "Tenda listrada", "Estruturas", 3, 3, "", 1],
  ["toldo", "Toldo", "Estruturas", 3, 1.5, "", 1],
  ["carroca", "Carroça", "Veículos", 2, 3.4, "", 0]
];
export const PECAS = Object.fromEntries(LISTA.map(([id, nome, cat, qw, qh, luz, teto, luzEm]) => [`casa:${id}`, { nome, cat, qw, qh, em: 0, casa: true, src: `modules/regras-casa-oficina/imagens/pecas/${id}.webp`, ...(luz ? { luz } : {}), ...(teto ? { teto: true } : {}), ...(luzEm ? { luzEm } : {}) }]));
/** O que a peça leva para o mapa além da imagem. */
export const extrasDe = (i) => ({ ...(i?.luz in LUZES ? { luz: i.luz } : {}), ...(i?.teto ? { teto: true } : {}), ...(i?.luzEm ? { luzEm: i.luzEm } : {}) });
/** Número de cada remendo da cena: quem já tem fica com o seu; os antigos ganham os que sobram. l: [{ id, num, sort }] */
export function numerar(l) { const usados = new Set(l.map(t => t.num).filter(Boolean)), r = new Map(); let n = 1; for (const t of [...l].sort((a, b) => a.sort - b.sort)) { if (t.num) { r.set(t.id, t.num); continue; } while (usados.has(n)) n++; usados.add(n); r.set(t.id, n); } return r; }

// ---- grade: contas ---------------------------------------------------------------------------
/** Como a cena fica para que quadros de "lado" px, com um canto em (px, py) da imagem, caiam na grade. */
export function encaixarGrade({ w, h, lado, px, py, minimo = 50 }) {
  const G = Math.max(minimo, Math.round(lado)), W = Math.round(w * G / lado), H = Math.round(h * G / lado), resto = (v) => { const r = ((Math.round(v) % G) + G) % G; return r > G / 2 ? r - G : r; };
  return { width: W, height: H, size: G, shiftX: resto(px * W / w), shiftY: resto(py * H / h) };
}
/** Procura a grade desenhada: linhas finas que se repetem no mesmo passo nos dois sentidos. { lado, x, y, certeza } em px da imagem lida, ou null. */
export function acharGrade({ data: d, width: W, height: H }, menor = 12, maior = 220) {
  const L = new Float32Array(W * H); for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  const cols = new Float64Array(W), lins = new Float64Array(H), corta = (v) => Math.min(24, Math.abs(v)); // linha forte demais (parede) não manda
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; cols[x] += corta(2 * L[i] - L[i - 1] - L[i + 1]); lins[y] += corta(2 * L[i] - L[i - W] - L[i + W]); }
  const limpar = (p) => { const n = p.length, r = new Float64Array(n), k = 6; for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = Math.max(1, i - k); j <= Math.min(n - 2, i + k); j++) { s += p[j]; c++; } r[i] = c ? Math.max(0, p[i] - s / c) : 0; } r[0] = r[1] = r[n - 1] = r[n - 2] = 0; const o = [...r].sort((a, b) => a - b), t = o[Math.floor(n * 0.985)] || 1; let m = 0; for (let i = 0; i < n; i++) { r[i] = Math.min(r[i], t * 1.5); m += r[i] / n; } let v = 0; for (let i = 0; i < n; i++) v += (r[i] - m) ** 2 / n; const z = Math.sqrt(v) || 1; return r.map(x => (x - m) / z); };
  const px = limpar(cols), py = limpar(lins), viesDe = (p) => { let t = 0; for (let i = 0; i + 1 < p.length; i++) t += Math.max(p[i], p[i + 1]); return t / (p.length - 1); }, vies = new Map([[px, viesDe(px)], [py, viesDe(py)]]);
  // força de um pente (passo "lado", começo f): a soma nas linhas contra o acaso. "largo" perdoa 1 px; "fino" acerta o lugar
  const melhor = (p, lado, passo, fino) => { let m = { v: -9, f: 0 }; const n = Math.floor((p.length - 1) / lado); if (n < 4) return m; const b = fino ? 0 : vies.get(p);
    for (let f = 0; f < lado; f += passo) { let t = 0, c = 0; for (let x = f; x < p.length - 1; x += lado) { const i = Math.floor(x), k = x - i; t += fino ? p[i] * (1 - k) + p[i + 1] * k : Math.max(p[i], p[i + 1]) - b; c++; } const v = t / Math.sqrt(c); if (v > m.v) m = { v, f }; } return m; };
  const teste = (lado, passo, fino) => { const a = melhor(px, lado, passo, fino), b = melhor(py, lado, passo, fino); return { lado, v: a.v + b.v, a, b }; }, M = Math.max(W, H); let top = null;
  for (let l = menor, fim = Math.min(maior, W / 5, H / 5); l <= fim; l += l / M * 0.8) { const t = teste(l, 1, false); if (!top || t.v > top.v) top = t; }
  if (!top) return null; const c = top.lado, r = c / M * 1.2; let bom = null; for (let k = -12; k <= 12; k++) { const t = teste(c + r * k / 12, 0.25, true); if (!bom || t.v > bom.v) bom = t; }
  const certeza = Math.min(bom.a.v, bom.b.v); return certeza > 6.5 ? { lado: bom.lado, x: bom.a.f, y: bom.b.f, certeza } : null;
}
