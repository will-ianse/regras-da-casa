// Selecionar mensagens do chat: contas puras. "ordem" = ids na ordem do tempo.
export function alternar(sel, id) { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); return n; }
export function faixa(ordem, a, b) { const i = ordem.indexOf(a), j = ordem.indexOf(b); return i < 0 || j < 0 ? (j < 0 ? [] : [b]) : ordem.slice(Math.min(i, j), Math.max(i, j) + 1); }
export function lado(ordem, id, acima) { const i = ordem.indexOf(id); return i < 0 ? [] : acima ? ordem.slice(0, i + 1) : ordem.slice(i); }
