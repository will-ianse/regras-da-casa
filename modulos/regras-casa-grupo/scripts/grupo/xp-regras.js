// XP do grupo: contas puras (sem Foundry). Uma barra para todos; a cada 1000, um nível, e o que passa fica.
export const POR_NIVEL = 1000;
export const barra = (d) => { const xp = Math.max(0, Number(d?.xp) || 0); return { xp, pct: Math.min(100, Math.round(xp / POR_NIVEL * 100)), pronto: xp >= POR_NIVEL, falta: Math.max(0, POR_NIVEL - xp) }; };
/** Soma (ou tira) XP e anota; nunca fica abaixo de zero. "passou" diz se cruzou os 1000 agora. */
export function somar(d, q, motivo = "", quando = 0) {
  const antes = Math.max(0, Number(d?.xp) || 0), xp = Math.max(0, antes + Math.round(Number(q) || 0));
  return { d: { xp, hist: [...(d?.hist ?? []), { q: xp - antes, m: String(motivo).slice(0, 120), t: quando }].slice(-40) }, passou: antes < POR_NIVEL && xp >= POR_NIVEL };
}
/** fichas: [{ id, nome, de, para }] fica junto da anotação, para dar para voltar. */
export function subirNivel(d, quando = 0, fichas = []) { if (!barra(d).pronto) return d; const n = somar(d, -POR_NIVEL, "Subiram de nível", quando).d; if (fichas.length) n.hist[n.hist.length - 1] = { ...n.hist.at(-1), fichas }; return n; }
export const NIVEL_MAX = 20;
/** Quem sobe: todos os personagens abaixo do nível 20, cada um a partir do seu. */
export const quemSobe = (pcs) => pcs.filter(p => p.nivel < NIVEL_MAX).map(p => ({ id: p.id, nome: p.nome, de: p.nivel, para: p.nivel + 1, pv: p.pv }));
/** Quem volta: só a ficha que ainda está no nível em que ficou. Os PV só voltam se ninguém mexeu neles depois. */
export const quemVolta = (fichas, agora) => (fichas ?? []).map(f => { const a = agora.find(x => x.id === f.id); return a && a.nivel === f.para ? { id: f.id, nome: f.nome, nivel: f.de, ...(f.pvDepois !== undefined && f.pv !== undefined && a.pv === f.pvDepois ? { pv: f.pv } : {}) } : null; }).filter(Boolean);
/** Tira do histórico uma subida que não é a última, e devolve o XP dela. */
export function tirarSubida(d, t) { const i = (d?.hist ?? []).findLastIndex(x => x.t === t && x.fichas); if (i < 0) return null; const u = d.hist[i]; return { fichas: u.fichas, d: { xp: Math.max(0, (Number(d.xp) || 0) - u.q), hist: d.hist.toSpliced(i, 1) } }; }
export function desfazer(d) { const h = [...(d?.hist ?? [])], u = h.pop(); return u ? { xp: Math.max(0, (Number(d.xp) || 0) - u.q), hist: h } : d; }
