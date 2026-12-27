// =============================================================================
// Um ícone só na lateral: os botões das Regras da Casa saem da coluna dos tokens
// e ficam num painel com nome. Cada um pode voltar ao jeito antigo nas Configurações.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { confirmarRecarregar, escolherPartes } from "../partes.js";
import { abrirCopia } from "../copia/index.js";
import { abrirGuiaIA } from "../guia-ia/janela.js";
import { ordenar, mover, SO_MESTRE, IMAGENS } from "./regras.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const NOSSO = /^(rotr[A-Z]|reinosGuia$|panteaoGuia$)/;
const junto = () => game.settings.get(MODULO, "barraUnica") !== false;
const guardados = new Map(); let painel = null, arrumando = false, arrastado = null;
const minha = () => game.settings.get(MODULO, "barraMinha") ?? {}, semJogador = () => game.settings.get(MODULO, "barraJogadores") ?? [], soMestre = (k) => SO_MESTRE.has(k) || k === "_recarregar";

export function registrarBarraInit() {
  game.settings.register(MODULO, "barraUnica", { name: "Um ícone só na lateral", hint: "Junta os botões das Regras da Casa num ícone só, que abre um painel com o nome de cada um. Desligado, cada botão fica na coluna dos tokens. Vale só para a sua tela.", scope: "client", config: true, type: Boolean, default: true, onChange: () => { fechar(); ui.controls?.render?.({ reset: true }); } });
  game.settings.register(MODULO, "barraMinha", { scope: "client", config: false, type: Object, default: {} }); // { ordem: [], fora: [] }
  game.settings.register(MODULO, "barraJogadores", { scope: "world", config: false, type: Array, default: [], onChange: () => ui.controls?.render?.({ reset: true }) }); // o que os jogadores não veem
  Hooks.on("hotbarDrop", (_b, d, vaga) => { if (d?.type !== "RotrAtalho") return; criarMacro(d.k, vaga).catch(e => ui.notifications.error(e.message)); return false; });
  game.keybindings.register(MODULO, "abrirPainel", { name: "Abrir o painel das Regras da Casa", hint: "O mesmo que a casinha: todos os botões num lugar só, para o Mestre e para os jogadores.", editable: [{ key: "KeyH", modifiers: ["Shift"] }], onDown: () => { alternar(); return true; } });
  Hooks.on("renderSceneControls", (app) => setTimeout(() => porBotao(app.element ?? document), 0));
}
/** Linhas fixas do Mestre no painel. */
const FIXAS = [["_partes", "fa-toggle-on", "Ligar e desligar partes", "Cada parte com os ajustes dela, separada por módulo", () => escolherPartes()], ["_guiaIA", "fa-robot", "Guia para a IA", "Instruções prontas para uma IA escrever NPCs, missões, lojas, diários…", () => abrirGuiaIA()], ["_copia", "fa-floppy-disk", "Cópia de segurança", "Baixar o que os módulos guardam, ou trazer de volta", () => abrirCopia()], ["_recarregar", "fa-rotate", "Recarregar jogadores", "Escolha quais jogadores recarregam a página", () => confirmarRecarregar()]];
/** Registrado por último, para pegar os botões que os outros módulos da família já puseram. */
export function registrarBarraReady() {
  Hooks.on("getSceneControlButtons", (c) => {
    guardados.clear();
    for (const g of ["tokens", "walls"]) for (const [k, t] of Object.entries(c[g]?.tools ?? {})) if (NOSSO.test(k)) { if (!game.user.isGM && semJogador().includes(k)) { delete c[g].tools[k]; continue; } guardados.set(k, t); if (g === "tokens" && junto()) delete c[g].tools[k]; }
  });
  ui.controls?.render?.({ reset: true });
  document.addEventListener("pointerdown", (e) => { if (painel && !painel.contains(e.target) && !e.target.closest?.(".rotr-barra")) fechar(); }, true);
  document.addEventListener("keydown", (e) => { if (painel && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); } }, true);
  return { usar, lista: () => visiveis().map(t => ({ k: t.name, nome: nome(t), icone: t.icon, soMestre: soMestre(t.name) })), abrir: () => abrir(document.querySelector(".rotr-barra")) };
}
const visiveis = (tudo = false) => { const m = minha(); return ordenar([...guardados.values()].filter(t => t.visible !== false && (tudo || !m.fora?.includes(t.name))).map(t => ({ t, k: t.name, nome: nome(t) })), m.ordem).map(x => x.t); };
/** Aciona um atalho pelo nome (é o que a macro da barra faz). */
export function usar(k, e = null) { if (k === "_casa") return alternar(e?.currentTarget ?? null); const fixa = FIXAS.find(x => x[0] === k); if (fixa) return game.user.isGM ? fixa[4]() : ui.notifications.warn("Só o Mestre usa este atalho."); const t = guardados.get(k); if (!t) return ui.notifications.warn("Este atalho está desligado nesta mesa."); return t.onChange?.(e, t.toggle ? !t.active : true); }
async function criarMacro(k, vaga) {
  const fixa = FIXAS.find(x => x[0] === k), t = k === "_casa" ? { title: "Regras da Casa" } : fixa ? { title: fixa[2] } : guardados.get(k); if (!t) return; const command = `game.modules.get("${MODULO}").api.barra.usar("${k}");`;
  const m = game.macros.find(x => x.command === command && x.isOwner) ?? await getDocumentClass("Macro").create({ name: nome(t), type: "script", img: IMAGENS[k] ?? "icons/svg/house.svg", command }); await game.user.assignHotbarMacro(m, vaga);
}
const nome = (t) => String(game.i18n.localize(t.title ?? t.name)).replace(/\s*\(.*$/, "");
const resto = (t) => String(game.i18n.localize(t.title ?? "")).match(/\((.*)\)/)?.[1] ?? "";

function porBotao(raiz) {
  const m = raiz.querySelector?.("#scene-controls-layers") ?? document.querySelector("#scene-controls-layers"); if (!m) return;
  m.querySelector(".rotr-barra")?.closest("li").remove(); if (!junto() || !(visiveis().length || game.user.isGM)) return;
  m.querySelector(".rotr-recarregar")?.closest("li").remove();
  const li = document.createElement("li"), ligado = visiveis().some(t => t.toggle && t.active);
  li.innerHTML = `<button type="button" class="control ui-control layer icon fa-solid fa-house-chimney rotr-barra ${ligado ? "ligado" : ""}" draggable="true" data-tooltip="Regras da Casa (Shift + H). Arraste para a barra de macros" aria-label="Regras da Casa" aria-expanded="${!!painel}"></button>`;
  li.firstChild.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); painel ? fechar() : abrir(e.currentTarget); });
  li.firstChild.addEventListener("dragstart", (e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify({ type: "RotrAtalho", k: "_casa" })); }); m.append(li);
}
function fechar() { painel?.remove(); painel = null; document.querySelector(".rotr-barra")?.setAttribute("aria-expanded", "false"); }
const linha = (t, x) => `<div class="rb-linha ${x.fora ? "fora" : ""}" draggable="true" data-k="${h(t.name)}"><button type="button" role="menuitem" class="${t.toggle && t.active ? "on" : ""}" ${resto(t) && !arrumando ? `data-tooltip="${h(resto(t))}"` : ""}>${arrumando ? `<i class="fa-solid fa-grip-vertical rb-pega"></i>` : ""}<i class="${h(t.icon)}"></i><span>${h(nome(t))}</span></button>${arrumando ? `<a data-olho data-tooltip="${x.fora ? "Mostrar neste painel" : "Tirar deste painel"}"><i class="fa-solid ${x.fora ? "fa-eye-slash" : "fa-eye"}"></i></a>${game.user.isGM && !soMestre(t.name) ? `<a data-jog class="${x.jog ? "on" : ""}" data-tooltip="${x.jog ? "Os jogadores têm este botão. Clique para tirar deles" : "Os jogadores não têm este botão. Clique para dar"}"><i class="fa-solid ${x.jog ? "fa-users" : "fa-users-slash"}"></i></a>` : ""}` : ""}</div>`;
function conteudo() {
  const m = minha(), sem = semJogador(), l = visiveis(arrumando), x = (t) => linha(t, { fora: m.fora?.includes(t.name), jog: !sem.includes(t.name) }), mesa = l.filter(t => !soMestre(t.name)), meu = l.filter(t => soMestre(t.name)), gm = game.user.isGM;
  return `<header draggable="true" data-casa data-tooltip="Arraste daqui para a barra de macros: a casinha inteira vira um botão lá"><b><i class="fa-solid fa-house-chimney"></i> ${arrumando ? "Arraste para mudar a ordem" : gm ? "Da mesa toda" : "Regras da Casa"}</b><a data-arrumar class="${arrumando ? "on" : ""}" data-tooltip="${arrumando ? "Pronto" : "Arrumar: ordem e o que aparece"}"><i class="fa-solid ${arrumando ? "fa-check" : "fa-gear"}"></i></a></header><section>${mesa.map(x).join("")}</section>${gm ? `<h4>Só do Mestre</h4><section>${meu.map(x).join("")}${FIXAS.map(([k, i, n, d]) => `<div class="rb-linha" draggable="true" data-k="${k}"><button type="button" role="menuitem" data-tooltip="${h(d)}"><i class="fa-solid ${i}"></i><span>${n}</span></button></div>`).join("")}</section>` : ""}<footer>Arraste um botão, ou o título com a casinha, para a barra de macros. Shift + H abre e fecha este painel.</footer>`;
}
/** Atalho do teclado e macro: abre junto da casinha, ou no meio da tela se ela não estiver à vista. */
function alternar(botao = null) { if (painel) return fechar(); const casinha = document.querySelector(".rotr-barra"); return abrir(botao?.isConnected ? botao : casinha?.offsetParent ? casinha : null); }
function abrir(botao) {
  fechar(); arrumando = false;
  painel = document.createElement("div"); painel.id = "rotr-barra-painel"; painel.setAttribute("role", "menu"); painel.innerHTML = conteudo(); document.body.append(painel);
  const b = botao?.getBoundingClientRect() ?? { left: innerWidth / 2, right: (innerWidth - painel.offsetWidth) / 2, top: innerHeight / 5 }, col = botao?.closest("#scene-controls") ? document.querySelector("#scene-controls-tools")?.getBoundingClientRect() : null, x = Math.max(b.right, col?.width ? col.right : 0) + 8;
  painel.style.left = `${Math.max(4, Math.min(x, innerWidth - painel.offsetWidth - 8))}px`; painel.style.top = `${Math.max(8, Math.min(b.top, innerHeight - painel.offsetHeight - 8))}px`;
  botao?.setAttribute("aria-expanded", "true"); const refaz = () => { if (painel) painel.innerHTML = conteudo(); }, guardar = async (d) => { await game.settings.set(MODULO, "barraMinha", { ...minha(), ...d }); refaz(); };
  painel.addEventListener("click", async (e) => {
    if (e.target.closest("[data-arrumar]")) { arrumando = !arrumando; return refaz(); } const k = e.target.closest("[data-k]")?.dataset.k; if (!k) return;
    if (e.target.closest("[data-olho]")) { const f = new Set(minha().fora ?? []); f.has(k) ? f.delete(k) : f.add(k); return guardar({ fora: [...f] }); }
    if (e.target.closest("[data-jog]")) { const f = new Set(semJogador()); f.has(k) ? f.delete(k) : f.add(k); await game.settings.set(MODULO, "barraJogadores", [...f]); return refaz(); }
    if (arrumando) return; fechar(); usar(k, k[0] === "_" ? null : e);
  });
  painel.addEventListener("dragstart", (e) => { arrastado = e.target.closest?.("[data-k]")?.dataset.k ?? (e.target.closest?.("[data-casa]") ? "_casa" : null); if (arrastado) e.dataTransfer.setData("text/plain", JSON.stringify({ type: "RotrAtalho", k: arrastado })); });
  painel.addEventListener("dragover", (e) => { if (!arrumando || !arrastado) return; e.preventDefault(); painel.querySelectorAll(".alvo").forEach(x => x.classList.remove("alvo")); e.target.closest("[data-k]")?.classList.add("alvo"); });
  painel.addEventListener("drop", (e) => { if (!arrumando || !arrastado) return; e.preventDefault(); e.stopPropagation(); const antes = e.target.closest("[data-k]")?.dataset.k; if (antes !== arrastado && arrastado[0] !== "_") guardar({ ordem: mover(visiveis(true).map(t => t.name), arrastado, antes?.[0] === "_" ? null : antes) }); arrastado = null; });
}
