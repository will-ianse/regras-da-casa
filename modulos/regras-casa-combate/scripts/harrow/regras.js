// =============================================================================
// Harrow — regras puras (sem Foundry): naipes, CD do ritual, custo, grau.
// =============================================================================

export const NAIPES = [
  { key: "hammers", n: 1, nome: "Martelos", atributo: "Força", sigla: "FOR", cor: "#c75b2a", icone: "fa-hammer",
    ritual: "Golpes (corpo a corpo e à distância)" },
  { key: "keys", n: 2, nome: "Chaves", atributo: "Destreza", sigla: "DES", cor: "#4f8f5f", icone: "fa-key",
    ritual: "Salvamentos de Reflexos" },
  { key: "shields", n: 3, nome: "Escudos", atributo: "Constituição", sigla: "CON", cor: "#4f83cc", icone: "fa-shield",
    ritual: "Salvamentos de Fortitude" },
  { key: "books", n: 4, nome: "Livros", atributo: "Inteligência", sigla: "INT", cor: "#d97706", icone: "fa-book",
    ritual: "Testes de perícia" },
  { key: "stars", n: 5, nome: "Estrelas", atributo: "Sabedoria", sigla: "SAB", cor: "#b388ff", icone: "fa-star",
    ritual: "Salvamentos de Vontade" },
  { key: "crowns", n: 6, nome: "Coroas", atributo: "Carisma", sigla: "CAR", cor: "#c69214", icone: "fa-crown",
    ritual: "Todos os outros testes (Percepção, ataques de magia, testes fixos, recuperação)" }
];
export const naipe = (k) => NAIPES.find(s => s.key === k) ?? null;
export const naipePorNumero = (n) => NAIPES.find(s => s.n === Number(n)) ?? null;

/** Seletor do PF2e de cada naipe no efeito do ritual (Coroas usa vários). */
export const SELETOR = { books: "skill-check", crowns: "perception", hammers: "strike-attack-roll", keys: "reflex", shields: "fortitude", stars: "will" };
export const SELETORES_COROAS = ["perception", "spell-attack-roll", "spell-attack", "flat-check", "recovery-check", "persistent-damage-recovery"];

/** O naipe pode refazer esta rolagem? (domínios da mensagem do PF2e) */
export function naipeServe(key, dominios = []) {
  if (key === "crowns") return SELETORES_COROAS.some(s => dominios.includes(s));
  return dominios.includes(SELETOR[key]);
}

const CD_POR_NIVEL = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40];

/** CD do ritual: CD padrão do nível 2×ranque, +5 (muito difícil) salvo Harrower Experiente. */
export function cdDoRitual(ranque = 1, experiente = false) {
  const nivel = Math.max(0, Math.min(20, 2 * Number(ranque || 1)));
  return CD_POR_NIVEL[nivel] + (experiente ? 0 : 5);
}

/** Custo em po: 20 × nível do alvo; metade com Harrower Experiente; zero com ele e um baralho fino. */
export function custoDoRitual(nivelAlvo, { experiente = false, baralhoFino = false } = {}) {
  const base = 20 * Math.max(0, Number(nivelAlvo) || 0);
  if (experiente && baralhoFino) return 0;
  return experiente ? base / 2 : base;
}

/** Grau de sucesso (0 falha crítica … 3 sucesso crítico), com 20/1 natural. */
export function grau(total, cd, natural) {
  let g = total - cd >= 10 ? 3 : cd - total >= 10 ? 0 : total >= cd ? 2 : 1;
  if (natural === 20) g = Math.min(3, g + 1);
  if (natural === 1) g = Math.max(0, g - 1);
  return g;
}
/** Bônus da carta curinga pelo grau: +4, 0, −4; falha crítica não dá carta. */
export const bonusDoGrau = (g) => (g === 3 ? 4 : g === 2 ? 0 : g === 1 ? -4 : null);
export const NOME_GRAU = ["Falha crítica", "Falha", "Sucesso", "Sucesso crítico"];

/** Dia de jogo (para "um presságio por dia"). */
export const diaDoMundo = (segundos) => Math.floor(Number(segundos || 0) / 86400);

/** Conjurar com Harrow: o que o naipe faz (ranque da magia; reforçado se combinar com o presságio). */
export function efeitoDoHarrowCasting(key, ranque = 1, reforcado = false) {
  const r = Math.max(1, Number(ranque) || 1);
  switch (key) {
    case "hammers": return { texto: `Magia ofensiva de alvo único: se acertar (ou o alvo falhar no salvamento), +${reforcado ? 2 * r : r} de dano de energia.`, dano: reforcado ? 2 * r : r };
    case "keys": return { texto: `Até o início do seu próximo turno: +${reforcado ? 2 : 1} de estado na CA e em todos os salvamentos.`, bonus: reforcado ? 2 : 1 };
    case "shields": return { texto: `A magia cura você: ${reforcado ? `4d6 + ${2 * r}` : `2d6 + ${r}`} PV.`, cura: reforcado ? `4d6+${2 * r}` : `2d6+${r}` };
    case "books": return { texto: `Recordar Conhecimento sobre o alvo como ação livre, usando seu ataque de magia${reforcado ? " com +2 de estado" : ""}.` };
    case "stars": return { texto: `Magia de alvo único em criatura voluntária: o alvo recupera 2d6 + ${r} PV${reforcado ? " e ganha +2 de estado em todos os salvamentos até o início do seu próximo turno" : ""}.`, cura: `2d6+${r}` };
    case "crowns": return { texto: `A conjuração fica escondida: teste de Saber de Cartomancia contra a CD de Percepção dos observadores${reforcado ? " com +2 de estado" : ""}.` };
    default: return { texto: "" };
  }
}
