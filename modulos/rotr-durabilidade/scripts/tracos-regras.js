// Números puros dos traços (sem Foundry). Dureza que a arma de adamante ignora, por grau.
export const DUREZA_IGNORADA = { baixo: 3, padrao: 6, alto: 9 };
export const durezaRestante = (dureza, ignora) => Math.max(0, (Number(dureza) || 0) - (Number(ignora) || 0));
