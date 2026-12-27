// Calendário da mesa — ligação com o Foundry.
import { MODULO } from "../essencia/config.js";
import { abrirCalendario, abrirEm, redesenhar } from "./janela.js";
import { ouvir, eventos, gravarEvento, diaDe, lerDia, fonte, camposDe, lerCampos, climaDoDia, mais } from "./mesa.js";
import { MUNDOS } from "./regras.js";
import { registrarTopo, pintarTopo, refazerRelogios } from "./topo.js";
import { CLIMAS, CEUS, horasSeguras, efeitosDe } from "./clima.js";
const podeAbrir = () => game.settings.get(MODULO, "calendarioRelogio") && (game.user.isGM || game.settings.get(MODULO, "calendarioJogadores"));
/** O relógio do PF2e e a data do PF2e HUD em cima do chat abrem o nosso. */
function ligarRelogio() {
  Hooks.on("getSceneControlButtons", (c) => { const t = c.tokens?.tools?.worldClock; if (!t || t._rotr) return; const antes = t.onChange ?? t.onClick; t._rotr = true; t.onChange = (ev, ...a) => podeAbrir() && !ev?.shiftKey ? abrirCalendario() : antes?.(ev, ...a); });
  document.addEventListener("click", (e) => { const a = e.target.closest?.("#pf2e-hud-time .date, #pf2e-hud-time .time"); if (!a || e.shiftKey || !podeAbrir()) return; e.preventDefault(); e.stopImmediatePropagation(); abrirCalendario(); }, true);
}
const tudo = () => { pintarTopo(abrirCalendario); refazerRelogios(); };
export function registrarCalendarioInit() {
  const r = (k, d) => game.settings.register(MODULO, k, { scope: "world", ...d, onChange: () => { if (game.ready) { redesenhar(); tudo(); } } });
  registrarTopo(redesenhar, abrirCalendario);
  r("calendarioMundo", { name: "Calendário: mundo", hint: "De que mundo são os nomes de meses e dias. A data vem do relógio do PF2e.", config: true, type: String, default: "golarion", choices: Object.fromEntries(Object.entries(MUNDOS).map(([k, m]) => [k, m.nome])) });
  r("calendarioJogadores", { name: "Calendário: jogadores abrem", hint: "Eles veem a data, as festas e o que você marcou como público.", config: true, type: Boolean, default: true });
  r("calendarioFestas", { name: "Calendário: festas", hint: "Marca com uma estrela as festas de Golarion ou de Faerûn, com uma explicação curta e o link da wiki.", config: true, type: Boolean, default: true });
  r("calendarioClima", { name: "Calendário: clima", hint: "Estação, temperatura, céu e vento de cada dia, pela região onde o grupo está. Também se muda dentro do calendário.", config: true, type: String, default: "litoral", choices: { nao: "Não usar", ...Object.fromEntries(Object.entries(CLIMAS).map(([k, c]) => [k, c.nome])) } }); r("calendarioClimaDias", { config: false, type: Object, default: {} });
  r("calendarioClimaVazio", { name: "Calendário: dias que não foram sorteados", hint: "Todo dia pode ter um tempo automático, ou só valem os dias que o Mestre sorteou ou escreveu; os outros ficam sem clima e sem efeito.", config: true, type: String, default: "auto", choices: { auto: "Tempo automático", nada: "Sem clima" } });
  r("calendarioRelogio", { name: "Calendário: abrir pelo relógio", hint: "O botão World Clock dos tokens e a data em cima do chat (PF2e HUD) abrem o nosso calendário. Com Shift, abrem o do sistema.", config: true, type: Boolean, default: true });
  ligarRelogio();
  r("calendarioAnoFR", { config: false, type: Number, default: -535 }); r("calendarioEventos", { config: false, type: Array, default: [] });
  game.keybindings.register(MODULO, "calendarioAbrir", { name: "Calendário: abrir", editable: [], onDown: () => { abrirCalendario(); return true; } });
  Hooks.on("updateScene", (s, m) => { if ("weather" in m) redesenhar(); }); Hooks.on("canvasReady", () => redesenhar());
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && (game.user.isGM || game.settings.get(MODULO, "calendarioJogadores"))) g.tools.rotrCalendario = { name: "rotrCalendario", title: "Calendário", icon: "fa-solid fa-calendar-days", button: true, visible: true, order: Object.keys(g.tools).length + 1, onChange: () => abrirCalendario() }; });
}
export function registrarCalendarioReady() { ouvir(() => { redesenhar(); tudo(); }); tudo(); Hooks.on("rotrAnotacoes", () => redesenhar()); return { abrir: abrirCalendario, abrirEm, eventos, gravarEvento, hoje: diaDe, ler: (iso) => lerDia(iso).texto, fonte: (fn) => { fonte(fn); redesenhar(); }, redesenhar, campos: camposDe, lerCampos, clima: climaDoDia, mais, horasSeguras, efeitos: efeitosDe, CEUS }; }
