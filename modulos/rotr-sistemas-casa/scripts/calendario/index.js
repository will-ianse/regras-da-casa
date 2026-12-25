// Calendário da mesa — ligação com o Foundry.
import { MODULO } from "../essencia/config.js";
import { abrirCalendario, redesenhar } from "./janela.js";
import { ouvir, eventos, gravarEvento, diaDe, lerDia, fonte, camposDe, lerCampos } from "./mesa.js";
import { MUNDOS } from "./regras.js";
export function registrarCalendarioInit() {
  const r = (k, d) => game.settings.register(MODULO, k, { scope: "world", ...d, onChange: () => { if (game.ready) redesenhar(); } });
  r("calendarioMundo", { name: "Calendário: mundo", hint: "De que mundo são os nomes de meses e dias. A data vem do relógio do PF2e.", config: true, type: String, default: "golarion", choices: Object.fromEntries(Object.entries(MUNDOS).map(([k, m]) => [k, m.nome])) });
  r("calendarioJogadores", { name: "Calendário: jogadores abrem", hint: "Eles veem a data, as festas e o que você marcou como público.", config: true, type: Boolean, default: true });
  r("calendarioFestas", { name: "Calendário: festas de Golarion", hint: "Marca com uma estrela as festas em dia fixo.", config: true, type: Boolean, default: true });
  r("calendarioAnoFR", { config: false, type: Number, default: -535 }); r("calendarioEventos", { config: false, type: Array, default: [] });
  game.keybindings.register(MODULO, "calendarioAbrir", { name: "Calendário: abrir", editable: [], onDown: () => { abrirCalendario(); return true; } });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && (game.user.isGM || game.settings.get(MODULO, "calendarioJogadores"))) g.tools.rotrCalendario = { name: "rotrCalendario", title: "Calendário", icon: "fa-solid fa-calendar-days", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirCalendario() }; });
}
export function registrarCalendarioReady() { ouvir(redesenhar); return { abrir: abrirCalendario, eventos, gravarEvento, hoje: diaDe, ler: (iso) => lerDia(iso).texto, fonte: (fn) => { fonte(fn); redesenhar(); }, redesenhar, campos: camposDe, lerCampos }; }
