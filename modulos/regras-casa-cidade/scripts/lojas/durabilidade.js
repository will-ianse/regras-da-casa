// =============================================================================
// Durabilidade — ponte para o módulo separado "rotr-durabilidade"
// O desgaste, o painel na ficha e os números moram lá desde a v0.15.
// Aqui ficam só as funções que as lojas (Savah) usam.
// =============================================================================

const TIPOS = ["weapon", "armor", "shield"];
export const temDurabilidade = (item) => item instanceof Item && TIPOS.includes(item.type);

/** API do módulo novo, se estiver ativo. */
export const apiDurabilidade = () => {
  const m = game.modules.get("rotr-durabilidade");
  return m?.active ? m.api ?? null : null;
};

const SEM_MODULO = { dureza: 0, pv: 0, max: 0, lq: 0, pvTemp: 0, bemCuidado: false, estado: "intacto", rotulo: "—", pct: 100, semModulo: true };

/** Números do item: { dureza, pv, max, lq, pvTemp, bemCuidado, estado, rotulo, pct }. */
export function durabilidade(item) {
  const n = apiDurabilidade()?.ler?.(item);
  if (!n) return { ...SEM_MODULO };
  return { ...n, bemCuidado: n.pvTemp > 0 };
}

export async function definirPV(item, pv) {
  const api = apiDurabilidade();
  if (!api) return durabilidade(item);
  await api.definirPV(item, pv);
  return durabilidade(item);
}

export async function repararItem(item, quanto = Infinity) {
  const api = apiDurabilidade();
  if (!api) return durabilidade(item);
  await api.reparar(item, quanto);
  return durabilidade(item);
}

/** Serviço de manutenção: PV temporários = pct% do máximo (a Savah conta como crítico: 25%). */
export async function deixarBemCuidado(item, pct = 25) {
  const api = apiDurabilidade();
  if (!api) return durabilidade(item);
  await api.bemCuidado(item, pct);
  return durabilidade(item);
}

/** Preço de reforjar (em pc) — % do preço do item, escudos com taxa própria (opções do rotr-durabilidade). */
export function precoReforjarPC(item) {
  return apiDurabilidade()?.precoReforjarPC?.(item) ?? 0;
}

export async function reforjarItem(item) {
  const api = apiDurabilidade();
  if (!api?.reforjar) return durabilidade(item);
  await api.reforjar(item);
  return durabilidade(item);
}
