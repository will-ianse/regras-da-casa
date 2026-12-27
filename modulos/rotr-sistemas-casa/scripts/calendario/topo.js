// Calendário — a data no alto da tela, para todos ou só para o Mestre, e os relógios
// do PF2e e do PF2e HUD com os mesmos nomes de dia e mês do nosso calendário.
import { MODULO } from "../essencia/config.js";
import { diaDe, lerDia, horaTexto, mundo, climaDoDia } from "./mesa.js";
import { CEUS } from "./clima.js";
const cfg = (k) => game.settings.get(MODULO, k), h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
let el = null;
const aparece = () => { const q = cfg("calendarioTopo"); return !!diaDe() && (q === "todos" || q === "mestre" && game.user.isGM) && cfg("calendarioTopoMeu"); };
export function pintarTopo(abrir) {
  if (!aparece()) { el?.remove(); el = null; return; }
  if (!el?.isConnected) { el = document.createElement("button"); el.type = "button"; el.id = "rotr-topo"; document.body.append(el); arrastar(el, abrir); const p = cfg("calendarioTopoLugar"); if (Number.isFinite(p?.x)) por(p.x, p.y); }
  const d = diaDe(), c = climaDoDia(d), ceu = c && !c.subterraneo ? CEUS[c.ceu] : null, pode = game.user.isGM || cfg("calendarioJogadores");
  el.innerHTML = `${ceu ? `<i class="fa-solid ${ceu[1]}" data-tooltip="${h(`${ceu[0]}, ${c.min} a ${c.max} °C`)}"></i>` : `<i class="fa-solid fa-calendar-days"></i>`}<span>${h(lerDia(d).texto)}</span><b>${horaTexto()}</b>`; el.setAttribute("aria-label", pode ? "Abrir o calendário" : "Data do jogo"); el.classList.toggle("parado", !pode);
}
function por(x, y) { el.style.left = `${Math.min(Math.max(0, x), innerWidth - 80)}px`; el.style.top = `${Math.min(Math.max(0, y), innerHeight - 30)}px`; el.style.transform = "none"; }
/** Clique abre; arrastar muda de lugar (só na minha tela). */
function arrastar(b, abrir) {
  b.addEventListener("pointerdown", (e) => {
    if (e.button) return; const r = b.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; let andou = false; b.setPointerCapture(e.pointerId);
    const move = (m) => { if (!andou && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return; andou = true; por(m.clientX - dx, m.clientY - dy); };
    const fim = () => { b.removeEventListener("pointermove", move); if (andou) { const q = b.getBoundingClientRect(); game.settings.set(MODULO, "calendarioTopoLugar", { x: Math.round(q.left), y: Math.round(q.top) }); b.dataset.andou = "1"; setTimeout(() => delete b.dataset.andou, 50); } };
    b.addEventListener("pointermove", move); b.addEventListener("pointerup", fim, { once: true });
  });
  b.addEventListener("click", () => { if (!b.dataset.andou && !b.classList.contains("parado")) abrir(); });
}
/** Troca a data escrita nos relógios do PF2e e do PF2e HUD (que só conhecem Golarion e o calendário comum). */
function traduzirRelogio(raiz) {
  const e = raiz instanceof HTMLElement ? raiz : raiz?.[0], d = diaDe(); if (!e || !d || mundo() === "golarion") return; const t = lerDia(d).texto;
  for (const x of e.querySelectorAll(".date")) if (x.textContent.trim() !== t) x.textContent = t;
}
export function registrarTopo(redesenhar, abrir) {
  const r = (k, d) => game.settings.register(MODULO, k, { scope: "world", ...d, onChange: () => { if (game.ready) { pintarTopo(abrir); redesenhar(); } } });
  r("calendarioTopo", { name: "Calendário: data no alto da tela", hint: "Dia, mês, ano e hora, com os nomes do mundo escolhido. Clicar abre o calendário; arrastar muda de lugar.", config: true, type: String, default: "todos", choices: { todos: "Todos veem", mestre: "Só o Mestre", ninguem: "Ninguém" } });
  r("calendarioTopoMeu", { scope: "client", name: "Calendário: data no alto, na minha tela", hint: "Desligue se atrapalhar você.", config: true, type: Boolean, default: true }); r("calendarioTopoLugar", { scope: "client", config: false, type: Object, default: {} });
  Hooks.on("renderApplicationV2", (a, e) => { if (a.id === "pf2e-hud-time" || a.constructor.name === "WorldClock") traduzirRelogio(a.element ?? e); }); Hooks.on("renderWorldClock", (a, e) => traduzirRelogio(e));
}
export function refazerRelogios() { for (const id of ["pf2e-hud-time", "world-clock", "worldclock"]) traduzirRelogio(document.getElementById(id)); }
