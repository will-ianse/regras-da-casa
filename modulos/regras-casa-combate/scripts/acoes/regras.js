// Contador de ações — contas puras (sem Foundry).
// Entrada do registro: { id, cat, slug, nome, tipo, custo, msg?, item?, t, ataque?, vezes?, dentro?, at?, fechada?, ... }
//  cat:  golpe | magia | pericia | mover | item | acao | sustentar | mao | sistema
//  tipo: acao | reacao | livre | fora (feito fora do turno sem ser reação: não gasta nada)
//  at:   o que uma atividade ainda aceita dentro dela: { golpe, andar, passo, interagir, magia, pericias, vezes }
//  dentro: id da atividade de que faz parte (custo 0, salvo o que passar do limite dela)

const NUM = { a: 1, an: 1, one: 1, another: 1, two: 2, three: 3, four: 4, twice: 2 };
const GLIFO = { 1: ["acao", 1], 2: ["acao", 2], 3: ["acao", 3], a: ["acao", 1], d: ["acao", 2], t: ["acao", 3], r: ["reacao", 1], f: ["livre", 0], 0: ["livre", 0] };
/** Custo pelo símbolo de ação da mensagem: { tipo, custo } ou null. */
export function glifo(html = "") { const m = /class="[^"]*action-glyph[^"]*"[^>]*>\s*([0-3ADTRF])/i.exec(html), g = m && GLIFO[m[1].toLowerCase()]; return g ? { tipo: g[0], custo: g[1] } : null; }
export const limpo = (h = "") => String(h).replace(/\[\[\/act ([\w-]+)[^\]]*\]\](\{([^}]*)\})?/g, (_, a, _b, n) => n ?? a.split("-").map(p => p[0].toUpperCase() + p.slice(1)).join(" ")).replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[[^\]]*\](\{([^}]*)\})?/g, "$2").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---- atividades: o que a descrição deixa fazer dentro -----------------------------------------------------
const PERICIAS = ["Grapple", "Shove", "Trip", "Disarm", "Reposition", "Demoralize", "Feint", "Hide", "Sneak", "Escape", "Climb", "Swim", "Tumble Through", "High Jump", "Long Jump", "Raise a Shield", "Recall Knowledge", "Create a Diversion", "Seek", "Battle Medicine", "Treat Wounds", "Administer First Aid", "Take Cover"];
const emSlug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const somar = (t, re) => { let s = 0; for (const m of t.matchAll(re)) s += NUM[m[1].toLowerCase()] ?? 1; return s; };
const CAN = new RegExp(`\\byou (?:can|may)\\b[^.]*\\b(?:Strikes?|Stride|Step|Interact|Leap|${PERICIAS.join("|")})\\b`);
/** Descrição passada para o português na própria ficha: as palavras que o leitor procura (Strike, Stride…) sumiram. */
export const emPortugues = (html) => /(^|[^\p{L}])(você|faça|ação|ações|golpe|golpes|ande)(?!\p{L})/iu.test(limpo(html));
/** Lê a descrição (em inglês, como o PF2e a guarda). null se ela não contém outras ações. */
export function lerAtividade(html) {
  const partes = String(html ?? "").split(/<hr\s*\/?>/i), corpo = limpo((partes.length > 1 && /<strong>\s*(Requirements?|Trigger|Frequency|Prerequisites?|Cost|Access)/i.test(partes[0]) ? partes.slice(1) : partes).join(". "));
  // fora o que fala de depois, ou de condição que não dá uma ação
  const t = corpo.split(/(?<=[.;:])\s+/).filter(f => !/\b(next turn|next action|next Strike|later (this|in)|until the|for the rest of|before the end|while (you're|you are|in))\b/i.test(f) && (!/^(If|When|Whenever|Once|Each time|On a)\b/.test(f) || CAN.test(f))).join(" ");
  const vezesDe = (v) => { const m = new RegExp(`\\b${v}\\b[^.]{0,25}?\\b(twice|two times|three times|four times)`).exec(t); return m ? NUM[m[1].split(" ")[0]] ?? 2 : new RegExp(`\\b${v}\\b`).test(t) ? 1 : 0; };
  const contados = somar(t, /\b(?:make|attempt)\s+(?:up to\s+)?(a|an|one|two|three|four|another)\s+(?:[\w+-]+\s+){0,4}?Strikes?\b/gi), verbo = /(?:^|\b(?:then|and|or|can|you|either|to)\s+|[.;:,]\s+)Strike\b(?! (?:hits|deals|misses|gains))/.test(t) ? 1 : 0;
  const cada = /\beach (?:enemy|foe|creature|target|adjacent)\b/i.test(t), ate = /\bStrike\b[^.]{0,20}\bup to (two|three|four) times/.exec(t), mais = ate ? NUM[ate[1]] : /\bStrike once with each\b|\bStrike twice\b|\bone (?:melee |ranged )?Strike with each of (?:your|the) two\b/.test(t) ? 2 : /\bStrikes?\b[^.]{0,30}\b(?:against|to|at) each (?:enemy|foe|creature)\b/.test(t) ? 5 : 0;
  const golpe = Math.min(5, Math.max(contados, verbo, mais)); let andar = vezesDe("Stride"); if (andar && /\bStride\b[^.]{0,30}\b(half|half of) your Speed/i.test(t)) andar *= 0.5;
  const at = { golpe, andar, passo: vezesDe("Step"), interagir: vezesDe("Interact"), magia: /\b[Cc]ast (?:a|an|one|the)\b[^.]{0,20}\b(?:spell|cantrip)\b/.test(t) ? 1 : 0, pericias: PERICIAS.filter(p => new RegExp(`\\b${p}\\b`).test(t)).map(emSlug) };
  if (/\bLeap\b/.test(t)) at.pericias.push("leap"); if (cada && at.pericias.length) at.varias = true; // o mesmo teste contra vários
  const v = /counts as (two|three) attacks/i.exec(corpo); if (v) at.vezes = Math.max(1, NUM[v[1].toLowerCase()] / Math.max(1, golpe)); // o total é da atividade: em dois golpes, cada um vale um
  return at.golpe || at.andar || at.passo || at.interagir || at.magia || at.pericias.length ? at : null;
}
/** Ações de perícia que já trazem o movimento. */
const COM_ANDAR = { sneak: 1, "tumble-through": 1, balance: 1, climb: 1, swim: 1, "maneuver-in-flight": 1, "long-jump": 1, "high-jump": 1, squeeze: 1 };
export const atividadeDaPericia = (slug, custo) => COM_ANDAR[slug] && (!/jump/.test(slug) || custo > 1) ? { golpe: 0, andar: 1, passo: 0, interagir: 0, magia: 0, pericias: [] } : null;

// ---- o que a mensagem diz ----------------------------------------------------------------------------------
const ATAQUES = new Set(["trip", "grapple", "shove", "disarm", "reposition", "force-open", "escape", "whirling-throw"]);
const tipoDoItem = (i) => i?.tipoAcao === "reaction" ? { tipo: "reacao", custo: 1 } : i?.tipoAcao === "free" ? { tipo: "livre", custo: 0 } : i?.tipoAcao === "action" ? { tipo: "acao", custo: i.acoes || 1 } : null;
/**
 * m: { flavor, content, pf2e (flags), traços: [], semAcao } ; item: { uuid, nome, slug, type, tipoAcao, acoes, tempo, agil, sustenta, descricao }
 * → null (não conta) ou { k: "acao", e } | { k: "ataque-magia" } | { k: "dano" } | { k: "aplicado" } ; refeito: true se é nova rolagem.
 */
export function lerMensagem(m, item) {
  if (m.semAcao) return null; const f = m.pf2e ?? {}, c = f.context ?? {}, op = c.options ?? [], tipo = c.type, html = `${m.flavor ?? ""} ${m.content ?? ""}`, uuid = item?.uuid ?? f.origin?.uuid ?? null, base = { item: uuid };
  if (tipo === "damage-taken") return { k: "aplicado", item: f.origin?.uuid ?? null };
  if (tipo === "damage-roll" || f.damageRoll) return { k: "dano", item: uuid };
  if (["saving-throw", "flat-check", "recovery-check", "initiative", "counteract-check"].includes(tipo)) return null;
  const refeito = !!c.isReroll, heroi = op.includes("check:reroll:hero-points"), r = (e) => ({ k: "acao", refeito, heroi, e: { ...base, ...e } });
  if (tipo === "attack-roll" || tipo === "spell-attack-roll") {
    if (item?.type === "spell" || c.action === "cast-a-spell") return { k: "ataque-magia", refeito, heroi, item: uuid };
    if (m.spellstrike) return r({ cat: "golpe", slug: "spellstrike", nome: m.spellstrike, tipo: "acao", custo: 2, ataque: item?.agil || op.includes("item:trait:agile") ? "agil" : "normal", vezes: 2 }); // golpe e magia numa mensagem só
    const g = tipoDoItem(item?.type === "action" ? item : null) ?? { tipo: "acao", custo: 1 }; return r({ cat: "golpe", slug: c.action || "strike", nome: item?.nome ?? limpo(c.title) ?? "Golpe", ...g, ataque: item?.agil || op.includes("item:trait:agile") ? "agil" : "normal" });
  }
  if (tipo === "skill-check" || tipo === "perception-check") {
    const slug = c.action || op.find(o => /^action:(?!slug)/.test(o))?.slice(7), g = glifo(m.flavor); if (!slug && !g) return null; // teste solto pedido pelo Mestre não custa
    const custo = g ?? { tipo: "acao", custo: 1 }, s = (slug ?? "pericia").toLowerCase(); return r({ cat: "pericia", slug: s, nome: limpo(/<strong>(.*?)<\/strong>/.exec(m.flavor ?? "")?.[1] ?? c.title ?? s), ...custo, ...(ATAQUES.has(s) || (m.tracos ?? []).includes("attack") ? { ataque: "normal" } : {}), at: atividadeDaPericia(s, custo.custo) });
  }
  if (item?.type === "spell") {
    if (!(f.origin?.rollOptions ?? []).includes("origin:action:slug:cast-a-spell")) return null; // só mostrou a magia no chat
    const n = [...op, ...(f.origin?.rollOptions ?? [])].map(o => /(?:num-actions|cast:actions):(\d)/.exec(o)?.[1]).find(Boolean), tempo = String(item.tempo ?? "");
    const g = /reaction/i.test(tempo) ? { tipo: "reacao", custo: 1 } : /free/i.test(tempo) ? { tipo: "livre", custo: 0 } : { tipo: "acao", custo: Number(n) || parseInt(tempo) || 2 };
    return r({ cat: "magia", slug: item.slug ?? "magia", nome: item.nome, ...g, rank: f.origin?.castRank ?? 1, ...(item.sustenta ? { sustenta: true } : {}) });
  }
  const cartao = /\bitem-card\b|\baction-card\b|\bchat-card\b/.test(m.content ?? "");
  if (f.origin?.type === "consumable") return cartao ? null : r({ cat: "item", slug: item?.slug ?? "consumivel", nome: item?.nome ?? "Consumível", tipo: "acao", custo: 1 });
  if (item?.type === "action" || item?.type === "feat") {
    const g = tipoDoItem(item); if (!g) return null; if (tipo === "self-effect") return { ...r({ cat: "acao", slug: item.slug, nome: item.nome, ...g }), efeito: true };
    return r({ cat: "acao", slug: item.slug ?? emSlug(item.nome), nome: item.nome, ...g, at: lerAtividade(item.descricao) });
  }
  if (cartao || f.origin) return null; const g = glifo(html); // macros e regras da casa: vale o símbolo do título
  return g ? r({ cat: "acao", slug: emSlug(limpo(/<strong>(.*?)<\/strong>/.exec(html)?.[1] ?? "acao")), nome: limpo(/<strong>(.*?)<\/strong>/.exec(html)?.[1] ?? "Ação"), ...g }) : null;
}

// ---- registro -------------------------------------------------------------------------------------------------
const conta = (e) => e.tipo === "acao" || e.tipo === "livre";
/** A última coisa feita no turno (sem reações, avisos do sistema e o que não conta). */
export const ultima = (log) => log.findLast(e => conta(e) && e.cat !== "sistema") ?? null;
export function abertaDe(log) { const u = log.findLast(e => e.cat !== "sistema" && e.tipo !== "fora"), a = u?.at ? u : u?.dentro ? log.find(e => e.id === u.dentro) : null; return a?.at && !a.fechada ? a : null; }
const usados = (log, a, fn) => log.filter(e => e.dentro === a.id && fn(e)).length;
/** Cabe dentro da atividade aberta? */
function cabe(log, a, e) {
  const n = a.at; if (e.cat === "golpe") return usados(log, a, x => x.cat === "golpe") < n.golpe;
  if (e.cat === "magia") return usados(log, a, x => x.cat === "magia") < n.magia; if (e.cat === "item" || e.slug === "interact") return usados(log, a, x => x.cat === "item" || x.slug === "interact") < n.interagir;
  return (n.pericias ?? []).includes(e.slug) && usados(log, a, x => x.slug === e.slug) < (n.varias ? 5 : 1);
}
/** Falta algo que a atividade ainda aceita? */
export function faltam(log, a) {
  const l = [], n = a.at, g = n.golpe - usados(log, a, x => x.cat === "golpe"), pes = log.filter(e => e.dentro === a.id && e.cat === "mover").length;
  if (g > 0) l.push(g > 1 ? `${g} golpes` : "1 golpe"); if ((n.andar || n.passo) && !pes) l.push(n.andar ? (n.andar > 1 ? `andar ${n.andar} vezes` : n.andar < 1 ? "andar metade" : "andar") : "Step"); if (n.magia && !usados(log, a, x => x.cat === "magia")) l.push("a magia"); return l;
}
/**
 * Põe uma ação no registro. ctx: { vez: é o turno dele, reacaoDeGolpe: nome da reação que deixa golpear fora do turno }
 * Devolve o registro novo.
 */
export function incluir(log, nova, { vez = true, reacaoDeGolpe = null } = {}) {
  let e = { ...nova }; const a = abertaDe(log);
  if (a && (vez || a.tipo === "reacao") && cabe(log, a, e)) return [...log, { ...e, dentro: a.id, custo: 0, tipo: a.tipo, ...(e.ataque && a.at.vezes ? { vezes: a.at.vezes } : {}) }];
  const u0 = log.at(-1); if (e.cat === "pericia" && u0?.cat === "acao" && !u0.at && u0.slug === e.slug && u0.tipo === e.tipo) return [...log, { ...e, dentro: u0.id, custo: 0 }]; // o cartão da ação e, logo depois, o teste dela
  if (!vez && e.tipo === "acao") e = e.cat === "golpe" && reacaoDeGolpe ? { ...e, tipo: "reacao", custo: 1, nome: `${reacaoDeGolpe}: ${e.nome}` } : { ...e, tipo: "fora", custo: 0 };
  if (e.slug === "tumble-through" && ultima(log)?.cat === "mover") { const u = ultima(log); return [...log, { ...e, at: null, dentro: u.dentro ?? u.id, custo: 0 }]; } // o teste faz parte do andar que já começou
  if (e.tipo === "fora" || e.tipo === "reacao" && vez) return [...log, e];
  return [...log.map(x => a && x.id === a.id ? { ...x, fechada: true } : x), e];
}
export const custoDoAndar = (pes, vel) => Math.max(1, Math.ceil(pes / Math.max(5, vel)));
const nomeDoAndar = (pes, modo) => modo === "walk" && pes === 5 ? "Step" : `${{ walk: "Stride", fly: "Fly", swim: "Swim", climb: "Climb", burrow: "Burrow", crawl: "Crawl", jump: "Leap" }[modo] ?? "Mover"}: ${pes} pés`;
function refazerAndar(log, e, vel, medir) {
  const pes = medir(e.pts); let custo; const a = e.dentro && log.find(x => x.id === e.dentro && x.at);
  if (e.fixo != null) custo = e.fixo; else if (a) { const lim = a.at.andar ? a.at.andar * vel : a.at.passo * 5, resto = pes - lim; custo = resto > 0 ? custoDoAndar(resto, vel) : 0; } else custo = custoDoAndar(pes, vel);
  return { ...e, pes, custo, vel, nome: nomeDoAndar(pes, e.modo), slug: pes === 5 && e.modo === "walk" ? "step" : "stride" };
}
/**
 * Movimento no turno. pts: pontos por onde passou (com a origem); medir(pts) → pés já com terreno difícil.
 * continua: id do andar que a regra "entrar, atacar e sair" manda seguir.
 */
export function andar(log, { id, pts, modo, vel, medir, continua = null, t = 0 }) {
  const u = ultima(log), segue = continua ? log.find(e => e.id === continua) : u?.cat === "mover" && u.modo === modo ? u : null, troca = (n) => log.map(e => e.id === n.id ? n : e);
  if (segue) { const n = refazerAndar(log, { ...segue, pts: [...segue.pts, ...pts.slice(1)], trechos: [...segue.trechos, pts.length - 1], ...(continua ? { fixo: segue.custo } : {}) }, vel, medir); return troca(n); }
  const a = abertaDe(log), ja = a && log.some(e => e.dentro === a.id && e.cat === "mover"), dentro = a && (a.at.andar && !ja || a.at.passo && !a.at.andar && !ja && medir(pts) <= 5 * a.at.passo) ? a.id : null;
  const e = refazerAndar(log, { id, cat: "mover", tipo: "acao", modo, pts, trechos: [pts.length - 1], t, ...(dentro ? { dentro } : {}) }, vel, medir);
  return e.pes > 0 ? [...log.map(x => a && !dentro && x.id === a.id ? { ...x, fechada: true } : x), e] : log;
}
/** Ctrl+Z no token: tira o último trecho andado. */
export function voltarAndar(log, medir) {
  const e = log.findLast(x => x.cat === "mover"); if (!e) return log; const n = e.trechos.at(-1); if (e.trechos.length < 2) return log.filter(x => x.id !== e.id);
  return log.map(x => x.id === e.id ? refazerAndar(log, { ...e, pts: e.pts.slice(0, -n), trechos: e.trechos.slice(0, -1) }, e.vel, medir) : x);
}
/** Tira uma entrada e o que está dentro dela: { log, tirados }. */
export function tirar(log, id) { const f = (e) => e.id === id || e.dentro === id; return { log: log.filter(e => !f(e)), tirados: log.filter(f) }; }

// ---- quanto gastou ------------------------------------------------------------------------------------------------
export const gastas = (log) => log.reduce((s, e) => s + (e.tipo === "acao" ? e.custo : 0), 0);
const RAPIDAS = new Set(["strike", "stride", "step", "interact", "sustain"]);
/** Bolas do turno. reacoes: [{ nome, so?: [slugs] }]. Devolve { bolas: [{ e?, ouro, n }], excesso, reacoes: [{ nome, e? }] } */
export function montar(log, { acelerado = false, reacoes = [{ nome: "Reação" }] } = {}) {
  let ouro = acelerado ? 1 : 0, base = 3, excesso = 0; const o = [], b = [], x = [];
  for (const e of log) {
    if (e.tipo !== "acao") continue; let c = e.custo; if (c && ouro && (RAPIDAS.has(e.slug) || e.cat === "sistema" && c > base)) { o.push({ e, ouro: true, n: 1 }); ouro--; c--; }
    const n = Math.min(c, base); if (n) { b.push({ e, ouro: false, n }); base -= n; } if (c - n > 0) { x.push({ e, ouro: false, n: c - n, passou: true }); excesso += c - n; }
  }
  const livres = reacoes.map(r => ({ ...r })), rs = log.filter(e => e.tipo === "reacao" && !e.dentro && e.custo); let semLugar = 0;
  for (const e of rs) { const s = livres.find(r => !r.e && r.so?.includes(e.slug)) ?? livres.find(r => !r.e && !r.so); if (s) s.e = e; else semLugar++; }
  return { bolas: [...o, ...Array.from({ length: ouro }, () => ({ ouro: true, n: 1 })), ...b, ...Array.from({ length: base }, () => ({ ouro: false, n: 1 })), ...x], excesso, sobra: base + ouro, reacoes: livres, reacoesDemais: semLugar };
}
/** Próxima penalidade por ataque múltiplo: { ataques, normal, agil } */
export function penalidade(log) { const n = log.reduce((s, e) => s + (e.ataque && e.tipo === "acao" ? e.vezes ?? 1 : 0), 0), k = Math.min(2, n); return { ataques: n, normal: -5 * k || 0, agil: -4 * k || 0 }; }
/** Começo do turno: o que Atordoado e Lento tiram. */
export function comeco({ atordoado = 0, semValor = false, lento = 0, acelerado = false }) {
  const total = 3 + (acelerado ? 1 : 0), a = semValor ? total : Math.min(atordoado, total), l = Math.min(Math.max(0, lento - a), total - a), log = [];
  if (a) log.push({ id: "atordoado", cat: "sistema", slug: "stunned", nome: "Atordoado", tipo: "acao", custo: a }); if (l) log.push({ id: "lento", cat: "sistema", slug: "slowed", nome: "Lento", tipo: "acao", custo: l });
  return { log, atordoadoResta: semValor ? null : atordoado - a };
}
export const REACOES_EXTRAS = { "combat-reflexes": ["Combat Reflexes", ["reactive-strike", "attack-of-opportunity"]], "tactical-reflexes": ["Tactical Reflexes", ["reactive-strike"]], "divine-reflexes": ["Divine Reflexes", ["retributive-strike", "glimpse-of-redemption", "liberating-step", "iron-command", "selfish-shield", "destructive-vengeance"]], "esoteric-reflexes": ["Esoteric Reflexes", ["implements-interruption", "amulets-abeyance", "bells-disruption"]], "quick-shield-block": ["Quick Shield Block", ["shield-block"]], "reaction-time": ["Reaction Time", ["reactive-strike", "reactive-shield", "shield-block", "intercept-attack", "not-so-fast", "clang", "shield-from-arrows"]] };

/**
 * De qual ficha é a mensagem. Módulos como o Speak As assinam o cartão como "Mestre", sem ficha:
 * aí vale o dono do item que gerou o cartão. Salvaguarda e dano recebido não: neles o item é de quem atacou.
 * Devolve { token, ator } (ids) ou null.
 */
export function autorDaMensagem({ speaker, pf2e } = {}) {
  if (speaker?.actor || speaker?.token) return { token: speaker.token ?? null, ator: speaker.actor ?? null };
  if (!pf2e?.origin?.actor || /saving-throw|damage-taken|flat-check/.test(pf2e.context?.type ?? "")) return null;
  const u = pf2e.origin.actor; return { token: u.match(/Token\.(\w+)/)?.[1] ?? null, ator: u.match(/Actor\.(\w+)$/)?.[1] ?? null };
}
