// =============================================================================
// Conhecidos — registro: configurações, socket, botões e ganchos
// =============================================================================

import { SOCKET, registrarDadosConhecidos, origemNPC, lerNPC, nivelDe, salvarNPC, migrarMortos } from "./dados.js";
import { abrirFatos } from "./fatos.js";
import { importarLote, importarColando } from "./importar.js";
import { abrirConhecidos } from "./grade.js";
import { abrirCartao } from "./cartao.js";
import { abrirApresentar } from "./apresentar.js";
import { abrirEditorCartao } from "./editor.js";
import { registrarConfigGrupo, registrarGrupo, sincronizarGrupo } from "./grupo.js";
import { registrarConfigFerramentas, mesclarDuplicados, aplicarRetratos, gerenciarCategorias } from "./ferramentas.js";

import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { itemCabecalho } from "../../../rotr-sistemas-casa/scripts/cabecalho.js";

const elemento = (html) => (html instanceof HTMLElement ? html : html?.[0]);

/** Redesenha as janelas abertas de Conhecidos quando o registro muda. */
function atualizarJanelas() {
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.rotrConhecidos && app.rendered) app.render();
  }
}

export function registrarConhecidosInit() {
  registrarDadosConhecidos(atualizarJanelas);
  registrarConfigGrupo();
  registrarConfigFerramentas();
}

export function registrarConhecidosReady() {
  migrarMortos().catch(e => console.error("rotr | migrar mortos", e));
  game.socket.on(SOCKET, async (p) => {
    // Anotações dos jogadores: só o Mestre ativo grava
    if (p?.tipo === "conhecidos-nota" && game.user.isGM && game.users.activeGM?.isSelf) {
      const n = foundry.utils.deepClone(lerNPC(p.id));
      if (!n || nivelDe(n, p.uid) < 0) return;
      const campo = p.campo === "publica" ? "notasPublicas" : "notasPrivadas";
      n[campo] ??= {};
      n[campo][p.uid] = String(p.texto ?? "").slice(0, 4000);
      await salvarNPC(n);
      return;
    }
    // Sugestão de fato de um jogador: fica esperando o Mestre aceitar
    if (p?.tipo === "conhecidos-sugestao" && game.user.isGM && game.users.activeGM?.isSelf) {
      const n = foundry.utils.deepClone(lerNPC(p.id));
      const texto = String(p.texto ?? "").trim().slice(0, 600);
      if (!n || !texto || nivelDe(n, p.uid) < 0) return;
      n.sugestoes ??= [];
      n.sugestoes.push({ id: foundry.utils.randomID(10), uid: p.uid, texto, intimo: !!p.intimo, criado: Date.now() });
      await salvarNPC(n);
      const quem = game.users.get(p.uid)?.name ?? "Um jogador";
      ChatMessage.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id),
        content: `<p><i class="fa-solid fa-lightbulb"></i> <b>${foundry.utils.escapeHTML(quem)}</b> sugeriu um fato para <b>${foundry.utils.escapeHTML(n.nome)}</b>:</p><blockquote>${foundry.utils.escapeHTML(texto)}</blockquote><p><button type="button" data-rotr-fatos="${n.id}">Ver sugestões</button></p>` });
      return;
    }
    if (p?.tipo !== "conhecidos-abrir" || game.user.isGM) return;
    if (p.usuarios && !p.usuarios.includes(game.user.id)) return;
    for (const id of p.ids ?? []) abrirCartao(id);
  });
  ligarCliqueDuploNoToken();
  trocarFichaPeloCartao();
  registrarGrupo();
  return { grupo: sincronizarGrupo, duplicados: mesclarDuplicados, retratos: aplicarRetratos, categorias: gerenciarCategorias, lista: abrirConhecidos, cartao: abrirCartao, cartaoDoToken: abrirCartaoDoMestre, apresentar: abrirApresentar, editar: abrirEditorCartao, fatos: abrirFatos, importar: importarLote, importarColando };
}

/** Botões "Ver cartão" nas mensagens de apresentação. */
export function aoRenderizarConhecidos(message, html) {
  const raiz = elemento(html);
  if (!raiz) return;
  for (const b of raiz.querySelectorAll("[data-rotr-fatos]")) {
    b.addEventListener("click", (ev) => { ev.preventDefault(); abrirFatos(b.dataset.rotrFatos); });
  }
  for (const b of raiz.querySelectorAll("[data-rotr-cartao]")) {
    b.addEventListener("click", (ev) => { ev.preventDefault(); abrirCartao(b.dataset.rotrCartao); });
  }
}

/** Abre "Apresentar" com o token clicado + todos os selecionados. */
function apresentarSelecionados(principal) {
  const lista = [principal, ...(canvas.tokens?.controlled ?? [])].filter(t => t?.actor?.type === "npc");
  abrirApresentar(lista);
}

Hooks.on("renderTokenHUD", (hud, html) => {
  if (!game.user.isGM || !ligada("conhecidos")) return;
  const token = hud.object;
  if (token?.actor?.type !== "npc") return;
  const coluna = elemento(html)?.querySelector(".col.left");
  if (!coluna || coluna.querySelector(".rotr-conhecidos-hud")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "control-icon rotr-conhecidos-hud";
  b.dataset.tooltip = "Apresentar aos jogadores (todos os selecionados)";
  b.innerHTML = `<i class="fa-solid fa-user-plus"></i>`;
  b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); apresentarSelecionados(token); hud.close(); });
  coluna.appendChild(b);
  const c = document.createElement("button");
  c.type = "button";
  c.className = "control-icon rotr-conhecidos-hud";
  c.dataset.tooltip = "Cartão de conhecido (como os jogadores veem)";
  c.innerHTML = `<i class="fa-solid fa-address-card"></i>`;
  c.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); abrirCartaoDoMestre(token); hud.close(); });
  coluna.appendChild(c);
});

/** Mestre: abre o cartão do NPC (ou o editor, se ainda não estiver nos conhecidos). */
export function abrirCartaoDoMestre(origem) {
  const r = origemNPC(origem);
  if (!r) return ui.notifications.warn("Selecione o token de um NPC.");
  if (lerNPC(r.id)) abrirCartao(r.id);
  else abrirEditorCartao(r.id);
}

// ---- Ficha do NPC (cabeçalho) -----------------------------------------------------
itemCabecalho({ label: "Apresentar", icon: "fa-solid fa-user-plus",
  pode: (a) => a?.type === "npc" && ligada("conhecidos"), acao: (sheet) => abrirApresentar([sheet.token ?? sheet.actor]) });
itemCabecalho({ label: "Cartão", icon: "fa-solid fa-address-card",
  pode: (a) => a?.type === "npc" && ligada("conhecidos"), acao: (sheet) => abrirCartaoDoMestre(sheet.token ?? sheet.actor) });
Hooks.on("getHeaderControlsActorSheetV2", (app, controles) => {
  if (!game.user.isGM || app.document?.type !== "npc" || !ligada("conhecidos")) return;
  controles.unshift(
    { icon: "fa-solid fa-user-plus", label: "Apresentar", action: "rotrApresentar", onClick: () => abrirApresentar([app.token ?? app.document]) },
    { icon: "fa-solid fa-address-card", label: "Cartão de conhecido", action: "rotrCartao", onClick: () => abrirCartaoDoMestre(app.token ?? app.document) }
  );
});

// ---- Diretório de atores (clique direito) -----------------------------------------
function opcoesDiretorio(app, opcoes) {
  if (!ligada("conhecidos")) return;
  const idDe = (li) => (li instanceof HTMLElement ? li : li?.[0])?.dataset?.entryId ?? (li instanceof HTMLElement ? li : li?.[0])?.dataset?.documentId;
  const ehNPC = (li) => game.user.isGM && game.actors.get(idDe(li))?.type === "npc";
  opcoes.push(
    { name: "Apresentar aos jogadores", icon: `<i class="fa-solid fa-user-plus"></i>`, condition: ehNPC, callback: (li) => abrirApresentar([game.actors.get(idDe(li))]) },
    { name: "Cartão de conhecido", icon: `<i class="fa-solid fa-address-card"></i>`, condition: ehNPC, callback: (li) => {
      const r = origemNPC(game.actors.get(idDe(li)));
      if (r) abrirEditorCartao(r.id);
    } }
  );
}
Hooks.on("getActorContextOptions", opcoesDiretorio);
Hooks.on("getActorDirectoryEntryContext", opcoesDiretorio);

// ---- Clique duplo no token: jogador que conhece o NPC abre o cartão ------------------
/** NPC conhecido pelo jogador, sem permissão de Observador → id do cartão; senão null. */
function cartaoDoAtor(actor) {
  if (game.user.isGM || actor?.type !== "npc") return null;
  if (actor.testUserPermission(game.user, "OBSERVER")) return null;
  const r = origemNPC(actor);
  return r && nivelDe(lerNPC(r.id), game.user.id) >= 0 ? r.id : null;
}
function cartaoDoToken(token) { return token?.actor ? cartaoDoAtor(token.actor) : null; }

/**
 * Jogadores: a ficha de um NPC conhecido (com permissão Limitada ou nenhuma) abre o cartão
 * do módulo — vale para clique duplo no token e para links de ator nos diários.
 */
function trocarFichaPeloCartao() {
  const proto = CONFIG.Actor?.documentClass?.prototype;
  if (!proto || proto._rotrFichaCartao) return;
  let p = proto, desc = null;
  while (p && !(desc = Object.getOwnPropertyDescriptor(p, "sheet"))) p = Object.getPrototypeOf(p);
  if (!desc?.get) return;
  proto._rotrFichaCartao = true;
  Object.defineProperty(proto, "sheet", {
    configurable: true,
    get() {
      const id = cartaoDoAtor(this);
      if (!id) return desc.get.call(this);
      return {
        rendered: false, id: `rotr-cartao-${id}`,
        render: () => abrirCartao(id),
        close: async () => foundry.applications.instances?.get(`rotr-cartao-${id}`)?.close(),
        bringToFront: () => {}, maximize: async () => {}, minimize: async () => {}
      };
    }
  });
}

function ligarCliqueDuploNoToken() {
  const Classe = CONFIG.Token?.objectClass;
  const proto = Classe?.prototype;
  if (!proto || proto._rotrConhecidos) return;
  proto._rotrConhecidos = true;
  // Sem permissão o Foundry nem entrega o clique ao token: liberamos só para NPCs conhecidos
  const podeVer = proto._canView;
  proto._canView = function (user, event) {
    if (user === game.user && cartaoDoToken(this)) return true;
    return podeVer.call(this, user, event);
  };
  const duplo = proto._onClickLeft2;
  proto._onClickLeft2 = function (event) {
    const id = cartaoDoToken(this);
    if (id) return abrirCartao(id);
    return duplo.call(this, event);
  };
}

// ---- Barra de ferramentas → Tokens → "Pessoas que conhecemos" ----------------------
Hooks.on("getSceneControlButtons", (controles) => {
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools || !ligada("conhecidos")) return;
  tokens.tools.rotrConhecidos = {
    name: "rotrConhecidos",
    title: "Pessoas que conhecemos",
    icon: "fa-solid fa-address-book",
    order: Object.keys(tokens.tools).length + 1,
    button: true,
    visible: true,
    onChange: () => abrirConhecidos()
  };
});
