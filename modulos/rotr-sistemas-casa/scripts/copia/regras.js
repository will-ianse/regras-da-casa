// Cópia de segurança — contas puras.
export const FORMATO = "regras-da-casa-copia", VERSAO = 1, DIA = 86400000;
/** Nunca entram: segredos, marcas de versão e o que depende de um compêndio que não vai junto. */
const FORA = /((key|token|secret|senha|password)s?|Versao)$/i, EXATO = new Set(["configsMestres", "traducaoProntos", "modulosVistos", "copiaQuando", "copiaAvisado", "copiaLembrar", "copiaUma"]);
export const entra = (s) => s?.scope === "world" && !FORA.test(s.key) && !EXATO.has(s.key);
export const LEMBRAR = { nunca: ["Não lembrar", 0], semana: ["Toda semana", 7], quinzena: ["A cada 15 dias", 15], mes: ["Todo mês", 30] };
/** Hora de lembrar? quando: última cópia (ou o começo da conta); avisado: último lembrete. De novo só 3 dias depois. */
export const hora = (freq, quando, avisado, agora) => { const d = LEMBRAR[freq]?.[1] ?? 0; return d > 0 && quando > 0 && agora - quando >= d * DIA && agora - (avisado || 0) >= 3 * DIA; };
export function conferir(j) {
  if (!j || typeof j !== "object" || j.formato !== FORMATO) return "Este arquivo não é uma cópia de segurança das Regras da Casa."; if (!(j.versao <= VERSAO)) return "Esta cópia foi feita por uma versão mais nova dos módulos. Atualize antes de trazer.";
  for (const k of ["usuarios", "cenas", "atores", "diarios", "itens"]) if (!Array.isArray(j[k])) return "O arquivo está incompleto."; return j.ajustes && typeof j.ajustes === "object" ? "" : "O arquivo está incompleto.";
}
/** Anotações: junta as duas; na mesma, fica a mexida por último. Nada é apagado. */
export function juntarNotas(agora, copia) { const r = { ...agora }, t = (n) => Math.max(n?.editado || 0, n?.criado || 0); let novas = 0; for (const [id, n] of Object.entries(copia ?? {})) if (n?.id && (!r[id] || t(n) > t(r[id]))) { r[id] = n; novas++; } return { notas: r, novas }; }
/** Quem é quem: pelo id; senão, pelo nome, se só um tiver esse nome. */
export function achar(lista, x) { const p = lista.find(y => y.id === x.id); if (p) return p; const n = lista.filter(y => y.name === x.nome); return n.length === 1 ? n[0] : null; }
/** Só as chaves dos nossos módulos. null se não houver nada. */
export function nossas(flags, ids) { const r = {}; for (const id of ids) if (flags?.[id] && Object.keys(flags[id]).length) r[id] = flags[id]; return Object.keys(r).length ? r : null; }
export function contar(j) { const l = (u) => { try { return Object.keys(JSON.parse(u.flags["rotr-sistemas-casa"]?.anotacoes ?? "{}")).length; } catch { return 0; } }; return { notas: j.usuarios.reduce((a, u) => a + l(u), 0), mapas: j.cenas.length, diarios: j.diarios.length, itens: j.itens.length, atores: j.atores.length, ajustes: Object.keys(j.ajustes).length }; }
