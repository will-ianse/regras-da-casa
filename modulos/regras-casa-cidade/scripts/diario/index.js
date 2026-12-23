// =============================================================================
// Diário com abas — ligação com o Foundry: opção, aviso do MEJ e o desvio que
// faz qualquer diário aberto pelo Mestre virar aba na janela única.
// =============================================================================

import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { deveDesviar, normalizarOpcoes } from "./abas.js";
import { abrirNoDiario, obterJanela, mostrarDiario } from "./janela.js";
import { carregarPreparo, importarDiarios, abrirOrganizador, palpiteDe, tipoDoDiario } from "./organizar.js";
import { botaoLateral, silenciarVoltar } from "../../../rotr-sistemas-casa/scripts/diario/marcar.js";

const MEJ = "monks-enhanced-journal";
const mejAtivo = () => !!game.modules.get(MEJ)?.active;
const ligado = () => { try { return game.settings.get(MODULO, game.user.isGM ? "diarioAbas" : "diarioAbasJogador"); } catch { return false; } };

export function registrarDiarioInit() {
  game.settings.register(MODULO, "diarioAbas", {
    name: "Diário com abas (Mestre)",
    hint: "Abre os diários numa janela só, com abas. Vale só para o Mestre. Desligado, os diários abrem do jeito padrão do Foundry.",
    scope: "client", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULO, "diarioAbasJogador", {
    name: "Diário com abas",
    hint: "Abre os diários que você pode ver numa janela só, com abas, grupos, favoritos e busca. A tecla J abre a janela. Vale só para você.",
    scope: "client", config: true, type: Boolean, default: false
  });
  // Cada um vê só a sua opção
  Hooks.on("renderSettingsConfig", (app, html) => {
    const el = html instanceof HTMLElement ? html : html?.[0] ?? app.element, k = `${MODULO}.${game.user.isGM ? "diarioAbasJogador" : "diarioAbas"}`;
    const g = el?.querySelector(`[name="${k}"]`)?.closest(".form-group"); if (g) g.style.display = "none";
  });
  game.settings.register(MODULO, "diarioPorTipo", {
    name: "Diário: cada tipo no seu grupo de abas",
    hint: "Um diário com tipo (Sessões, Cartas, Lojas, Mapas…) abre no grupo de abas do tipo dele. Desligado, abre no grupo em que você está. Vale só para você.",
    scope: "client", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULO, "diarioTipos", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MODULO, "diarioFonteMax", {
    name: "Diário: até quanto a fonte maior cresce (%)",
    hint: "Com o botão de fonte maior ligado, o texto cresce aos poucos conforme a janela fica larga, até este tanto. Vale só para você.",
    scope: "client", config: true, type: Number, default: 50,
    range: { min: 10, max: 100, step: 10 },
    onChange: () => { const j = obterJanela(); if (j.rendered) j.render(); }
  });
  game.settings.register(MODULO, "mouseLateral", {
    name: "Botões laterais do mouse não tiram do mundo",
    hint: "O botão de voltar/avançar do mouse deixa de levar para a tela de Setup. No Diário, eles voltam e avançam as páginas da aba. Vale só para você.",
    scope: "client", config: true, type: Boolean, default: true
  });
  if (ligada("diario")) game.keybindings.register(MODULO, "abrirDiario", {
    name: "Abrir o Diário (abas)",
    hint: "Abre a janela do Diário com as abas (ou traz para frente, se estiver minimizada).",
    editable: [{ key: "KeyJ" }],
    restricted: false,
    onDown: () => { if (!ligado()) return false; mostrarDiario(); return true; }
  });
  if (ligada("diario") || ligada("lojas")) game.keybindings.register(MODULO, "fecharAba", {
    name: "Fechar a aba (Diário e Lojas)",
    hint: "Fecha a aba que está na tela da janela Diário ou Lojas que estiver na frente.",
    editable: [{ key: "KeyW", modifiers: ["Control"] }],
    restricted: false,
    precedence: CONST.KEYBINDING_PRECEDENCE.PRIORITY,
    onDown: () => {
      const app = ui.activeWindow;
      if (!app?.rendered || app.minimized || typeof app.fecharAbaAtiva !== "function") return false;
      app.fecharAbaAtiva();
      return true;
    }
  });
}

/**
 * Botões laterais do mouse. No app do Foundry, o "voltar" do mouse não chega como clique:
 * o aplicativo manda a página voltar, e o próprio Foundry (popstate) pergunta se quer ir ao Setup.
 * Aqui seguramos esse popstate antes do Foundry (fase de captura) e, se o mouse estava no
 * Diário, voltamos a página da aba.
 */
/** Janelas que respondem aos botões laterais: { seletor, fn(acao) } (acao = "voltar" | "avancar"). */
const alvosLaterais = [];
export function aoBotaoLateral(seletor, fn) { alvosLaterais.push({ seletor, fn }); }
const alvoDe = (el) => alvosLaterais.find(a => el?.closest?.(a.seletor)) ?? null;

export function ligarBotoesLaterais() {
  const ligado = () => { try { return game.settings.get(MODULO, "mouseLateral"); } catch { return false; } };
  let sobre = null, tratadoEm = 0;
  aoBotaoLateral("#rotr-diario", (acao) => {
    const j = obterJanela();
    acao === "voltar" ? j.voltarAba() : j.avancarAba();
  });
  // "pointerover" só dispara quando o mouse entra num elemento novo (não a cada pixel)
  window.addEventListener("pointerover", (ev) => { sobre = alvoDe(ev.target); }, { capture: true, passive: true });
  const segurar = (ev) => { if (botaoLateral(ev.button) && ligado()) { ev.preventDefault(); ev.stopPropagation(); } };
  window.addEventListener("mousedown", segurar, true);
  window.addEventListener("auxclick", segurar, true);
  // No navegador o clique chega: trata aqui e marca para o popstate não repetir
  window.addEventListener("mouseup", (ev) => {
    const acao = botaoLateral(ev.button);
    if (!acao || !ligado()) return;
    ev.preventDefault();
    ev.stopPropagation();
    tratadoEm = Date.now();
    alvoDe(ev.target)?.fn(acao);
  }, true);
  // Rede de segurança: se o aviso do Foundry rodar antes da escuta abaixo (a ordem das
  // escutas na janela varia), a pergunta "voltar ao Setup?" é respondida "não" sem aparecer.
  const confirmOriginal = window.confirm.bind(window);
  window.confirm = (mensagem) => {
    let texto = "";
    try { texto = game.i18n.localize("APPLICATION.NavigateBackConfirm"); } catch { /* sem i18n */ }
    if (silenciarVoltar(mensagem, texto, ligado())) return false;
    return confirmOriginal(mensagem);
  };
  // No app: a página "volta". Segura antes do aviso do Foundry e continua no mundo.
  window.addEventListener("popstate", (ev) => {
    if (!ligado() || game._goingBack) return;
    ev.stopImmediatePropagation();
    history.pushState(null, null, location.href);
    if (Date.now() - tratadoEm < 800) return;
    sobre?.fn("voltar");
  }, true);
}


function desviarAberturaDeDiarios() {
  const Sheet = foundry.applications.sheets?.journal?.JournalEntrySheet;
  const proto = Sheet?.prototype;
  if (!proto || proto._rotrDiario) return;
  proto._rotrDiario = true;
  const original = proto.render;
  proto.render = function (options, _options) {
    const o = normalizarOpcoes(options, _options);
    const desviar = deveDesviar({
      pode: game.user.isGM || (!this.document?._temporaryObserver && this.document?.testUserPermission(game.user, "OBSERVER") && !this.document.pages.some(p => p._temporaryObserver)), ligado: ligado(), mejAtivo: mejAtivo(),
      force: !!o.force, rendered: this.rendered, nativo: !!o.rotrNativo
    });
    if (!desviar || this.document?.documentName !== "JournalEntry") return original.call(this, options, _options);
    abrirNoDiario(this.document, { pagina: o.pageId ?? null, ancora: o.anchor ?? null });
    return Promise.resolve(this);
  };
}

export function registrarDiarioReady() {
  if (game.user.isGM && mejAtivo()) {
    ui.notifications.warn("Desative o Monk's Enhanced Journal para usar o Diário com abas.");
  }
  desviarAberturaDeDiarios();
  registrarHooksDiario(); carregarPreparo();
  return { abrir: abrirNoDiario, janela: obterJanela, mostrar: mostrarDiario, organizar: abrirOrganizador, importar: importarDiarios, carregarPreparo, tipoDe: tipoDoDiario, palpite: palpiteDe };
}

/** Mudanças nos diários abertos redesenham a janela (sem atropelar uma edição). */
function registrarHooksDiario() {
  const janela = () => { const j = obterJanela(); return j.rendered ? j : null; };
  Hooks.on("updateJournalEntry", (entry) => janela()?.aoMudar(entry.uuid));
  Hooks.on("deleteJournalEntry", () => { if (game.user.isGM || ligado()) obterJanela().limparApagados(); });
  Hooks.on("createJournalEntryPage", (page) => janela()?.aoMudar(page.parent?.uuid));
  Hooks.on("updateJournalEntryPage", (page) => janela()?.aoMudar(page.parent?.uuid));
  Hooks.on("deleteJournalEntryPage", (page) => janela()?.aoMudar(page.parent?.uuid, { paginaApagada: page.uuid }));
}
