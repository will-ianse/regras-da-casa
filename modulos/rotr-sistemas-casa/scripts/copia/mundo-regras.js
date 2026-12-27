// Cópia completa do mundo (fichas, diários, cenas…) — contas puras.
export const FORMATO_MUNDO = "regras-da-casa-mundo", VERSAO_MUNDO = 1;
/** O que entra, na ordem em que volta: as pastas primeiro, para cada coisa cair no lugar. */
export const TIPOS = { Folder: "Pastas", Actor: "Fichas", Item: "Itens", JournalEntry: "Diários", Scene: "Cenas", RollTable: "Tabelas", Macro: "Macros", Cards: "Cartas", Playlist: "Músicas" };
/** Texto igual para o mesmo conteúdo, sem as marcas que mudam sozinhas e em ordem fixa de campos. */
export function retrato(o) {
  // o que está dentro (itens da ficha, páginas) conta em qualquer ordem e sem o dono, que o Foundry anota sozinho ao recriar
  const l = (v) => Array.isArray(v) ? (v[0]?._id ? [...v].sort((a, b) => a._id < b._id ? -1 : 1).map(({ ownership, ...x }) => x) : v).map(l) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).filter(k => k !== "_stats" && v[k] !== undefined).sort().map(k => [k, l(v[k])])) : v; return JSON.stringify(l(o));
}
/** Compara a cópia com o que existe: [{ tipo, id, nome, estado: "apagado" | "mudou", pack }]. O que está igual fica de fora. */
export function comparar(j, achar) {
  const o = [], ver = (tipo, l, pack = null) => { for (const d of l ?? []) { const a = achar(tipo, d._id, pack); if (!a) o.push({ tipo, id: d._id, nome: d.name ?? "", estado: "apagado", pack }); else if (retrato(a) !== retrato(d)) o.push({ tipo, id: d._id, nome: d.name ?? "", estado: "mudou", pack }); } };
  for (const t of Object.keys(TIPOS)) ver(t, j.docs?.[t]); for (const p of j.compendios ?? []) { ver("Folder", p.pastas, p.id); ver(p.tipo, p.docs, p.id); } return o;
}
/** Pastas de dentro para fora: a mãe antes da filha. */
export function pastasEmOrdem(l) { const ids = new Map(l.map(x => [x._id, x])), fundo = (x, n = 0) => n < 12 && ids.has(x.folder) ? fundo(ids.get(x.folder), n + 1) : n; return [...l].sort((a, b) => fundo(a) - fundo(b)); }
export function conferirMundo(j) { if (j?.formato !== FORMATO_MUNDO) return "Este arquivo não é uma cópia completa."; if (!(j.versao <= VERSAO_MUNDO)) return "Esta cópia foi feita por uma versão mais nova dos módulos. Atualize antes de trazer."; return j.docs && typeof j.docs === "object" ? "" : "O arquivo está incompleto."; }
/** O que muda dentro de um documento (itens da ficha, páginas do diário, tokens da cena). */
export function partesDentro(agora, copia) { const a = new Set(agora.map(x => x._id)), c = new Set(copia.map(x => x._id)), porId = new Map(agora.map(x => [x._id, x])); return { criar: copia.filter(x => !a.has(x._id)), tirar: agora.filter(x => !c.has(x._id)).map(x => x._id), mudar: copia.filter(x => a.has(x._id) && retrato(porId.get(x._id)) !== retrato(x)) }; }
export const tamanho = (n) => n > 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
