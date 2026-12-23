// =============================================================================
// Pontes entre os módulos das Regras da Casa.
// Cada módulo publica aqui o que os outros podem usar. Se um deles não estiver
// ligado, quem chamou recebe undefined e segue a vida, sem quebrar.
// =============================================================================
const publicado = {};
export const publicar = (nome, arquivo) => { publicado[nome] = arquivo; };
export const ponte = (nome, fn) => (...a) => publicado[nome]?.[fn]?.(...a);

/** O que um módulo de campanha (só do Mestre) pode acrescentar: lojas prontas, preparo dos diários etc. */
export const campanha = { pasta: null, lojas: [], preparos: [] };
