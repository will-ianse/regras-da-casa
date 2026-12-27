// Ajudar (Aid) — contas puras, sem Foundry. Graus: 0 falha crítica, 1 falha, 2 sucesso, 3 sucesso crítico.
export const GRAUS = ["criticalFailure", "failure", "success", "criticalSuccess"], NOMES = ["Falha crítica", "Falha", "Sucesso", "Sucesso crítico"];
/** O que a ajuda dá: +1 no sucesso, +2 no crítico (+3 mestre, +4 lendário), −1 na falha crítica. */
export const bonusDe = (grau, rank = 0) => grau === 3 ? Math.max(2, Math.min(4, rank)) : [-1, 0, 1][grau] ?? 0;
export const sinal = (n) => n < 0 ? `−${-n}` : `+${n}`;
/** Bônus de circunstância não se somam: vale o maior, e a pior penalidade. somar: regra da casa, junta tudo. */
export function juntar(ajudas, somar = false) {
  const v = ajudas.map(a => Number(a.bonus) || 0), mais = v.filter(n => n > 0), menos = v.filter(n => n < 0); const soma = (l) => l.reduce((a, b) => a + b, 0);
  return somar ? { bonus: soma(mais), pena: soma(menos) } : { bonus: Math.max(0, ...mais), pena: Math.min(0, ...menos) };
}
/** Quanto muda um resultado que já saiu. mods: os modificadores que entraram na rolagem. */
export function mudanca(ajudas, mods = [], somar = false) {
  const { bonus, pena } = juntar(ajudas, somar); if (somar) return bonus + pena;
  const c = mods.filter(m => m.type === "circumstance" && m.enabled !== false && !m.ignored).map(m => Number(m.modifier) || 0), tinha = Math.max(0, ...c), ruim = Math.min(0, ...c);
  return Math.max(0, bonus - tinha) + Math.min(0, pena - ruim);
}
export function grauDe(total, cd, dado) { const d = total - cd; let g = d >= 10 ? 3 : d >= 0 ? 2 : d <= -10 ? 0 : 1; if (dado === 20) g++; if (dado === 1) g--; return Math.min(3, Math.max(0, g)); }
/** Resultado novo depois da ajuda, respeitando o que já tinha mudado o grau (talentos, efeitos). */
export function refazer({ total, cd = null, dado, resultado = null, semAjuste = null }, delta) {
  const novo = total + delta; if (cd == null) return { total: novo, grau: null, antes: null }; const cru = grauDe(total, cd, dado), antes = GRAUS.indexOf(resultado) >= 0 ? GRAUS.indexOf(resultado) : cru, sem = GRAUS.indexOf(semAjuste) >= 0 ? GRAUS.indexOf(semAjuste) : cru;
  return { total: novo, antes, grau: Math.min(3, Math.max(0, grauDe(novo, cd, dado) + (antes - sem))) };
}
