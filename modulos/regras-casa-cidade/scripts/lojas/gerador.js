// =============================================================================
// Lojas — gerador de estoque: sorteia itens do compêndio por categoria, nível e
// raridade e cria (ou completa) uma seção da loja. O Mestre revisa e salva.
// =============================================================================

export const CATEGORIAS = {
  armas: { nome: "Armas", icone: "fa-khanda" },
  municao: { nome: "Munição", icone: "fa-bullseye" },
  armaduras: { nome: "Armaduras", icone: "fa-shirt" },
  escudos: { nome: "Escudos", icone: "fa-shield-halved" },
  pocoes: { nome: "Poções e elixires", icone: "fa-flask" },
  bombas: { nome: "Bombas", icone: "fa-bomb" },
  venenos: { nome: "Venenos", icone: "fa-skull-crossbones" },
  talismas: { nome: "Talismãs", icone: "fa-gem" },
  consumiveis: { nome: "Outros consumíveis", icone: "fa-prescription-bottle" },
  aventura: { nome: "Equipamento de aventura", icone: "fa-toolbox" },
  magicos: { nome: "Itens mágicos (maravilhas)", icone: "fa-wand-sparkles" }
};

const lista = (v) => Array.isArray(v) ? v : [];

/** Categoria de uma entrada do índice do compêndio (ou null = não entra). */
export function categoriaDe(e) {
  const tipo = e?.type, s = e?.system ?? {};
  const traits = lista(s.traits?.value), cat = s.category, grupo = s.group;
  const magico = traits.includes("magical") || traits.includes("invested");
  if (tipo === "weapon") return traits.includes("bomb") || grupo === "bomb" ? "bombas" : "armas";
  if (tipo === "ammo") return "municao";
  if (tipo === "armor") return "armaduras";
  if (tipo === "shield") return "escudos";
  if (tipo === "consumable") {
    if (["scroll", "wand"].includes(cat)) return null;           // dependem de magia: use soltar a magia na seção
    if (["potion", "elixir"].includes(cat)) return "pocoes";
    if (cat === "bomb" || traits.includes("bomb")) return "bombas";
    if (cat === "poison" || traits.includes("poison")) return "venenos";
    if (cat === "talisman" || traits.includes("talisman")) return "talismas";
    if (cat === "ammo" || cat === "ammunition") return "municao";
    return "consumiveis";
  }
  if (["equipment", "backpack"].includes(tipo)) return magico ? "magicos" : "aventura";
  return null;
}

const precoPC = (p) => {
  if (!p) return 0;
  if (typeof p === "number") return p;
  return (Number(p.pp) || 0) * 1000 + (Number(p.gp) || 0) * 100 + (Number(p.sp) || 0) * 10 + (Number(p.cp) || 0);
};

/** Filtra o índice: categorias, faixa de nível, raridades; só itens com preço. */
export function filtrar(indice, { categorias = [], nivelMin = 0, nivelMax = 20, raridades = ["common"] } = {}) {
  const cats = new Set(categorias), rars = new Set(raridades);
  return indice.filter(e => {
    const c = categoriaDe(e);
    if (!c || !cats.has(c)) return false;
    const nv = Number(e.system?.level?.value ?? 0);
    if (nv < nivelMin || nv > nivelMax) return false;
    if (!rars.has(e.system?.traits?.rarity ?? "common")) return false;
    return precoPC(e.system?.price?.value) > 0;
  });
}

/** Sorteia n itens sem repetir (embaralha uma cópia). rng: função 0–1. */
export function sortear(itens, n, rng = Math.random) {
  const a = [...itens];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(0, n));
}

/** Sorteio equilibrado: divide n entre as categorias marcadas que têm itens, e completa com o resto. */
export function sortearPorCategoria(itens, n, categorias, rng = Math.random) {
  const porCat = new Map(categorias.map(c => [c, []]));
  for (const e of itens) porCat.get(categoriaDe(e))?.push(e);
  const comItens = [...porCat.entries()].filter(([, v]) => v.length);
  if (!comItens.length) return [];
  const cota = Math.floor(n / comItens.length);
  const escolhidos = [];
  for (const [, v] of comItens) escolhidos.push(...sortear(v, cota, rng));
  const ja = new Set(escolhidos);
  escolhidos.push(...sortear(itens.filter(e => !ja.has(e)), n - escolhidos.length, rng));
  return escolhidos;
}

/** Estoque aleatório entre min e max (inteiros); vazio/null = sem limite. */
export function estoqueEntre(min, max, rng = Math.random) {
  if (min == null || min === "" || max == null || max === "") return null;
  const a = Math.max(0, Math.round(Number(min))), b = Math.max(a, Math.round(Number(max)));
  return a + Math.floor(rng() * (b - a + 1));
}

/** Ordena para a seção: categoria, depois nível, depois nome. */
export function ordenar(itens) {
  const ordem = Object.keys(CATEGORIAS);
  return [...itens].sort((x, y) => ordem.indexOf(categoriaDe(x)) - ordem.indexOf(categoriaDe(y))
    || (x.system?.level?.value ?? 0) - (y.system?.level?.value ?? 0) || String(x.name).localeCompare(String(y.name)));
}
