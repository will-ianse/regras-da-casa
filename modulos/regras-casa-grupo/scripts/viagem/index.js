// Mapa de viagem — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { abrirViagem, painelAberto, cenaMudou, tempoDe } from "./janela.js";
import { pintar, apagarDesenho } from "./desenho.js";
import { temMapa, rotaDe } from "./dados.js";
import { ajustarTerrenos } from "./regras.js";
import { registrarImprevistos, abrirImprevistos } from "./imprevistos.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { pintarPinos, escalarPinos, apagarPinos, verNoMapa, importarLugares, abrirLugar, lerApelidos, nomesDaPagina, irAte, nomesDoLugar, lugaresAnotaveis } from "./pinos.js";

/** Nas réguas do Foundry, ao lado da distância, quanto tempo leva. Só nos mapas de viagem. */
function tempoNasReguas() {
  for (const C of new Set([CONFIG.Canvas.rulerClass, CONFIG.Token.rulerClass])) {
    const p = C?.prototype, f = p?._getWaypointLabelContext; if (!f || p._rotrTempo) continue; p._rotrTempo = true;
    p._getWaypointLabelContext = function (w, st) {
      const c = f.call(this, w, st), km = /^k/i.test(canvas.grid.units ?? ""); if (!c || !(km || /^mi/i.test(canvas.grid.units ?? "")) || !temMapa(canvas.scene)) return c;
      try { const mi = (w.measurement?.distance ?? 0) / (km ? 1.609 : 1); if (mi > 0) { c.units = ` ${canvas.grid.units}${km ? ` (${mi >= 20 ? Math.round(mi) : Math.round(mi * 10) / 10} mi)` : ""} · ${tempoDe(mi)}`; delete c.actionCost; } } catch (e) { console.warn("rotr | régua", e); } return c;
    };
  }
}
export function registrarViagemInit() {
  Hooks.once("ready", () => { tempoNasReguas(); lerApelidos().then(() => painelAberto()?.render()); });
  game.settings.register(MODULO, "viagemPinos", { scope: "client", config: false, type: Boolean, default: true, onChange: () => pintarPinos() });
  const refaz = () => { const p = painelAberto(); if (p) { p.calcular(); p.render(); } };
  game.settings.register(MODULO, "viagemClima", { name: "Viagem: clima na estrada", hint: "Com chuva, neve, frio ou calor, o grupo cansa em 4 horas de viagem em vez de 8 (regra do PF2e). Dia sem clima não muda nada.", scope: "world", config: true, type: String, default: "nao", choices: { nao: "Não muda nada", parar: "O grupo para antes de cansar", seguir: "O grupo segue e fica cansado" }, onChange: refaz });
  game.settings.register(MODULO, "viagemTerrenos", { scope: "world", config: false, type: Object, default: {}, onChange: (m) => { ajustarTerrenos(m); refaz(); } }); Hooks.once("setup", () => ajustarTerrenos(game.settings.get(MODULO, "viagemTerrenos")));
  if (ligada("imprevistos")) registrarImprevistos(); Hooks.on("updateWorldTime", foundry.utils.debounce(refaz, 200)); Hooks.on("updateSetting", (x) => { if (x.key === `${MODULO}.calendarioClimaDias` || x.key === `${MODULO}.calendarioClima` || x.key === `${MODULO}.viagemImprevistos`) refaz(); });
  Hooks.on("getSceneControlButtons", (c) => {
    const g = c.tokens; if (!g?.tools || !(game.user.isGM || temMapa(canvas.scene))) return;
    g.tools.rotrViagem = { name: "rotrViagem", title: "Mapa de viagem (rota, distância e dias)", icon: "fa-solid fa-route", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirViagem() };
  });
  Hooks.on("canvasTearDown", () => { apagarDesenho(); apagarPinos(); });
  Hooks.on("canvasReady", () => { cenaMudou(); pintarPinos(); });
  for (const h of ["updateJournalEntry", "deleteJournalEntry", "deleteJournalEntryPage"]) Hooks.on(h, foundry.utils.debounce(() => { if (canvas.ready) pintarPinos(); }, 300));
  Hooks.on("rotrAnotacoes", foundry.utils.debounce(() => { if (!canvas.ready) return; pintarPinos(); painelAberto()?.render(); }, 200));
  Hooks.on("canvasPan", foundry.utils.throttle(() => { escalarPinos(); const p = painelAberto(); if (p || rotaDe(canvas.scene)) pintar(p); }, 80));
  Hooks.on("updateScene", (s, d) => {
    if (s.id !== canvas.scene?.id) return; const f = d.flags?.[MODULO]; if (!f || !Object.keys(f).some(k => /viagem|rota/.test(k))) return;
    if (f.rota?.pts && !game.user.isGM) ui.notifications.info(`Rota no mapa${f.rota.ate ? ` até ${f.rota.ate}` : ""}: abra o Mapa de viagem e clique em "Ver a rota".`);
    pintarPinos(); const p = painelAberto(); pintar(p); if (!p) { ui.controls?.render?.({ reset: true }); return; } if (!p.ocupado) p.render();
  });
}
export const registrarViagemReady = () => ({ abrir: abrirViagem, verNoMapa, importarLugares, abrirLugar, outrosNomes: nomesDaPagina, irAte, nomesDoLugar, lugaresAnotaveis, ...(ligada("imprevistos") ? { imprevistos: abrirImprevistos } : {}) });
