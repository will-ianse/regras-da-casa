// =============================================================================
// Um ícone só na lateral: os botões das Regras da Casa saem da coluna dos tokens
// e ficam num painel com nome. Cada um pode voltar ao jeito antigo nas Configurações.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { confirmarRecarregar } from "../partes.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const NOSSO = /^(rotr[A-Z]|reinosGuia$|panteaoGuia$)/;
const junto = () => game.settings.get(MODULO, "barraUnica") !== false;
const guardados = new Map(); let painel = null;

export function registrarBarraInit() {
  game.settings.register(MODULO, "barraUnica", { name: "Um ícone só na lateral", hint: "Junta os botões das Regras da Casa num ícone só, que abre um painel com o nome de cada um. Desligado, cada botão fica na coluna dos tokens. Vale só para a sua tela.", scope: "client", config: true, type: Boolean, default: true, onChange: () => { fechar(); ui.controls?.render?.({ reset: true }); } });
  Hooks.on("renderSceneControls", (app) => setTimeout(() => porBotao(app.element ?? document), 0));
}
/** Registrado por último, para pegar os botões que os outros módulos da família já puseram. */
export function registrarBarraReady() {
  Hooks.on("getSceneControlButtons", (c) => {
    guardados.clear(); if (!junto()) return;
    for (const g of ["tokens", "walls"]) for (const [k, t] of Object.entries(c[g]?.tools ?? {})) if (NOSSO.test(k)) { guardados.set(k, t); if (g === "tokens") delete c[g].tools[k]; }
  });
  ui.controls?.render?.({ reset: true });
  document.addEventListener("pointerdown", (e) => { if (painel && !painel.contains(e.target) && !e.target.closest?.(".rotr-barra")) fechar(); }, true);
  document.addEventListener("keydown", (e) => { if (painel && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); } }, true);
  return { abrir: () => abrir(document.querySelector(".rotr-barra")) };
}
const visiveis = () => [...guardados.values()].filter(t => t.visible !== false).sort((a, b) => nome(a).localeCompare(nome(b)));
const nome = (t) => String(game.i18n.localize(t.title ?? t.name)).replace(/\s*\(.*$/, "");
const resto = (t) => String(game.i18n.localize(t.title ?? "")).match(/\((.*)\)/)?.[1] ?? "";

function porBotao(raiz) {
  const m = raiz.querySelector?.("#scene-controls-layers") ?? document.querySelector("#scene-controls-layers"); if (!m) return;
  m.querySelector(".rotr-barra")?.closest("li").remove(); if (!junto() || !(visiveis().length || game.user.isGM)) return;
  m.querySelector(".rotr-recarregar")?.closest("li").remove();
  const li = document.createElement("li"), ligado = visiveis().some(t => t.toggle && t.active);
  li.innerHTML = `<button type="button" class="control ui-control layer icon fa-solid fa-house-chimney rotr-barra ${ligado ? "ligado" : ""}" data-tooltip="Regras da Casa" aria-label="Regras da Casa" aria-expanded="${!!painel}"></button>`;
  li.firstChild.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); painel ? fechar() : abrir(e.currentTarget); }); m.append(li);
}
function fechar() { painel?.remove(); painel = null; document.querySelector(".rotr-barra")?.setAttribute("aria-expanded", "false"); }
function abrir(botao) {
  fechar(); if (!botao) return; const l = visiveis();
  painel = document.createElement("div"); painel.id = "rotr-barra-painel"; painel.setAttribute("role", "menu");
  painel.innerHTML = l.map(t => `<button type="button" role="menuitem" data-k="${h(t.name)}" class="${t.toggle && t.active ? "on" : ""}" ${resto(t) ? `data-tooltip="${h(resto(t))}"` : ""}><i class="${h(t.icon)}"></i><span>${h(nome(t))}</span></button>`).join("")
    + (game.user.isGM ? `<button type="button" role="menuitem" data-k="_recarregar" data-tooltip="Escolha quais jogadores recarregam a página"><i class="fa-solid fa-rotate"></i><span>Recarregar jogadores</span></button>` : "");
  document.body.append(painel);
  const b = botao.getBoundingClientRect(), col = document.querySelector("#scene-controls-tools")?.getBoundingClientRect(), x = Math.max(b.right, col?.width ? col.right : 0) + 8;
  painel.style.left = `${Math.max(4, Math.min(x, innerWidth - painel.offsetWidth - 8))}px`; painel.style.top = `${Math.max(8, Math.min(b.top, innerHeight - painel.offsetHeight - 8))}px`;
  botao.setAttribute("aria-expanded", "true");
  painel.addEventListener("click", (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k; if (!k) return; fechar(); if (k === "_recarregar") return confirmarRecarregar();
    const t = guardados.get(k); t?.onChange?.(e, t.toggle ? !t.active : true);
  });
}
