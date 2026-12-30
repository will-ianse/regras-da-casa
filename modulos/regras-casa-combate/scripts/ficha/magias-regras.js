// =============================================================================
// Contagem de magias — contas puras, sem Foundry.
// Todas as listas têm 11 posições: 0 = truques, 1 a 10 = ranques.
// Números das tabelas "Spells per Day" do PF2e (remaster, com o Magus e o Invocador do Impossible Magic).
// =============================================================================
/** base = espaços por ranque (no nível em que o ranque abre, um a menos); livro = [truques, magias de 1º ranque] no nível 1. */
export const CLASSES = {
  bard: { base: 3, truques: 5, tipo: "spontaneous", trad: "occult" }, cleric: { base: 3, truques: 5, tipo: "prepared", trad: "divine" }, druid: { base: 3, truques: 5, tipo: "prepared", trad: "primal" },
  witch: { base: 3, truques: 5, tipo: "prepared", livro: [10, 6] }, wizard: { base: 3, truques: 5, tipo: "prepared", trad: "arcane", livro: [10, 5] },
  sorcerer: { base: 4, truques: 5, tipo: "spontaneous" }, oracle: { base: 4, truques: 5, tipo: "spontaneous", trad: "divine" }, psychic: { base: 2, truques: 3, tipo: "spontaneous", trad: "occult" },
  magus: { base: 2, truques: 5, tipo: "prepared", trad: "arcane", livro: [8, 5], sem10: true }, summoner: { base: 2, truques: 5, tipo: "spontaneous", sem10: true }, necromancer: { base: 2, truques: 5, tipo: "prepared", trad: "occult", livro: [8, 5] },
  animist: { base: 2, truques: 2, tipo: "prepared", trad: "divine", sem10: true }
};
export const vazio = () => Array(11).fill(0);
export const somar = (a, b) => a.map((v, i) => v + (b?.[i] ?? 0));
/** O maior ranque de magia do nível (sem contar o 10º, que vem de outra habilidade). */
export const topo = (nivel) => Math.min(9, Math.ceil(nivel / 2));

/** Espaços da classe no nível. */
export function daClasse(slug, nivel, { flexivel = false, dedicacaoFlexivel = false } = {}) {
  const c = CLASSES[slug]; if (!c) return null; const v = vazio(); v[0] = c.truques;
  for (let r = 1; r <= topo(nivel); r++) v[r] = nivel === 2 * r - 1 ? c.base - 1 : c.base;
  if (nivel >= 19 && !c.sem10) v[10] = 1;
  // Conjurador Flexível: não passa de 2 para 3 espaços e perde 2 truques (a dedicação devolve um, e outro no 4)
  if (flexivel) { for (let r = 1; r <= 9; r++) v[r] = Math.min(v[r], 2); v[0] -= 2; if (dedicacaoFlexivel) v[0] += nivel >= 4 ? 2 : 1; }
  return v;
}
/** Espaços das aparições do Animista (a segunda lista dele, espontânea). */
export function dasAparicoes(nivel) {
  const v = vazio(); v[0] = nivel >= 15 ? 4 : nivel >= 7 ? 3 : 2;
  for (let r = 1; r <= topo(nivel); r++) v[r] = nivel >= 10 && r <= (nivel >= 19 ? 8 : topo(nivel) - 2) ? 2 : 1;
  if (nivel >= 19) v[10] = 1; return v;
}
/** Espaços de um arquétipo: tem = { dedicacao: truques, basico, especialista, mestre, amplitude, exultante }. */
export function doArquetipo(nivel, tem = {}) {
  const v = vazio(); v[0] = tem.dedicacao ?? 0; const abre = [[tem.basico, [[1, 0], [2, 6], [3, 8]]], [tem.especialista, [[4, 0], [5, 14], [6, 16]]], [tem.mestre, [[7, 0], [8, 20]]]];
  for (const [sim, l] of abre) if (sim) for (const [r, n] of l) if (nivel >= n) v[r] = 1;
  const alto = v.reduce((m, n, r) => r && n ? r : m, 0); if (tem.amplitude) for (let r = 1; r <= alto - 2; r++) v[r]++; if (tem.exultante) for (let r = 1; r <= alto; r++) v[r]++;
  return v;
}
/** O mínimo escrito no livro (ou com o familiar): { truques, magias }. Aprender Magia põe mais, então passar é normal. */
export function doLivro(slug, nivel, { escola = false, unificada = false, licoes = 0 } = {}) {
  const l = CLASSES[slug]?.livro; if (!l) return null; let m = l[1] + 2 * (nivel - 1) + licoes;
  if (escola) m += 2 + (topo(nivel) - 1); if (unificada) m += 1; return { truques: l[0], magias: m };
}
const cada = (de, ate, n = 1) => { const v = vazio(); for (let r = de; r <= ate; r++) v[r] = n; return v; };
const so = (r, n = 1) => { const v = vazio(); v[r] = n; return v; };
/** O que talentos e habilidades somam à lista da classe. e = espaços, m = magias conhecidas (lista espontânea). */
export const EXTRAS = {
  "cantrip-expansion": { e: () => so(0, 2), m: () => so(0, 2) }, "divine-evolution": { e: (n) => so(topo(n)) }, "primal-evolution": { e: (n) => so(topo(n)) }, "gifted-power": { e: (n) => so(topo(n)) },
  "conjurer-of-corpses": { e: (n) => so(topo(n)) }, "unholy-resurrection": { e: (n) => so(topo(n)) }, "conscious-spell-specialization": { e: (n) => cada(1, n >= 18 ? 5 : 4) },
  "deep-lore": { m: (n) => cada(1, n >= 19 ? 10 : topo(n)) }, "greater-mental-evolution": { m: (n) => cada(1, n >= 19 ? 10 : topo(n)) }, "faceless-trickster": { m: () => somar(so(1), so(2)) },
  ...Object.fromEntries(["perfect-encore", "maker-of-miracles", "hierophants-power", "mortem-ultimatum", "oracular-providence", "mind-over-matter", "true-channel-spell", "bloodline-perfection", "patrons-truth", "archwizards-might"].map(s => [s, { e: () => so(10) }]))
};
/** Habilidades que mudam a conta todo dia: só avisa. */
export const VARIAM = { "spell-blending": "troca espaços de lugar nos preparativos", "sin-reservoir": "dá mais 1 espaço, do ranque que você escolher no dia", "spell-mastery": "dá 4 espaços, de ranques que você escolhe", "battle-creed": "tem uma tabela própria, que não vem no PF2e: ajuste pelo livro" };
export const fonteDivina = (nivel) => so(topo(nivel), nivel >= 15 ? 6 : nivel >= 5 ? 5 : 4);
/** A escola do Mago: um truque e um espaço a mais por ranque (menos o 10º). */
export const daEscola = (nivel) => somar(so(0), cada(1, topo(nivel)));
/** Ranques das "Granted Spells" (mistério do Oráculo, mente do Psíquico) que o nível já abre. */
export function concedidas(html, nivel) {
  const t = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), i = t.search(/Granted Spells/i), v = vazio(); if (i < 0) return v;
  const p = t.slice(i).split(/Revelation Spells|Standard Psi Cantrips|Mystery Skill|Related Domains/i)[0], partes = p.split(/\b(cantrips?|\d+(?:st|nd|rd|th)):/i);
  for (let k = 1; k < partes.length; k += 2) { const r = /cantrip/i.test(partes[k]) ? 0 : parseInt(partes[k]); if (r <= topo(nivel)) v[r] += partes[k + 1].split(/,(?![^(]*\))/).filter(x => x.trim()).length; }
  return v;
}
/** Truques por dia (ou no repertório) que uma dedicação dá. */
export function truquesDaDedicacao(html) {
  const t = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), n = { one: 1, two: 2, three: 3, four: 4 }, m = t.match(/prepare (one|two|three|four) (?:\w+ )?cantrips? each day/i) ?? t.match(/repertoire with (one|two|three|four) [^.]{0,30}cantrips?/i); return m ? n[m[1].toLowerCase()] : 0;
}
const DE_OUTRO_NOME = { "rising-blood-magic": ["bloodrager", "basico"], "surging-blood-magic": ["bloodrager", "especialista"], "exultant-blood-magic": ["bloodrager", "mestre"], snowcaster: ["gelid-shard", "basico"], "expert-snowcasting": ["gelid-shard", "especialista"], "master-snowcasting": ["gelid-shard", "mestre"], "basic-red-mantis-magic": ["red-mantis-assassin", "basico"], "expert-red-mantis-magic": ["red-mantis-assassin", "especialista"], "master-red-mantis-magic": ["red-mantis-assassin", "mestre"],
  "occult-breadth": ["bard", "amplitude"], "divine-breadth": ["cleric", "amplitude"], "primal-breadth": ["druid", "amplitude"], "arcane-breadth": ["wizard", "amplitude"], "bloodline-breadth": ["sorcerer", "amplitude"], "mysterious-breadth": ["oracle", "amplitude"], "patrons-breadth": ["witch", "amplitude"], "frozen-breadth": ["gelid-shard", "amplitude"], "prolific-prophet-spellcasting": ["prophet", "amplitude"], "apparition-magic": ["animist", "amplitude"], "vernai-training": ["red-mantis-assassin", "amplitude"] };
const APELIDO = { "cathartic-mage": "cathartic", "prophet-of-kalistrade": "prophet", "rivethun-involutionist": "rivethun", "infernal-pactbreaker": "pactbreaker" }, PREPARA = ["animist", "cleric", "druid", "magus", "necromancer", "witch", "wizard", "hedge-mage", "pactbreaker", "red-mantis-assassin"], INATAS = ["captivator"];
const TRAD = { bard: "occult", psychic: "occult", necromancer: "occult", prophet: "occult", cleric: "divine", oracle: "divine", animist: "divine", rivethun: "divine", pactbreaker: "divine", "red-mantis-assassin": "divine", druid: "primal", wizard: "arcane", magus: "arcane", "gelid-shard": "arcane" };
/** Os arquétipos de conjurador entre os talentos [{ slug, nome, texto }]: [{ id, nome, tipo, trad, tem }]. */
export function arquetipos(talentos) {
  const a = {}, de = (k) => a[k] ??= { id: k, nome: "", tipo: PREPARA.includes(k) ? "prepared" : "spontaneous", trad: TRAD[k] ?? null, tem: {} };
  for (const t of talentos) {
    const s = t.slug ?? "", m = s.match(/^(basic|expert|master)-(.+)-spellcasting$/), o = DE_OUTRO_NOME[s], d = s.match(/^(.+)-dedication$/);
    if (m && !INATAS.includes(m[2])) { const x = de(m[2]); x.tem[{ basic: "basico", expert: "especialista", master: "mestre" }[m[1]]] = true; if (m[1] === "basic" && m[2] === "summoner") x.tem.dedicacao = 2; }
    else if (/^(basic|expert|master)-spellcasting$/.test(s)) de("magia").tem[{ basic: "basico", expert: "especialista", master: "mestre" }[s.split("-")[0]]] = true;
    else if (o) { const x = de(o[0]); x.tem[o[1]] = true; if (s === "exultant-blood-magic") x.tem.exultante = true; if (s === "basic-red-mantis-magic") x.tem.dedicacao = 2; }
    else if (d) { const k = APELIDO[d[1]] ?? d[1], n = truquesDaDedicacao(t.texto); if (n) { const x = de(k); x.tem.dedicacao = n; x.nome = t.nome; } }
  }
  return Object.values(a);
}

/** O que cabe numa lista: { espacos, magias (null = preparada) }. fonte = { espacos, repertorio } já somados; fora = [{ r, q, t }] (t: "tudo" | "espaco" | "magia"). */
export function esperado({ espacos, magias = null }, fora = []) {
  const e = [...espacos], m = magias ? [...magias] : null;
  for (const x of fora) { const q = Number(x.q) || 0, r = Math.min(10, Math.max(0, Number(x.r) || 0)); if (x.t !== "magia") e[r] += q; if (m && x.t !== "espaco") m[r] += q; }
  const nn = (l) => l.map(v => Math.max(0, v)); return { espacos: nn(e), magias: m && nn(m) };
}
/** Compara o que tem com o que cabe: { tem, cabe, falta, passou, linhas: [{ r, tem, cabe, estado }] }. */
export function comparar(tem, cabe, de = 0) {
  const linhas = []; let falta = 0, passou = 0, t = 0, c = 0; for (let r = de; r <= 10; r++) { const a = tem[r] ?? 0, b = cabe[r] ?? 0; t += a; c += b; if (a < b) falta += b - a; if (a > b) passou += a - b; if (a || b) linhas.push({ r, tem: a, cabe: b, estado: a < b ? "falta" : a > b ? "passou" : "certo" }); }
  return { tem: t, cabe: c, falta, passou, linhas };
}
/** O que a classe ganha em cada nível, até "ate": [{ nivel, espacos: [[r, n]], livro }]. */
export function porNivel(slug, ate, opcoes = {}) {
  const out = []; let antes = vazio(); for (let n = 1; n <= ate; n++) { const v = daClasse(slug, n, opcoes); if (!v) return []; out.push({ nivel: n, espacos: v.map((x, r) => [r, x - antes[r]]).filter(([, d]) => d), livro: CLASSES[slug].livro && n > 1 ? 2 : 0 }); antes = v; } return out;
}
/** Qual lista da ficha é de qual origem. listas: [{ id, nome, tipo, trad, soma }], origens: [{ id, tipo, trad, nomes }], fixas: { [lista]: origem }. */
export function casar(listas, origens, fixas = {}) {
  const r = {}, usada = new Set(), livre = (l) => !(l.id in r), ok = (o, l) => o.tipo === l.tipo && (!o.trad || !l.trad || o.trad === l.trad);
  for (const l of listas) { const f = fixas[l.id]; if (f === "nada" || origens.some(o => o.id === f)) { r[l.id] = f; usada.add(f); } }
  const limpo = (t) => String(t ?? "").toLowerCase();
  for (const passo of [(o, l) => (o.nomes ?? []).some(n => n && limpo(l.nome).includes(limpo(n))), (o) => !o.soPeloNome]) for (const o of origens) {
    if (usada.has(o.id)) continue; const l = listas.filter(l => livre(l) && ok(o, l) && passo(o, l)).sort((a, b) => b.soma - a.soma)[0]; if (l) { r[l.id] = o.id; usada.add(o.id); }
  }
  for (const l of listas) if (livre(l)) r[l.id] = "nada"; return r;
}
/** A fonte divina mudou de ranque (ou de tamanho): os espaços já preparados vão juntos. Só cabe Heal ou Harm, então os vazios se enchem com a mesma magia.
 *  preparados: [[{ id, expended }]] por ranque, como está gravado; cabe: espaços por ranque; magia: id da magia da fonte. */
export function levarFonte(preparados, cabe, magia = null) {
  const fila = preparados.flat().filter(p => p?.id).map(p => ({ id: p.id, expended: !!p.expended })), padrao = magia ?? fila[0]?.id ?? null;
  return cabe.map((n, r) => r ? Array.from({ length: n }, () => fila.shift() ?? { id: padrao, expended: false }) : []);
}
/** "4 espaços sobem do 1º para o 2º ranque": a lista só mudou de lugar, não ganhou nem perdeu. */
export function mudouDeRanque(tem, cabe) { const a = tem.findIndex((n, r) => r && n), b = cabe.findIndex((n, r) => r && n), so = (l) => l.filter((n, r) => r && n).length === 1; return a > 0 && b > 0 && a !== b && so(tem) && so(cabe) ? [a, b] : null; }

// ---- magias por nível -------------------------------------------------------------------------------------
/** As vagas de cada nível a partir do total conhecido em cada um: totais[n-1] = vetor do nível n. */
export function vagasPorNivel(totais) { const v = []; let antes = vazio(); totais.forEach((t, i) => { t.forEach((n, r) => { for (let k = antes[r]; k < n; k++) v.push({ nivel: i + 1, r }); }); antes = t.map((n, r) => Math.max(n, antes[r])); }); return v; }
/** As vagas de um livro: truques no nível 1 e, em cada nível, magias de qualquer ranque até o que o nível abre. livros[n-1] = { truques, magias }. */
export function vagasDoLivro(livros) { const v = []; let t = 0, m = 0; livros.forEach((l, i) => { for (; t < l.truques; t++) v.push({ nivel: i + 1, r: 0 }); for (; m < l.magias; m++) v.push({ nivel: i + 1, r: null, ate: topo(i + 1) }); }); return v; }
const serve = (v, r) => v.r === null ? r > 0 && r <= v.ate : v.r === r;
/** Põe cada magia numa vaga. magias: [{ id, r }]; quando: { [id]: nível escolhido }. Quem tem nível marcado senta primeiro. */
export function distribuir(vagas, magias, quando = {}) {
  const l = vagas.map(v => ({ ...v, id: null })), sobra = [], ordem = (x, y) => x.r - y.r, senta = (m, v) => { if (v) v.id = m.id; return !!v; }, sentou = new Set();
  for (const m of magias.filter(m => quando[m.id]).sort(ordem)) if (senta(m, l.find(v => !v.id && v.nivel === quando[m.id] && serve(v, m.r)))) sentou.add(m.id);
  for (const m of magias.filter(m => !sentou.has(m.id)).sort(ordem)) if (!senta(m, l.find(v => !v.id && serve(v, m.r)))) sobra.push(m.id);
  return { vagas: l, sobra };
}
export const nivelDe = (d) => Object.fromEntries(d.vagas.filter(v => v.id).map(v => [v.id, v.nivel]));
/** Em quais níveis esta magia poderia ter sido escolhida. */
export const niveisPossiveis = (vagas, r) => [...new Set(vagas.filter(v => serve(v, r)).map(v => v.nivel))];
/** Passa uma magia para outro nível; quem estava na vaga dela troca de lugar. */
export function mudarNivel(d, id, r, nivel) {
  const q = nivelDe(d), de = q[id], alvo = d.vagas.filter(v => v.nivel === nivel && serve(v, r)); if (!alvo.length || de === nivel) return q;
  if (alvo.every(v => v.id)) { const x = alvo.at(-1).id; if (de) q[x] = de; else delete q[x]; } q[id] = nivel; return q;
}
/** O que muda no registro quando magias saem e entram no repertório: a que entra no lugar de uma antiga, do mesmo ranque, é a troca do nível.
 *  est = { quando, saidas: { [id]: { nome, slug, r, quando, nivel } }, trocas: { [id da nova]: { nivel, r, saiu, entrou } } }; lista = as magias de agora; sairam = as que saíram; entraram = ids das novas. */
export function anotarTrocas(est, { vagas, lista, sairam = [], entraram = [], nivel, livro = false }) {
  const novas = new Set(entraram), antes = distribuir(vagas, [...sairam, ...lista.filter(m => !novas.has(m.id))], est.quando), q = nivelDe(antes), saidas = { ...est.saidas }, trocas = { ...est.trocas };
  for (const s of sairam) { const n = q[s.id]; delete q[s.id]; const t = trocas[s.id]; delete trocas[s.id]; if (livro || !n || nivel < 2) continue; if (t?.nivel === nivel) saidas[s.id] = { nome: t.saiu, slug: t.slug ?? null, r: s.r, quando: n, nivel }; else if (n < nivel) saidas[s.id] = { nome: s.nome, slug: s.slug, r: s.r, quando: n, nivel }; }
  const chegam = lista.filter(m => novas.has(m.id) || antes.sobra.includes(m.id));
  for (const e of chegam) {
    const l = Object.entries(saidas).filter(([, s]) => s.r === e.r), a = l.find(([, s]) => s.slug && s.slug === e.slug) ?? l[0]; if (!a) continue; const [id, s] = a; delete saidas[id]; q[e.id] = s.quando;
    if (s.slug !== e.slug || !s.slug) trocas[e.id] = { nivel, r: e.r, saiu: s.nome, slug: s.slug, entrou: e.nome };
  }
  return { quando: nivelDe(distribuir(vagas, lista, q)), saidas, trocas };
}
/** Aprender Magia (Player Core): preço em po e CD comum por ranque; truque conta como 1º. */
export const APRENDER = [[2, 15], [2, 15], [6, 18], [16, 20], [36, 23], [70, 26], [140, 28], [300, 31], [650, 34], [1500, 36], [7000, 41]];
/** Talentos que dão um livro de magias a quem tem repertório. */
export const LIVROS = { "esoteric-polymath": { trad: "occult", pericia: "Ocultismo" }, "arcane-evolution": { trad: "arcane", pericia: "Arcanismo" } };
