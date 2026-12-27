// Moldura ajustável (recortar um pedaço do mapa) — contas puras. q = { x, y, w, h }.
const PUXA = [["no", 0, 0], ["n", .5, 0], ["ne", 1, 0], ["l", 1, .5], ["se", 1, 1], ["s", .5, 1], ["so", 0, 1], ["o", 0, .5]];
export const puxadores = (q) => PUXA.map(([id, a, b]) => ({ id, p: [q.x + q.w * a, q.y + q.h * b] }));
/** O que está embaixo do ponto: um puxador, "meio" ou null. folga em px do mapa. */
export function pegaDe(q, [x, y], folga) {
  if (!q) return null; const m = puxadores(q).map(u => ({ id: u.id, d: Math.hypot(u.p[0] - x, u.p[1] - y) })).sort((a, b) => a.d - b.d)[0]; if (m.d <= folga) return m.id;
  const dx = x >= q.x - folga && x <= q.x + q.w + folga, dy = y >= q.y - folga && y <= q.y + q.h + folga; // a borda inteira também se puxa
  if (dy && Math.abs(x - q.x) <= folga) return "o"; if (dy && Math.abs(x - q.x - q.w) <= folga) return "l"; if (dx && Math.abs(y - q.y) <= folga) return "n"; if (dx && Math.abs(y - q.y - q.h) <= folga) return "s";
  return dx && dy ? "meio" : null;
}
export const entre = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });
/** Prende a moldura dentro do mapa (area). */
export function prender(q, a) { const x = Math.max(a.x, q.x), y = Math.max(a.y, q.y); return { x, y, w: Math.max(0, Math.min(a.x + a.w, q.x + q.w) - x), h: Math.max(0, Math.min(a.y + a.h, q.y + q.h) - y) }; }
/** Puxa "pega" de "de" até "ate". Passar do outro lado vira a moldura; mover não sai do mapa. */
export function puxar(q, pega, de, ate, area) {
  const dx = ate[0] - de[0], dy = ate[1] - de[1];
  if (pega === "meio") return { ...q, x: Math.min(Math.max(area.x, q.x + dx), area.x + area.w - q.w), y: Math.min(Math.max(area.y, q.y + dy), area.y + area.h - q.h) };
  let x0 = q.x, y0 = q.y, x1 = q.x + q.w, y1 = q.y + q.h; if (/o$/.test(pega)) x0 += dx; if (/^l$|e$/.test(pega)) x1 += dx; if (/^n/.test(pega)) y0 += dy; if (/^s/.test(pega)) y1 += dy;
  return prender(entre([x0, y0], [x1, y1]), area);
}
