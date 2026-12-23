// =============================================================================
// Estoque do grupo — regras (lógica pura): limite = base + capacidade das bolsas
// extradimensionais na ficha do grupo; o estoque inteiro conta como uma bolsa só.
// Volume em "décimos" (L = 1, 1 Volume = 10).
// =============================================================================

/** Volume de um valor do PF2e (0,1 = L; 1 = 1 Volume) em décimos. */
export const decimos = (v) => Math.round((Number(v) || 0) * 10);

/** Texto no estilo do PF2e: 27 → "2, 7L"; 5 → "5L"; 30 → "3"; 0 → "—". */
export function textoVolume(d) {
  const n = Math.floor(d / 10), l = d % 10;
  if (!n && !l) return "—";
  if (!n) return `${l}L`;
  return l ? `${n}, ${l}L` : `${n}`;
}

/** Só bolsas mágicas extradimensionais aumentam o estoque (a mochila comum "ignora" 2 de Volume, mas não conta). */
export const ehExtradimensional = (it) => it.type === "backpack" && (it.traits ?? []).includes("extradimensional");

/**
 * itens: [{ id, type, decimos (volume da pilha inteira, sem conteúdo), capacidade, ignorado, nome, comQuem }]
 * Devolve { usado, limite, base, bolsas: [{nome, capacidade, comQuem}], excede }.
 */
export function calcularEstoque(itens, base = 10) {
  let usado = 0;
  const bolsas = [];
  for (const it of itens) {
    if (ehExtradimensional(it)) { bolsas.push({ id: it.id, nome: it.nome, capacidade: Number(it.capacidade) || 0, comQuem: it.comQuem ?? null }); continue; }
    usado += it.decimos;
  }
  const limite = decimos(base) + bolsas.reduce((s, b) => s + decimos(b.capacidade), 0);
  return { usado, limite, base: decimos(base), bolsas, excede: usado > limite };
}
