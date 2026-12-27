// =============================================================================
// Lojas — prazo das encomendas: ajudantes e taxa de urgência (contas puras)
//   O prazo da loja é o tempo mínimo mais o trabalho extra que paga o lucro de 50% do artesão.
//   Ajudantes encurtam tudo sem taxa. A urgência corta só o trabalho extra: cortar todo ele
//   custa 50% do valor (o lucro que o artesão deixa de fazer); cortar metade, 25%; e assim por diante.
// =============================================================================

export const URGENCIA_PADRAO = 50;

/** Diária do ajudante contratado, em pc: o que um treinado ganha por dia numa tarefa do nível do item (PF2e). */
const DIARIA = [5, 20, 30, 50, 70, 90, 150, 200, 250, 300, 400, 500, 600, 700, 800, 1000, 1300, 1500, 2000, 3000, 4000];
export const diariaDoNivel = (nivel) => DIARIA[Math.max(0, Math.min(20, Math.round(Number(nivel) || 0)))];

const paraCima = (n) => Math.max(1, Math.ceil(n - 1e-6));
const inteiro = (n) => Math.max(0, Math.round(Number(n) || 0));

/** Taxa máxima da loja (%). Vazio = padrão; 0 = a loja não aceita urgência. */
export const urgenciaDaLoja = (v) => v == null || v === "" || !Number.isFinite(Number(v)) ? URGENCIA_PADRAO : Math.max(0, Number(v));

/** Quantas vagas a oficina tem para gente de fora (o limite do grupo é 2, contando os da casa). */
export const vagasDaOficina = (artesao) => artesao?.usar ? Math.max(0, Math.min(artesao.vagas == null || artesao.vagas === "" ? 2 : inteiro(artesao.vagas), 2 - Math.min(2, inteiro(artesao.ajudantes)))) : 0;

/**
 * Prazo de uma encomenda.
 * dias: prazo normal da loja · daCasa: ajudantes que ela já tem (já contados no prazo) · deFora: os que entram agora
 * corte: dias a tirar pagando urgência · urgencia: taxa (%) por tirar todo o trabalho extra
 */
export function calcularPrazo({ dias, daCasa = 0, deFora = 0, corte = 0, urgencia = URGENCIA_PADRAO, porAjudante = 0.15, limite = 0.30, extra = 0.5 }) {
  const f = (n) => 1 - Math.min(limite, porAjudante * n);
  const normal = paraCima(dias), comAjuda = deFora > 0 ? paraCima(normal * f(daCasa + deFora) / f(daCasa)) : normal;
  const minimo = urgencia > 0 ? Math.min(comAjuda, paraCima(comAjuda / (1 + extra))) : comAjuda;
  const folga = comAjuda - minimo, cortado = Math.min(folga, inteiro(corte)), taxa = (c) => folga ? urgencia * c / folga : 0;
  return { normal, comAjuda, minimo, folga, corte: cortado, dias: comAjuda - cortado, pct: taxa(cortado),
    opcoes: Array.from({ length: folga + 1 }, (_, c) => ({ corte: c, dias: comAjuda - c, pct: taxa(c), sel: c === cortado })) };
}

/** Dos ajudantes contratados, quantos encurtam mesmo o prazo (num trabalho curto o arredondamento come o ganho; esses não cobram). */
export function contratadosUteis(base, contratados) {
  let n = Math.min(contratados, base.deFora ?? 0);
  while (n > 0 && calcularPrazo({ ...base, deFora: base.deFora - contratados + n - 1 }).comAjuda === calcularPrazo(base).comAjuda) n--;
  return n;
}

/** Limpa a escolha de ajudantes do pedido: sem repetir personagem e sem passar das vagas. */
export function limparAjudantes(lista, vagas) {
  const vistos = new Set();
  return (Array.isArray(lista) ? lista : []).filter(x => x && (x === "contratar" || (!vistos.has(x) && vistos.add(x)))).slice(0, Math.max(0, vagas));
}
