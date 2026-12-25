// Caderno dos personagens — contas puras (sem Foundry).
export const TIPOS = {
  carta: { nome: "Cartas", um: "Carta", icone: "fa-envelope-open-text" }, bilhete: { nome: "Bilhetes", um: "Bilhete", icone: "fa-note-sticky" }, simbolo: { nome: "Símbolos", um: "Símbolo", icone: "fa-shapes" },
  mapa: { nome: "Mapas", um: "Mapa", icone: "fa-map" }, objeto: { nome: "Objetos", um: "Objeto", icone: "fa-ring" }, relato: { nome: "Relatos", um: "Relato", icone: "fa-book-open" }
};
const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Palpite do tipo pelo nome do diário (o Mestre troca se errar). */
export function palpite(nome) { const n = limpo(nome); return /\b(carta|cartas|letter|missiva|convite)\b/.test(n) ? "carta" : /\b(bilhete|recado|note|aviso|lista)\b/.test(n) ? "bilhete" : /\b(simbolo|sigilo|runa|brasao|estrela|marca|symbol|sigil|rune)\b/.test(n) ? "simbolo" : /\b(mapa|map|planta)\b/.test(n) ? "mapa" : /\b(item|objeto|anel|amuleto|medalhao|chave|ring|amulet)\b/.test(n) ? "objeto" : "relato"; }
/** Quem vê: { todos, usuarios } ↔ permissões da página (0 = escondida, 2 = lê). */
export const donosDe = (ver, anterior = {}) => ({ ...Object.fromEntries(Object.entries(anterior).filter(([, v]) => v === 3)), default: ver.todos ? 2 : 0, ...Object.fromEntries((ver.usuarios ?? []).map(u => [u, 2])) });
export const quemVe = (own = {}) => ({ todos: (own.default ?? 0) >= 2, usuarios: Object.entries(own).filter(([u, v]) => u !== "default" && v === 2).map(([u]) => u) });
/** Todas as palavras da busca aparecem? */
export const combina = (termo, ...textos) => { const t = limpo(textos.join(" ")); return limpo(termo).split(/\s+/).filter(Boolean).every(p => t.includes(p)); };
/** Mais novos primeiro. */
export const ordenar = (l) => [...l].sort((a, b) => (b.em ?? 0) - (a.em ?? 0) || a.titulo.localeCompare(b.titulo));
/** Quem ganhou acesso agora, para o aviso. todos = todos os ids de jogadores. */
export const novosLeitores = (antes, depois, todos) => { const v = (q) => new Set(q.todos ? todos : q.usuarios); const a = v(antes); return [...v(depois)].filter(u => !a.has(u)); };
