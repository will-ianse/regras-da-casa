// =============================================================================
// Diário com abas — tipos de diário (Sessões, Lojas, Mapas…). Cada tipo tem o
// seu grupo de abas. Lógica pura: o palpite pelo nome, pasta e texto.
// =============================================================================
export const TIPOS = [
  { id: "sessoes", nome: "Sessões", icone: "fa-scroll" },
  { id: "cartas", nome: "Cartas e pistas", icone: "fa-envelope-open-text" },
  { id: "lojas", nome: "Lojas", icone: "fa-store" },
  { id: "locais", nome: "Locais", icone: "fa-location-dot" },
  { id: "mapas", nome: "Mapas", icone: "fa-map-location-dot" },
  { id: "pessoas", nome: "Pessoas", icone: "fa-user" },
  { id: "faccoes", nome: "Facções", icone: "fa-flag" },
  { id: "itens", nome: "Itens importantes", icone: "fa-gem" },
  { id: "missoes", nome: "Missões", icone: "fa-list-check" },
  { id: "historia", nome: "História e lendas", icone: "fa-landmark" },
  { id: "regras", nome: "Regras e ajuda", icone: "fa-scale-balanced" },
  { id: "outros", nome: "Outros", icone: "fa-book" }
];
/** Os de fábrica mais os criados na mesa ([{ id, nome, icone }]). */
export const todosTipos = (extras = []) => [...TIPOS.filter(t => t.id !== "outros"), ...extras.filter(x => x?.id && x.nome && !TIPOS.some(t => t.id === x.id)), TIPOS.at(-1)];

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PALAVRAS = [
  ["cartas", /\b(cartas?|avisos?|recibos?|bilhetes?|recados?|pistas?|handouts?|diario de|pergaminho d|testamento|convites?|letters?|notas? encontrad\w*|mensagem|anotacoes de|cartaz(es)?|folhetos?)\b/],
  ["sessoes", /\b(sess(ao|oes)|session|resumos?|recap|capitulos?|chapters?|atos? [ivx\d]+|episodios?|cenas? \d+\w?|s\d+|partes? \d+|guias?( da| de)? (sess|aventura)\w*|preparacao|roteiros?|encontros?)\b/],
  ["regras", /\b(regras?|rules|tutorial|ajuda|como (usar|jogar)|novidades|changelog|condicoes|manual|macros?|consulta|tabelas?|guia do (jogador|mestre)|regras da casa)\b/],
  ["missoes", /\b(missao|missoes|quests?|contratos?|recompensas?|procura-se|quadro de)\b/],
  ["lojas", /\b(lojas?|ferraria|ferreiro|armeiro|arsenal|boticario|botica|alquimista|boutique|emporio|armazem|mercearia|mercados?|acougue|padaria|cervejaria|livraria|sebo|cartografo|joalheri[ao]|joalheiro|alfaiat\w*|estabulos?|curtume|taverna|estalagem|hospedaria|chaveiro|vidracaria|serraria|carpintaria|shops?|smithy|bakery|brewery|butcher|market|tavern|inn|armory|apothecary|precos)\b/],
  ["mapas", /\b(mapas?|atlas|maps?|geografia)\b/],
  ["faccoes", /\b(faccao|faccoes|guildas?|ordem d\w+|cultos?|irmandade|organizac(ao|oes)|familias? nobres?|casas? nobres?|factions?|sczarni|sociedade)\b/],
  ["itens", /\b(itens|item|artefatos?|reliquias?|tesouros?|loot|sihedron|espada d\w+|amuleto|artifacts?|treasure)\b/],
  ["pessoas", /\b(npcs?|pessoas|personagens|retratos?|antagonistas?|viloes|vilao|aliados|elenco|cast)\b/],
  ["historia", /\b(historia|lore|lendas?|mitos?|mitologia|deuses|divindades|panteao|cronologia|linha do tempo|thassilon\w*|runelords?|background|antecedentes?)\b/],
  ["locais", /\b(locais|local|locations?|catedral|templo|igreja|capela|santuario|prefeitura|guarnicao|quartel|farol|mansao|masmorra|ruinas?|torre|ponte|cemiterio|teatro|academia|orfanato|cidade|vila|aldeia|porto|praca|casa d\w+|fazenda|floresta|caverna|moinho|glassworks|cathedral|garrison|manor|dungeon|keep)\b/]
];
const pelo = (t) => PALAVRAS.find(([, re]) => re.test(t))?.[0] ?? null;
/**
 * Palpite do tipo. pastas: da mais próxima para a mais de fora. dica: o que outras partes do módulo sabem (local de um caderno, guia de missão…).
 * Devolve { tipo, por: "ligação" | "nome" | "pasta" | "número" | "texto" } ou null.
 */
export function palpite({ nome, pastas = [], texto = "", dica = null }) {
  const n = norm(nome); if (dica) return { tipo: dica, por: "ligação" };
  const a = pelo(n); if (a) return { tipo: a, por: "nome" };
  if (/^\s*(area\s*)?[a-z]?\d{1,3}[a-z]?\s*[.:\-–—)]\s*\S/.test(n)) return { tipo: "locais", por: "número" }; // "25. Serraria", "B12 - Cripta"
  for (const p of pastas) { const b = pelo(norm(p)); if (b) return { tipo: b, por: "pasta" }; }
  const t = norm(String(texto).replace(/<[^>]+>/g, " ")).slice(0, 600);
  if (/\b(querid[oa]|prezad[oa]|car[oa] (amig|senhor)|atenciosamente|assinado|com carinho)\b/.test(t)) return { tipo: "cartas", por: "texto" };
  if (/\b(proprietari[oa]|a venda|vende-se|balcao|estoque)\b/.test(t)) return { tipo: "lojas", por: "texto" };
  return null;
}
/** Tipo que vale: o do diário; senão, o da pasta mais próxima que tiver um. */
export const tipoQueVale = (proprio, dasPastas = []) => proprio || dasPastas.find(Boolean) || null;
