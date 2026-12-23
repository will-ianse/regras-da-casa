// =============================================================================
// Lojas favoritas: cada usuário marca as suas, que vão para o topo da lista
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

export const ehFavorita = (favs, id) => Array.isArray(favs) && favs.includes(id);

/** Põe ou tira `id` da lista de favoritas (devolve uma lista nova). */
export function alternarFavorito(favs, id) {
  const l = Array.isArray(favs) ? favs.filter(x => x !== id) : [];
  return ehFavorita(favs, id) ? l : [...l, id];
}

/** Favoritas primeiro; dentro de cada grupo, por categoria e nome. */
export function ordenarLojas(lista, favs) {
  const peso = (c) => (ehFavorita(favs, c.id) ? 0 : 1);
  return [...lista].sort((a, b) => peso(a) - peso(b)
    || (a.categoria ?? "").localeCompare(b.categoria ?? "") || (a.nome ?? "").localeCompare(b.nome ?? ""));
}

// ---- Foundry: guardado numa flag do próprio usuário (cada um tem as suas) ----
export const favoritasDoUsuario = () => game.user.getFlag(MODULO, "lojasFavoritas") ?? [];
export async function alternarFavoritaDoUsuario(id) {
  const nova = alternarFavorito(favoritasDoUsuario(), id);
  await game.user.setFlag(MODULO, "lojasFavoritas", nova);
  return ehFavorita(nova, id);
}
