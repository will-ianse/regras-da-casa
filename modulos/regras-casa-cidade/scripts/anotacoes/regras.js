// =============================================================================
// Anotações do grupo — regras puras (sem Foundry)
// Cada jogador guarda as anotações dele na flag do próprio usuário (só ele escreve),
// e o bloco junta as de todos. vis: "todos" (todos leem) | "eu" (só o autor e o Mestre).
// =============================================================================

import { combinaPalavras } from "../../../rotr-sistemas-casa/scripts/diario/marcar.js";

export const VIS = { todos: "Todos veem", eu: "Só eu (e o Mestre)" };

export function lerNotas(json) {
  try {
    const o = typeof json === "string" ? JSON.parse(json) : json;
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch { return {}; }
}

export function notaNova(id, texto, vis = "todos", { titulo = "", personagem = "", onde = null, agora = Date.now() } = {}) {
  const o = lerOnde(onde);
  return { id, titulo: String(titulo ?? "").trim(), texto: String(texto ?? "").trim(), vis: VIS[vis] ? vis : "todos",
    personagem, criado: agora, editado: 0, ...(o ? { onde: o } : {}) };
}

/** Onde a anotação está presa: { k: "lugar", cena, id, nome } (pino do mapa) ou { k: "data", iso }. Outra coisa = nenhuma. */
export function lerOnde(o) {
  if (o?.k === "lugar" && o.cena && o.id) return { k: "lugar", cena: String(o.cena), id: String(o.id), nome: String(o.nome ?? "").slice(0, 120) };
  if (o?.k === "data" && /^-?\d{4,}-\d\d-\d\d$/.test(o.iso ?? "")) return { k: "data", iso: o.iso };
  return null;
}
export const chaveOnde = (o) => !o ? "" : o.k === "lugar" ? `l:${o.cena}.${o.id}` : `d:${o.iso}`;
/** Gerais de um lado; as presas a lugares e datas agrupadas. nomeDe(onde) dá o título do grupo. */
export function separar(lista, nomeDe = (o) => o.nome ?? o.iso) {
  const gerais = [], g = new Map();
  for (const n of lista) { const k = chaveOnde(n.onde); if (!k) { gerais.push(n); continue; } if (!g.has(k)) g.set(k, { chave: k, onde: n.onde, nome: nomeDe(n.onde), notas: [] }); g.get(k).notas.push(n); }
  const l = [...g.values()]; for (const x of l) x.notas.sort((a, b) => (b.criado ?? 0) - (a.criado ?? 0));
  return { gerais, lugares: l.filter(x => x.onde.k === "lugar").sort((a, b) => a.nome.localeCompare(b.nome, "pt")), datas: l.filter(x => x.onde.k === "data").sort((a, b) => b.onde.iso.localeCompare(a.onde.iso)) };
}

/** Junta as anotações de todos os usuários que este usuário pode ver. */
export function visiveis(usuarios, eu, gm) {
  const out = [];
  for (const u of usuarios ?? []) {
    for (const n of Object.values(u.notas ?? {})) {
      if (!n?.id) continue;
      if (n.vis === "eu" && u.id !== eu && !gm) continue;
      out.push({ ...n, autor: u.id });
    }
  }
  return out;
}

export function filtrar(lista, { autor = "", minhas = false, eu = "", privadas = false, busca = "", onde = "", extra = () => "" } = {}) {
  return lista.filter(n => {
    if (autor && n.autor !== autor) return false;
    if (minhas && n.autor !== eu) return false;
    if (privadas && n.vis !== "eu") return false;
    if (onde && chaveOnde(n.onde) !== onde) return false;
    if (busca && !combinaPalavras(`${n.titulo ?? ""} ${n.texto ?? ""} ${n.personagem ?? ""} ${n.onde ? extra(n.onde) : ""}`, busca)) return false;
    return true;
  });
}

const dois = (n) => String(n).padStart(2, "0");
export function chaveDia(t) { const d = new Date(t); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; }

/** [{dia: "2026-12-12", notas: [...]}], dias e notas na ordem pedida ("novas" ou "antigas"). */
export function agruparPorDia(lista, ordem = "novas") {
  const s = ordem === "antigas" ? 1 : -1;
  const ord = [...lista].sort((a, b) => s * ((a.criado ?? 0) - (b.criado ?? 0)));
  const grupos = [];
  for (const n of ord) {
    const k = chaveDia(n.criado ?? 0);
    if (grupos.at(-1)?.dia !== k) grupos.push({ dia: k, notas: [] });
    grupos.at(-1).notas.push(n);
  }
  return grupos;
}

export function autores(lista) {
  const m = new Map();
  for (const n of lista) m.set(n.autor, (m.get(n.autor) ?? 0) + 1);
  return [...m].map(([id, n]) => ({ id, n }));
}
