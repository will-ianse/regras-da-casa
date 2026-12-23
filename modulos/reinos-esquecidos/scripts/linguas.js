// =============================================================================
// Reinos Esquecidos — línguas: nomes por cima dos do sistema e o ajuste do PF2e
// (as línguas novas entram pelo module.json, flags["reinos-esquecidos"]["pf2e-homebrew"])
// =============================================================================
import { rotulosDasLinguas, raridadesDeFaerun, CASA } from "./regras.js";
import { D, ajuste, guardar, emPortugues, casa } from "./dados.js";

export function porNomesDasLinguas() {
  for (const [k, v] of Object.entries(rotulosDasLinguas(D.linguas, emPortugues() ? "pt" : "en"))) foundry.utils.setProperty(game.i18n.translations, k, v);
}
const atual = () => { const v = game.settings.get("pf2e", "homebrew.languageRarities"), o = v?.toObject ? v.toObject() : v; return { commonLanguage: o.commonLanguage ?? null, uncommon: [...o.uncommon], rare: [...o.rare], secret: [...o.secret], unavailable: [...o.unavailable] }; };
export const linguasAplicadas = () => !!ajuste("copia")?.linguas;

export async function aplicarLinguas() {
  const copia = foundry.utils.deepClone(ajuste("copia") ?? {}); copia.linguas ??= atual();
  const mod = casa() ? game.settings.get(CASA, "livrosCenario") : null; if (mod && mod !== "faerun") copia.cenario ??= mod;
  await guardar("copia", copia);
  await game.settings.set("pf2e", "homebrew.languageRarities", raridadesDeFaerun(Object.keys(CONFIG.PF2E.languages), D.linguas));
  if (mod && mod !== "faerun") await game.settings.set(CASA, "livrosCenario", "faerun");
}
export async function desfazerLinguas() {
  const copia = foundry.utils.deepClone(ajuste("copia") ?? {}); if (!copia.linguas) return;
  await game.settings.set("pf2e", "homebrew.languageRarities", copia.linguas);
  if (copia.cenario && casa()) await game.settings.set(CASA, "livrosCenario", copia.cenario);
  await guardar("copia", {});
}
