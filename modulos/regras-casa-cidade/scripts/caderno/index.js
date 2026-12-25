// Caderno dos personagens — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { abrirCaderno, receber, redesenhar } from "./janela.js";
export function registrarCadernoInit() {
  if (!ligada("caderno")) return;
  game.keybindings.register(MODULO, "abrirCaderno", { name: "Abrir o Caderno dos personagens", editable: [], onDown: () => { abrirCaderno(); return true; } });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools) g.tools.rotrCaderno = { name: "rotrCaderno", title: "Caderno dos personagens", icon: "fa-solid fa-book-bookmark", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirCaderno() }; });
  const opcao = (_app, l) => l.push({ name: "Pôr no Caderno dos personagens", icon: '<i class="fa-solid fa-book-bookmark"></i>', condition: (li) => game.user.isGM && !game.journal.get(li.dataset?.entryId)?.getFlag(MODULO, "caderno"), callback: (li) => { const d = game.journal.get(li.dataset.entryId); if (d) receber([d]); } });
  Hooks.on("getJournalEntryContextOptions", opcao);
  for (const k of ["createJournalEntryPage", "updateJournalEntryPage", "deleteJournalEntryPage"]) Hooks.on(k, (p) => { if (p.parent?.getFlag(MODULO, "caderno")) redesenhar(); });
  Hooks.on("updateUser", (_u, m) => { if (foundry.utils.hasProperty(m, `flags.${MODULO}.cadernoNotas`)) redesenhar(); });
  Hooks.on("renderChatMessageHTML", (_m, el) => el.querySelector("[data-rotr-caderno]")?.addEventListener("click", (e) => abrirCaderno(e.currentTarget.dataset.rotrCaderno)));
}
export const registrarCadernoReady = () => ({ abrir: abrirCaderno, receber });
