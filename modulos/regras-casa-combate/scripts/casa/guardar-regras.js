/** Pés do movimento guardado: a porcentagem do deslocamento, de 5 em 5 (para baixo), no mínimo 5. */
export const pesGuardados = (velocidade, pct) => velocidade > 0 ? Math.max(5, Math.floor(velocidade * pct / 100 / 5) * 5) : 0;
/** Ainda vale? f: { c, r } de quando guardou; agora: { c, r, minhaVez }. Vale até o começo do próximo turno de quem guardou. */
export const aindaVale = (f, agora) => !!f && f.c === agora.c && (agora.r === f.r || (agora.r === f.r + 1 && !agora.minhaVez));
