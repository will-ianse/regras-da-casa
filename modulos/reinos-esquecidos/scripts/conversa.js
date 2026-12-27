// Reinos Esquecidos — conversa em idiomas: o módulo Polyglot (de outro autor) embaralha
// no chat o que o personagem não entende. Aqui ele recebe os nomes e as escritas de Faerûn.
// Nada é gravado: é refeito a cada vez que o jogo abre.
import { D, emPortugues } from "./dados.js";
import { linguasAplicadas } from "./linguas.js";
import { fonteDaEscrita } from "./regras.js";

export function ensinarPolyglot() {
  const p = game.modules.get("polyglot")?.active ? game.polyglot : null, lp = p?.languageProvider; if (!lp?.languages || !D.linguas) return false;
  const fontes = new Set(Object.keys(game.settings.get("polyglot", "Alphabets") ?? {})), salvas = game.settings.get("polyglot", "Languages") ?? {}, faerun = linguasAplicadas(), n = emPortugues() ? 0 : 1; let fabrica = {}; try { fabrica = new lp.constructor().languages ?? {}; } catch { /* sem a lista de fábrica, só as nossas mudam */ }
  const dar = (k, l, criar = false) => {
    if (!lp.languages[k]) { if (!criar) return; lp.languages[k] = { label: l[n], font: lp.defaultFont, rng: "default" }; } const x = lp.languages[k], padrao = fabrica[k]?.font ?? lp.defaultFont, f = fonteDaEscrita(l[3]); x.label = l[n];
    if (f && fontes.has(f) && (salvas[k]?.font ?? padrao) === padrao) x.font = f; // quem escolheu outra letra no Polyglot fica com a dele
  };
  for (const [k, l] of Object.entries(D.linguas.novas)) dar(k, l);
  if (faerun) for (const [k, l] of Object.entries(D.linguas.nomes)) if (k !== "common") dar(k, l);
  if (faerun && !game.settings.get("pf2e", "homebrew.languageRarities")?.commonLanguage) { dar("common", D.linguas.nomes.common, true); if (!game.settings.get("polyglot", "defaultLanguage")) lp.defaultLanguage = "common"; }
  try { p.updateUserLanguages(p.chatElement); p.updateChatMessages(); } catch (e) { console.warn("reinos | polyglot", e); } return true;
}
