/**
 * Movimento dividido: a parada declarada continua o mesmo Stride depois da ação do meio.
 * f: { t, antes: [ids dos andares já feitos ao declarar], fim } ; andares: ids de movimento no turno; n: tamanho do registro do turno.
 * Devolve { id, fim } (o andar a continuar) ou null. fim trava a divisão em uma: outra ação depois da saída encerra.
 */
export function continuar(f, turno, andares, n) {
  if (!f || f.t !== turno) return null; const id = andares.at(-1); if (!id || f.antes?.includes(id)) return null;
  if (f.fim != null && f.fim !== n) return null; return { id, fim: n };
}
/** Só dá para declarar antes de andar: null se pode, ou o motivo. */
export const naoPode = (ultima) => ultima === "move" ? "Já começou a andar. Avise antes do movimento que você quer dividir." : null;
