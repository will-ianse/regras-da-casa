// =============================================================================
// Destacar na tela (parte "destaque") — substitui o Remote Highlight UI.
// Ctrl + clique do meio (ou do botão lateral) num pedaço da tela destaca o mesmo
// pedaço na tela dos outros. Diferenças do original:
// - Dentro de uma janela (ficha, diário, loja…), o destaque vai pelo DOCUMENTO:
//   se a pessoa não estiver com aquela janela aberta, ela abre sozinha (se a
//   pessoa puder ver), na aba certa, e o pedaço é achado dentro dela.
// - Se o pedaço não for achado, destaca a janela inteira (em vez de nada).
// - Funciona com as janelas novas do v14 (ApplicationV2) e reencontra o pedaço
//   quando a janela se redesenha no meio do destaque.
// - Quem destacou fica sabendo para quem não apareceu, e por quê.
// - Clique no mapa: vira um ping no mapa para todos.
// =============================================================================

import { MODULO } from "../essencia/config.js";

const SOCKET = `module.${MODULO}`;
const DURACAO = 3500;
const ATRIBUTOS = ["data-action", "data-tab", "data-item-id", "data-uuid", "data-message-id", "data-document-id", "data-entry-id", "data-actor-id",
  "data-slug", "data-skill", "data-statistic", "data-save", "data-property", "data-control", "data-tool", "data-pack", "data-folder-id",
  "data-trait", "data-id", "data-aba", "data-group", "data-option", "data-strike", "data-action-index", "data-filter", "name", "for"];
const CLASSES_IGNORADAS = /^(active|open|ativa|ativo|expanded|collapsed|hover|focus|selected|rh-|rotr-destaque)/;

let ferramentaAtiva = false;
let soPara = null;               // id do usuário (destacar só para ele)
let overlay = null, previa = null, timerFim = null, timerPulso = null, alvoAtual = null;

const pode = () => {
  const n = game.settings.get(MODULO, "destaquePermissao");
  return n === "todos" || game.user.isGM || (n === "confiaveis" && game.user.isTrusted);
};

// ---- Descrever o pedaço da tela -------------------------------------------------------------
function appDe(el) {
  const raiz = el.closest(".application, .app.window-app, .window-app");
  if (!raiz) return null;
  const inst = foundry.applications.instances?.get(raiz.id)
    ?? Object.values(ui.windows ?? {}).find(w => raizDe(w) === raiz);
  return inst ? { raiz, app: inst } : { raiz, app: null };
}
const docDe = (app) => app?.document ?? app?.object ?? app?.actor ?? app?.item ?? null;

function parte(el, ctx, filho) {
  let s = el.tagName.toLowerCase();
  const unico = (sel) => { try { return ctx.querySelectorAll(`${sel}${filho}`).length === 1; } catch { return false; } };
  if (el.id && !/^app-\d+|\d{5,}/.test(el.id)) { const t = `${s}#${CSS.escape(el.id)}`; if (unico(t)) return t; }
  for (const a of ATRIBUTOS) {
    const v = el.getAttribute(a);
    if (v == null || v === "") continue;
    s += `[${a}="${CSS.escape(v)}"]`;
    if (unico(s)) return s;
  }
  for (const c of [...el.classList].filter(c => !CLASSES_IGNORADAS.test(c))) {
    s += `.${CSS.escape(c)}`;
    if (unico(s)) return s;
  }
  if (el.parentElement) {
    const irmaos = [...el.parentElement.children].filter(x => x.tagName === el.tagName);
    if (irmaos.length > 1) s += `:nth-of-type(${irmaos.indexOf(el) + 1})`;
  }
  return s;
}
/** Seletor curto e único dentro de "ctx" (a janela, ou a página inteira). */
function seletor(el, ctx) {
  const partes = [];
  let atual = el;
  for (let i = 0; i < 12 && atual && atual !== ctx && atual !== document.documentElement && atual !== document.body; i++) {
    const filho = partes.length ? ` > ${partes.join(" > ")}` : "";
    partes.unshift(parte(atual, ctx, filho));
    const sel = partes.join(" > ");
    try { if (ctx.querySelectorAll(sel).length === 1) return sel; } catch {}
    atual = atual.parentElement;
  }
  return partes.join(" > ");
}

function descrever(el) {
  // Sobe até um elemento "de verdade" (ícone dentro de botão → o botão)
  const util = el.closest("button, a, li, label, .item, .tag, .chip, input, select, textarea, h1, h2, h3, h4, tr, img, [data-action], [data-tooltip]") ?? el;
  const texto = (util.innerText ?? util.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const a = appDe(util);
  const d = { tag: util.tagName, texto };
  if (a) {
    const doc = docDe(a.app);
    d.janela = { classe: a.app?.constructor?.name ?? null, doc: doc?.uuid ?? null, titulo: a.app?.title ?? a.raiz.querySelector(".window-title")?.textContent?.trim() ?? "",
      seletor: seletor(util, a.raiz), aba: util.closest(".tab[data-tab]")?.dataset.tab ?? null, grupo: util.closest(".tab[data-group]")?.dataset.group ?? null,
      sheetTab: util.closest(".sheet-content .tab, .sheet-body .tab")?.dataset.tab ?? null,
      abaApp: typeof a.app?.aba === "string" ? a.app.aba : null };
  } else {
    d.global = seletor(util, document);
    d.sidebar = util.closest("#sidebar .tab[data-tab], #sidebar-content .tab[data-tab], .sidebar-tab[data-tab]")?.dataset.tab ?? null;
  }
  const msg = util.closest("[data-message-id]");
  if (msg) d.mensagem = msg.dataset.messageId;
  return d;
}

// ---- Achar o pedaço na tela de quem recebe ---------------------------------------------------
const espera = (ms) => new Promise(r => setTimeout(r, ms));
const visivel = (el) => { const r = el?.getBoundingClientRect?.(); return !!r && (r.width > 0 || r.height > 0); };
// Cuidado: o elemento de uma ficha nova é um <form>, e form[0] é o primeiro campo dele
const raizDe = (app) => { const e = app?.element; return e instanceof HTMLElement ? e : (e?.[0] ?? null); };

function janelasAbertas() {
  return [...(foundry.applications.instances?.values() ?? []), ...Object.values(ui.windows ?? {})].filter(a => a.rendered);
}

async function acharJanela(j) {
  let app = janelasAbertas().find(a => j.doc && docDe(a)?.uuid === j.doc && (!j.classe || a.constructor.name === j.classe))
    ?? janelasAbertas().find(a => j.doc && docDe(a)?.uuid === j.doc)
    ?? janelasAbertas().find(a => !j.doc && j.classe && a.constructor.name === j.classe);
  if (app) { app.bringToFront?.() ?? app.bringToTop?.(); if (app.minimized) await app.maximize?.(); return { app }; }
  if (!j.doc) return { erro: "a janela não está aberta" };
  if (!game.settings.get(MODULO, "destaqueAbrir")) return { erro: "a janela não está aberta" };
  const doc = await fromUuid(j.doc).catch(() => null);
  if (!doc) return { erro: "não existe aqui" };
  if (!doc.testUserPermission?.(game.user, "LIMITED") && !game.user.isGM) return { erro: "sem permissão para ver" };
  // Mesma ficha que quem destacou estava usando (ex.: a ficha do grupo do módulo), se estiver registrada
  const registradas = Object.values(CONFIG[doc.documentName]?.sheetClasses?.[doc.type] ?? {});
  const Cls = j.classe ? registradas.find(r => r.cls?.name === j.classe)?.cls : null;
  const sheet = Cls && Cls !== doc.sheet?.constructor ? new Cls({ document: doc }) : doc.sheet;
  if (!sheet) return { erro: "não tem janela" };
  await sheet.render(true);
  for (let i = 0; i < 20 && !sheet.rendered; i++) await espera(100);
  await espera(150);
  return { app: sheet };
}

async function irParaAba(app, j) {
  if (j.abaApp && typeof app.aba === "string" && app.aba !== j.abaApp) { app.aba = j.abaApp; await app.render(); await espera(150); }
  const raiz = raizDe(app);
  const aba = j.sheetTab ?? j.aba;
  if (!aba || !raiz) return;
  const ativa = raiz.querySelector(`.tab[data-tab="${CSS.escape(aba)}"]`);
  if (ativa?.classList.contains("active")) return;
  try {
    if (app.changeTab && j.grupo) app.changeTab(aba, j.grupo);
    else if (app.activateTab) app.activateTab(aba);
    else if (app._tabs?.[0]) app._tabs[0].activate(aba, { triggerCallback: true });
    else raiz.querySelector(`nav [data-tab="${CSS.escape(aba)}"]`)?.click();
  } catch { raiz.querySelector(`nav [data-tab="${CSS.escape(aba)}"]`)?.click(); }
  await espera(150);
}

function porTexto(ctx, d) {
  if (!d.texto) return null;
  return [...ctx.querySelectorAll(d.tag)].find(e => (e.innerText ?? e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80) === d.texto && visivel(e)) ?? null;
}

async function localizar(d) {
  if (d.janela) {
    const { app, erro } = await acharJanela(d.janela);
    if (!app) return { erro };
    await irParaAba(app, d.janela);
    let el = null, raiz = null;
    for (let i = 0; i < 8 && !(el && visivel(el)); i++) {
      if (i) await espera(150);
      raiz = raizDe(app);
      try { el = raiz?.querySelector(d.janela.seletor); } catch {}
      el = (el && visivel(el)) ? el : porTexto(raiz, d) ?? el;
    }
    if (el) return { el, reachar: () => { try { return raizDe(app)?.querySelector(d.janela.seletor) ?? porTexto(raizDe(app), d); } catch { return null; } } };
    return { el: raiz, aviso: "o pedaço não apareceu; destaquei a janela", reachar: () => raizDe(app) };
  }
  if (d.sidebar && ui.sidebar?.activeTab !== d.sidebar) { try { ui.sidebar.changeTab?.(d.sidebar, "primary") ?? ui.sidebar.activateTab?.(d.sidebar); } catch {} await espera(150); }
  let el = null;
  try { el = document.querySelector(d.global); } catch {}
  if (!el && d.mensagem) el = document.querySelector(`#chat [data-message-id="${d.mensagem}"], .chat-log [data-message-id="${d.mensagem}"]`);
  if (!el || !visivel(el)) el = porTexto(document, d) ?? el;
  if (!el) return { erro: "esse pedaço não existe na tela" };
  return { el, reachar: () => { try { return document.querySelector(d.global); } catch { return null; } } };
}

// ---- Desenhar ---------------------------------------------------------------------------------
function posicionar(caixa, el) {
  const r = el.getBoundingClientRect(), m = 6;
  Object.assign(caixa.style, { top: `${r.top - m}px`, left: `${r.left - m}px`, width: `${r.width + 2 * m}px`, height: `${r.height + 2 * m}px` });
}
function parar() {
  clearTimeout(timerFim); clearInterval(timerPulso);
  alvoAtual = null;
  overlay?.classList.remove("ativo", "pulso");
}
async function mostrar(d, de) {
  if (!game.settings.get(MODULO, "destaqueReceber")) return { erro: "desligou o receber" };
  const r = await localizar(d);
  if (!r.el) return r;
  parar();
  const rolar = r.el.closest?.(".window-content, .sheet-body, .scrollable, #chat-log, .chat-log, .directory-list") ?? null;
  if (rolar && rolar !== r.el) { r.el.scrollIntoView({ block: "center", behavior: "instant" }); await espera(30); }
  alvoAtual = { el: r.el, reachar: r.reachar };
  posicionar(overlay, r.el);
  overlay.dataset.quem = de ?? "";
  overlay.classList.add("ativo");
  timerPulso = setInterval(() => {
    if (!alvoAtual) return;
    if (!alvoAtual.el?.isConnected || !visivel(alvoAtual.el)) alvoAtual.el = alvoAtual.reachar?.() ?? alvoAtual.el;
    if (alvoAtual.el?.isConnected) posicionar(overlay, alvoAtual.el);
    overlay.classList.toggle("pulso");
  }, 350);
  timerFim = setTimeout(parar, DURACAO);
  return { ok: true, aviso: r.aviso };
}

// ---- Enviar / receber ---------------------------------------------------------------------------
let ultimo = 0;
async function destacar(el, ev) {
  if (!el || Date.now() - ultimo < 150) return;
  ultimo = Date.now();
  if (el.closest("#board") || el.tagName === "CANVAS") {
    const ponto = canvas?.canvasCoordinatesFromClient?.({ x: ev.clientX, y: ev.clientY }) ?? canvas?.mousePosition;
    if (ponto) return canvas.ping(ponto);
    return;
  }
  const d = descrever(el);
  const id = foundry.utils.randomID();
  game.socket.emit(SOCKET, { tipo: "destaque", id, d, de: game.user.id, para: soPara });
  await mostrar(d, game.user.name);
  respostas.set(id, { falhas: [], timer: setTimeout(() => relatar(id), 2500) });
}

const respostas = new Map();
function relatar(id) {
  const r = respostas.get(id);
  respostas.delete(id);
  if (!r?.falhas.length) return;
  ui.notifications.warn(`Destaque não apareceu para: ${r.falhas.map(f => `${f.nome} (${f.motivo})`).join("; ")}.`);
}

async function aoReceber(p) {
  if (p?.tipo === "destaque") {
    if (p.de === game.user.id || (p.para && p.para !== game.user.id)) return;
    const quem = game.users.get(p.de)?.name;
    const r = await mostrar(p.d, quem);
    if (!r.ok || r.aviso) game.socket.emit(SOCKET, { tipo: "destaque-falhou", id: p.id, para: p.de, nome: game.user.name, motivo: r.erro ?? r.aviso });
  } else if (p?.tipo === "destaque-falhou" && p.para === game.user.id) {
    respostas.get(p.id)?.falhas.push({ nome: p.nome, motivo: p.motivo });
  }
}

// ---- Entrada do usuário --------------------------------------------------------------------------
function modificadoresOk(ev) {
  const quer = game.settings.get(MODULO, "destaqueTecla");
  const tem = { ctrl: ev.ctrlKey || ev.metaKey, shift: ev.shiftKey, alt: ev.altKey };
  return ({ ctrl: tem.ctrl && !tem.shift && !tem.alt, "ctrl+shift": tem.ctrl && tem.shift && !tem.alt, shift: tem.shift && !tem.ctrl && !tem.alt, alt: tem.alt && !tem.ctrl && !tem.shift })[quer] ?? false;
}
function aoAuxClick(ev) {
  if (!pode() || ev.button === 0 || ev.button === 2 || !modificadoresOk(ev)) return;
  ev.preventDefault(); ev.stopPropagation();
  destacar(document.elementFromPoint(ev.clientX, ev.clientY), ev);
}
function aoClicar(ev) {
  if (!ferramentaAtiva || ev.button !== 0) return;
  ev.preventDefault(); ev.stopPropagation();
  alternarFerramenta(false);
  destacar(document.elementFromPoint(ev.clientX, ev.clientY), ev);
}
function aoMover(ev) {
  if (!ferramentaAtiva) return;
  const el = document.elementFromPoint(ev.clientX, ev.clientY);
  if (el) posicionar(previa, el);
}
let ultimoMouse = { clientX: 0, clientY: 0 };
document.addEventListener("pointermove", (ev) => { ultimoMouse = { clientX: ev.clientX, clientY: ev.clientY }; }, { passive: true });

function alternarFerramenta(valor = !ferramentaAtiva) {
  if (!pode()) return;
  ferramentaAtiva = valor;
  previa?.classList.toggle("ativo", ferramentaAtiva);
  const t = ui.controls?.controls?.tokens?.tools?.rotrDestaque;
  if (t) t.active = ferramentaAtiva;
  ui.controls?.render?.();
}

// ---- Registro --------------------------------------------------------------------------------------
export function registrarDestaqueInit() {
  game.settings.register(MODULO, "destaqueReceber", { name: "Destacar na tela: receber destaques", hint: "Mostrar na sua tela os destaques que os outros fazem.", scope: "client", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "destaqueTecla", { name: "Destacar na tela: tecla", hint: "Segure esta tecla e clique com o botão do meio (ou um botão lateral) no que quer destacar.", scope: "client", config: true, type: String, default: "ctrl",
    choices: { ctrl: "Ctrl", "ctrl+shift": "Ctrl + Shift", shift: "Shift", alt: "Alt" } });
  game.settings.register(MODULO, "destaquePermissao", { name: "Destacar na tela: quem pode destacar", scope: "world", config: true, type: String, default: "todos",
    choices: { mestre: "Só o Mestre", confiaveis: "Mestre e jogadores de confiança", todos: "Todos" } });
  game.settings.register(MODULO, "destaqueAbrir", { name: "Destacar na tela: abrir a janela se não estiver aberta", hint: "Quem recebe o destaque de uma ficha, diário ou loja que não está aberta na tela dele vê a janela abrir sozinha (se puder ver).", scope: "client", config: true, type: Boolean, default: true });
  game.keybindings.register(MODULO, "destaqueFerramenta", { name: "Destacar na tela: escolher com o mouse", hint: "Liga a ferramenta: o próximo clique destaca.", editable: [], onDown: () => { alternarFerramenta(); return true; } });
  game.keybindings.register(MODULO, "destaqueAgora", { name: "Destacar na tela: o que está sob o mouse", editable: [], onDown: () => { if (pode()) destacar(document.elementFromPoint(ultimoMouse.clientX, ultimoMouse.clientY), ultimoMouse); return true; } });
  Hooks.on("getSceneControlButtons", (controles) => {
    if (!controles.tokens?.tools || !pode()) return;
    controles.tokens.tools.rotrDestaque = { name: "rotrDestaque", title: "Destacar na tela dos outros (ou Ctrl + clique do meio)", icon: "fa-solid fa-highlighter", toggle: true, get active() { return ferramentaAtiva; }, set active(_v) { /* quem manda é ferramentaAtiva */ }, order: 4, visible: true, button: false,
      onChange: (ev, ativo) => alternarFerramenta(!!ativo) };
  });
  Hooks.on("getUserContextOptions", (_app, opcoes) => {
    opcoes.push(
      { name: "Destacar só para este jogador", icon: '<i class="fa-solid fa-bullseye"></i>', condition: (li) => pode() && li.dataset.userId !== game.user.id && soPara !== li.dataset.userId,
        callback: (li) => { soPara = li.dataset.userId; marcarLista(); ui.notifications.info(`Destaques só para ${game.users.get(soPara)?.name}.`); } },
      { name: "Destacar para todos de novo", icon: '<i class="fa-solid fa-users"></i>', condition: (li) => soPara === li.dataset.userId,
        callback: () => { soPara = null; marcarLista(); } }
    );
  });
  Hooks.on("renderPlayers", marcarLista);
  Hooks.on("renderPlayerList", marcarLista);
}
function marcarLista() {
  document.querySelectorAll("#players [data-user-id], #player-list [data-user-id]").forEach(li => li.classList.toggle("rotr-destaque-so", li.dataset.userId === soPara));
}

/** Traz a tecla que o usuário usava no Remote Highlight (Shift, Ctrl+Shift…), uma vez. */
function trazerTeclaAntiga() {
  try {
    const arm = game.settings.storage.get("client");
    if (arm.getItem(`${MODULO}.destaqueTecla`) != null || arm.getItem(`${MODULO}.destaqueTeclaMigrada`)) return;
    let v = arm.getItem("remote-highlight-ui.keybinding-modifiers");
    arm.setItem(`${MODULO}.destaqueTeclaMigrada`, "1");
    if (!v) return;
    try { v = JSON.parse(v); } catch {}
    if (typeof v === "string") { try { v = JSON.parse(v); } catch {} }
    const k = Array.isArray(v) ? v.map(x => String(x).toLowerCase()).sort().join("+") : "";
    const mapa = { control: "ctrl", "control+shift": "ctrl+shift", shift: "shift" };
    if (mapa[k]) game.settings.set(MODULO, "destaqueTecla", mapa[k]);
  } catch (e) { console.warn(`${MODULO} | tecla do destaque`, e); }
}

export function registrarDestaqueReady() {
  trazerTeclaAntiga();
  overlay = document.createElement("div"); overlay.className = "rotr-destaque-caixa"; document.body.append(overlay);
  previa = document.createElement("div"); previa.className = "rotr-destaque-previa"; document.body.append(previa);
  document.body.addEventListener("auxclick", aoAuxClick, true);
  document.body.addEventListener("mousedown", (ev) => { if (ev.button === 1 && pode() && modificadoresOk(ev)) ev.preventDefault(); }, true);
  document.body.addEventListener("click", aoClicar, true);
  document.body.addEventListener("mousemove", aoMover, { passive: true });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { parar(); if (ferramentaAtiva) alternarFerramenta(false); } });
  game.socket.on(SOCKET, (p) => { if (p?.tipo?.startsWith("destaque")) aoReceber(p); });
  return { destacar: (el) => destacar(el, ultimoMouse), parar, descrever, mostrar };
}
