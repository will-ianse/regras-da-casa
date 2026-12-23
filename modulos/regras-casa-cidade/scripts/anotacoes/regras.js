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

export function notaNova(id, texto, vis = "todos", { titulo = "", personagem = "", agora = Date.now() } = {}) {
  return { id, titulo: String(titulo ?? "").trim(), texto: String(texto ?? "").trim(), vis: VIS[vis] ? vis : "todos",
    personagem, criado: agora, editado: 0 };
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

export function filtrar(lista, { autor = "", minhas = false, eu = "", privadas = false, busca = "" } = {}) {
  return lista.filter(n => {
    if (autor && n.autor !== autor) return false;
    if (minhas && n.autor !== eu) return false;
    if (privadas && n.vis !== "eu") return false;
    if (busca && !combinaPalavras(`${n.titulo ?? ""} ${n.texto ?? ""} ${n.personagem ?? ""}`, busca)) return false;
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
