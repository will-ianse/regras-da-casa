// =============================================================================
// Obstáculos com altura — regras puras. Distâncias em pés.
// Leap (Player Core 417): sobe até 3 pés, 1 ação, sem teste (5 com Powerful Leap e parecidos).
// High Jump (PC 235): Stride de 10 pés + Atletismo CD 30: 5 pés; crítico 8; 2 ações.
// Climb (PC 234): 1 ação, Atletismo contra a CD do Mestre: 5 pés por sucesso (mais com deslocamento alto).
// O custo de "passar" é regra da casa.
// =============================================================================
export const arred5 = (v) => Math.ceil(v / 5) * 5;

/** Modelos prontos: nome, altura, custo extra para passar (null = não dá só andando) e CD para escalar. */
export const MODELOS = [
  { id: "degrau", nome: "Entulho ou degrau", altura: 1, custo: 5, cd: 10 },
  { id: "mesa", nome: "Mesa ou balcão", altura: 3, custo: 5, cd: 10 },
  { id: "mureta", nome: "Mureta", altura: 3, custo: 5, cd: 10 },
  { id: "cerca", nome: "Cerca", altura: 4, custo: 10, cd: 10 },
  { id: "carroca", nome: "Carroça ou pilha de caixas", altura: 5, custo: null, cd: 10 },
  { id: "muro", nome: "Muro baixo", altura: 5, custo: null, cd: 15 },
  { id: "palicada", nome: "Paliçada", altura: 8, custo: null, cd: 15 },
  { id: "muralha", nome: "Muro alto", altura: 10, custo: null, cd: 20 },
  { id: "buraco", nome: "Buraco ou fosso", vao: true, altura: 10 },
  { id: "telhado", nome: "Vão entre telhados", vao: true, altura: 15 },
  { id: "desfiladeiro", nome: "Desfiladeiro", vao: true, altura: 50 },
  { id: "penhasco", nome: "Paredão de pedra", altura: 20, custo: null, cd: 20 }
];
/** Sugestão pela altura, para quem digita um valor próprio. */
export const sugerir = (altura) => ({ custo: altura <= 3 ? 5 : altura <= 4 ? 10 : null, cd: altura <= 4 ? 10 : altura <= 8 ? 15 : altura <= 20 ? 20 : 30 });

/** Pés por sucesso e por sucesso crítico ao escalar. */
export function passoEscalada(velocidade) { const mais = Math.max(0, Math.floor((velocidade - 20) / 20)) * 5; return { sucesso: 5 + mais, critico: velocidade >= 20 ? 10 + mais : 5 }; }

/**
 * Jeitos de atravessar. quem: { velocidade, escalada (0 = não tem), pulo (3 ou 5), mestre }
 * → [{ id, nome, acoes, custo?, cd?, texto }]
 */
export function saidas(o, quem) {
  const r = [], alt = o.altura;
  if (o.custo !== null && o.custo !== undefined) r.push({ id: "passar", nome: "Passar por cima", acoes: 0, custo: arred5(o.custo), texto: o.custo ? `gasta +${arred5(o.custo)} pés de movimento` : "sem custo" });
  if (alt <= quem.pulo) r.push({ id: "saltar", nome: "Saltar", acoes: 1, texto: `sem teste (até ${quem.pulo} pés)` });
  else if (alt <= 8) r.push({ id: "alto", nome: "Salto em Altura", acoes: 2, cd: 30, texto: alt <= 5 ? "Atletismo; precisa de 10 pés de corrida" : "Atletismo; só com sucesso crítico; precisa de 10 pés de corrida" });
  if (quem.escalada > 0) r.push({ id: "subir", nome: "Escalar (deslocamento de escalada)", acoes: 0, custo: arred5(alt), texto: `sem teste; gasta ${arred5(alt)} pés` });
  else if (alt > 1 && o.cd) { const p = passoEscalada(quem.velocidade), n = Math.ceil(alt / p.sucesso); r.push({ id: "escalar", nome: "Escalar", acoes: 1, cd: o.cd, texto: `Atletismo, duas mãos livres${n > 1 ? `; ${n} sucessos` : ""}` }); }
  if (quem.mestre) r.push({ id: "livre", nome: "Passar direto (Mestre)", acoes: 0, texto: "" });
  return r;
}
/** Altura alcançada no Salto em Altura. grau: 3 crítico, 2 sucesso, 1 falha, 0 falha crítica. */
export const alcanceAlto = (grau, pulo) => grau === 3 ? 8 : grau === 2 ? 5 : grau === 1 ? pulo : 0;

/** O passo a→b cruza o segmento c? */
export function cruza([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  const d = (bx - ax) * (y1 - y0) - (by - ay) * (x1 - x0); if (Math.abs(d) < 1e-9) return false;
  const t = ((x0 - ax) * (y1 - y0) - (y0 - ay) * (x1 - x0)) / d, u = ((x0 - ax) * (by - ay) - (y0 - ay) * (bx - ax)) / d;
  return t > 1e-6 && t <= 1 + 1e-6 && u >= -1e-6 && u <= 1 + 1e-6;
}
/** Dentro do contorno (só vale para obstáculo fechado). */
export function dentroDe([x, y], segs) { let r = false; for (const [x0, y0, x1, y1] of segs) if ((y0 > y) !== (y1 > y) && x < (x1 - x0) * (y - y0) / (y1 - y0) + x0) r = !r; return r; }

/** Junta segmentos que se tocam: [{ segs: [índices], fechado }]. */
export function agrupar(cs, tol = 3) {
  const p = cs.map((_, i) => i), raiz = (i) => { while (p[i] !== i) i = p[i]; return i; }, pontas = [];
  cs.forEach((c, i) => { for (const [x, y] of [[c[0], c[1]], [c[2], c[3]]]) { const o = pontas.find(q => Math.hypot(q.x - x, q.y - y) <= tol); if (o) { p[raiz(i)] = raiz(o.i); o.n++; } else pontas.push({ x, y, i, n: 1 }); } });
  const g = new Map(); cs.forEach((_, i) => { const r = raiz(i); if (!g.has(r)) g.set(r, { segs: [], fechado: true }); g.get(r).segs.push(i); });
  for (const q of pontas) if (q.n % 2) g.get(raiz(q.i)).fechado = false; return [...g.values()];
}

/**
 * Travessias de um caminho de centros. obst: [{ id, segs, fechado, … }] → [{ passo: i (chega em pts[i]), o, sai }]
 * `sai`: descendo de um obstáculo fechado (já estava em cima dele).
 */
export function travessias(pts, obst) {
  const r = [];
  for (let i = 1; i < pts.length; i++) for (const o of obst) if (o.segs.some(c => cruza(pts[i - 1], pts[i], c))) r.push({ passo: i, o, sai: o.fechado && dentroDe(pts[i - 1], o.segs) });
  return r;
}
/** Vãos no caminho: [{ passo, o, de, ate, fundo }] — de: último ponto antes; ate: primeiro depois (null = termina dentro). */
export function vaosNoCaminho(pts, vaos) {
  const r = [];
  for (const o of vaos) if (o.fechado) for (let i = 1, em = dentroDe(pts[0], o.segs); i < pts.length; i++) {
    const d = dentroDe(pts[i], o.segs);
    if (d && !em) { let j = i; while (j < pts.length && dentroDe(pts[j], o.segs)) j++; r.push({ passo: i, o, de: i - 1, ate: j < pts.length ? j : null, fundo: j - 1 }); }
    em = d;
  }
  return r.sort((a, b) => a.passo - b.passo);
}
/** De dentro para fora de um vão: [{ passo, o }]. */
export function saindoDeVaos(pts, vaos) {
  const r = []; for (const o of vaos) if (o.fechado) for (let i = 1, em = dentroDe(pts[0], o.segs); i < pts.length; i++) { const d = dentroDe(pts[i], o.segs); if (em && !d) r.push({ passo: i, o }); em = d; }
  return r.sort((a, b) => a.passo - b.passo);
}
/** Alcance do Leap na horizontal. */
export const alcanceLeap = (q) => q.velocidade < 15 ? 0 : (q.velocidade >= 30 ? 15 : 10) + (q.pulo > 3 ? 5 : 0);
/** Dano de queda (metade da altura, se passar de 5 pés). */
export const danoQueda = (pes) => pes > 5 ? Math.floor(pes / 2) : 0;
/**
 * Jeitos de atravessar um vão. dist: pés entre o quadrado de onde sai e o de onde cai (null = termina dentro).
 * Long Jump (Player Core 235): 2 ações, Stride + Atletismo CD 15; alcança o resultado, de 5 em 5 pés, até o deslocamento.
 */
export function saidasVao(o, dist, quem) {
  const r = [], leap = alcanceLeap(quem), queda = danoQueda(o.altura);
  if (dist !== null) {
    if (dist <= leap) r.push({ id: "saltar", nome: "Saltar", acoes: 1, texto: `sem teste (alcança ${leap} pés)` });
    else if (dist <= quem.velocidade) r.push({ id: "longo", nome: "Salto em Distância", acoes: 2, cd: 15, rotulo: `precisa ${Math.max(15, dist)}`, precisa: Math.max(15, dist), texto: `Atletismo CD 15, e o total é a distância: para ${dist} pés, tirar ${Math.max(15, dist)} ou mais. Correr 10 pés antes` });
    else r.push({ id: "longe", nome: "Longe demais para saltar", impossivel: true, acoes: 0, texto: `o máximo é o deslocamento: ${quem.velocidade} pés` });
  } else r.push({ id: "entrar", nome: "Descer sem cair", acoes: 0, texto: quem.mestre ? "escada, corda, descida fácil…" : "escada, corda, descida fácil… o Mestre precisa permitir" }, { id: "cair", nome: "Cair lá dentro", acoes: 0, texto: queda ? `queda de ${o.altura} pés: até ${queda} de dano` : "sem dano" });
  if (quem.mestre) r.push({ id: "livre", nome: "Passar direto (Mestre)", acoes: 0, texto: "" });
  return r;
}

/**
 * Pés a somar à distância do caminho. pulados: "id#n" = a n-ésima travessia foi com salto ou escalada: não paga
 * o custo, e o trecho saltado sai da conta (a ação do salto já o cobriu). medir(a, b): pés entre dois pontos.
 */
export function custoExtra(pts, obst, pulados = [], medir = null) {
  const n = {}; let s = 0; const vez = (id) => { const k = n[id] ?? 0; n[id] = k + 1; return pulados.includes(`${id}#${k}`); };
  for (const { o, sai, passo } of travessias(pts, obst.filter(x => !x.vao))) { if (sai) continue; if (vez(o.id)) s -= medir ? medir(pts[passo - 1], pts[passo]) : 0; else if (o.custo) s += arred5(o.custo); }
  for (const v of vaosNoCaminho(pts, obst.filter(x => x.vao))) if (vez(v.o.id) && medir) s -= medir(pts[v.de], pts[v.ate ?? v.fundo]);
  if (medir) for (const { o, passo } of saindoDeVaos(pts, obst.filter(x => x.vao))) if (vez(`${o.id}s`)) s -= medir(pts[passo - 1], pts[passo]); // saiu escalando: a escalada já custou ação
  return s;
}
/** Quadrados ocupados por outros (regra da casa: terreno difícil): +5 por passo que entra num deles. outros: [{ x, y, w, h }] */
export function custoOcupados(pts, outros) {
  const em = ([x, y], o) => x > o.x && y > o.y && x < o.x + o.w && y < o.y + o.h, l = outros.filter(o => !em(pts[0], o)); let s = 0; // quem já divide o quadrado (montaria) não conta
  for (let i = 1; i < pts.length; i++) if (l.some(o => em(pts[i], o))) s += 5; return s;
}

// ---- amortecer a queda --------------------------------------------------------------------------
const SEM_DANO = { wings: "Asas", "wings-dragonet": "Asas", "elytron-surki": "Elytron Surki", "stuffed-poppet": "Stuffed Poppet", "flying-animal": "Flying Animal", "leaf-leshy": "Leaf Leshy", "skyborn-tengu": "Skyborn Tengu", "windweb-tripkee": "Windweb Tripkee", "unbreakable-er-goblin": "Unbreakable-er Goblin", "angelic-opera-cloak": "Angelic Opera Cloak" };
const METADE = { "unbreakable-goblin": "Unbreakable Goblin", plumekith: "Plumekith" };
const MENOS = { "wind-pillow": ["Wind Pillow", 10], "soft-landing": ["Soft-Landing", 10], "shawl-of-seasons": ["Shawl of Seasons", 10, true], "daredevil-boots": ["Daredevil Boots", 10], "daredevil-boots-greater": ["Daredevil Boots", 10], "gliding-membranes-lesser": ["Gliding Membranes", 25], "gliding-membranes-greater": ["Gliding Membranes", 50], "jade-cat": ["Jade Cat (ativar)", 20, true], "tumblers-belt": ["Tumbler's Belt (reação, 1/dia)", 120, true], "impressive-landing": ["Impressive Landing (reação)", 10, true], "cushion-landing": ["Cushion Landing (reação)", 15, true] };
/**
 * O que pode amortecer a queda. tem: slugs de talentos, herança e itens em uso; acro: treino em Acrobacia (0 a 4).
 * auto = sempre vale (já vem marcado); os outros gastam reação, ativação ou dependem do lugar.
 */
export function amortecedores(tem, acro = 0) {
  const r = [], t = new Set(tem);
  if (t.has("cat-fall")) r.push(acro >= 4 ? { id: "cat-fall", nome: "Cat Fall", zero: true, auto: true } : { id: "cat-fall", nome: "Cat Fall", menos: acro === 3 ? 50 : acro === 2 ? 25 : 10, auto: true });
  for (const s of t) { if (SEM_DANO[s]) r.push({ id: s, nome: SEM_DANO[s], zero: true, auto: true }); else if (METADE[s]) r.push({ id: s, nome: METADE[s], metade: true, auto: true }); else if (MENOS[s]) r.push({ id: s, nome: MENOS[s][0], menos: MENOS[s][1], auto: !MENOS[s][2] }); }
  r.push({ id: "gentle-landing", nome: "Gentle Landing / Feather Fall (magia, reação)", zero: true, auto: false }, { id: "macio", nome: "Água, neve ou algo macio", menos: 20, auto: false });
  return r;
}
/** Dano da queda: primeiro encurta a queda, depois a metade (Unbreakable). */
export function contaQueda(altura, l) {
  if (l.some(x => x.zero)) return { pes: 0, dano: 0 };
  const pes = Math.max(0, altura - l.reduce((s, x) => s + (x.menos ?? 0), 0)); let dano = danoQueda(pes); if (l.some(x => x.metade)) dano = Math.floor(dano / 2);
  return { pes, dano };
}
