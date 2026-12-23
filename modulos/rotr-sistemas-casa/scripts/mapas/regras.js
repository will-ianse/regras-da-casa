// =============================================================================
// Oficina de mapas — geometria pura (sem Foundry). Segmentos são [x0, y0, x1, y1];
// polígonos são listas de [x, y]. "Clip" é a ClipperLib (vem com o Foundry).
// =============================================================================
const ESC = 100;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const paraClip = (p) => p.map(([x, y]) => ({ X: Math.round(x * ESC), Y: Math.round(y * ESC) }));
const deClip = (p) => p.map(({ X, Y }) => [X / ESC, Y / ESC]);
export const area = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;

/** Ponto do segmento mais perto de p: { d, t (0–1), q }. */
export function projetar(p, [x0, y0, x1, y1]) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / l2)), q = [x0 + dx * t, y0 + dy * t];
  return { d: dist(p, q), t, q };
}

export function dentro(p, poli) {
  let r = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i], [xj, yj] = poli[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
}

/** Trecho de "a" (em 0–1) que corre junto de "b": quase paralelo e a no máximo `longe`. null se não corre. */
function trechoJunto(a, b, longe, perto = 0) {
  const ax = a[2] - a[0], ay = a[3] - a[1], la = Math.hypot(ax, ay), bx = b[2] - b[0], by = b[3] - b[1], lb = Math.hypot(bx, by);
  if (la < 0.01 || lb < 0.01 || Math.abs(ax * by - ay * bx) / (la * lb) > 0.09) return null;
  const meio = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const d = Math.abs((meio[0] - a[0]) * ay - (meio[1] - a[1]) * ax) / la;
  if (d > longe || d < perto) return null;
  const t = [[b[0], b[1]], [b[2], b[3]]].map(p => ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (la * la)).sort((x, y) => x - y);
  const r = [Math.max(0, t[0]), Math.min(1, t[1])];
  return (r[1] - r[0]) * la > 0.5 ? r : null;
}
const pedaco = (c, t0, t1) => [c[0] + (c[2] - c[0]) * t0, c[1] + (c[3] - c[1]) * t0, c[0] + (c[2] - c[0]) * t1, c[1] + (c[3] - c[1]) * t1];

/** Emenda segmentos que se tocam (tolerância em px) em linhas contínuas: [{ pts, fechada }]. */
export function emendar(segs, tol) {
  const nos = [];
  const no = (x, y) => { let i = nos.findIndex(n => Math.abs(n.x - x) <= tol && Math.abs(n.y - y) <= tol && Math.hypot(n.x - x, n.y - y) <= tol); if (i < 0) { i = nos.length; nos.push({ x, y, s: [] }); } return i; };
  const arestas = [];
  for (const c of segs) { const a = no(c[0], c[1]), b = no(c[2], c[3]); if (a === b) continue; const k = arestas.length; arestas.push([a, b]); nos[a].s.push(k); nos[b].s.push(k); }
  const usada = new Set(), linhas = [], P = (i) => [nos[i].x, nos[i].y];
  const andar = (ini, k) => {
    const pts = [P(ini)]; let i = ini;
    while (k !== undefined && !usada.has(k)) { usada.add(k); i = arestas[k][0] === i ? arestas[k][1] : arestas[k][0]; pts.push(P(i)); if (nos[i].s.length !== 2) break; k = nos[i].s.find(z => !usada.has(z)); }
    return { pts, fim: i };
  };
  nos.forEach((n, i) => { if (n.s.length !== 2) for (const k of n.s) if (!usada.has(k)) linhas.push({ pts: andar(i, k).pts, fechada: false }); });
  arestas.forEach((a, k) => { if (!usada.has(k)) { const { pts } = andar(a[0], k); pts.pop(); linhas.push(pts.length > 2 ? { pts, fechada: true } : { pts: [...pts, P(a[1])], fechada: false }); } });
  return linhas;
}

/**
 * Parede grossa: das linhas de centro, a borda do "tijolo". Toda borda é de mão única: deixa
 * olhar para dentro do tijolo e barra a saída dele, então cada lado vê a parede inteira.
 * paredes: [{ id, c, tipo: "solida" | "porta" | "vao" }] → [{ c, porta: id | null }]
 * Cada porta ganha ainda dois batentes ({ tampa: true }), que só valem com ela aberta: sem eles, daria
 * para ver o outro lado através do tijolo vizinho.
 * As bordas saem com o tijolo sempre do mesmo lado (sentido horário na tela em volta do tijolo).
 */
export function bordasGrossas(paredes, espessura, Clip) {
  const m = espessura / 2, cheias = paredes.filter(p => p.tipo !== "vao"), portas = paredes.filter(p => p.tipo === "porta"), vaos = paredes.filter(p => p.tipo === "vao");
  if (!cheias.length || m < 1) return [];
  const off = new Clip.ClipperOffset(3, 0.5 * ESC);
  for (const l of emendar(cheias.map(p => p.c), Math.max(2, Math.min(8, m)))) off.AddPath(paraClip(l.pts), Clip.JoinType.jtMiter, l.fechada ? Clip.EndType.etClosedLine : Clip.EndType.etOpenSquare);
  let massa = new Clip.Paths(); off.Execute(massa, m * ESC);
  if (vaos.length) {
    const c = new Clip.Clipper(), fora = [];
    for (const { c: [x0, y0, x1, y1] } of vaos) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * (m + 3), ny = (x1 - x0) / l * (m + 3); fora.push(paraClip([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]])); }
    c.AddPaths(massa, Clip.PolyType.ptSubject, true); c.AddPaths(fora, Clip.PolyType.ptClip, true);
    const r = new Clip.Paths(); c.Execute(Clip.ClipType.ctDifference, r, Clip.PolyFillType.pftNonZero, Clip.PolyFillType.pftNonZero); massa = r;
  }
  const polis = Clip.Clipper.CleanPolygons(massa, 1.2 * ESC).filter(p => p.length > 2).map(deClip);
  // contorno de fora positivo (horário na tela); buracos vêm ao contrário
  const maior = polis.reduce((a, b) => Math.abs(area(b)) > Math.abs(area(a ?? [])) ? b : a, null);
  if (maior && area(maior) < 0) polis.forEach(p => p.reverse());
  const saida = [];
  for (const p of polis) p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], c = [...a, ...b];
    if (dist(a, b) < 0.5) return;
    // o trecho na frente de uma porta abre junto com ela
    const cortes = portas.map(d => { const t = trechoJunto(c, d.c, m * 1.35 + 1, m * 0.6); return t && { t, id: d.id }; }).filter(Boolean).sort((x, y) => x.t[0] - y.t[0]);
    let t0 = 0;
    for (const { t, id } of cortes) { const ini = Math.max(t0, t[0]); if (ini > t0 + 1e-4) saida.push({ c: pedaco(c, t0, ini), porta: null }); if (t[1] > ini) { saida.push({ c: pedaco(c, ini, t[1]), porta: id }); t0 = t[1]; } }
    if (t0 < 1 - 1e-4) saida.push({ c: pedaco(c, t0, 1), porta: null });
  });
  for (const { id, c: [x0, y0, x1, y1] } of portas) {
    const l = Math.hypot(x1 - x0, y1 - y0); if (l < 1) continue;
    const vx = -(y1 - y0) / l * (m + 1), vy = (x1 - x0) / l * (m + 1);
    saida.push({ c: [x0 - vx, y0 - vy, x0 + vx, y0 + vy], porta: id, tampa: true }, { c: [x1 + vx, y1 + vy, x1 - vx, y1 - vy], porta: id, tampa: true });
  }
  return saida.map(s => ({ c: s.c.map(v => Math.round(v)), porta: s.porta, ...(s.tampa ? { tampa: true } : {}) })).filter(s => s.c[0] !== s.c[2] || s.c[1] !== s.c[3]);
}

/** Se p está dentro do tijolo, o ponto livre mais perto (fora dele); senão null. bordas: [{ c, aberta }] */
export function sairDoTijolo(p, bordas) {
  let cruza = false, melhor = null;
  for (const b of bordas) {
    const [x0, y0, x1, y1] = b.c;
    if ((y0 > p[1]) !== (y1 > p[1]) && p[0] < (x1 - x0) * (p[1] - y0) / (y1 - y0) + x0) cruza = !cruza;
    const r = projetar(p, b.c); if (!melhor || r.d < melhor.d) melhor = { ...r, b };
  }
  if (!cruza || !melhor || melhor.b.aberta) return null;
  const [x0, y0, x1, y1] = melhor.b.c, l = Math.hypot(x1 - x0, y1 - y0);
  return [melhor.q[0] + (y1 - y0) / l * 2, melhor.q[1] - (x1 - x0) / l * 2]; // o tijolo fica à direita de quem anda na borda
}

/** Une as formas pintadas (as de "menos" recortam): lista de polígonos (buracos com área negativa). */
export function unirFormas(formas, Clip) {
  let total = new Clip.Paths();
  for (const f of formas) {
    const c = new Clip.Clipper(), r = new Clip.Paths(), p = paraClip(area(f.pts) < 0 ? [...f.pts].reverse() : f.pts);
    c.AddPaths(total, Clip.PolyType.ptSubject, true); c.AddPath(p, Clip.PolyType.ptClip, true);
    c.Execute(f.menos ? Clip.ClipType.ctDifference : Clip.ClipType.ctUnion, r, Clip.PolyFillType.pftNonZero, Clip.PolyFillType.pftNonZero); total = r;
  }
  const ps = Clip.Clipper.CleanPolygons(total, 0.5 * ESC).filter(p => p.length > 2).map(deClip);
  const maior = ps.reduce((a, b) => Math.abs(area(b)) > Math.abs(area(a ?? [])) ? b : a, null);
  if (maior && area(maior) < 0) ps.forEach(p => p.reverse());
  return ps;
}

/** Linhas de centro das paredes em volta do chão pintado: o chão cresce meia espessura (cada sala por si). */
export function paredesDoChao(polis, espessura, Clip) {
  const foras = polis.filter(p => area(p) > 0), buracos = polis.filter(p => area(p) < 0), segs = [];
  for (const f of foras) {
    const off = new Clip.ClipperOffset(3, 0.5 * ESC), r = new Clip.Paths();
    off.AddPaths([f, ...buracos.filter(b => dentro(b[0], f))].map(paraClip), Clip.JoinType.jtMiter, Clip.EndType.etClosedPolygon);
    off.Execute(r, espessura / 2 * ESC);
    for (const p of Clip.Clipper.CleanPolygons(r, ESC).map(deClip)) p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (dist(a, b) >= 1) segs.push([...a, ...b].map(Math.round)); });
  }
  return segs;
}

/** Tira dos segmentos novos o que já existe (sala vizinha com a mesma parede). */
export function semRepetir(novos, existentes, perto) {
  const saida = [], feitos = [...existentes];
  for (const c of novos) {
    let livres = [[0, 1]];
    for (const e of feitos) { const t = trechoJunto(c, e, perto); if (t) livres = livres.flatMap(([a, b]) => [[a, Math.min(b, t[0])], [Math.max(a, t[1]), b]].filter(([x, y]) => y > x)); }
    const l = Math.hypot(c[2] - c[0], c[3] - c[1]);
    for (const [a, b] of livres) if ((b - a) * l > Math.min(perto, l * 0.99)) { const s = pedaco(c, a, b).map(Math.round); saida.push(s); feitos.push(s); }
  }
  return saida;
}

/** Corta um segmento para pôr uma porta de p a q (ou largura padrão no clique): { antes, meio, depois }. */
export function cortar(c, p, q, largura) {
  const l = Math.hypot(c[2] - c[0], c[3] - c[1]); let a = projetar(p, c).t * l, b = projetar(q, c).t * l;
  if (Math.abs(a - b) < largura * 0.25) { const m = (a + b) / 2, w = Math.min(largura, l); a = Math.max(0, Math.min(l - w, m - w / 2)); b = a + w; }
  if (a > b) [a, b] = [b, a];
  const sobra = Math.max(3, largura * 0.2); // pedacinho de parede que sobraria na ponta: a porta fica com ele
  if (a < sobra) a = 0; if (l - b < sobra) b = l;
  const s = (x, y) => y - x < 1 ? null : pedaco(c, x / l, y / l).map(Math.round);
  return { antes: s(0, a), meio: s(a, b), depois: s(b, l) };
}

/** Simplifica um contorno (Ramer–Douglas–Peucker) fechado. */
export function simplificar(pts, eps) {
  if (pts.length < 4) return pts;
  const rdp = (a) => { if (a.length < 3) return a; let k = 0, d = 0; for (let i = 1; i < a.length - 1; i++) { const x = projetar(a[i], [...a[0], ...a.at(-1)]).d; if (x > d) { d = x; k = i; } } return d > eps ? [...rdp(a.slice(0, k + 1)).slice(0, -1), ...rdp(a.slice(k))] : [a[0], a.at(-1)]; };
  let k = 0, d = 0; pts.forEach((p, i) => { const x = dist(p, pts[0]); if (x > d) { d = x; k = i; } });
  return [...rdp(pts.slice(0, k + 1)).slice(0, -1), ...rdp([...pts.slice(k), pts[0]]).slice(0, -1)];
}

/** Endireita: lados quase na horizontal/vertical ficam retos (até `graus`). */
export function endireitar(pts, graus = 10) {
  const n = pts.length; if (n < 3) return pts;
  const lim = Math.sin(graus * Math.PI / 180);
  const tipo = pts.map((a, i) => { const b = pts[(i + 1) % n], l = dist(a, b) || 1; return Math.abs(b[1] - a[1]) / l < lim ? "h" : Math.abs(b[0] - a[0]) / l < lim ? "v" : ""; });
  const y = pts.map(p => p[1]), x = pts.map(p => p[0]);
  tipo.forEach((t, i) => { const j = (i + 1) % n; if (t === "h") y[i] = y[j] = (pts[i][1] + pts[j][1]) / 2; if (t === "v") x[i] = x[j] = (pts[i][0] + pts[j][0]) / 2; });
  return pts.map((_, i) => [x[i], y[i]]);
}

/**
 * Balde: do ponto (px, py) espalha pelo desenho enquanto a cor for parecida; fecha falhas (`folga` px)
 * e devolve o contorno de fora em pixels, ou null. img: { data (RGBA), width, height }.
 */
export function balde(img, px, py, tolerancia, folga = 2) {
  const { data: d, width: W, height: H } = img; px |= 0; py |= 0;
  if (px < 0 || py < 0 || px >= W || py >= H) return null;
  // cor de referência: média em volta do clique
  const ref = [0, 0, 0]; let n = 0;
  for (let y = Math.max(0, py - 3); y <= Math.min(H - 1, py + 3); y++) for (let x = Math.max(0, px - 3); x <= Math.min(W - 1, px + 3); x++) { const k = (y * W + x) * 4; ref[0] += d[k]; ref[1] += d[k + 1]; ref[2] += d[k + 2]; n++; }
  for (let i = 0; i < 3; i++) ref[i] /= n;
  const t2 = tolerancia * tolerancia * 3, bom = (i) => { const k = i * 4, a = d[k] - ref[0], b = d[k + 1] - ref[1], c = d[k + 2] - ref[2]; return a * a + b * b + c * c <= t2; };
  let m = new Uint8Array(W * H); const fila = [];
  for (let y = Math.max(0, py - 3); y <= Math.min(H - 1, py + 3); y++) for (let x = Math.max(0, px - 3); x <= Math.min(W - 1, px + 3); x++) { m[y * W + x] = 1; fila.push(y * W + x); }
  while (fila.length) { const i = fila.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !m[j] && bom(j)) { m[j] = 1; fila.push(j); } }
  const passa = (o, r, v) => { // dilata (v=1) ou encolhe (v=0) num quadrado de raio r
    const a = new Uint8Array(o); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (o[y * W + x] === v) for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r); k++) a[y * W + k] = v;
    const b = new Uint8Array(a); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[y * W + x] === v) for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r); k++) b[k * W + x] = v;
    return b;
  };
  if (folga > 0) m = passa(passa(passa(passa(m, folga, 1), folga, 0), folga, 0), folga, 1); // fecha furos e tira fiapos
  if (!m[py * W + px]) return null;
  // só a mancha do clique
  const so = new Uint8Array(W * H); so[py * W + px] = 1; fila.push(py * W + px);
  while (fila.length) { const i = fila.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !so[j] && m[j]) { so[j] = 1; fila.push(j); } }
  // contorno: anda pelas quinas dos pixels, com a mancha sempre à direita
  const em = (x, y) => x >= 0 && y >= 0 && x < W && y < H && so[y * W + x];
  const ini = so.indexOf(1), x0 = ini % W, y0 = (ini / W) | 0; let x = x0, y = y0, dir = 0; const pts = [];
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const dirP = (x, y, k) => [[x, y], [x - 1, y], [x - 1, y - 1], [x, y - 1]][k], esqP = (x, y, k) => [[x, y - 1], [x, y], [x - 1, y], [x - 1, y - 1]][k];
  do {
    if (em(...esqP(x, y, dir))) { dir = (dir + 3) % 4; pts.push([x, y]); } else if (!em(...dirP(x, y, dir))) { dir = (dir + 1) % 4; pts.push([x, y]); continue; }
    x += D[dir][0]; y += D[dir][1];
  } while ((x !== x0 || y !== y0 || dir !== 0) && pts.length < W * H);
  return pts;
}

/**
 * Ímã: ajusta um lado reto à linha mais forte do desenho por perto. `amostra(x, y)` devolve o brilho.
 * lado: [x0, y0, x1, y1] horizontal ou vertical; devolve o deslocamento (px da cena).
 */
export function ima(lado, alcance, passo, amostra) {
  const h = Math.abs(lado[3] - lado[1]) < Math.abs(lado[2] - lado[0]), l = h ? lado[2] - lado[0] : lado[3] - lado[1], N = 48;
  const faixa = (o) => Array.from({ length: N }, (_, i) => { const t = 0.08 + 0.84 * i / (N - 1); return h ? amostra(lado[0] + l * t, lado[1] + o) : amostra(lado[0] + o, lado[1] + l * t); });
  let melhor = 0, forca = 0;
  for (let o = -alcance; o <= alcance; o += passo) { const a = faixa(o - passo), b = faixa(o + passo); const g = Math.abs(a.reduce((s, v, i) => s + v - b[i], 0) / N) * (1 - 0.35 * Math.abs(o) / alcance); if (g > forca) { forca = g; melhor = o; } }
  return forca > 6 ? melhor : 0;
}

/** Pontos onde as paredes se encontram: [{ x, y, pontas: [{ id, lado: 0 | 1 }] }]. paredes: [{ id, c }] */
export function pontosDe(paredes, tol = 4) {
  const nos = [];
  for (const { id, c } of paredes) for (const lado of [0, 1]) {
    const x = c[lado * 2], y = c[lado * 2 + 1];
    let n = nos.find(k => Math.hypot(k.x - x, k.y - y) <= tol); if (!n) nos.push(n = { x, y, pontas: [] });
    n.pontas.push({ id, lado });
  }
  return nos;
}
/** Encosta p na horizontal/vertical dos vizinhos quando passa perto, para a linha ficar reta. */
export function alinhar(p, vizinhos, perto) {
  const eixo = (k) => { let m = null; for (const v of vizinhos) { const d = Math.abs(v[k] - p[k]); if (d <= perto && (!m || d < m.d)) m = { d, v: v[k] }; } return m ? m.v : p[k]; };
  return [eixo(0), eixo(1)];
}
/** O que mudou entre duas fotos { id: objeto }: { criou, apagou, mudou: { id: { antes, depois } } }; null se nada. */
export function diferenca(a, b) {
  const criou = Object.values(b).filter(o => !a[o._id]), apagou = Object.values(a).filter(o => !b[o._id]), mudou = {};
  for (const id in a) if (b[id]) for (const k of new Set([...Object.keys(a[id]), ...Object.keys(b[id])])) if (JSON.stringify(a[id][k]) !== JSON.stringify(b[id][k])) { mudou[id] ??= { antes: {}, depois: {} }; mudou[id].antes[k] = a[id][k]; mudou[id].depois[k] = b[id][k]; }
  return criou.length || apagou.length || Object.keys(mudou).length ? { criou, apagou, mudou } : null;
}
