// XP do grupo: contas puras (sem Foundry). Uma barra para todos; a cada 1000, um nível, e o que passa fica.
export const POR_NIVEL = 1000;
export const barra = (d) => { const xp = Math.max(0, Number(d?.xp) || 0); return { xp, pct: Math.min(100, Math.round(xp / POR_NIVEL * 100)), pronto: xp >= POR_NIVEL, falta: Math.max(0, POR_NIVEL - xp) }; };
/** Soma (ou tira) XP e anota; nunca fica abaixo de zero. "passou" diz se cruzou os 1000 agora. */
export function somar(d, q, motivo = "", quando = 0) {
  const antes = Math.max(0, Number(d?.xp) || 0), xp = Math.max(0, antes + Math.round(Number(q) || 0));
  return { d: { xp, hist: [...(d?.hist ?? []), { q: xp - antes, m: String(motivo).slice(0, 120), t: quando }].slice(-40) }, passou: antes < POR_NIVEL && xp >= POR_NIVEL };
}
export function subirNivel(d, quando = 0) { return barra(d).pronto ? { ...somar(d, -POR_NIVEL, "Subiram de nível", quando).d } : d; }
export function desfazer(d) { const h = [...(d?.hist ?? [])], u = h.pop(); return u ? { xp: Math.max(0, (Number(d.xp) || 0) - u.q), hist: h } : d; }
