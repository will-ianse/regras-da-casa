// =============================================================================
// Clima e estações — contas puras. O tempo de cada dia sai de uma semente do mundo
// e da data: é sempre o mesmo para todos, sem gravar nada, e muda aos poucos de um
// dia para o outro. O Mestre pode rolar um dia de novo ou escrever o que quiser.
// Efeitos: PF2e GM Core, "Climate" (precipitação, vento e temperatura), em °C.
// =============================================================================
import { numero, partes, emFaerun } from "./regras.js";
/** Estação pelo mês, como em Golarion: inverno de dezembro a fevereiro. Faerûn muda nos solstícios e equinócios (dia 19 a 21). */
export const ESTACOES = { inverno: ["Inverno", "fa-snowflake"], primavera: ["Primavera", "fa-seedling"], verao: ["Verão", "fa-sun"], outono: ["Outono", "fa-leaf"] };
const ORDEM = ["inverno", "primavera", "verao", "outono"];
export function estacao(iso, mundo = "golarion") { if (mundo !== "faerun") return ORDEM[Math.floor((partes(iso).mes % 12) / 3)]; const f = emFaerun(iso), d = f.mes * 100 + (f.dia ?? 30); return d >= 1220 || d < 319 ? "inverno" : d < 620 ? "primavera" : d < 921 ? "verao" : "outono"; }

/** média e chuva por estação (inverno, primavera, verão, outono); amp: quanto varia no dia; vento: 0 a 1. As médias são estimativa. */
export const CLIMAS = {
  litoral: { nome: "Litoral frio e chuvoso (Sandpoint, Costa da Espada)", t: [4, 10, 18, 11], chuva: [.62, .42, .22, .5], amp: 5, vento: .5 }, temperado: { nome: "Temperado (planícies, Terras Centrais)", t: [0, 12, 23, 12], chuva: [.35, .42, .3, .36], amp: 8, vento: .35 },
  frio: { nome: "Norte frio (Fronteira Prateada, Irrisen)", t: [-12, 3, 14, 3], chuva: [.45, .38, .32, .42], amp: 9, vento: .4 }, artico: { nome: "Ártico (Vale do Vento Gélido, Coroa do Mundo)", t: [-29, -13, 3, -11], chuva: [.32, .3, .3, .36], amp: 8, vento: .6 },
  montanha: { nome: "Montanha alta", t: [-10, 1, 11, 2], chuva: [.5, .46, .4, .46], amp: 10, vento: .65 }, arido: { nome: "Deserto (Anauroch, Osirion)", t: [12, 24, 35, 24], chuva: [.06, .05, .02, .04], amp: 15, vento: .4 },
  tropical: { nome: "Selva (Chult, Mwangi)", t: [25, 27, 28, 27], chuva: [.45, .6, .75, .6], amp: 5, vento: .25 }, subterraneo: { nome: "Subterrâneo (sem clima)", t: [12, 12, 12, 12], chuva: [0, 0, 0, 0], amp: 1, vento: 0 }
};
/** Número de 0 a 1 que sempre sai igual para a mesma chave. */
export function acaso(chave) { let h = 2166136261; for (let i = 0; i < chave.length; i++) { h ^= chave.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const suave = (x) => x * x * (3 - 2 * x);
/** Uma "frente" a cada 3 dias; entre elas, passa aos poucos. */
function frente(semente, nome, n) { const a = Math.floor(n / 3), f = suave((n / 3) - a), v = (k) => acaso(`${semente}|${nome}|${k}`); return v(a) * (1 - f) + v(a + 1) * f; }
/** Valor da estação, passando aos poucos de uma para a outra (o meio de cada uma é o pico). */
export function doAnoTodo(l, iso) { const { mes, dia } = partes(iso), x = ((mes % 12) + (dia - 1) / 30.5 - 1.5) / 3, a = Math.floor(x), f = suave(x - a), i = (a + 4) % 4; return l[i] * (1 - f) + l[(i + 1) % 4] * f; }

export const CEUS = { limpo: ["Céu limpo", "fa-sun"], nuvens: ["Algumas nuvens", "fa-cloud-sun"], nublado: ["Nublado", "fa-cloud"], neblina: ["Neblina", "fa-smog"], garoa: ["Garoa", "fa-cloud-rain"], chuva: ["Chuva", "fa-cloud-showers-heavy"], temporal: ["Temporal com raios", "fa-cloud-bolt"], neve: ["Neve", "fa-snowflake"], nevasca: ["Nevasca", "fa-icicles"], areia: ["Tempestade de areia", "fa-wind"] };
export const VENTOS = ["Sem vento", "Brisa", "Vento forte", "Ventania"];
/** O tempo de um dia. troca: número de vezes que o Mestre rolou de novo, ou um objeto com o que ele fixou. */
export function climaDe(iso, clima = "temperado", semente = "", troca = 0) {
  const C = CLIMAS[clima] ?? CLIMAS.temperado, n = numero(iso), s = `${semente}|${clima}`, r = typeof troca === "number" ? troca : troca?.r ?? 0, solto = (k) => acaso(`${s}|${k}|${n}|${r}`);
  if (clima === "subterraneo") return { min: 11, max: 13, ceu: null, vento: 0, subterraneo: true, ...(typeof troca === "object" ? troca : {}) };
  const mistura = (k) => r ? solto(k) : frente(s, k, n) * .8 + solto(k) * .2, onda = (mistura("temp") - .5) * 2.2, media = doAnoTodo(C.t, iso) + onda * C.amp * .75, umido = mistura("chuva"), chove = umido < doAnoTodo(C.chuva, iso), forca = solto("forca"), quente = media > 16;
  const v = mistura("vento") * .7 + C.vento * .5, vento = v < .3 ? 0 : v < .58 ? 1 : v < .82 ? 2 : 3; let ceu;
  if (chove) ceu = media <= 1 ? (forca > .8 && vento >= 2 ? "nevasca" : "neve") : forca < .4 ? "garoa" : forca > .8 && (quente || vento >= 2) ? "temporal" : "chuva"; else if (clima === "arido" && vento === 3) ceu = "areia"; else { const c = solto("ceu"), perto = umido - doAnoTodo(C.chuva, iso); ceu = vento === 0 && c > .82 && media < 18 && media > -8 ? "neblina" : perto < .14 ? "nublado" : c < .5 ? "limpo" : "nuvens"; }
  const amp = C.amp * (["limpo", "nuvens", "areia"].includes(ceu) ? .62 : .38), min = Math.round(media - amp), max = Math.round(media + amp); return { min, max, ceu, vento, ...(typeof troca === "object" ? troca : {}) };
}
/** Categoria de temperatura do GM Core. */
export const FAIXAS = [[-Infinity, -62, "Frio inacreditável", "viagem cansa em 2 horas; dano de frio moderado por minuto"], [-62, -29, "Frio extremo", "viagem cansa em 4 horas; dano de frio menor a cada 10 minutos"], [-29, -11, "Frio severo", "viagem cansa em 4 horas; dano de frio menor por hora"], [-11, 0, "Frio leve", "viagem cansa em 4 horas"], [0, 34, "Normal", ""], [34, 40, "Calor leve", "viagem cansa em 4 horas"], [40, 45, "Calor severo", "viagem cansa em 4 horas; dano de fogo menor por hora"], [45, 59, "Calor extremo", "viagem cansa em 4 horas; dano de fogo menor a cada 10 minutos"], [59, Infinity, "Calor inacreditável", "viagem cansa em 2 horas; dano de fogo moderado por minuto"]];
export const faixa = (t) => FAIXAS.find(([a, b]) => t > a && t <= b);
/** O que o tempo faz na mesa: [{ t: frase, regra: página do compêndio de regras }]. */
export function regrasDe(c) {
  if (!c || c.subterraneo) return []; const l = [], por = (t, regra) => { if (!l.some(x => x.t === t)) l.push({ t, regra }); }, frio = faixa(c.min), calor = faixa(c.max), pior = c.max > 34 ? calor : c.min <= 0 ? frio : null;
  if (pior && pior[3]) por(`${pior[2]}${/dano/.test(pior[3]) && faixa((c.min + c.max) / 2) !== pior ? (pior === frio ? " de madrugada" : " nas horas mais quentes") : ""}: ${pior[3]}.${/dano de frio/.test(pior[3]) ? " Roupa de inverno evita ou diminui o dano." : ""}`, "temperatura");
  if (["chuva", "temporal", "neve", "nevasca"].includes(c.ceu)) por("Viagem cansa em 4 horas.", "cansaco"); if (["chuva", "temporal"].includes(c.ceu)) por(`Apaga chamas desprotegidas.${c.max <= 8 ? " Quem fica encharcado sente um grau a mais de frio." : ""}`, "chuva");
  if (["temporal", "nevasca", "areia"].includes(c.ceu)) por("De longe, tudo fica Encoberto.", "chuva"); if (c.ceu === "neblina") por("Neblina: o que está longe fica Encoberto.", "chuva"); if (["neve", "nevasca"].includes(c.ceu)) por("Neve funda é terreno difícil.", "terreno");
  if (c.vento === 2) por("Vento: atrapalha ouvir e apaga tochas.", "vento"); if (c.vento === 3) por("Ventania: atrapalha ouvir e atirar, apaga tochas; voar contra ela é terreno difícil.", "vento"); return l;
}
export const efeitosDe = (c) => regrasDe(c).map(x => x.t);
/** Horas de viagem num dia antes de cansar (GM Core): 8 em tempo bom, 4 com chuva, neve, frio ou calor, 2 nos extremos. Sem clima: 8. */
export function horasSeguras(c) {
  if (!c || c.subterraneo) return 8; const f = faixa((c.min + c.max) / 2), h = Number(f?.[3].match(/cansa em (\d)/)?.[1] ?? 8); return Math.min(h, ["chuva", "temporal", "neve", "nevasca", "areia"].includes(c.ceu) ? 4 : 8);
}

/** Efeito de clima da cena do Foundry que combina. */
export const naCena = (c) => ({ garoa: "rain", chuva: "rain", temporal: "rainStorm", neve: "snow", nevasca: "blizzard", neblina: "fog" })[c?.ceu] ?? "";

/** Pelo meio do dia, que é quando se viaja, quanto o tempo atrapalha: 0 normal, 1 ruim (cansa mais cedo ou atrapalha), 2 severo (machuca ou é perigoso). */
export function gravidade(c) {
  if (!c || c.subterraneo) return 0; const t = (c.min + c.max) / 2, danos = /dano/.test(faixa(t)?.[3] ?? ""); if (danos || ["temporal", "nevasca", "areia"].includes(c.ceu) || c.vento === 3) return 2;
  return ["chuva", "neve", "neblina"].includes(c.ceu) || c.max > 34 || t <= 0 || c.vento === 2 ? 1 : 0;
}
/** As três propostas de semana. Cada dia escolhe entre algumas rolagens: a melhor, a primeira ou a pior. */
export const PROPOSTAS = { calma: ["Tranquila", (k) => k ? "melhor" : "primeira", 4], comum: ["Comum", () => "primeira", 1], dura: ["Severa", (k) => k < .28 ? "primeira" : "pior", 5] };
/** dias: [iso]. vez: muda a cada "rolar de novo". Devolve [{ dia, r, c }]; r é o que se guarda para repetir o mesmo tempo. */
export function propor(tipo, dias, clima, semente, vez) {
  const [, jeito, n] = PROPOSTAS[tipo]; return dias.map((dia) => {
    const l = Array.from({ length: n }, (_, i) => { const r = 1 + Math.floor(acaso(`${semente}|${tipo}|${vez}|${dia}|${i}`) * 1e6), c = climaDe(dia, clima, semente, r); return { dia, r, c, g: gravidade(c) }; }), como = jeito(acaso(`${semente}|jeito|${tipo}|${vez}|${dia}`));
    const x = como === "primeira" ? l[0] : l.reduce((a, b) => como === "melhor" ? (b.g < a.g ? b : a) : (b.g > a.g ? b : a)); return { dia, r: x.r, c: x.c };
  });
}
export const contar = (l) => { const n = [0, 0, 0]; for (const x of l) n[gravidade(x.c)]++; return n; };
