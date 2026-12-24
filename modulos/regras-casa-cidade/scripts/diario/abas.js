// =============================================================================
// Diário com abas — estado puro (abas, histórico, favoritos, recentes).
// Sem Foundry: toda função recebe um estado e devolve um estado novo.
// =============================================================================

export const MAX_RECENTES = 12;

/** @returns {{abas: object[], ativa: string|null, favoritos: object[], recentes: string[]}} */
export function estadoVazio() {
  return { abas: [], ativa: null, favoritos: [], recentes: [], grupos: [], grupo: null };
}

const copia = (e) => ({
  ...e,
  abas: (e.abas ?? []).map(a => ({ ...a, hist: [...(a.hist ?? [])] })),
  favoritos: (e.favoritos ?? []).map(f => ({ ...f })),
  grupos: (e.grupos ?? []).map(g => ({ ...g })),
  grupo: e.grupo ?? null,
  recentes: [...(e.recentes ?? [])]
});
const indice = (e, id) => e.abas.findIndex(a => a.id === id);

/** Estado salvo (de qualquer versão) → estado válido. Abas antigas sem id ganham id = uuid. */
export function normalizarEstado(salvo) {
  const e = estadoVazio();
  if (!salvo || typeof salvo !== "object" || !Array.isArray(salvo.abas)) return e;
  e.abas = salvo.abas.filter(a => a?.uuid).map(a => ({
    id: a.id ?? a.uuid, uuid: a.uuid, pagina: a.pagina ?? null, grupo: a.grupo ?? null,
    hist: Array.isArray(a.hist) && a.hist.length ? [...a.hist] : [a.pagina ?? null],
    pos: Number.isInteger(a.pos) ? a.pos : 0
  }));
  if (Array.isArray(salvo.grupos)) e.grupos = salvo.grupos.filter(g => g?.id).map(g => ({ id: g.id, nome: String(g.nome ?? "Grupo"), ultima: g.ultima ?? null, ...(g.auto ? { auto: true } : {}) }));
  for (const a of e.abas) if (a.grupo && !e.grupos.some(g => g.id === a.grupo)) a.grupo = null;
  e.ativa = e.abas.some(a => a.id === salvo.ativa) ? salvo.ativa : null;
  e.grupo = e.ativa ? e.abas.find(a => a.id === e.ativa).grupo : (e.grupos.some(g => g.id === salvo.grupo) ? salvo.grupo : null);
  if (Array.isArray(salvo.favoritos)) e.favoritos = salvo.favoritos.filter(f => f?.uuid).map(f => ({ ...f }));
  if (Array.isArray(salvo.recentes)) e.recentes = salvo.recentes.filter(u => typeof u === "string");
  return e;
}

/** Id livre para mais uma aba do mesmo diário: uuid, uuid~2, uuid~3… */
function idLivre(e, uuid) {
  if (indice(e, uuid) < 0) return uuid;
  let n = 2;
  while (indice(e, `${uuid}~${n}`) >= 0) n++;
  return `${uuid}~${n}`;
}

export function registrarRecente(e, uuid) {
  const n = copia(e);
  n.recentes = [uuid, ...n.recentes.filter(u => u !== uuid)].slice(0, MAX_RECENTES);
  return n;
}

/**
 * Abre um diário. Sem `nova`: usa a aba ativa se for desse diário, senão a primeira aba dele,
 * senão cria uma. Com `nova` (Ctrl+clique): sempre cria outra aba, mesmo do mesmo diário.
 */
export function abrir(e, uuid, { pagina = null, fundo = false, nova = false, grupo = null } = {}) {
  let n = copia(e);
  const ativa = n.abas[indice(n, n.ativa)];
  const existente = nova ? null : (ativa?.uuid === uuid ? ativa : n.abas.find(a => a.uuid === uuid && a.grupo === n.grupo) ?? n.abas.find(a => a.uuid === uuid));
  let id;
  if (existente) {
    id = existente.id;
    if (pagina) n = navegar(n, id, pagina);
  } else {
    id = idLivre(n, uuid);
    // diário com tipo: a aba nasce no grupo do tipo (criado na hora, some quando esvazia)
    if (grupo && !n.grupos.some(g => g.id === grupo.id)) n.grupos.push({ id: grupo.id, nome: grupo.nome, ultima: null, auto: true });
    const onde = grupo?.id ?? n.grupo, aba = { id, uuid, pagina, hist: [pagina], pos: 0, grupo: onde };
    const iAtiva = indice(n, n.ativa);
    if (iAtiva >= 0 && n.abas[iAtiva].grupo === onde) n.abas.splice(iAtiva + 1, 0, aba);
    else n.abas.push(aba);
  }
  if (!fundo) n = focar(n, id);
  return registrarRecente(n, uuid);
}

export function fechar(e, id) {
  const n = copia(e);
  const i = indice(n, id);
  if (i < 0) return n;
  const irmas = n.abas.filter(a => a.grupo === n.abas[i].grupo), k = irmas.findIndex(a => a.id === id), viz = irmas[k + 1] ?? irmas[k - 1]; // vizinha do mesmo grupo
  const g = n.abas[i].grupo; n.abas.splice(i, 1);
  if (n.ativa === id) n.ativa = viz?.id ?? null;
  return semVazios(n, g);
}

/** Grupo criado sozinho (pelo tipo do diário) some quando fica sem abas. */
function semVazios(n, id) { const g = n.grupos.find(x => x.id === id); if (!g?.auto || n.abas.some(a => a.grupo === id)) return n; n.grupos = n.grupos.filter(x => x !== g); if (n.grupo === id) n.grupo = null; return n; }
/** Leva cada aba para o grupo do tipo dela. tipoDe(uuid) → { id, nome } ou null (fica onde está). */
export function arrumarPorTipo(e, tipoDe) {
  const n = copia(e); for (const a of n.abas) { const t = tipoDe(a.uuid); if (!t || a.grupo === t.id) continue; if (!n.grupos.some(g => g.id === t.id)) n.grupos.push({ id: t.id, nome: t.nome, ultima: null, auto: true }); a.grupo = t.id; }
  for (const g of [...n.grupos]) semVazios(n, g.id); n.grupo = n.ativa ? n.abas.find(a => a.id === n.ativa)?.grupo ?? null : n.grupo; return n;
}

export function focar(e, id) {
  const n = copia(e);
  const a = n.abas[indice(n, id)]; if (!a) return n;
  n.ativa = id; n.grupo = a.grupo ?? null; const g = n.grupos.find(x => x.id === n.grupo); if (g) g.ultima = id;
  return n;
}

export function focarInicio(e) {
  return { ...copia(e), ativa: null };
}

export function mover(e, id, novoIndice) {
  const n = copia(e);
  const i = indice(n, id);
  if (i < 0) return n;
  const [a] = n.abas.splice(i, 1);
  n.abas.splice(Math.max(0, Math.min(novoIndice, n.abas.length)), 0, a);
  return n;
}

// ---- Grupos de abas (abas dentro de abas) ---------------------------------------
export function criarGrupo(e, id, nome) { const n = copia(e); n.grupos.push({ id, nome, ultima: null }); n.grupo = id; n.ativa = null; return n; }
export function renomearGrupo(e, id, nome) { const n = copia(e), g = n.grupos.find(x => x.id === id); if (g) g.nome = nome; return n; }
/** Tira o grupo; as abas dele ficam soltas (ou fecham, com fecharAbas). */
export function removerGrupo(e, id, { fecharAbas = false } = {}) {
  let n = copia(e); if (fecharAbas) for (const a of n.abas.filter(a => a.grupo === id)) n = fechar(n, a.id); else for (const a of n.abas) if (a.grupo === id) a.grupo = null;
  n.grupos = n.grupos.filter(g => g.id !== id); if (n.grupo === id) n.grupo = null; return n;
}
/** Mostra o grupo (null = soltas), na última aba vista dele. */
export function focarGrupo(e, id) {
  const n = copia(e), g = n.grupos.find(x => x.id === id), l = n.abas.filter(a => a.grupo === (id ?? null));
  const alvo = l.find(a => a.id === g?.ultima) ?? l[0]; if (alvo) return focar(n, alvo.id); n.grupo = g ? id : null; n.ativa = null; return n;
}
export function porNoGrupo(e, abaId, id) { const n = copia(e), a = n.abas[indice(n, abaId)]; if (!a) return n; const de = a.grupo; a.grupo = id ?? null; const r = n.ativa === abaId ? focar(n, abaId) : n; return semVazios(r, de); }
export function moverGrupo(e, id, novo) { const n = copia(e), i = n.grupos.findIndex(g => g.id === id); if (i < 0) return n; const [g] = n.grupos.splice(i, 1); n.grupos.splice(Math.max(0, Math.min(novo, n.grupos.length)), 0, g); return n; }

export function navegar(e, id, pagina) {
  const i = indice(e, id);
  if (i < 0 || e.abas[i].pagina === pagina) return e;
  const n = copia(e);
  const a = n.abas[i];
  a.hist = [...a.hist.slice(0, a.pos + 1), pagina];
  a.pos = a.hist.length - 1;
  a.pagina = pagina;
  return n;
}

function andar(e, id, passo) {
  const n = copia(e);
  const a = n.abas[indice(n, id)];
  if (!a) return n;
  const pos = a.pos + passo;
  if (pos < 0 || pos >= a.hist.length) return n;
  a.pos = pos;
  a.pagina = a.hist[pos];
  return n;
}
export const voltar = (e, id) => andar(e, id, -1);
export const avancar = (e, id) => andar(e, id, +1);
export const podeVoltar = (aba) => !!aba && aba.pos > 0;
export const podeAvancar = (aba) => !!aba && aba.pos < (aba.hist?.length ?? 0) - 1;

const mesmoFav = (uuid, pagina) => (f) => f.uuid === uuid && (f.pagina ?? null) === (pagina ?? null);

export function ehFavorito(e, uuid, pagina) {
  return (e.favoritos ?? []).some(mesmoFav(uuid, pagina));
}

export function alternarFavorito(e, uuid, pagina, nome) {
  const n = copia(e);
  if (ehFavorito(n, uuid, pagina)) n.favoritos = n.favoritos.filter(f => !mesmoFav(uuid, pagina)(f));
  else n.favoritos.push({ uuid, pagina: pagina ?? null, nome });
  return n;
}

export function moverFavorito(e, uuid, pagina, novoIndice) {
  const n = copia(e);
  const i = n.favoritos.findIndex(mesmoFav(uuid, pagina));
  if (i < 0) return n;
  const [f] = n.favoritos.splice(i, 1);
  n.favoritos.splice(Math.max(0, Math.min(novoIndice, n.favoritos.length)), 0, f);
  return n;
}

export function removerFavorito(e, uuid, pagina) {
  const n = copia(e);
  n.favoritos = n.favoritos.filter(f => !mesmoFav(uuid, pagina)(f));
  return n;
}

export function limpar(e, existe) {
  let n = copia(e);
  for (const a of e.abas ?? []) if (!existe(a.uuid)) n = fechar(n, a.id);
  n.favoritos = n.favoritos.filter(f => existe(f.uuid));
  n.recentes = n.recentes.filter(u => existe(u));
  if (n.ativa && indice(n, n.ativa) < 0) n.ativa = null;
  return n;
}

/** Abrir este diário deve virar aba? (pode: Mestre, ou jogador que ligou a opção) */
export function deveDesviar({ pode, ligado, mejAtivo, force, rendered, nativo }) {
  return !!(pode && ligado && !mejAtivo && force && !rendered && !nativo);
}

/** O que fazer com um link clicado dentro da janela do Diário. */
export function tipoDeLink({ documentName, tipoAtor, temCartao, dentroDoEditor = false } = {}) {
  if (dentroDoEditor) return "normal";
  if (documentName === "JournalEntry" || documentName === "JournalEntryPage") return "aba";
  if (documentName === "Actor" && tipoAtor === "npc" && temCartao) return "cartao";
  return "normal";
}

/** render(true, {...}) e render({...}) viram o mesmo objeto. */
export function normalizarOpcoes(options, _options = {}) {
  if (typeof options === "boolean") return { ..._options, force: options };
  return { ...(options ?? {}) };
}

/** Itens do menu do botão direito numa página, na ordem em que aparecem. */
export function opcoesPagina({ editavel, travado, temNota }) {
  const o = [];
  if (editavel) o.push("editar", "renomear", "permissoes", "mostrar");
  if (temNota) o.push("marcador");
  o.push("separada", "normal");
  if (editavel && !travado) o.push("duplicar", "excluir");
  return o;
}

/**
 * Fonte maior (opção da janela): cresce aos poucos de 900 px (tamanho normal)
 * até 1700 px de área de leitura, onde chega ao teto (0.5 = 50% maior).
 */
export function escalaFonte(largura, ligado, teto = 0.5) {
  if (!ligado || largura <= 900) return 1;
  const fracao = Math.min(1, (largura - 900) / 800);
  return Math.round((1 + fracao * teto) * 100) / 100;
}

/** Ao soltar uma página sobre outra: na metade de cima vai antes dela. */
export function soltarAntes(y, { top, height }) {
  return y < top + height / 2;
}

/**
 * Posição guardada de uma janela, sem deixar abrir encolhida ou fora da tela.
 * Largura ou altura menor que o mínimo (guardada minimizada, por exemplo) volta ao tamanho padrão.
 */
export function posicaoBoa(p, tela, { min = { width: 640, height: 420 }, padrao = { width: 980, height: 720 } } = {}) {
  const o = {}, n = (v) => typeof v === "number" && Number.isFinite(v);
  for (const [k, t] of [["width", tela.width], ["height", tela.height]]) { const max = Math.max(min[k], t - 60), v = n(p?.[k]) && p[k] >= min[k] ? p[k] : padrao[k]; o[k] = Math.min(v, max); }
  if (n(p?.left)) o.left = Math.max(0, Math.min(p.left, tela.width - o.width)); if (n(p?.top)) o.top = Math.max(0, Math.min(p.top, tela.height - o.height)); return o;
}
