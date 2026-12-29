// Conferência de fichas — contas puras: lê o texto dos pré-requisitos e compara com o personagem.
// Resultado de cada pré-requisito: "ok", "falta" ou "ver" (o texto não dá para conferir sozinho).
const GRAU = { trained: 1, expert: 2, master: 3, legendary: 4 }, ATR = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
const FINAIS = "muse|racket|instinct|heritage|order|mystery|patron|bloodline|cause|research field|methodology|hybrid study|conscious mind|way|doctrine|innovation|style|edge|implement|element|class feature|feat|ethnicity|background|tenet|fatal method";
/** Nome para comparar: minúsculo, sem acento, pontuação, parênteses nem a palavra final ("Fury Instinct" e "fury" ficam iguais). */
export function norma(t) {
  const x = String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)/g, " ").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(the|a|an) /, "");
  return x.replace(new RegExp(` (?:${FINAIS})$`), "") || x;
}
const soma = (l, todos) => todos ? l.includes("falta") ? "falta" : l.includes("ver") ? "ver" : "ok" : l.includes("ok") ? "ok" : l.includes("ver") ? "ver" : "falta";
const partes = (t) => t.replace(/,?\s+(or|and)\s+/gi, ",").split(/[,/]/).map(x => x.trim()).filter(Boolean);

function grau(n, alvo, d) {
  if (/^(at least )?(one|a|any|two|three)\b.*\bskills?\b/i.test(alvo) && !/associated|related|chosen/i.test(alvo)) { const quer = /\btwo\b/i.test(alvo) ? 2 : /\bthree\b/i.test(alvo) ? 3 : 1; return Object.values(d.pericias).filter(r => r >= n).length >= quer ? "ok" : "falta"; }
  const l = partes(alvo).map((x) => {
    const k = norma(x.replace(/\b(saves?|saving throws?|checks?)\b/gi, "")); if (k in d.pericias) return d.pericias[k] >= n ? "ok" : "falta"; if (k in d.outros) return d.outros[k] >= n ? "ok" : "falta";
    if (/ lore$/.test(k)) return Object.entries(d.pericias).some(([s, r]) => s === k && r >= n) ? "ok" : "falta"; return "ver";
  });
  return soma(l, / and /i.test(alvo) && !/ or /i.test(alvo));
}
function um(t, d) {
  let m = t.match(/^(trained|expert|master|legendary) in (.+)$/i); if (m) return grau(GRAU[m[1].toLowerCase()], m[2], d);
  m = t.match(/^(strength|dexterity|constitution|intelligence|wisdom|charisma)\s*\+?\s*(\d+)$/i); if (m) { const n = Number(m[2]), quer = n >= 10 ? Math.floor((n - 10) / 2) : n; return (d.atributos[ATR[m[1].toLowerCase()]] ?? 0) >= quer ? "ok" : "falta"; }
  if (/^(a )?focus pool$|^ability to cast focus spells$/i.test(t)) return d.foco ? "ok" : "falta"; if (/ability to cast|^spellcasting|cast (arcane|divine|occult|primal)/i.test(t)) return d.conjura ? /^(ability to cast spells|spellcasting class feature)$/i.test(t) ? "ok" : "ver" : "falta";
  const k = norma(t); if (d.tem.has(k)) return "ok"; return d.conhecidos?.has(k) ? "falta" : "ver";
}
/** Um pré-requisito inteiro. Primeiro tenta o texto todo; só depois separa as alternativas ("X ou Y"). */
export function conferir(texto, d) {
  const t = String(texto ?? "").trim().replace(/[.;]$/, ""); if (!t) return "ok"; const inteiro = um(t, d); if (inteiro === "ok" || /^(trained|expert|master|legendary) in /i.test(t) && !/ or (trained|expert|master|legendary|strength|dexterity|constitution|intelligence|wisdom|charisma) /i.test(t) && inteiro !== "ver") return inteiro;
  const ou = t.split(/,?\s+or\s+/i); if (ou.length > 1) { const p = ou.flatMap((x, i) => i < ou.length - 1 && x.includes(",") ? x.split(",") : [x]).map(x => x.trim()); return soma(p.map(x => um(x, d)), false); }
  const e = t.split(/;\s*|,\s+(?:and\s+)?|\s+and\s+/i); if (e.length > 1) { const r = e.map(x => um(x.trim(), d)); if (!r.every(x => x === "ver")) return soma(r, true); } return inteiro;
}

const GRAU_PT = { trained: "treinado", expert: "especialista", master: "mestre", legendary: "lendário" }, NOME_PT = { acrobatics: "Acrobacia", arcana: "Arcanismo", athletics: "Atletismo", crafting: "Manufatura", deception: "Enganação", diplomacy: "Diplomacia", intimidation: "Intimidação", medicine: "Medicina", nature: "Natureza", occultism: "Ocultismo", performance: "Atuação", religion: "Religião", society: "Sociedade", stealth: "Furtividade", survival: "Sobrevivência", thievery: "Ladroagem", perception: "Percepção", strength: "Força", dexterity: "Destreza", constitution: "Constituição", intelligence: "Inteligência", wisdom: "Sabedoria", charisma: "Carisma" };
/** O pré-requisito em português, quando é de perícia, atributo ou um nome já traduzido. nome = tradutor de nomes (ou nada). */
export function emPt(t, nome = null) {
  const inteiro = nome?.(t); if (inteiro && inteiro !== t) return inteiro; const x = t.replace(/\b(trained|expert|master|legendary) in\b/gi, (_, g) => `${GRAU_PT[g.toLowerCase()]} em`).replace(new RegExp(`\\b(${Object.keys(NOME_PT).join("|")})\\b`, "gi"), (g) => NOME_PT[g.toLowerCase()]);
  return x === t && !/^[^ ]+ \+?\d+$/.test(t) && !t.split(/ or /i).every(p => nome?.(p.trim()) && nome(p.trim()) !== p.trim()) ? t : (x === t ? t.split(/ or /i).map(p => nome?.(p.trim()) ?? p).join(" ou ") : x.replace(/,? or /gi, " ou ").replace(/,? and /gi, " e "));
}
export const RARO = { uncommon: "Incomum", rare: "Raro", unique: "Único" };
/**
 * O que há para conferir num item. i = { raridade, nivel, categoria, tracos, prereqs: [texto], livre }.
 * Devolve { motivos: [{ t: tipo, x: texto }], ver: [texto] }.
 */
export function analisar(i, d) {
  const motivos = [], ver = []; if (RARO[i.raridade] && !i.livre) motivos.push({ t: "raro", x: RARO[i.raridade] });
  if (Number.isFinite(i.nivel) && i.nivel > d.nivel) motivos.push({ t: "nivel", x: `É de nível ${i.nivel}, e o personagem é de nível ${d.nivel}` });
  for (const p of i.prereqs ?? []) { const r = conferir(p, d); if (r === "falta") motivos.push({ t: "falta", x: `Falta: ${emPt(p, d.nome)}` }); else if (r === "ver") ver.push(emPt(p, d.nome)); }
  const tr = i.tracos ?? []; if (i.categoria === "class" && d.classes?.size && !tr.includes("archetype") && !tr.some(t => d.classes.has(t))) ver.push("é de outra classe");
  if (i.categoria === "ancestry" && d.ancestral?.size && !tr.some(t => d.ancestral.has(t)) && tr.some(t => d.tracosAncestrais?.has(t))) ver.push("é de outra ancestralidade"); return { motivos, ver };
}
