// =============================================================================
// Cores do HUD e ícones de ação — contas puras (sem Foundry)
// =============================================================================
const PASTA = "systems/pf2e/icons/actions/";
export const PADROES = ["systems/pf2e/icons/default-icons/action.svg", "systems/pf2e/icons/default-icons/feat.svg"];
const DE_CUSTO = { free: "FreeAction", reaction: "Reaction", passive: "Passive", 1: "OneAction", 2: "TwoActions", 3: "ThreeActions" };
const NOSSOS = new Set([...PADROES, ...Object.values(DE_CUSTO).map(n => `${PASTA}${n}.webp`)]);

/** A imagem que mostra o custo da ação, ou null se não há o que trocar (arte própria fica). */
export function iconeDaAcao(img, tipo, acoes) {
  if (!NOSSOS.has(img)) return null;
  const nome = DE_CUSTO[tipo === "action" ? Number(acoes) : tipo], nova = nome ? `${PASTA}${nome}.webp` : null;
  return nova && nova !== img ? nova : null;
}

/** Temas do PF2e HUD: fundo, fundo de perto, borda, títulos, texto, destaque, ataque, dano e auxiliar. */
export const TEMAS = {
  padrao: { nome: "Do PF2e HUD (sem tema)" },
  noite: { nome: "Noite e ouro", cores: ["#141a2b", "#0b0f1b", "#8a6d2f", "#e9cf8b", "#f3ead2", "#c9a24a", "#2a4a86", "#8c2f2f", "#5b4a22"] },
  masmorra: { nome: "Pedra de masmorra", cores: ["#2b2d30", "#1a1b1d", "#5c6066", "#d9dde2", "#eceff2", "#9fb3c8", "#37597a", "#8a3a31", "#4d4a40"] },
  floresta: { nome: "Floresta antiga", cores: ["#16251b", "#0c1610", "#4f7a4a", "#cfe3a8", "#eef3e0", "#8fbf6a", "#2c5f58", "#8a4a24", "#4a4a20"] },
  sangue: { nome: "Sangue e ferro", cores: ["#2a1214", "#170a0b", "#8e3036", "#f0c0a8", "#f6e7e0", "#d8584f", "#4a4f63", "#a3262b", "#5a3a22"] },
  subterraneo: { nome: "Subterrâneo", cores: ["#1f1630", "#110c1c", "#6d4aa0", "#d8c2f5", "#efe8f8", "#a77be0", "#3a4a94", "#8a2f6a", "#3f3a5c"] },
  mar: { nome: "Mar profundo", cores: ["#0f2530", "#08161d", "#3a7f8f", "#b9e6e6", "#e6f4f4", "#5fc3c9", "#1f5f8a", "#8f4038", "#3b4f3f"] }
};
export const VARIAVEIS = ["fundo", "fundo2", "borda", "titulo", "texto", "destaque", "ataque", "dano", "auxiliar"];
export const variaveisDoTema = (id) => Object.fromEntries((TEMAS[id]?.cores ?? []).map((c, i) => [`--rh-${VARIAVEIS[i]}`, c]));

/** Faixa de vida para a cor do coração. */
export function faixaDeVida(pv, max) { const r = max > 0 ? pv / max : 1; return pv <= 0 ? "zero" : r <= 0.25 ? "critica" : r <= 0.5 ? "baixa" : r < 1 ? "ferida" : "cheia"; }
