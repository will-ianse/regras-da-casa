// =============================================================================
// Bestiário — regras sem Foundry (testáveis): encontros, revelação, busca e filtros
// Uma criatura vira uma lista de "itens" (cada valor ou linha da ficha), cada um com
// uma chave `k` e um `bloco`. Revelar = copiar o item para `entrada.revelado[k]`.
// =============================================================================

export const FORMAS = {
  conhecida: { nome: "Conhecida", icone: "fa-comments", dica: "Ouviram falar ou um NPC contou" },
  lida: { nome: "Lida em livro", icone: "fa-book", dica: "Leram num bestiário: sabem por alto, sem números exatos" },
  avistada: { nome: "Avistada", icone: "fa-eye", dica: "Viram de longe" },
  rastros: { nome: "Rastros", icone: "fa-shoe-prints", dica: "Identificaram rastros ou sinais" },
  combatida: { nome: "Combatida", icone: "fa-khanda", dica: "Lutaram contra ela" },
  derrotada: { nome: "Derrotada", icone: "fa-skull", dica: "Mataram ou acharam morta" },
  extraida: { nome: "Extraída", icone: "fa-gem", dica: "Extraíram a pedra de essência" }
};

/** Tipos de informação que um encontro pode ensinar sozinho (tabela editável). */
export const TIPOS_ENSINO = {
  img: { nome: "Imagem", ok: (i) => i.k === "img" },
  nome: { nome: "Nome verdadeiro", ok: (i) => i.k === "nome" },
  tamanho: { nome: "Tamanho", ok: (i) => i.k === "tamanho" },
  nivel: { nome: "Nível", ok: (i) => i.k === "nivel" },
  tracos: { nome: "Traços", ok: (i) => i.bloco === "traco" },
  desl: { nome: "Deslocamentos", ok: (i) => i.bloco === "desl" },
  sent: { nome: "Sentidos", ok: (i) => i.bloco === "sent" },
  "atq-nome": { nome: "Nomes dos ataques", ok: (i) => i.bloco === "atq" },
  acoes: { nome: "Nomes das ações", ok: (i) => i.bloco === "acao" },
  ca: { nome: "CA", ok: (i) => i.k === "ca" },
  pv: { nome: "PV", ok: (i) => i.k === "pv" },
  pedra: { nome: "Pedra de essência", ok: (i) => i.k === "pedra" }
};

export const ENSINA_PADRAO = {
  conhecida: [],
  lida: ["nome", "img", "tamanho", "tracos"],
  avistada: ["img", "tamanho"],
  rastros: ["tamanho", "desl"],
  combatida: ["img", "tamanho", "atq-nome"],
  derrotada: [],
  extraida: ["pedra"]
};

/** Chaves que a forma de encontro revela sozinha, segundo a tabela. */
export function chavesQueEnsina(forma, ficha, tabela = ENSINA_PADRAO) {
  const tipos = (tabela?.[forma] ?? ENSINA_PADRAO[forma] ?? []).map(t => TIPOS_ENSINO[t]).filter(Boolean);
  return (ficha?.itens ?? []).filter(i => tipos.some(t => t.ok(i))).map(i => i.k);
}

/** Grau de sucesso PF2e: 0 falha crítica … 3 sucesso crítico (com 20 e 1 naturais). */
export function grauDoTeste(total, dado, cd) {
  let g = total >= cd + 10 ? 3 : total >= cd ? 2 : total <= cd - 10 ? 0 : 1;
  if (dado === 20) g = Math.min(3, g + 1);
  if (dado === 1) g = Math.max(0, g - 1);
  return g;
}
export const GRAUS = ["Falha crítica", "Falha", "Sucesso", "Sucesso crítico"];
/** Quantas informações é recomendado revelar pelo grau. */
export const recomendado = (grau) => (grau >= 3 ? 2 : grau === 2 ? 1 : 0);

/** O que o Explorar Vulnerabilidade do Taumaturgo ensina: sucesso, a maior fraqueza; crítico, tudo o que ela resiste, teme e ignora. */
export function oQueExplorarEnsina(itens, grau) {
  if (grau >= 3) return itens.filter(i => ["imu", "fraq", "res"].includes(i.bloco)); if (grau < 2) return [];
  return itens.filter(i => i.bloco === "fraq").sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0)).slice(0, 1);
}

export const BLOCOS = ["nome", "img", "nivel", "cab", "traco", "lado", "imu", "fraq", "res", "desl", "atr", "sent",
  "per", "atq", "atqd", "acao", "pass", "mag", "saber", "pedra", "familia"];

/**
 * Monta o que a página mostra. Mestre: todos os itens da ficha, com `rev`.
 * Jogador: os revelados e, no que falta, as estimativas (`aprox`). Ataques ganham `det` (bônus e dano), se houver.
 */
export function montarVisao(itensFicha, revelado = {}, gm = false, estimado = {}) {
  const est = (i) => ({ txt: i.txt, origem: i.origem ?? "" });
  const porAlto = Object.values(estimado).filter(i => !(i.k in revelado));
  let lista;
  if (gm && itensFicha) {
    // Na ficha vale o revelado (ex.: a pedra com a qualidade da extração); o que só existe no revelado entra também
    const naFicha = new Set(itensFicha.map(i => i.k));
    lista = [...itensFicha.map(i => (i.k in revelado && i.k === "pedra" ? { ...revelado[i.k], rev: true } : { ...i, rev: i.k in revelado, ...(i.k in estimado && !(i.k in revelado) ? { est: est(estimado[i.k]) } : {}) })),
      ...Object.values(revelado).filter(i => !naFicha.has(i.k)).map(i => ({ ...i, rev: true })),
      ...porAlto.filter(i => !naFicha.has(i.k)).map(i => ({ ...i, rev: true, aprox: true, est: est(i) }))];
  } else lista = [...Object.values(revelado).map(i => ({ ...i, rev: true })), ...porAlto.map(i => ({ ...i, rev: true, aprox: true, est: est(i) }))];
  const blocos = Object.fromEntries(BLOCOS.map(b => [b, []]));
  for (const i of lista) (blocos[i.bloco] ??= []).push(i);
  for (const b of Object.values(blocos)) b.sort((x, y) => (x.ordem ?? 0) - (y.ordem ?? 0));
  const det = new Map(blocos.atqd.map(d => [d.id, d]));
  blocos.atq = blocos.atq.map(a => ({ ...a, det: det.get(a.id) ?? null }));
  const por = Object.fromEntries(lista.map(i => [i.k, i]));
  return { blocos, por };
}

export function nomeVisivel(entrada) {
  return entrada?.nomeGrupo?.trim() || entrada?.revelado?.nome?.txt || "Criatura desconhecida";
}

// ---- Busca -----------------------------------------------------------------
export const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const palavras = (q) => semAcento(q).split(/\s+/).filter(Boolean);

/** Texto em que a busca procura (nome do grupo, nome verdadeiro, itens e notas). */
export function textoBusca(entrada, itens = [], extra = "") {
  const partes = [entrada?.nomeGrupo, entrada?.revelado?.nome?.txt, entrada?.notasGrupo, extra,
    ...itens.map(i => i.txt)];
  return semAcento(partes.filter(Boolean).join(" ").replace(/<[^>]+>/g, " "));
}
export const combinaBusca = (texto, q) => palavras(q).every(p => texto.includes(p));

// ---- Filtros por característica ---------------------------------------------
/** f = { res, fraq, imu, traco, nivelMin, nivelMax, magias } aplicados aos itens que valem. */
export function passaFiltros(itens, f = {}) {
  const tem = (bloco, tipo) => itens.some(i => i.bloco === bloco && (i.tipo === tipo || i.slug === tipo));
  if (f.res && !tem("res", f.res)) return false;
  if (f.fraq && !tem("fraq", f.fraq)) return false;
  if (f.imu && !tem("imu", f.imu)) return false;
  if (f.traco && !tem("traco", f.traco)) return false;
  const nv = itens.find(i => i.k === "nivel")?.valor;
  if (Number.isFinite(f.nivelMin) && !(Number.isFinite(nv) && nv >= f.nivelMin)) return false;
  if (Number.isFinite(f.nivelMax) && !(Number.isFinite(nv) && nv <= f.nivelMax)) return false;
  if (f.magias && !itens.some(i => i.bloco === "mag")) return false;
  return true;
}

/** Escolhe `n` chaves ainda escondidas (para "revelar ao acaso"). */
export function escolherAoAcaso(itens, revelado, n, aleatorio = Math.random) {
  const livres = itens.filter(i => !(i.k in revelado) && i.bloco !== "atqd").map(i => i.k);
  const out = [];
  while (out.length < n && livres.length) out.push(livres.splice(Math.floor(aleatorio() * livres.length), 1)[0]);
  return out;
}

/** Escolhe quem rola: ao acaso (com a melhor perícia dele) ou o mais apto entre os PCs. */
export function escolherQuemRola(pcs, slugs, modo, aleatorio = Math.random) {
  const melhorDe = (pc) => slugs.map(s => pc.skills?.[s]).filter(Boolean).sort((x, y) => y.mod - x.mod)[0] ?? null;
  if (modo === "acaso") {
    const com = pcs.filter(pc => melhorDe(pc));
    if (!com.length) return null;
    const pc = com[Math.floor(aleatorio() * com.length)];
    const st = melhorDe(pc);
    return { pc, slug: st.slug, mod: st.mod };
  }
  let escolha = null;
  for (const pc of pcs) {
    const st = melhorDe(pc);
    if (st && (!escolha || st.mod > escolha.mod)) escolha = { pc, slug: st.slug, mod: st.mod };
  }
  return escolha;
}

// ---- O que o Mestre pode contar -------------------------------------------------
/** Assuntos do Recordar Conhecimento, na ordem em que costumam interessar. `util`: entra no sorteio. */
export const TEMAS = [
  { id: "fraco", nome: "Pontos fracos", icone: "fa-heart-crack", ok: (i) => i.bloco === "fraq" },
  { id: "defesa", nome: "Resistências e imunidades", icone: "fa-shield-halved", ok: (i) => ["res", "imu"].includes(i.bloco) },
  { id: "habilidade", nome: "Habilidades e magias", icone: "fa-wand-sparkles", ok: (i) => ["acao", "pass", "mag"].includes(i.bloco) },
  { id: "ataque", nome: "Ataques", icone: "fa-khanda", ok: (i) => ["atq", "atqd"].includes(i.bloco) },
  { id: "numero", nome: "CA, PV e salvamentos", icone: "fa-hashtag", ok: (i) => i.bloco === "lado" },
  { id: "sentido", nome: "Sentidos, deslocamento e perícias", icone: "fa-eye", ok: (i) => ["sent", "desl", "per", "atr"].includes(i.bloco) },
  { id: "quem", nome: "O que ela é", icone: "fa-dragon", ok: (i) => ["nome", "img", "nivel", "cab", "traco", "saber", "familia", "pedra"].includes(i.bloco) }
];
export const temaDe = (i) => TEMAS.find(t => t.ok(i))?.id ?? "quem";
/** Vale sortear? "Nenhuma", atributos, traços e a imagem ficam só para a escolha à mão. */
const sorteavel = (i) => !i.k.endsWith("_nenhuma") && !["atr", "traco", "img", "cab", "atqd", "familia"].includes(i.bloco);
/** Itens ainda escondidos, por assunto: [{ tema, itens }]. */
export function porTema(itens, revelado = {}) {
  const livres = itens.filter(i => !(i.k in revelado));
  return TEMAS.map(t => ({ ...t, itens: livres.filter(i => temaDe(i) === t.id) })).filter(t => t.itens.length);
}
/** Sorteia `n` opções, cada uma de um assunto diferente enquanto der. `fora`: chaves que não devem voltar se houver outras. */
export function sortearOpcoes(itens, revelado = {}, n = 3, { fora = [], aleatorio = Math.random } = {}) {
  const tirar = (l) => l.splice(Math.floor(aleatorio() * l.length), 1)[0], out = [];
  for (const livres of [itens.filter(i => !(i.k in revelado) && sorteavel(i) && !fora.includes(i.k)), itens.filter(i => !(i.k in revelado) && sorteavel(i))]) {
    let montes = [];
    while (out.length < n) {
      if (!montes.length) { montes = TEMAS.map(t => livres.filter(i => temaDe(i) === t.id && !out.includes(i))).filter(l => l.length); if (!montes.length) break; }
      const monte = tirar(montes); out.push(tirar(monte));
    }
  }
  return out.map(i => i.k);
}
