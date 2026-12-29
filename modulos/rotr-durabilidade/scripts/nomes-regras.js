// Nome do item com as runas — contas puras.
export const semAcento = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9+]+/g, " ").trim();
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tirar = (nome, termos) => { let x = ` ${nome} `; for (const t of [...termos].filter(Boolean).sort((a, b) => b.length - a.length)) x = x.replace(new RegExp(`(?<=[\\s(,])(?:de\\s+)?${esc(t)}(?=[\\s),])`, "gi"), " "); return x.replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim(); };
/**
 * Acha o nome próprio dentro do nome gravado, sem as runas que alguém já tenha escrito nele.
 * { gravado, base: nome-base no idioma de quem vê, slug: "longsword", fundamentais, propriedades, todas: nomes de runas e materiais }
 * Devolve { base: true } quando é só o nome comum do item, ou { nome } quando é próprio.
 */
export function nomeProprio({ gravado, base, slug, fundamentais = [], propriedades = [], todas = [] }) {
  const g = String(gravado ?? "").trim(), igual = (x) => { const k = semAcento(x); return !k || k === semAcento(base) || k === semAcento(String(slug).replace(/-/g, " ")); }; if (igual(g)) return { base: true };
  const semMais = g.replace(/(^|\s)\+\d+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim(), temMais = semMais !== g; if (igual(tirar(semMais, [...fundamentais, ...todas]))) return { base: true };
  const limpo = temMais ? tirar(semMais, [...fundamentais, ...propriedades]) : g; return { nome: limpo || g };
}
/** Monta o nome. Em português: "Espada Longa de Prata Golpeante Flamejante +1"; nos outros: "+1 Striking Flaming Silver Longsword". */
export function montarNome({ base, material, fundamental, propriedades = [], potencia = 0, pt = true }) {
  const mais = potencia ? `+${potencia}` : ""; return (pt ? [base, material && `de ${material}`, fundamental, ...propriedades, mais] : [mais, fundamental, ...propriedades, material, base]).filter(Boolean).join(" ");
}
/** Como chamar a runa Striking em português: [normal, maior, superior, mítica]. */
export const PALAVRAS = { golpeante: ["Golpeante", "Golpeante Maior", "Golpeante Superior", "Golpeante Mítica"], impactante: ["Impactante", "Impactante Maior", "Impactante Superior", "Impactante Mítica"], impacto: ["de Impacto", "de Impacto Maior", "de Impacto Superior", "de Impacto Mítico"], potente: ["Potente", "Potente Maior", "Potente Superior", "Potente Mítica"] };
