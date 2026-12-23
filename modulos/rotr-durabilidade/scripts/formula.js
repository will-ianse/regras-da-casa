// O PF2e devolve a fórmula do Golpe em texto de leitura: "(1d8 + 4) fire + 1 persistent fire".
// Para rolar, cada parte precisa virar (conta)[tipo]. Sem Foundry; testado em testes/durabilidade.
const PARTE = /((?:\([^()]*\)|[\dd+\-*/. ])+?)\s+([^\W\d][^+()]*?)\s*(?=\s[+-]\s|$)/gu;
/** tipos: { slug: nome mostrado }. Devolve a fórmula de rolar, ou null se não entender tudo. */
export function formulaDeRolar(texto, tipos = {}) {
  let t = String(texto ?? "").trim(); if (!t) return null; if (/[[\]{}]/.test(t)) return t;
  const slugs = new Set(Object.keys(tipos)), porNome = new Map(Object.entries(tipos).map(([k, v]) => [String(v).toLowerCase(), k]));
  // "precision" e "splash" dentro da conta não são tipo
  t = t.replace(/\([^()]*\)/g, p => p.replace(/\s+(?:precision|splash)\b/gi, ""));
  const out = []; let fim = 0;
  for (const m of t.matchAll(PARTE)) {
    if (t.slice(fim, m.index).trim()) return null; fim = m.index + m[0].length;
    const conta = m[1].trim().replace(/^\+\s*/, ""), palavras = m[2].trim().toLowerCase(), persistente = /\bpersistent\b/.test(palavras), nome = palavras.replace(/\b(?:persistent|precision|splash)\b/g, "").trim(), tipo = slugs.has(nome) ? nome : porNome.get(nome);
    if (!conta || !tipo) return null; out.push(`(${conta})[${persistente ? "persistent," : ""}${tipo}]`);
  }
  return out.length && !t.slice(fim).trim() ? `{${out.join(",")}}` : null;
}
