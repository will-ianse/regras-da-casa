// Estoque de remendos — contas puras (sem Foundry): tirar o chão, borda, caixa e lista.
// Máscara: Uint8Array W × H, 1 = fica, 0 = saiu. Imagem: { data (RGBA), width, height }.

export const CATEGORIAS = ["Baús e tesouro", "Móveis", "Luz e fogo", "Natureza", "Decoração", "Armadilhas", "Estruturas", "Veículos", "Outros"];

const vizinhos = (i, x, W, N, fn) => { if (x) fn(i - 1); if (x < W - 1) fn(i + 1); if (i >= W) fn(i - W); if (i < N - W) fn(i + W); };

/** Pontos que ficam na beirada da máscara (encostam no que saiu ou no fim da imagem). */
export function beirada(m, W, H) {
  const l = []; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (m[i] && (!x || !y || x === W - 1 || y === H - 1 || !m[i - 1] || !m[i + 1] || !m[i - W] || !m[i + W])) l.push(i);
  return l;
}

/** As cores principais dos pontos dados (agrupa por semelhança). */
export function paleta(img, pontos, quantas = 6) {
  const d = img.data, passo = Math.max(1, Math.floor(pontos.length / 1500)), am = []; for (let k = 0; k < pontos.length; k += passo) { const i = pontos[k] * 4; if (d[i + 3] > 40) am.push([d[i], d[i + 1], d[i + 2]]); }
  if (!am.length) return []; const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const cs = [am[0]]; while (cs.length < quantas) { let m = null, md = 60; for (const a of am) { const x = Math.min(...cs.map(c => dist(a, c))); if (x > md) { md = x; m = a; } } if (!m) break; cs.push(m); } // começa pelas mais diferentes
  let conta = [];
  for (let v = 0; v < 6; v++) { const s = cs.map(() => [0, 0, 0, 0]); for (const a of am) { let b = 0; for (let j = 1; j < cs.length; j++) if (dist(a, cs[j]) < dist(a, cs[b])) b = j; for (let c = 0; c < 3; c++) s[b][c] += a[c]; s[b][3]++; } s.forEach((x, j) => { if (x[3]) cs[j] = [x[0] / x[3], x[1] / x[3], x[2] / x[3]]; }); conta = s.map(x => x[3]); }
  return cs.filter((_, j) => conta[j] >= am.length * 0.02); // cor rara na beirada costuma ser o próprio objeto encostando
}

/** Apaga a partir das sementes tudo que está ligado e tem uma das cores. */
function espalhar(img, m, sementes, cores, tol) {
  const { data: d, width: W, height: H } = img, N = W * H, t2 = tol * tol * 3, novo = new Uint8Array(m), fila = [];
  const bom = (i) => { const k = i * 4; if (d[k + 3] < 12) return true; for (const c of cores) { const a = d[k] - c[0], b = d[k + 1] - c[1], e = d[k + 2] - c[2]; if (a * a + b * b + e * e <= t2) return true; } return false; };
  for (const i of sementes) if (novo[i] && bom(i)) { novo[i] = 0; fila.push(i); }
  while (fila.length) { const i = fila.pop(); vizinhos(i, i % W, W, N, (j) => { if (novo[j] && bom(j)) { novo[j] = 0; fila.push(j); } }); }
  return novo;
}

/** Tira o chão sozinho: as cores da beirada do recorte, de fora para dentro. */
export function tirarChao(img, m, tol) {
  const { width: W, height: H } = img, b = beirada(m, W, H), novo = espalhar(img, m, b, paleta(img, b), tol);
  const sem = cortarFiapos(novo, W, H, Math.max(2, Math.min(W, H) * 0.012)); return limparIlhas(sem.includes(1) ? sem : novo, W, H, Math.max(12, W * H * 0.0015)); // objeto todo fininho: fica como estava
}

/** Tira a mancha da cor clicada. */
export function apagarCor(img, m, x, y, tol) {
  const { data: d, width: W, height: H } = img; x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H || !m[y * W + x]) return m;
  const r = [0, 0, 0]; let n = 0; for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++) { const k = (v * W + u) * 4; r[0] += d[k]; r[1] += d[k + 1]; r[2] += d[k + 2]; n++; }
  const cor = r.map(v => v / n), k = (y * W + x) * 4; return espalhar(img, m, [y * W + x], [cor, [d[k], d[k + 1], d[k + 2]]], tol);
}

/** Tira pedacinhos soltos menores que o mínimo; o maior fica sempre. */
export function limparIlhas(m, W, H, minimo) {
  const N = W * H, visto = new Uint8Array(N), ilhas = [];
  for (let s = 0; s < N; s++) { if (!m[s] || visto[s]) continue; const l = [s]; visto[s] = 1; for (let k = 0; k < l.length; k++) vizinhos(l[k], l[k] % W, W, N, (j) => { if (m[j] && !visto[j]) { visto[j] = 1; l.push(j); } }); ilhas.push(l); }
  const maior = ilhas.reduce((a, l) => Math.max(a, l.length), 0), novo = new Uint8Array(m); for (const l of ilhas) if (l.length < minimo && l.length < maior) for (const i of l) novo[i] = 0; return novo;
}

/** Pincel redondo: põe v num círculo, ao longo de um traço. */
export function pincelar(m, W, H, [x0, y0], [x1, y1], r, v) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r * 0.4)));
  for (let k = 0; k <= n; k++) { const cx = x0 + (x1 - x0) * k / n, cy = y0 + (y1 - y0) * k / n; for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m[y * W + x] = v; }
}

/** Distância de cada ponto até o que saiu (fora da imagem conta como saiu). */
function distancias(m, W, H) {
  const d = new Float32Array(W * H), em = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x], D = 1.4142;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) d[i] = m[i] ? Math.min(em(x - 1, y) + 1, em(x, y - 1) + 1, em(x - 1, y - 1) + D, em(x + 1, y - 1) + D) : 0;
  for (let y = H - 1, i = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) if (d[i]) d[i] = Math.min(d[i], em(x + 1, y) + 1, em(x, y + 1) + 1, em(x + 1, y + 1) + D, em(x - 1, y + 1) + D);
  return d;
}
/** Corta fiapos mais finos que 2 × r (rejunte, riscos do chão) sem mexer no resto da borda. */
export function cortarFiapos(m, W, H, r) {
  const miolo = distancias(m, W, H), fora = new Uint8Array(W * H); for (let i = 0; i < fora.length; i++) fora[i] = miolo[i] > r ? 0 : 1;
  // cresce o miolo de volta; a beira da imagem não conta como miolo
  const d = new Float32Array(W * H), G = 1e9, em = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? G : d[y * W + x], D = 1.4142;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) d[i] = fora[i] ? Math.min(em(x - 1, y) + 1, em(x, y - 1) + 1, em(x - 1, y - 1) + D, em(x + 1, y - 1) + D) : 0;
  for (let y = H - 1, i = W * H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--, i--) if (d[i]) d[i] = Math.min(d[i], em(x + 1, y) + 1, em(x, y + 1) + 1, em(x + 1, y + 1) + D, em(x - 1, y + 1) + D);
  const novo = new Uint8Array(m); for (let i = 0; i < novo.length; i++) if (d[i] > r + 0.5) novo[i] = 0; return novo;
}
/** Transparência final (0–255): encolhe a borda e a deixa sumir aos poucos, sempre para dentro. */
export function transparencia(m, W, H, encolher, suave) {
  const d = distancias(m, W, H), sai = new Uint8ClampedArray(W * H), s = Math.max(1, suave);
  for (let i = 0; i < d.length; i++) if (d[i]) { const a = (d[i] - encolher) / s; sai[i] = a >= 1 ? 255 : a > 0 ? a * 255 : 0; }
  return sai;
}

/** Menor caixa com o que se vê: { x, y, w, h } ou null. */
export function caixaCheia(a, W, H, limite = 8) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (a[i] > limite) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// ---- lista ------------------------------------------------------------------------------
const plano = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const nomeDoArquivo = (a) => { const n = a.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim(); return n ? n[0].toUpperCase() + n.slice(1) : "Sem nome"; };
/** Índice + arquivos da pasta: imagem posta à mão na pasta também aparece; o que foi tirado, não. */
export function juntar(itens, arquivos) {
  const l = Object.entries(itens).filter(([, x]) => !x.fora).map(([arquivo, x]) => ({ arquivo, ...x }));
  for (const a of arquivos) if (/\.(webp|png|jpe?g|avif|gif|svg)$/i.test(a) && !itens[a]) l.push({ arquivo: a, nome: nomeDoArquivo(a), cat: "Outros", em: 0 });
  return l.sort((a, b) => plano(a.nome).localeCompare(plano(b.nome), "pt", { numeric: true }));
}
export const filtrar = (l, busca = "", cat = "") => { const ps = plano(busca).split(/\s+/).filter(Boolean); return l.filter(x => (!cat || x.cat === cat) && ps.every(p => plano(`${x.nome} ${x.cat}`).includes(p))); };
/** Tamanho na cena, em pixels: pelos quadrados guardados; sem eles, o lado maior ocupa um quadrado. */
export function tamanhoNaGrade({ qw, qh }, grade, w, h) { if (qw > 0 && qh > 0) return { w: qw * grade, h: qh * grade }; const k = grade / Math.max(w, h, 1); return { w: w * k, h: h * k }; }
