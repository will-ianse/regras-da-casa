// =============================================================================
// Forja — o Aid e a Forja em Dupla (contas puras, sem Foundry)
//   Graus: 0 falha crítica · 1 falha · 2 sucesso · 3 sucesso crítico
// =============================================================================

/** Aid → bônus. O parceiro da Forja em Dupla soma `extraDupla` no sucesso e no crítico (padrão +1). */
export const bonusAid = (grau, rank = 0, { dupla = false, extraDupla = 1 } = {}) => {
  if (grau === 0) return -1;
  if (!(grau >= 2)) return 0;
  return (grau === 3 ? (rank >= 4 ? 4 : rank >= 3 ? 3 : 2) : 1) + (dupla ? Number(extraDupla) || 0 : 0);
};

/** Aids de várias vagas: vale o maior bônus e a pior penalidade (circunstância). */
export const somarAids = (porVaga = {}) => {
  const v = Object.values(porVaga).map(Number).filter(n => !Number.isNaN(n));
  return Math.max(0, ...v) + Math.min(0, ...v);
};

/** Este bônus só pode ter vindo de um Aid com sucesso crítico? */
export const aidFoiCritico = (bonus, { dupla = false, extraDupla = 1 } = {}) => Number(bonus) >= 2 + (dupla ? Number(extraDupla) || 0 : 0);

/** Forja em Dupla, "no mesmo compasso": Aid crítico leva o sucesso a crítico; Aid com falha crítica piora um grau. */
export function grauNaDupla(grau, bonusDoParceiro, regra = {}) {
  if (regra.compasso === false || bonusDoParceiro == null || bonusDoParceiro === "") return grau;
  if (Number(bonusDoParceiro) === -1) return Math.max(0, grau - 1);
  return grau === 2 && aidFoiCritico(bonusDoParceiro, { dupla: true, ...regra }) ? 3 : grau;
}

/** Opções do seletor de Aid da calculadora, com os números de quem ajuda (comum ou parceiro da dupla). */
export function opcoesAid({ dupla = false, extraDupla = 1 } = {}) {
  const o = { dupla, extraDupla }, b = (g, r) => bonusAid(g, r, o);
  return [["", "sem Aid"], ["-1", "falha crítica (−1)"], ["0", "falha (0)"], [String(b(2)), `sucesso (+${b(2)})`],
    [String(b(3, 2)), `crítico (+${b(3, 2)})`], [String(b(3, 3)), `crítico de mestre (+${b(3, 3)})`], [String(b(3, 4)), `crítico de lendário (+${b(3, 4)})`]];
}

/** Ligou ou desligou a dupla: o Aid já escolhido continua com o mesmo resultado, no número novo. */
export const converterAid = (aid, ligou, extraDupla = 1) => Number(aid) > 0 ? String(Number(aid) + (ligou ? 1 : -1) * (Number(extraDupla) || 0)) : String(aid ?? "");
