// =============================================================================
// Lojas — busca no catálogo e estado de cada loja na janela com abas (lógica pura)
// =============================================================================

/** Sem acento, minúsculo e sem espaços nas pontas. */
export const normBusca = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** O item combina com a busca? Todas as palavras precisam aparecer (nome, descrição ou magia). */
export function combinaBusca(entrada, termo) {
  const palavras = normBusca(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const alvo = normBusca(`${entrada?.nome ?? ""} ${entrada?.desc ?? ""} ${entrada?.magia?.nome ?? ""}`);
  return palavras.every(p => alvo.includes(p));
}

/** Campos da janela que pertencem a cada loja (carrinho, aba, busca…). */
export const ESTADO_LOJA = ["aba", "carrinho", "pagador", "comprador", "obs", "venda", "usarCredito", "obsVenda", "vendedor", "busca"];

/**
 * Troca a loja visível: guarda o estado da atual e devolve o da nova (ou o padrão).
 * @returns {{porLoja: object, estado: object}}
 */
export function trocarLoja(porLoja, atualId, atualEstado, novoId, padrao) {
  const mapa = { ...porLoja };
  if (atualId) mapa[atualId] = atualEstado;
  return { porLoja: mapa, estado: mapa[novoId] ?? padrao() };
}
