// =============================================================================
// Diário com abas — busca com destaque e botões laterais do mouse (lógica pura)
// =============================================================================

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Palavras da busca, sem acento e minúsculas. */
export function palavrasBusca(termo) {
  return semAcento(termo).split(/\s+/).filter(Boolean);
}

/** O texto tem todas as palavras da busca (sem acento, qualquer ordem)? */
export function combinaPalavras(texto, termo) {
  const alvo = semAcento(texto);
  return palavrasBusca(termo).every(p => alvo.includes(p));
}

/**
 * Onde cada palavra da busca aparece no texto ORIGINAL (para destacar).
 * Compara letra a letra sem acento, então as posições batem com o texto com acento.
 * @returns {{ini: number, fim: number}[]} ordenados e sem sobreposição
 */
export function trechos(texto, termo) {
  const palavras = palavrasBusca(termo);
  if (!palavras.length || !texto) return [];
  // Uma letra normalizada por letra original (mantém as posições)
  const plano = [...texto].map(c => semAcento(c)[0] ?? c).join("");
  const achados = [];
  for (const p of palavras) {
    let i = plano.indexOf(p);
    while (i >= 0) { achados.push({ ini: i, fim: i + p.length }); i = plano.indexOf(p, i + 1); }
  }
  achados.sort((a, b) => a.ini - b.ini || b.fim - a.fim);
  const juntos = [];
  for (const t of achados) {
    const ult = juntos.at(-1);
    if (ult && t.ini <= ult.fim) ult.fim = Math.max(ult.fim, t.fim);
    else juntos.push({ ...t });
  }
  return juntos;
}

/** Botões laterais do mouse: 3 = voltar, 4 = avançar. */
export function botaoLateral(botao) {
  return botao === 3 ? "voltar" : botao === 4 ? "avancar" : null;
}

/** A pergunta do Foundry de "voltar ao Setup" deve ser respondida "não" em silêncio? */
export function silenciarVoltar(mensagem, textoVoltar, ligado) {
  return !!ligado && !!textoVoltar && mensagem === textoVoltar;
}
