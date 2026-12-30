// A língua de quem digita no chat, com o módulo Polyglot (de outro autor): começa em Comum.
// No PF2e o Polyglot tira o Comum da lista e cai na primeira por ordem alfabética (Adlet), e fica nela
// depois de selecionar um token que só fala outra língua. Aqui a lista ganha o Comum de volta e a fala
// volta para ele, a não ser que a pessoa tenha escolhido outra com o mouse ou o teclado.
import { linguaDaFala } from "./regras.js";
let escolhida = null;
const poli = () => game.modules.get("polyglot")?.active ? game.polyglot : null;
/** A chave do Comum nesta mesa: a que o Mestre marcou no Polyglot, a língua comum do PF2e ou "common". */
function comum(p) {
  const l = p.languageProvider; if ((game.settings.get("polyglot", "defaultLanguage") || game.user.getFlag("polyglot", "defaultLanguage")) && l.languages[l.defaultLanguage]) return l.defaultLanguage;
  const k = game.settings.get("pf2e", "homebrew.languageRarities")?.commonLanguage || "common", novo = !l.languages[k];
  if (novo) l.languages[k] = { label: game.i18n.localize(CONFIG.PF2E.languages[k] ?? "PF2E.Actor.Creature.Language.common"), font: l.defaultFont, rng: "default" };
  if (novo || l.defaultLanguage !== k) { l.defaultLanguage = k; p.updateUserLanguages(); } return k;
}
function acertar() {
  const p = poli(), s = p?.tomSelect; if (!s || !p.languageProvider?.languages) return; const k = comum(p), v = linguaDaFala({ escolhida, comum: k, sabe: (x) => p.knows(x) }); if (escolhida !== v) escolhida = null;
  if (v && s.getValue() !== v) s.setValue(v); if (v) p.lastSelection = v;
}
export function registrarLingua() {
  if (!poli()) return; const jaja = foundry.utils.debounce(() => { try { acertar(); } catch (e) { console.warn("rotr | língua da fala", e); } }, 60);
  const marcar = (e) => { if (e.target.closest?.(".polyglot-lang-select")) setTimeout(() => { const v = poli()?.tomSelect?.getValue(); if (v) escolhida = v; }, 0); };
  document.addEventListener("click", (e) => { if (e.target.closest?.(".polyglot-lang-select [data-selectable], .polyglot-lang-select .option")) marcar(e); }, true); document.addEventListener("keydown", (e) => { if (e.key === "Enter") marcar(e); }, true);
  for (const h of ["polyglot.ready", "controlToken", "updateUser", "updateActor", "renderChatInput", "renderActorDirectoryPF2e", "closeHomebrewElements"]) Hooks.on(h, jaja); jaja();
}
