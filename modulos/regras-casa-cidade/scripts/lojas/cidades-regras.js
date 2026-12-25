// =============================================================================
// Lojas por cidade: contas puras (sem Foundry)
// =============================================================================
export const SEM_CIDADE = "";
const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** A cidade que o texto livre "Onde fica" diz: "Porto Velho, Rua do Mercado" → "Porto Velho"; "Sandpoint (área 41)" → "Sandpoint". */
export function cidadeDoTexto(local, conhecidas = []) {
  const t = String(local ?? "").trim(); if (!t) return SEM_CIDADE;
  const ja = conhecidas.find(c => c && limpo(t).split(/[^a-z0-9' ]+/).some(p => p.trim() === limpo(c))); if (ja) return ja;
  return t.split(/\s*[,(;/–—]\s*|\s+-\s+/)[0].trim();
}
/** Cidade de cada loja: a escolhida pelo Mestre ou a do texto. Escritas diferentes da mesma cidade viram uma só. */
export function cidadesDasLojas(lojas, escolhidas = {}, cadernos = []) {
  const nomes = new Map(); const uma = (n) => { if (!n) return SEM_CIDADE; const k = limpo(n); if (!nomes.has(k)) nomes.set(k, n); return nomes.get(k); };
  cadernos.forEach(uma); Object.values(escolhidas).forEach(uma);
  return new Map(lojas.map(l => [l.id, uma(l.id in escolhidas ? escolhidas[l.id] : cidadeDoTexto(l.local, [...nomes.values()]))]));
}
/** Grupos em ordem: cidades com loja aberta primeiro, depois por nome; "sem cidade" no fim. */
export function agruparPorCidade(lojas, cidades, abertas = {}) {
  const g = new Map(); for (const l of lojas) { const c = cidades.get(l.id) ?? SEM_CIDADE; if (!g.has(c)) g.set(c, []); g.get(c).push(l); }
  const peso = ([c, l]) => c === SEM_CIDADE ? 2 : l.some(x => abertas[x.id]) ? 0 : 1;
  return [...g].sort((a, b) => peso(a) - peso(b) || a[0].localeCompare(b[0])).map(([cidade, lista]) => ({ cidade, lojas: lista }));
}
/** Abrir a cidade: as conhecidas abrem e as desconhecidas ficam fechadas; as outras cidades fecham só se pedido. */
export function abrirCidade(ids, conhecidas, abertas, fecharOutras = false) {
  const r = fecharOutras ? Object.fromEntries(Object.keys(abertas).map(id => [id, false])) : { ...abertas };
  for (const id of ids) r[id] = !!conhecidas[id]; return r;
}
export function fecharCidade(ids, abertas) { return { ...abertas, ...Object.fromEntries(ids.map(id => [id, false])) }; }
