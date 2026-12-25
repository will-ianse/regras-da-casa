// Construtor de encontros — o papel de cada criatura (puro, sem Foundry).
// A ficha é comparada com a mediana das criaturas do mesmo nível.
export const PAPEIS = {
  frente: { nome: "Linha de frente", icone: "fa-shield-halved", cor: "#c2543c", dica: "Fica entre o grupo e os outros, e segura a passagem." },
  flanqueador: { nome: "Flanqueador", icone: "fa-person-running", cor: "#7e57c2", dica: "Começa fora da vista e chega pelo lado." },
  atirador: { nome: "Atirador", icone: "fa-bullseye", cor: "#3f8f5a", dica: "Fica atrás, perto de cobertura, com o grupo na mira." },
  conjurador: { nome: "Conjurador", icone: "fa-wand-sparkles", cor: "#3b78c2", dica: "Fica atrás, protegido, com magia ou ajuda aos aliados." }
};
export const MARCAS = { chefe: { nome: "Chefe", icone: "fa-crown" }, lacaio: { nome: "Lacaio", icone: "fa-people-group" } };
/** Nível: [CA, PV, velocidade, Furtividade, dano médio de perto]. Medianas de 1.208 criaturas (Monster Core 1 e 2, NPC Core); velocidade e Furtividade alisadas. */
export const MEDIANAS = { "-1": [14, 8, 25, 3, 3.5], "0": [15, 15, 25, 4, 4.5], "1": [16, 20, 25, 6, 5.5], "2": [17, 30, 25, 7, 7.5], "3": [18, 45, 25, 9, 10], "4": [21, 60, 25, 10, 12], "5": [21, 75, 25, 12, 13.5], "6": [23, 95, 25, 13, 15.5], "7": [25, 110, 25, 14, 18], "8": [26, 135, 30, 16, 20], "9": [27, 155, 30, 17, 22], "10": [30, 175, 30, 18, 24], "11": [30, 195, 40, 20, 24.5], "12": [33, 215, 40, 21, 27.5], "13": [33, 240, 40, 23, 31.5], "14": [36, 260, 40, 24, 32], "15": [36, 280, 40, 26, 32.5], "16": [39, 280, 40, 27, 35], "17": [40, 315, 50, 28, 35.5], "18": [41, 320, 50, 30, 39], "19": [43, 355, 50, 31, 42.5], "20": [45, 375, 50, 32, 46] };
const preso = (v, a, b) => Math.min(b, Math.max(a, v)), num = (n) => (Math.round(n * 10) / 10).toLocaleString("pt-BR");
export function medianaDe(nivel, tabela = MEDIANAS) { const l = Object.keys(tabela).map(Number).sort((a, b) => a - b); if (!l.length) return [15, 20, 25, 5, 5]; const n = preso(Math.round(Number(nivel) || 0), l[0], l.at(-1)); return tabela[n] ?? tabela[l.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a)]; }

/** medidas → { papel, segundo (se quase empatou, ou null), motivos: [texto], pontos } */
export function papelDe(m, tabela = MEDIANAS) {
  const [ca, pv, vel, furt, dano] = medianaDe(m.nivel, tabela), P = { frente: [], flanqueador: [], atirador: [], conjurador: [] }, da = (p, n, t) => { if (n) P[p].push([n, t]); };
  const dCA = preso((m.ca - ca) * 0.5, -2, 2), rPV = m.pv / Math.max(1, pv) - 1;
  da("frente", 0.3, ""); da("frente", dCA, "CA alta para o nível"); da("frente", preso(rPV * 3, -2, 2.5), "muitos Pontos de Vida"); if (m.reacao) da("frente", 1.5, "tem reação de combate"); if (m.perto >= dano * 1.05) da("frente", 0.8, "bate forte de perto"); if (m.tropa) da("frente", 1, "é uma tropa");
  da("flanqueador", preso((m.vel - vel) / 8, -1.5, 2), `rápido (${m.vel} pés)`); if (m.furtivo) da("flanqueador", 2.4, "ganha com flanco ou surpresa"); if (m.furt >= furt + 2) da("flanqueador", 0.8, "boa Furtividade"); if (m.voa && !m.longe) da("flanqueador", 1, "voa"); da("flanqueador", preso(-rPV * 1.5, -1.5, 1), "poucos Pontos de Vida"); if (m.tropa) da("flanqueador", -1.5, "");
  if (m.longe) { const r = m.longe / Math.max(1, m.perto); da("atirador", preso((r - 0.55) * 4, -1, 2.2), m.perto ? "ataca tão bem de longe quanto de perto" : "só ataca de longe"); if (m.alcance >= 60) da("atirador", 0.8, `alcance de ${m.alcance} pés`); if (m.habLonge) da("atirador", 1.4, "tem habilidade a distância"); da("atirador", preso(-rPV, -1, 0.7), "poucos Pontos de Vida"); }
  else da("atirador", m.habLonge && !m.perto ? 1 : -5, "tem habilidade a distância");
  if (m.magias || m.truques || m.apoio) { da("conjurador", Math.min(5, m.magias * 0.35), `${m.magias} ${m.magias === 1 ? "magia" : "magias"}`); da("conjurador", Math.min(1, m.truques * 0.25), "truques de ataque ou apoio"); da("conjurador", Math.min(2, m.apoio * 1), "ajuda os aliados"); if (!m.perto && !m.longe) da("conjurador", 2, "quase não ataca com armas"); else if (m.perto >= dano * 1.05) da("conjurador", -1.2, ""); }
  else da("conjurador", -5, "");
  const pontos = Object.fromEntries(Object.entries(P).map(([k, l]) => [k, l.reduce((s, [n]) => s + n, 0)])), o = Object.entries(pontos).sort((a, b) => b[1] - a[1]);
  const motivos = P[o[0][0]].filter(([n, t]) => t && n >= 0.4).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]);
  return { papel: o[0][0], segundo: o[0][1] - o[1][1] < 0.7 ? o[1][0] : null, motivos: motivos.length ? motivos : ["ficha equilibrada, sem nada que se destaque"], pontos: Object.fromEntries(o.map(([k, n]) => [k, Number(num(n).replace(",", "."))])) };
}
/** Chefe ou lacaio, pelo nível do grupo. */
export const marcaDe = (nivel, grupo) => !Number.isFinite(grupo) ? null : nivel >= grupo + 2 ? "chefe" : nivel <= grupo - 3 ? "lacaio" : null;
