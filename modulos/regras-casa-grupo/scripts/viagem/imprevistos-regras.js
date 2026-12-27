// Imprevistos de estrada — contas puras. Chance e tipo: GM Core, pág. 209.
export const CD = { planicie: 12, colina: 12, floresta: 14, selva: 14, pantano: 14, montanha: 16, deserto: 17, neve: 17, agua: 17 };
export const PERIGO = { tranquila: ["Tranquila", 3], comum: ["Comum", 0], perigosa: ["Perigosa", -3], hostil: ["Muito perigosa", -6] };
export const FREQ = { nao: ["Só quando eu pedir", 0], dia: ["Todo dia de viagem", 1], tres: ["A cada 3 dias", 3], semana: ["Uma vez por semana", 7] };
export const TIPOS = { calmo: ["Sem perigo", "fa-comments"], perigo: ["Perigo", "fa-triangle-exclamation"], criatura: ["Criatura", "fa-paw"] };
/** A CD do teste puro no trecho. caminho: estrada, rio, ar, fora… */
export const cdDe = (terreno, caminho, perigo = "comum") => Math.min(20, Math.max(2, (CD[terreno] ?? 14) + (["estrada", "trilha", "rio"].includes(caminho) ? -2 : caminho === "ar" ? 3 : 0) + (PERIGO[perigo]?.[1] ?? 0)));
/** Quantos imprevistos um d20 dá: sucesso 1; 10 acima ou 20 natural, 2. */
export const quantos = (d20, cd) => d20 === 1 && cd > 2 ? 0 : d20 >= cd + 10 || d20 === 20 ? 2 : d20 >= cd ? 1 : 0;
export const tipoDoDado = (d10) => d10 <= 5 ? "calmo" : d10 <= 7 ? "perigo" : "criatura";
/** Cai hoje? n = dias já viajados. */
export const caiHoje = (freq, n) => { const f = FREQ[freq]?.[1] ?? 0; return f > 0 && n % f === 0; };
/** O tempo do dia em uma palavra, para os imprevistos que dependem dele. */
export const tempoDe = (c) => !c ? null : ["chuva", "temporal"].includes(c.ceu) ? "chuva" : (c.min + c.max) / 2 <= 0 ? "frio" : c.max > 30 ? "calor" : null;
/** Serve neste trecho? */
export function serve(x, { terreno, caminho, tempo }) {
  if (caminho === "ar") return x.caminho === "ar"; if (x.caminho === "ar") return false; if (terreno === "agua" || caminho === "rio") return !!x.onde?.includes("agua") && (!x.tempo || x.tempo === tempo);
  if (x.caminho === "estrada" && !["estrada", "trilha"].includes(caminho)) return false; return (!x.onde || x.onde.includes(terreno)) && (!x.tempo || x.tempo === tempo);
}
/** Quatro opções: a primeira do tipo que o dado deu, as outras variando. evitar: ids já vistos. */
export function opcoes(lista, onde, tipo, { evitar = [], n = 4, dado = Math.random } = {}) {
  let l = lista.filter(x => serve(x, onde)); const novas = l.filter(x => !evitar.includes(x.id)); if (novas.length >= n) l = novas; const o = [], tira = (f) => { const p = l.filter(x => !o.includes(x) && f(x)); if (!p.length) return false; o.push(p[Math.floor(dado() * p.length)]); return true; };
  tira(x => x.tipo === tipo) || tira(() => true); for (const t of Object.keys(TIPOS)) if (t !== tipo && o.length < n) tira(x => x.tipo === t); while (o.length < n && tira(() => true)); return o;
}
const NIVEL = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
/** Troca {cd}, {cdf}, {cdd} e {dano} pelos números do nível do grupo (CD por nível; dano de perigo simples). */
export function porNivel(t, nivel = 1) { const cd = NIVEL[Math.min(25, Math.max(0, nivel))], dados = Math.max(1, Math.min(12, Math.ceil((nivel + 1) / 2))); return String(t).replaceAll("{cdf}", cd - 2).replaceAll("{cdd}", cd + 2).replaceAll("{cd}", cd).replaceAll("{dano}", `${dados}d6`); }
