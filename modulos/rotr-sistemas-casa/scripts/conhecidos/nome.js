// =============================================================================
// Conhecidos — que nome cada jogador vê (com nome falso opcional) e o "morto"
// grande sobre o token (lógica pura)
// =============================================================================

/**
 * Nome que aparece para quem conhece o NPC no nível dado.
 * Nome falso ("A Velha das Ervas") vale até `apelidoAte` (0 = De vista, 1 = Pelo nome; padrão 1).
 */
export function nomeVisivel(n, nivel) {
  const ate = Number.isInteger(n?.apelidoAte) ? n.apelidoAte : 1;
  if (n?.apelido && nivel <= ate) return n.apelido;
  if (nivel >= 1) return n?.nome ?? "";
  return n?.deLonge || "Alguém que vocês viram";
}

/** O efeito novo é o "morto" e deve ganhar o ícone grande sobre o token? */
export function deveSobreporMorto({ statuses, overlay, idMorto, ligado }) {
  return !!ligado && !overlay && [...(statuses ?? [])].includes(idMorto);
}
