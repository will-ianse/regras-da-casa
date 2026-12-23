// Mapa de viagem — leva lugares, caminhos e terrenos para uma cena que é um pedaço do mapa. Lógica pura.
import { compactar, abrir } from "./reconhecer.js";
/** Trecho do segmento dentro da área: [entra, sai] de 0 a 1, ou null. */
function trecho([x0, y0], [x1, y1], r) { let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0; for (const [p, q] of [[-dx, x0 - r.x], [dx, r.x + r.w - x0], [-dy, y0 - r.y], [dy, r.y + r.h - y0]]) { if (!p) { if (q < 0) return null; continue; } const t = q / p; if (p < 0) a = Math.max(a, t); else b = Math.min(b, t); if (a > b) return null; } return [a, b]; }
/** d: dados da cena inteira; total: a área do mapa na cena; r: a parte. Na cena nova o canto da parte é (0, 0). */
export function recortar(d, total, r) {
  const leva = ([x, y]) => [Math.round((x - r.x) * 10) / 10, Math.round((y - r.y) * 10) / 10], dentro = (x, y) => x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h, caminhos = [];
  for (const c of d.caminhos ?? []) { let run = [], n = 0; const solta = () => { if (run.length > 1) caminhos.push({ ...c, id: n ? `${c.id}-${n}` : c.id, pts: run }); if (run.length > 1) n++; run = []; };
    for (let k = 1; k < c.pts.length; k++) { const [x0, y0] = c.pts[k - 1], [x1, y1] = c.pts[k], t = trecho(c.pts[k - 1], c.pts[k], r); if (!t) { solta(); continue; } const em = (v) => leva([x0 + (x1 - x0) * v, y0 + (y1 - y0) * v]); if (t[0] > 0) solta(); if (!run.length) run.push(em(t[0])); if (t[1] > t[0]) run.push(em(t[1])); if (t[1] < 1) solta(); } solta(); }
  let grade = null; if (d.grade?.d) { const g = d.grade, T = abrir(g.d, g.w * g.h), w = Math.max(1, Math.round(r.w / total.w * g.w)), h = Math.max(1, Math.round(r.h / total.h * g.h)), N = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = Math.min(g.w - 1, Math.max(0, Math.floor((r.x - total.x + (x + 0.5) / w * r.w) / total.w * g.w))), j = Math.min(g.h - 1, Math.max(0, Math.floor((r.y - total.y + (y + 0.5) / h * r.h) / total.h * g.h))); N[y * w + x] = T[j * g.w + i]; } grade = { ...g, w, h, d: compactar(N) }; }
  return { ...d, lugares: (d.lugares ?? []).filter(l => dentro(l.x, l.y)).map(l => { const [x, y] = leva([l.x, l.y]); return { ...l, x, y }; }), caminhos, regioes: (d.regioes ?? []).filter(g => g.pts.some(p => dentro(...p))).map(g => ({ ...g, pts: g.pts.map(leva) })), grade };
}
