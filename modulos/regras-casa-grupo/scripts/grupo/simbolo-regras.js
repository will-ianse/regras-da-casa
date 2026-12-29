// Símbolo do grupo — nomes de arquivo, âncora e tamanho, sem Foundry.
const PASTA = "modules/regras-casa-grupo/imagens";
export const MODELOS = { bussola: "Pino com bússola", estandarte: "Pino com estandarte", bandeira: "Bandeira fincada", escudo: "Escudo", redondo: "Redondo" };
export const CORES = { azul: ["Azul", "#3f78a8"], vermelho: ["Vermelho", "#b0483b"], verde: ["Verde", "#4b8d5b"], roxo: ["Roxo", "#7d56a8"] };
export const TAMANHOS = { pequeno: ["Pequeno", 1], medio: ["Médio", 1.5], grande: ["Grande", 2.2] };
/** A ponta dos pinos no desenho: 506 dos 512 de altura. */
export const PONTA = 506 / 512;
export const caminho = (modelo, cor) => modelo === "redondo" ? `${PASTA}/grupo-${cor}.webp` : `${PASTA}/pino-${modelo}-${cor}.webp`;
/** De que modelo, cor e tamanho é uma imagem; null se não é nossa. */
export function achar(src, escala = 1) {
  const m = String(src ?? "").match(/regras-casa-grupo\/imagens\/(?:grupo|pino-(\w+))-(\w+)\.webp$/); if (!m || !CORES[m[2]] || m[1] && !MODELOS[m[1]]) return null;
  const e = Math.abs(Number(escala)) || 1, tamanho = Object.entries(TAMANHOS).sort((a, b) => Math.abs(a[1][1] - e) - Math.abs(b[1][1] - e))[0][0]; return { modelo: m[1] ?? "redondo", cor: m[2], redondo: !m[1], tamanho: m[1] ? tamanho : "medio" };
}
/** Como a imagem se prende ao token: o pino pela ponta, o resto pelo meio. */
export function ajuste(src, tamanho = "medio") { const a = achar(src), pino = a && !a.redondo, e = pino ? TAMANHOS[tamanho]?.[1] ?? 1.5 : 1; return { src, fit: "contain", anchorX: 0.5, anchorY: pino ? PONTA : 0.5, scaleX: e, scaleY: e }; }
