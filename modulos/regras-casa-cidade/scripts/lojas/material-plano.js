// =============================================================================
// Lojas — encomenda com material: contas puras (testáveis, sem Foundry).
// Matéria-prima em DÉCIMOS de Volume: lingote/prancha/pele/fardo = 10, pedaço/lasca/retalho = 1.
// Fonte = { id, dec, tem }  (tem = quantos; Infinity = sem limite)
// =============================================================================

const DEC_FORMA = { lingote: 10, prancha: 10, pele: 10, fardo: 10, pedaco: 1, lasca: 1, retalho: 1 };

/** Volume (ex.: 2,25) → décimos, arredondando para cima (2,25 → 23). */
export const decimos = (volume) => Math.max(0, Math.ceil((Number(volume) || 0) * 10 - 1e-6));

/** Décimos de Volume que uma unidade daquela forma vale. */
export const decimosDaForma = (forma) => DEC_FORMA[forma] ?? 0;

/**
 * Tira `precisa` décimos das fontes: primeiro as peças grandes inteiras, depois as pequenas;
 * se ainda faltar e sobrar peça grande, corta mais uma (sobra vira aparas).
 * → { usados: [{id, qtd, dec}], dec: décimos entregues, falta }
 */
export function tirar(fontes, precisa) {
  const lista = (fontes ?? []).filter(f => f.dec > 0 && f.tem > 0).map(f => ({ ...f })).sort((a, b) => b.dec - a.dec);
  const usados = new Map();
  const usar = (f, q) => {
    if (q <= 0) return;
    f.tem -= q;
    const u = usados.get(f.id) ?? { id: f.id, qtd: 0, dec: f.dec };
    u.qtd += q;
    usados.set(f.id, u);
  };
  let falta = Math.max(0, precisa);
  for (const f of lista) {
    if (falta <= 0) break;
    if (f.dec > falta) continue;
    const q = Math.min(f.tem, Math.floor(falta / f.dec));
    usar(f, q);
    falta -= q * f.dec;
  }
  if (falta > 0) {
    const corta = lista.filter(f => f.tem > 0 && f.dec >= falta).sort((a, b) => a.dec - b.dec)[0];
    if (corta) { usar(corta, 1); falta = 0; }
  }
  const lista2 = [...usados.values()];
  return { usados: lista2, dec: lista2.reduce((s, u) => s + u.qtd * u.dec, 0), falta };
}

/**
 * Plano de uma linha do pedido: a loja fornece primeiro e o jogador completa
 * (ou o contrário, com meusPrimeiro). precisaDec é por unidade.
 * → { daLoja, doJogador, decLoja, decJogador, decJogadorUtil, falta, precisa }
 */
export function planoLinha({ precisaDec, qtd = 1, loja = [], jogador = [], meusPrimeiro = false }) {
  const precisa = Math.max(0, precisaDec) * Math.max(1, qtd);
  const [a, b] = meusPrimeiro ? [jogador, loja] : [loja, jogador];
  const r1 = tirar(a, precisa);
  const r2 = tirar(b, r1.falta);
  const [rl, rj] = meusPrimeiro ? [r2, r1] : [r1, r2];
  // Parte do jogador que de fato entra no item (a sobra de um lingote cortado não vira desconto)
  const decJogadorUtil = meusPrimeiro ? Math.min(rj.dec, precisa) : Math.min(rj.dec, Math.max(0, precisa - rl.dec));
  return { daLoja: rl.usados, doJogador: rj.usados, decLoja: rl.dec, decJogador: rj.dec, decJogadorUtil, falta: r2.falta, precisa };
}

/** Desconto pelo material que o jogador trouxe: décimos × (po por Volume ÷ 10), em pc, sem passar do que o item gasta. */
export function descontoJogadorPC(decJogador, precisaDec, porVolumePO) {
  return Math.round(Math.min(Math.max(0, decJogador), Math.max(0, precisaDec)) * (Number(porVolumePO) || 0) * 10);
}

/** Baixa o que foi usado (para a próxima linha do mesmo pedido). */
export function consumir(fontes, usados) {
  const q = new Map((usados ?? []).map(u => [u.id, u.qtd]));
  return (fontes ?? []).map(f => ({ ...f, tem: q.has(f.id) ? Math.max(0, f.tem - q.get(f.id)) : f.tem }));
}
