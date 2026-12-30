// Cartas de crítico e de falha crítica — leitura do texto (contas puras). O texto vem do compêndio do PF2e; aqui só se lê.
export const PARTES_H = ["Bludgeoning", "Piercing", "Slashing", "Bomb or Spell"], PARTES_F = ["Melee", "Ranged", "Unarmed", "Spell"];
export const NOMES_PARTES = { "Bludgeoning": "Contusão", "Piercing": "Perfuração", "Slashing": "Corte", "Bomb or Spell": "Bomba ou magia", "Melee": "Corpo a corpo", "Ranged": "À distância", "Unarmed": "Desarmado", "Spell": "Magia" };
/** Qual das quatro partes vale para este ataque. opcoes: as marcas da rolagem do PF2e. tipos: tipos de dano, o principal primeiro. */
export function parteDe(lado, { opcoes = [], tipos = [], tipo = "", magia = false, distancia = null, desarmado = false } = {}) {
  const o = new Set(opcoes), tem = (...x) => x.some(k => o.has(k)), m = magia || tipo === "spell-attack-roll" || tem("item:type:spell");
  if (lado === "F") return m ? "Spell" : (distancia ?? tem("item:ranged", "item:thrown", "ranged")) ? "Ranged" : desarmado || tem("item:trait:unarmed", "item:category:unarmed") ? "Unarmed" : "Melee";
  if (m || tem("item:group:bomb", "item:trait:bomb", "item:base:alchemical-bomb")) return "Bomb or Spell";
  const f = { bludgeoning: "Bludgeoning", piercing: "Piercing", slashing: "Slashing" }, l = [...tipos, ...[...o].filter(k => k.startsWith("item:damage:type:")).map(k => k.slice(17))];
  return f[l.find(t => f[t])] ?? (l.length ? "Bomb or Spell" : "Bludgeoning");
}
/** Página da carta → { [parte]: { titulo, html } }. */
export function partesDaCarta(html) {
  const r = {}, re = /<h1>([\s\S]*?)<\/h1>\s*<blockquote>([\s\S]*?)<\/blockquote>\s*<p>\s*<code>([\s\S]*?)<\/code>/g;
  for (const [, t, c, p] of String(html).matchAll(re)) r[p.trim()] = { titulo: t.replace(/<[^>]+>/g, "").trim(), html: c.trim() }; return r;
}
const DIRETAS = new Set(["prone", "stunned", "sickened", "frightened", "doomed", "wounded", "drained", "dying"]); // têm saída própria: não levam prazo
const SEM = new Set(["concealed", "broken"]); // aparecem no texto, mas não são de ninguém em particular
const slug = (n) => n.toLowerCase().replace(/\s*\d+$/, "").trim().replace(/\s+/g, "-");
function prazo(s) {
  let m; if ((m = s.match(/until the end of (its|your) next turn/i))) return { fim: m[1].toLowerCase() === "its" ? "alvo" : "eu" };
  if ((m = s.match(/for (\d+) (round|minute|hour)s?/i))) return { n: Number(m[1]), u: `${m[2].toLowerCase()}s` };
  if (/until (?:it is |the target is )?heale[dr]|subject to magical healing/i.test(s)) return { curado: true }; return null;
}
/** Lê uma parte. lado: "H" (acerto; age no alvo) ou "F" (falha; age em quem errou).
 *  { mult: 1|2|3, opcional, acoes: [{ k: "cond"|"efeito"|"persist"|"dano", quem: "alvo"|"eu", se, ... }], resto } — resto: sobrou coisa para o Mestre ler. */
export function ler(html, lado) {
  const fichas = [], ficha = (o) => `\u00ab${fichas.push(o) - 1}\u00bb`;
  let t = String(html).replace(/@UUID\[Compendium\.pf2e\.([\w-]+)\.(?:Item|RollTable|JournalEntry)\.(\w+)\](?:\{([^}]*)\})?/g, (_, p, id, n = "") => p === "conditionitems" ? ficha({ k: "cond", slug: slug(n), valor: Number(n.match(/\d+$/)?.[0]) || null, uuid: `Compendium.pf2e.${p}.Item.${id}` }) : p === "other-effects" ? ficha({ k: "efeito", uuid: `Compendium.pf2e.${p}.Item.${id}`, nome: n }) : n || " ")
    .replace(/@Damage\[\s*([^\[\]]+?)\s*(?:\[([^\]]*)\])?\]/g, (_, f, tp = "") => { const l = tp.split(",").map(x => x.trim()).filter(Boolean), per = l.includes("persistent") || l.includes("bleed"); return ficha({ k: per ? "persist" : "dano", f, tipo: l.find(x => x !== "persistent") ?? null }); })
    .replace(/@Localize\[PF2E\.PersistentDamage\.Bleed1\.success\]/g, () => ficha({ k: "persist", f: "1", tipo: "bleed" })).replace(/@Check\[(\w+)([^\]]*)\](?:\{[^}]*\})?/g, (_, q) => ` \u00a7${q}\u00a7 `).replace(/\[\[[^\]]*\]\](?:\{([^}]*)\})?/g, (_, n) => n ?? "#")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\b(\d+d\d+|\d+) persistent (\w+) damage/gi, (_, f, tp) => ficha({ k: "persist", f, tipo: tp.toLowerCase() })).replace(/\s+/g, " ").trim();
  const r = { mult: 2, opcional: /crit effect:/i.test(t), acoes: [], resto: false }; t = t.replace(/crit effect:\s*/gi, "\u00a4"); let esp = false; // o que vem depois de "Crit Effect:" concorre com a especialização da arma
  const frases = t.split(/(?<=[.!])\s+/).filter(Boolean); let anterior = false;
  for (const bruta of frases) {
    if (bruta.includes("\u00a4")) esp = true; const s = bruta.replace("\u00a4", "");
    const d = s.match(/^(normal|triple|double) damage\b(.*)$/i); let feito = false, corpo = s;
    if (d) { const so = !/^\s*(to|if|for)\b/i.test(d[2]); if (so) { r.mult = { normal: 1, double: 2, triple: 3 }[d[1].toLowerCase()]; feito = true; corpo = d[2]; if (/\w/.test(corpo.replace(/^\s*(and|\.)\s*/i, "")) && !/\u00ab/.test(corpo)) r.resto = true; } else r.resto = true; }
    if (/^both effects last until healed/i.test(s)) { for (const a of r.acoes) if (!DIRETAS.has(a.slug)) a.prazo = { curado: true }; continue; }
    const p = prazo(s), se = /^(if|as the|either|any other)\b/i.test(corpo) || /\bif (this|the|you)\b/i.test(corpo), teste = corpo.search(/\u00a7(fortitude|reflex|will)\u00a7/i);
    const dono = (i) => { const antes = corpo.slice(0, i); if (lado === "H") return /^\s*(you|gain|your)\b/i.test(corpo) && !/the target/i.test(antes) ? "eu" : "alvo"; return /^\s*(the|your) target\b/i.test(corpo) ? "alvo" : "eu"; };
    const achados = [...corpo.matchAll(/\u00ab(\d+)\u00bb/g)];
    for (const m of achados) {
      const x = { ...fichas[Number(m[1])] }; if (x.k === "cond" && (SEM.has(x.slug) || /all creatures are|your enemies are|already\s*$/i.test(corpo.slice(0, m.index)))) { r.resto = true; continue; }
      const a = { ...x, quem: dono(m.index), se: se || teste >= 0 && m.index > teste || anterior && /^if you/i.test(corpo), ...(esp ? { esp: true } : {}) };
      if (x.k === "cond") a.prazo = DIRETAS.has(x.slug) ? null : p; else if (x.k === "efeito") a.prazo = p?.fim ? p : null; r.acoes.push(a); feito = true;
    }
    if (teste >= 0) { anterior = true; r.teste = corpo.match(/\u00a7(fortitude|reflex|will)\u00a7/i)[1].toLowerCase(); if (!achados.length) r.resto = true; } else if (/\u00a7/.test(corpo)) r.resto = true;
    if (se || !feito || /can't|instead|drop|pushed?\b|speak|regain|triggers? reactions|or until/i.test(corpo)) r.resto = true;
  }
  return r;
}
/** Põe a CD nos testes sem CD, para o link do cartão já rolar certo. */
export const comCD = (html, cd) => cd ? String(html).replace(/@Check\[(fortitude|reflex|will)\]/g, `@Check[$1|dc:${cd}]`) : html;
const TIPOS = { bleed: "sangramento", fire: "fogo", acid: "ácido", cold: "frio", electricity: "eletricidade", poison: "veneno", mental: "mental", force: "força", slashing: "corte", piercing: "perfuração", bludgeoning: "contusão", sonic: "sônico" };
export const tipoDano = (t) => TIPOS[t] ?? t ?? "do ataque";
export function prazoTexto(p, quem) {
  if (!p) return ""; if (p.curado) return "até ser curado"; if (p.fim) return p.fim === "alvo" ? "até o fim do próximo turno do alvo" : "até o fim do próximo turno do atacante";
  const n = { rounds: ["rodada", "rodadas"], minutes: ["minuto", "minutos"], hours: ["hora", "horas"] }[p.u]; return `por ${p.n} ${n[p.n > 1 ? 1 : 0]}`;
}
/** Linha em português do que o botão faz. nome(slug): nome da condição. */
export function descrever(a, nome = (s) => s) {
  const x = a.k === "cond" ? `${nome(a.slug)}${a.valor ? ` ${a.valor}` : ""}` : a.k === "persist" ? `${a.f} de dano persistente (${tipoDano(a.tipo)})` : a.k === "dano" ? `${a.f} de dano (${tipoDano(a.tipo)})` : traduzir(a.nome);
  const p = prazoTexto(a.prazo, a.quem); return x + (p ? `, ${p}` : "");
}
/** Os efeitos prontos do PF2e, em português. */
export function traduzir(n) {
  const s = String(n).replace(/^effect:\s*/i, "").replace(/\u2013/g, "-"); let m;
  if ((m = s.match(/^([+-]\d+)-foot (status|circumstance) penalty to (.*)$/i))) return `${m[1]} pés de Deslocamento${/all/i.test(m[3]) ? " (todos)" : ""}`;
  if ((m = s.match(/^([+-]\d+) (status|circumstance) (?:bonus|penalty) to (.*)$/i))) { const q = m[3].toLowerCase(), alvo = /saving throws against spells/.test(q) ? "salvamentos contra magias" : /ac and all saving/.test(q) ? "CA e salvamentos" : /checks and saving/.test(q) ? "testes e salvamentos" : /ac against/.test(q) ? "CA contra os seus ataques à distância" : /^ac/.test(q) ? "CA" : /spell attack/.test(q) ? "ataques e CD de magia" : /with this weapon|with this attack/.test(q) ? "ataques com esta arma" : /ranged/.test(q) ? "ataques à distância" : "ataques"; return `${m[1]} em ${alvo}${/until you score/.test(q) ? ", até acertar um crítico" : /until healed/.test(q) ? ", até ser curado" : ""}`; }
  if ((m = s.match(/^resistance (\d+) to all/i))) return `Resistência ${m[1]} a todo dano`; const c = { "off-guard": "Desprevenido", dazzled: "Ofuscado", deafened: "Surdo" }; if ((m = s.match(/^(off-guard|dazzled|deafened) until end/i))) return `${c[m[1].toLowerCase()]}, até o fim do próximo turno`; return s;
}
/** Tira do monte sem repetir; acabou o monte, embaralha de novo. */
export function tirar(n, usadas = [], sorte = Math.random) { let l = Array.from({ length: n }, (_, i) => i + 1).filter(x => !usadas.includes(x)), novo = usadas; if (!l.length) { novo = usadas.slice(-1); l = Array.from({ length: n }, (_, i) => i + 1).filter(x => !novo.includes(x)); } const c = l[Math.floor(sorte() * l.length)]; return { carta: c, usadas: [...novo, c] }; }
/** Prazo do PF2e para um efeito novo. vez: iniciativa de quem age agora; alvo: a do alvo. Se o alvo ainda vai agir nesta rodada, o próximo turno dele é nesta. */
export function duracao(p, { vez = null, alvo = null } = {}) {
  if (!p || p.curado) return { value: -1, unit: "unlimited", expiry: null, sustained: false };
  if (p.fim === "alvo") return { value: vez != null && alvo != null && alvo < vez ? 0 : 1, unit: "rounds", expiry: "turn-end", sustained: false };
  if (p.fim) return { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }; return { value: p.n, unit: p.u, expiry: "turn-start", sustained: false };
}

// ---- normal, dobro ou triplo -------------------------------------------------------------------------
const lista = (t) => t.replace(/\b(and|or)\b/g, ",").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
/** Triplo com condição: { tracos: [] } do alvo, { distancia: true } do ataque ou { tipos: [] } de dano. null se a carta não tem. */
export function condicaoDoTriplo(html) {
  const t = String(html).replace(/@\w+\[[^\]]*\](\{([^}]*)\})?/g, "$2").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); let m;
  if (/triple damage if the attack was ranged or thrown/i.test(t)) return { distancia: true };
  if ((m = /triple damage to ([^.]+)\./i.exec(t))) return { tracos: lista(m[1]).map(x => x.replace(/s$/, "")) };
  if ((m = /if this is an? (\w+) bomb or spell[^.]*triple damage/i.exec(t))) return { tipos: [m[1].toLowerCase()] };
  if ((m = /if the bomb or spell deals ([^.]+?) damage, it deals triple/i.exec(t))) return { tipos: lista(m[1]) }; return null;
}
/** ctx: { tracos, distancia, tipos } do ataque (null quando não se sabe). → { fator: 1|2|3, sabe } ; escolhido: o que o Mestre marcou à mão. */
export function fatorDaCarta(mult, cond, ctx, escolhido = null) {
  if (escolhido) return { fator: escolhido, sabe: true }; if (!cond) return { fator: mult, sabe: true };
  const v = cond.distancia ? ctx.distancia ?? null : cond.tracos ? ctx.tracos && cond.tracos.some(x => ctx.tracos.includes(x)) : ctx.tipos?.length ? cond.tipos.some(x => ctx.tipos.includes(x)) : null;
  return v == null ? { fator: 2, sabe: false } : { fator: v ? 3 : 2, sabe: true, cumpre: v };
}
/** Rola n vezes os dados de um termo ainda não dobrado (regra de dobrar os dados): 2d6 + 3 vira 4d6 + 2 × 3. */
export function multiplicarDados(t, n, rolar) {
  if (/\bsplash\b/.test(t?.options?.flavor ?? "")) return t; // dano de respingo não dobra no crítico
  if (Array.isArray(t?.results) && t.faces) { const r = [...t.results, ...Array.from({ length: t.results.length * (n - 1) }, () => ({ result: rolar(Number(t.faces)), active: true }))]; return { ...t, results: r, number: r.length, options: { ...(t.options ?? {}), flavor: [t.options?.flavor, "doubled"].filter(Boolean).join(",") } }; }
  if (t?.operands && ["+", "-"].includes(t.operator)) return { ...t, operands: t.operands.map(o => multiplicarDados(o, n, rolar)) };
  if (t?.term) return { ...t, term: multiplicarDados(t.term, n, rolar) };
  return { class: "ArithmeticExpression", operator: "*", operands: [{ class: "NumericTerm", number: n, evaluated: true }, t], options: { crit: n }, evaluated: true };
}
/** Troca o "2 ×" do crítico por outro fator num termo da rolagem do PF2e (dado em JSON). O que o crítico não dobra (Deadly, estilhaço) fica como está.
 *  Na regra de dobrar os dados, os dados vêm marcados como "doubled": ×1 fica com a primeira metade, ×3 rola mais uma parte com rolar(faces). */
export function trocarFator(termo, fator, rolar = (f) => 1 + Math.floor(Math.random() * f)) {
  let n = 0; const anda = (t) => {
    if (!t || typeof t !== "object") return t; if (Array.isArray(t)) return t.map(anda); const o = { ...t };
    if (o.faces && Array.isArray(o.results) && /\bdoubled\b/.test(o.options?.flavor ?? "")) {
      n++; const k = Math.ceil(o.results.length / 2), mais = fator === 3 ? Array.from({ length: k }, () => ({ result: rolar(Number(o.faces)), active: true })) : [];
      o.results = fator === 1 ? o.results.slice(0, k) : [...o.results, ...mais]; o.number = o.results.length; if (fator === 1) { o.options = { ...o.options }; delete o.options.flavor; } return o;
    }
    if (o.operator === "*" && o.operands?.[0]?.number === 2) { n++; o.operands = [{ ...o.operands[0], number: fator }, o.operands[1]]; o.options = { ...(o.options ?? {}) }; if (fator > 1) o.options.crit = fator; else delete o.options.crit; return o; }
    if (o.operands) o.operands = o.operands.map(anda); if (o.term) o.term = anda(o.term); return o;
  }; return { termo: anda(termo), trocou: n > 0 };
}

// ---- crítico de magia de ataque ------------------------------------------------------------------------
/** O dano desta magia dobra no crítico do ataque? Só magia de ataque, sem salvamento, que ainda não saiu como crítico. */
export const valeCriticoDaMagia = ({ tracos, salva, grau }) => (tracos ?? []).includes("attack") && !salva && !["criticalSuccess", "criticalFailure"].includes(grau);
/** O ataque de onde veio este dano: o último da mesma magia e da mesma ficha, de preferência contra o mesmo alvo. */
export function ataqueDaMagia(mensagens, dano) {
  const l = mensagens.filter(m => m.id !== dano.id && ["spell-attack-roll", "attack-roll"].includes(m.tipo) && m.magia && m.magia === dano.magia && m.quem === dano.quem).reverse();
  return (dano.alvo && l.find(m => m.alvo === dano.alvo)) || l.find(m => !dano.alvo || !m.alvo) || null;
}
