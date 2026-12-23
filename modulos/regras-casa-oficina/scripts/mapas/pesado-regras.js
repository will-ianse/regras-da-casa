// Mapa pesado — contas puras: em quantos pedaços cortar, onde passa a tesoura e o que cai em cada parte.
export const LEVE = 4096, PEDACO = 2048;

/** Tamanho da versão leve: { w, h, k }; k = 1 quando não vale a pena. */
export function tamanhoLeve(w, h, lado = LEVE) { const k = Math.min(1, lado / Math.max(w, h)); return k > 0.8 ? { w, h, k: 1 } : { w: Math.round(w * k), h: Math.round(h * k), k }; }
/** Pedaços nítidos (px da imagem original), com 1 px a mais em cada beirada para não aparecer emenda. */
export function pedacos(w, h, lado = PEDACO) {
  const nx = Math.max(1, Math.ceil(w / lado)), ny = Math.max(1, Math.ceil(h / lado)), o = [], cx = (i) => Math.round(w * i / nx), cy = (i) => Math.round(h * i / ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.max(0, cx(i) - 1), y = Math.max(0, cy(j) - 1); o.push({ x, y, w: Math.min(w, cx(i + 1) + 1) - x, h: Math.min(h, cy(j + 1) + 1) - y }); }
  return o;
}
/** Memória de vídeo aproximada, em MB (4 bytes por px, mais as cópias reduzidas). */
export const memoria = (w, h) => Math.round(w * h * 4 * 1.33 / 1048576);

/** Onde cortar o lado: só em cima de linhas da grade. passo: tamanho do quadro (0 = sem grade). */
export function cortes(total, partes, passo) {
  const o = [0]; for (let i = 1; i < partes; i++) { const v = total * i / partes; o.push(passo ? Math.round(v / passo) * passo : Math.round(v)); } o.push(total); return o.filter((v, i) => !i || v > o[i - 1]);
}
/** As partes: { nome, miolo, area }. area inclui a sobra repetida na emenda. rect: { x, y, w, h } da cena. */
export function partes(rect, cols, lins, px, py, sobra = 0) {
  const X = cortes(rect.w, cols, px), Y = cortes(rect.h, lins, py), o = [];
  for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < X.length; i++) {
    const m = [X[i], Y[j], X[i + 1], Y[j + 1]], a = [Math.max(0, m[0] - sobra * px), Math.max(0, m[1] - sobra * py), Math.min(rect.w, m[2] + sobra * px), Math.min(rect.h, m[3] + sobra * py)];
    const faz = ([x, y, x2, y2]) => ({ x: rect.x + x, y: rect.y + y, w: x2 - x, h: y2 - y }); o.push({ nome: `${String.fromCharCode(65 + j)}${i + 1}`, miolo: faz(m), area: faz(a) });
  }
  return o;
}
export const dentroDe = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
export const encosta = (r, x, y, w, h) => x < r.x + r.w && y < r.y + r.h && x + w > r.x && y + h > r.y;
/** Pedaço da parede que cai dentro da área (já na posição nova), ou null. */
export function aparar([x0, y0, x1, y1], r) {
  let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - r.x], [dx, r.x + r.w - x0], [-dy, y0 - r.y], [dy, r.y + r.h - y0]]) { if (!p) { if (q < 0) return null; continue; } const t = q / p; if (p < 0) { if (t > b) return null; a = Math.max(a, t); } else { if (t < a) return null; b = Math.min(b, t); } }
  const c = [x0 + dx * a - r.x, y0 + dy * a - r.y, x0 + dx * b - r.x, y0 + dy * b - r.y].map(Math.round); return Math.hypot(c[2] - c[0], c[3] - c[1]) >= 2 ? c : null;
}
/** Desloca uma forma de região (retângulo, círculo, polígono…); null se for de um tipo preso à grade. */
export function deslocar(f, dx, dy) {
  if (f.offsets) return null; const o = { ...f };
  if (Array.isArray(f.points)) o.points = f.points.map((v, i) => v + (i % 2 ? dy : dx)); if (Number.isFinite(f.x)) o.x = f.x + dx; if (Number.isFinite(f.y)) o.y = f.y + dy;
  if (f.base && typeof f.base === "object") { o.base = deslocar(f.base, dx, dy); if (!o.base) return null; } return o;
}
/** Caixa de uma forma, para saber em que parte ela cai. */
export function caixa(f) {
  if (f.base && !Array.isArray(f.points)) { const b = caixa(f.base); return b; }
  if (Array.isArray(f.points) && f.points.length) { const xs = f.points.filter((_, i) => !(i % 2)), ys = f.points.filter((_, i) => i % 2), x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; }
  const r = f.radius ?? f.outerRadius ?? Math.max(f.radiusX ?? 0, f.radiusY ?? 0) ?? 0; if (r) return [f.x - r, f.y - r, 2 * r, 2 * r]; return [f.x ?? 0, f.y ?? 0, f.width ?? 1, f.height ?? 1];
}
