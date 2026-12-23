// Busca de caminho na grade quadrada (puro). Células: [coluna, linha].
const ch = (c) => c[0] * 65536 + c[1];
const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const custoBase = (a, b) => a[0] !== b[0] && a[1] !== b[1] ? 7.5 : 5; // diagonal 5/10 do PF2e, na média
const reta = (a, b) => { const x = Math.abs(a[0] - b[0]), y = Math.abs(a[1] - b[1]); return 5 * Math.max(x, y) + 2.5 * Math.min(x, y); };
/**
 * A*: caminho mais barato. passo(a, b) = pés a mais (Infinity = não passa).
 * Desiste depois de `limite` células ou `ms` milissegundos. → { celulas, custo } ou null.
 */
export function acharCaminho(ini, fim, passo, { limite = 4000, ms = 30, relogio = () => performance.now() } = {}) {
  const g = new Map([[ch(ini), 0]]), de = new Map(), feito = new Set(), h = [[reta(ini, fim), ini]], t0 = relogio(); let n = 0;
  const poe = (x) => { let i = h.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const tira = () => { const r = h[0], u = h.pop(); if (h.length) { h[0] = u; let i = 0; for (;;) { let m = i; for (const f of [2 * i + 1, 2 * i + 2]) if (f < h.length && h[f][0] < h[m][0]) m = f; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return r; };
  while (h.length) {
    const c = tira()[1], k = ch(c); if (feito.has(k)) continue; feito.add(k);
    if (c[0] === fim[0] && c[1] === fim[1]) { const l = [c]; for (let x = k; de.has(x);) { const p = de.get(x); l.unshift(p); x = ch(p); } return { celulas: l, custo: g.get(k) }; }
    if (++n > limite || ((n & 31) === 0 && relogio() - t0 > ms)) return null;
    for (const [dx, dy] of VIZ) {
      const v = [c[0] + dx, c[1] + dy]; if (v[0] < 0 || v[1] < 0) continue; const kv = ch(v); if (feito.has(kv)) continue;
      const mais = passo(c, v); if (mais === Infinity) continue; const novo = g.get(k) + custoBase(c, v) + mais;
      if (novo < (g.get(kv) ?? Infinity)) { g.set(kv, novo); de.set(kv, c); poe([novo + reta(v, fim), v]); }
    }
  }
  return null;
}
/** Só as células onde o caminho muda de direção (sem a primeira). */
export const dobras = (l) => l.filter((c, i) => i && (i === l.length - 1 || l[i + 1][0] - c[0] !== c[0] - l[i - 1][0] || l[i + 1][1] - c[1] !== c[1] - l[i - 1][1]));
/** Células livres mais próximas (todas as do primeiro anel que tiver alguma). passa(a, b) e livre(c): sim/não. */
export function maisProximas(ini, passa, livre, max = 8) {
  let anel = [ini]; const visto = new Set([ch(ini)]);
  for (let n = 0; n < max && anel.length; n++) {
    const prox = []; for (const c of anel) for (const [dx, dy] of VIZ) { const v = [c[0] + dx, c[1] + dy]; if (v[0] < 0 || v[1] < 0 || visto.has(ch(v)) || !passa(c, v)) continue; visto.add(ch(v)); prox.push(v); }
    const l = prox.filter(livre); if (l.length) return l; anel = prox;
  }
  return [];
}
