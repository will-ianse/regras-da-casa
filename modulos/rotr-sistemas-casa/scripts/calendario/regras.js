// =============================================================================
// Calendário — contas puras. Um dia é "AAAA-MM-DD" no calendário comum, que é o que
// o relógio do PF2e usa por baixo; os nomes de Golarion e de Faerûn são só leitura.
// =============================================================================
const MS = 86400000, p2 = (n) => String(n).padStart(2, "0");
export const numero = (iso) => { const [a, m, d] = iso.split("-").map(Number); const t = new Date(0); t.setUTCFullYear(a, m - 1, d); return Math.round(t.getTime() / MS); };
export const isoDe = (n) => { const t = new Date(n * MS); return `${String(t.getUTCFullYear()).padStart(4, "0")}-${p2(t.getUTCMonth() + 1)}-${p2(t.getUTCDate())}`; };
export const mais = (iso, n) => isoDe(numero(iso) + n);
export const partes = (iso) => { const [ano, mes, dia] = iso.split("-").map(Number); return { ano, mes, dia }; };
export const semana = (iso) => (((numero(iso) + 4) % 7) + 7) % 7;   // 0 = domingo
export const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
export const diasNoMes = (a, m) => [31, bissexto(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

export const NOSSOS_MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const NOSSOS_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const MUNDOS = {
  golarion: { nome: "Golarion", meses: ["Abadius", "Calistril", "Pharast", "Gozran", "Desnus", "Sarenith", "Erastus", "Arodus", "Rova", "Lamashan", "Neth", "Kuthona"], dias: ["Sunday", "Moonday", "Toilday", "Wealday", "Oathday", "Fireday", "Starday"] },
  faerun: { nome: "Faerûn", meses: ["Hammer", "Alturiak", "Ches", "Tarsakh", "Mirtul", "Kythorn", "Flamerule", "Eleasis", "Eleint", "Marpenoth", "Uktar", "Nightal"], dias: null },
  nosso: { nome: "O nosso", meses: NOSSOS_MESES.map(m => m.replace(/^./, c => c.toUpperCase())), dias: null }
};

// ---- Faerûn: 12 meses de 30 dias e 5 festas fora dos meses (6 no ano bissexto) ----------------
const FESTAS_FR = { 1: ["Midwinter"], 4: ["Greengrass"], 7: ["Midsummer", "Shieldmeet"], 9: ["Highharvestide"], 11: ["Feast of the Moon"] };
function anoFR(bis) { const r = []; for (let m = 1; m <= 12; m++) { for (let d = 1; d <= 30; d++) r.push({ mes: m, dia: d }); for (const f of (FESTAS_FR[m] ?? []).slice(0, m === 7 && !bis ? 1 : 2)) r.push({ mes: m, festa: f }); } return r; }
const ANOS = [anoFR(false), anoFR(true)];
export const doAno = (iso) => { const { ano } = partes(iso); return numero(iso) - numero(`${String(ano).padStart(4, "0")}-01-01`); };
export const emFaerun = (iso) => ANOS[+bissexto(partes(iso).ano)][doAno(iso)];
export const deFaerun = (ano, mes, dia) => { const i = ANOS[+bissexto(ano)].findIndex(x => x.mes === mes && x.dia === dia); return i < 0 ? null : mais(`${String(ano).padStart(4, "0")}-01-01`, i); };

/** Dia, mês e nome no mundo escolhido. ano = ano do mundo (já com a diferença). */
export function ler(iso, mundo, dif = 0) {
  const p = partes(iso), M = MUNDOS[mundo] ?? MUNDOS.nosso, s = semana(iso), nosso = `${NOSSOS_DIAS[s]}, ${p.dia} de ${NOSSOS_MESES[p.mes - 1]}`;
  if (mundo === "faerun") { const f = emFaerun(iso); return { ano: p.ano + dif, mes: f.mes, dia: f.dia ?? null, festa: f.festa ?? null, texto: f.festa ? `${f.festa}, ${p.ano + dif}` : `${f.dia} de ${M.meses[f.mes - 1]}, ${p.ano + dif}`, nosso }; }
  return { ano: p.ano + dif, mes: p.mes, dia: p.dia, festa: null, texto: `${M.dias ? `${M.dias[s]}, ` : `${NOSSOS_DIAS[s]}, `}${p.dia} de ${M.meses[p.mes - 1]} de ${p.ano + dif}`, nosso };
}
/** Data digitada no mundo → dia. Fora do mês, devolve null. */
export function escrever(mundo, ano, mes, dia, dif = 0) { const a = ano - dif; if (!Number.isInteger(a) || a < 0 || a > 9998) return null; if (mundo === "faerun") return deFaerun(a, mes, dia); return dia >= 1 && dia <= diasNoMes(a, mes) ? `${String(a).padStart(4, "0")}-${p2(mes)}-${p2(dia)}` : null; }
/** Os dias de um mês do mundo, com os vazios do começo da semana (null). colunas: 7, ou 10 em Faerûn. */
export function grade(mundo, ano, mes) {
  if (mundo === "faerun") { const l = ANOS[+bissexto(ano)].map((x, i) => [x, i]).filter(([x]) => x.mes === mes).map(([, i]) => mais(`${String(ano).padStart(4, "0")}-01-01`, i)); return { colunas: 10, dias: l }; }
  const um = `${String(ano).padStart(4, "0")}-${p2(mes)}-01`; return { colunas: 7, dias: [...Array(semana(um)).fill(null), ...Array.from({ length: diasNoMes(ano, mes) }, (_, i) => mais(um, i))] };
}
export const vizinho = (ano, mes, passo) => { const t = ano * 12 + mes - 1 + passo; return { ano: Math.floor(t / 12), mes: ((t % 12) + 12) % 12 + 1 }; };

// ---- Eventos: { id, nome, ini, dias, repete: "" | "semana" | "mes" | "ano", cor, publico, uuid, nota, prazo } ----
export function acontece(e, iso) {
  const n = numero(iso), i = numero(e.ini), dur = Math.max(1, e.dias || 1); if (n < i) return false; if (!e.repete) return n < i + dur;
  for (let k = 0; k < Math.min(dur, 60); k++) { const x = mais(iso, -k); if (numero(x) < i) return false; if (comeca(e, x)) return true; } return false;
}
/** Este dia é o começo de uma vez do evento? */
export function comeca(e, iso) {
  if (numero(iso) < numero(e.ini)) return false; if (!e.repete) return iso === e.ini; const a = partes(e.ini), b = partes(iso);
  if (e.repete === "semana") return (numero(iso) - numero(e.ini)) % 7 === 0; const dia = Math.min(a.dia, diasNoMes(b.ano, b.mes)); return e.repete === "mes" ? b.dia === dia : b.mes === a.mes && b.dia === dia;
}
/** O que começa depois de "de" até "ate" (inclusive), em ordem. */
export function entre(eventos, de, ate, max = 400) { const r = [], n = Math.min(max, numero(ate) - numero(de)); for (let k = 1; k <= n; k++) { const d = mais(de, k); for (const e of eventos) if (comeca(e, d)) r.push({ dia: d, e }); } return r; }
