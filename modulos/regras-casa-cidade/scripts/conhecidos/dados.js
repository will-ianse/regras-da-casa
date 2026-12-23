// =============================================================================
// Conhecidos — dados
// Tudo o que os jogadores podem ver de um NPC fica num registro do mundo
// (configuração "conhecidos"), escrito só pelo Mestre. Os jogadores nunca
// recebem permissão sobre o ator.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

export const SOCKET = `module.${MODULO}`;

export const NIVEIS = ["De vista", "Pelo nome", "Conhecido", "De confiança"];
export const NIVEIS_DICA = [
  "Só o retrato (ou uma silhueta) e uma descrição vaga.",
  "Retrato, nome e título.",
  "Também aparência, personalidade, voz e os fatos marcados.",
  "Também história, família e os fatos mais pessoais."
];
// Atitudes do PF2e
export const ATITUDES = {
  desconhecida: "Desconhecida",
  prestativa: "Prestativa",
  amistosa: "Amistosa",
  indiferente: "Indiferente",
  inamistosa: "Inamistosa",
  hostil: "Hostil"
};

export function registrarDadosConhecidos(aoMudar) {
  game.settings.register(MODULO, "conhecidos", {
    scope: "world", config: false, type: Object, default: { npcs: {} },
    onChange: () => aoMudar?.()
  });
}

// ---- Leitura -----------------------------------------------------------------
export function todosNPCs() { return game.settings.get(MODULO, "conhecidos")?.npcs ?? {}; }
export function lerNPC(id) { return todosNPCs()[id] ?? null; }
export function jogadores() { return game.users.filter(u => !u.isGM); }

/** Nível revelado pelo Mestre (sem contar fatos): -1 = não conhece. */
export function nivelBase(n, userId) {
  if (!n) return -1;
  let nv = -1;
  if (n.revelado?.todos) nv = n.revelado.nivelTodos ?? 1;
  const u = n.revelado?.usuarios?.[userId];
  if (u != null) nv = Math.max(nv, u);
  return nv;
}

/** O usuário sabe este fato? */
export function sabeFato(f, userId) { return !!f && (f.todos || (f.usuarios ?? []).includes(userId)); }

/** Fatos que o usuário conhece. */
export function fatosDe(n, userId) { return (n?.fatos ?? []).filter(f => sabeFato(f, userId)); }

/**
 * Nível de conhecimento de um usuário: -1 = não conhece.
 * Sobe sozinho com os fatos: qualquer fato → "Conhecido". "De confiança" só o Mestre dá
 * (fatos secretos não sobem o nível).
 * (só se o NPC tiver a camada de história escrita).
 */
export function nivelDe(n, userId) {
  let nv = nivelBase(n, userId);
  if (nv < 0) return -1;
  const fs = fatosDe(n, userId);
  if (fs.length) nv = Math.max(nv, 2);
  return nv;
}

/** Áreas já usadas (para sugestões). */
export function areasUsadas() {
  return [...new Set(Object.values(todosNPCs()).map(n => n.area).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export const CATEGORIAS_SUGERIDAS = ["Principais", "Recorrentes", "Lojistas", "Família", "Autoridades", "Ocasionais"];
export const CATEGORIA_GRUPO = "O Grupo";
/** Ordem das categorias definida pelo Mestre (lista de nomes). */
export function ordemCategorias() {
  const o = game.settings.get(MODULO, "conhecidos")?.categorias;
  return Array.isArray(o) && o.length ? o : CATEGORIAS_SUGERIDAS;
}
/** Categorias na ordem do Mestre + as usadas que ainda não estão na lista. */
export function categoriasUsadas() {
  const usadas = Object.values(todosNPCs()).flatMap(n => [n.categoria, ...(n.categorias2 ?? [])]).filter(c => c && c !== CATEGORIA_GRUPO);
  return [...new Set([...ordemCategorias(), ...usadas])];
}
/** Posição de uma categoria para ordenar os grupos (O Grupo primeiro, Outros por último). */
export function posCategoria(nome) {
  if (nome === CATEGORIA_GRUPO) return -1;
  if (!nome || nome === "Outros") return 1e6;
  const i = categoriasUsadas().indexOf(nome);
  return i < 0 ? 1e5 : i;
}
/** Grava a lista de categorias (ordem) e, opcionalmente, renomeia/remove nos cartões. */
export async function salvarCategorias(lista, { renomear = {}, remover = [] } = {}) {
  if (!game.user.isGM) return;
  const atual = foundry.utils.deepClone(game.settings.get(MODULO, "conhecidos") ?? {});
  atual.npcs ??= {};
  atual.categorias = lista.filter(Boolean);
  const troca = (c) => remover.includes(c) ? "" : (renomear[c] ?? c);
  for (const n of Object.values(atual.npcs)) {
    if (n.categoria) n.categoria = troca(n.categoria);
    if (n.categorias2?.length) n.categorias2 = [...new Set(n.categorias2.map(troca).filter(c => c && c !== n.categoria))];
  }
  await game.settings.set(MODULO, "conhecidos", atual);
}

// ---- Nomes parecidos (para não duplicar fichas) ---------------------------------
const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "e", "the", "of", "a", "o"]);
export function palavras(s) {
  return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/["“”'’()]/g, " ").split(/[^a-z0-9]+/).filter(w => w && !PALAVRAS_VAZIAS.has(w));
}
/** 2 = mesmo nome; 1 = um nome contém o outro (ex.: "Padre Abstalar Zantus" × "Abstalar Zantus"); 0 = diferente. */
export function mesmoNome(a, b) {
  const A = palavras(a), B = palavras(b);
  if (!A.length || !B.length) return 0;
  if (A.join(" ") === B.join(" ")) return 2;
  const [menor, maior] = A.length <= B.length ? [A, B] : [B, A];
  const temForte = menor.some(w => w.length >= 4);
  return temForte && menor.every(w => maior.includes(w)) ? 1 : 0;
}
/** Ator NPC pelo nome: exato primeiro; senão, o único com nome parecido. */
export function acharAtorPorNome(nome, { tipos = ["npc"] } = {}) {
  const atores = game.actors.filter(a => tipos.includes(a.type));
  const exato = atores.find(a => mesmoNome(a.name, nome) === 2);
  if (exato) return exato;
  const parecidos = atores.filter(a => mesmoNome(a.name, nome) === 1);
  return parecidos.length === 1 ? parecidos[0] : null;
}

// ---- Origem: token, ator sintético ou ator --------------------------------------
/** Devolve { id, actor } usando sempre o ator-base (o mesmo NPC em tokens diferentes). */
export function origemNPC(origem) {
  const doc = origem?.document ?? origem;
  const actor = doc?.documentName === "Token" ? doc.actor : doc;
  if (!actor) return null;
  const id = actor.isToken ? (actor.token?.actorId ?? actor.id) : actor.id;
  return { id, actor: game.actors.get(id) ?? actor };
}

// ---- Importar da ficha do PF2e --------------------------------------------------
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function textoPlano(html) {
  if (!html) return "";
  const d = document.createElement("div");
  d.innerHTML = html;
  return d.textContent.replace(/\s+/g, " ").trim();
}

/** Lê "<strong>Rótulo:</strong> texto" por parágrafo. */
function secoes(html) {
  if (!html) return {};
  const div = document.createElement("div");
  div.innerHTML = html;
  const out = {}, livre = [];
  const blocos = [...div.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6")].filter(b => !b.querySelector("p, li"));
  for (const b of blocos) {
    const txt = b.textContent.replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const forte = b.querySelector("strong, b");
    const rotTxt = forte?.textContent.trim();
    if (rotTxt && txt.startsWith(rotTxt)) {
      const rot = norm(rotTxt.replace(/:\s*$/, ""));
      const resto = txt.slice(rotTxt.length).replace(/^\s*:?\s*/, "").trim();
      const chave = rot.startsWith("aparenc") ? "aparencia"
        : rot.startsWith("personal") ? "personalidade"
        : (rot.startsWith("histor") || rot.startsWith("passado") || rot.startsWith("origem")) ? "historia"
        : (rot.startsWith("famil") || rot.startsWith("laco")) ? "familia"
        : null;
      if (chave) { out[chave] = out[chave] ? `${out[chave]}\n\n${resto}` : resto; continue; }
      continue; // outro rótulo (ex.: Táticas): fica de fora
    }
    livre.push(txt);
  }
  if (livre.length) out._livre = livre.join("\n\n");
  return out;
}

export function retratoDoAtor(actor) {
  const img = actor?.img;
  const padrao = !img || /mystery-man|default-icons|icons\/svg\//.test(img);
  return padrao ? (actor?.prototypeToken?.texture?.src || img || "icons/svg/mystery-man.svg") : img;
}

/** Monta os campos do cartão a partir das notas da ficha do NPC. */
export function importarDaFicha(actor) {
  const d = actor?.system?.details ?? {};
  const pub = secoes(d.publicNotes), priv = secoes(d.privateNotes);
  const historia = [priv.historia, priv.familia].filter(Boolean).join("\n\n");
  return {
    nome: actor?.name ?? "",
    img: retratoDoAtor(actor),
    titulo: textoPlano(d.blurb),
    aparencia: pub.aparencia ?? pub._livre ?? "",
    personalidade: pub.personalidade ?? "",
    historia
  };
}

export function npcNovo(id, actor) {
  return {
    id,
    ...importarDaFicha(actor),
    deLonge: "",
    silhueta: false,
    categoria: "",
    categorias2: [],
    imagensExtras: [],
    imagensOcultas: [],
    morto: false,
    fatos: [],
    relacoes: [],
    loja: { paginaUuid: "", paginaNome: "", atorUuid: "", atorNome: "", liberar: true },
    notasPrivadas: {},
    notasPublicas: {},
    area: "",
    atitude: "indiferente",
    revelado: { todos: false, nivelTodos: -1, usuarios: {} },
    criado: Date.now()
  };
}

// ---- Imagens (galeria) e "morto" ---------------------------------------------
/** Todas as imagens do cartão na ordem: a 1ª é a principal (n.img). */
export function galeria(n) { return [n?.img, ...(n?.imagensExtras ?? [])].filter(Boolean); }

/** Imagens escondidas: lista de { src, usuarios: [ids que podem ver] }. */
export function ocultaDe(n, src) { return (n?.imagensOcultas ?? []).find(o => o.src === src) ?? null; }

/** O usuário vê esta imagem? A principal todos veem; as outras, se não estiverem escondidas dele. */
export function veImagem(n, src, userId, visaoMestre = false) {
  if (visaoMestre || src === n?.img) return true;
  const o = ocultaDe(n, src);
  return !o || (o.usuarios ?? []).includes(userId);
}

const RE_MORTO = /\s*[([]\s*mort[oa]\s*[)\]]\s*/gi;
/** Tira "(morto)" / "(morta)" do nome. Devolve { nome, tinha }. */
export function tirarMortoDoNome(nome) {
  const s = String(nome ?? "");
  const limpo = s.replace(RE_MORTO, " ").replace(/\s{2,}/g, " ").trim();
  return { nome: limpo, tinha: limpo !== s.trim() };
}

/** Mestre, uma vez: quem tem "(morto)" no nome do cartão vira marcado como morto. */
export async function migrarMortos() {
  if (!game.user.isGM || !game.users.activeGM?.isSelf) return;
  const mudar = {};
  for (const n of Object.values(todosNPCs())) {
    const a = tirarMortoDoNome(n.nome), b = tirarMortoDoNome(n.apelido);
    if (!a.tinha && !b.tinha) continue;
    mudar[n.id] = { ...n, nome: a.nome, ...(n.apelido ? { apelido: b.nome } : {}), morto: true };
  }
  const nomes = Object.values(mudar).map(n => n.nome);
  if (!nomes.length) return;
  await salvarNPCs(mudar);
  ui.notifications.info(`Pessoas que conhecemos: ${nomes.length} cartão(ões) marcados como mortos (tirei o "(morto)" do nome): ${nomes.join(", ")}.`);
}

// ---- Escrita (só o Mestre) ----------------------------------------------------
/** Grava vários NPCs de uma vez (objetos completos). `null` remove. */
export async function salvarNPCs(mapa) {
  if (!game.user.isGM) throw new Error("Só o Mestre altera os conhecidos.");
  const atual = foundry.utils.deepClone(game.settings.get(MODULO, "conhecidos") ?? {});
  atual.npcs ??= {};
  for (const [id, n] of Object.entries(mapa)) {
    if (n === null) delete atual.npcs[id];
    else atual.npcs[id] = { ...n, id, atualizado: Date.now() };
  }
  await game.settings.set(MODULO, "conhecidos", atual);
}
export const salvarNPC = (n) => salvarNPCs({ [n.id]: n });

export function novoIdFato() { return foundry.utils.randomID(10); }
