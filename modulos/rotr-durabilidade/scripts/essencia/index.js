// Pedras de Essência — ligação com o Foundry (faz parte de "Materiais e Forja").
import "../../../rotr-sistemas-casa/scripts/main.js"; // a Base sempre primeiro
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { itemCabecalho } from "../../../rotr-sistemas-casa/scripts/cabecalho.js";
import { publicar } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import * as dados from "./dados.js";
import { abrirEssencia } from "./janela.js";
import { JanelaImagens, atualizarImagensExistentes } from "./imagens.js";
import { estaMorto, jaExtraido, liberarCorpo, solicitarExtracao, aoRenderizarMensagem, aoCriarMensagem, aoAtualizarAtor, registrarSocket, garantirAcaoNosPersonagens } from "./extracao.js";

publicar("essencia/dados.js", dados);
const elemento = (html) => (html instanceof HTMLElement ? html : html?.[0]);

Hooks.once("init", () => {
  game.settings.register(MODULO, "acaoJogadores", {
    name: "Ação \"Extrair Essência\" nos personagens",
    hint: "Adiciona automaticamente a ação Extrair Essência (aba Ações → Exploração) às fichas dos jogadores.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => garantirAcaoNosPersonagens()
  });
  game.settings.registerMenu(MODULO, "imagensMenu", {
    name: "Imagens das Pedras",
    label: "Configurar imagens por estágio",
    hint: "Escolha ou envie uma imagem para cada estágio (Cinza Opaca, Cinza Cintilante… Prisma).",
    icon: "fa-solid fa-images",
    type: JanelaImagens,
    restricted: true
  });
  game.settings.register(MODULO, "imagensPorNivel", {
    scope: "world", config: false, type: Object, default: {}
  });
  game.settings.register(MODULO, "usarCatalogo", {
    name: "Usar o catálogo dos Livros 1 e 2",
    hint: "Criaturas do catálogo da Calculadora (pelo nome da ficha, em português ou inglês) já vêm com densidade, afinidade, pecado e habilidades preenchidas.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULO, "pedraOculta", {
    name: "Pedras chegam não identificadas",
    hint: "As pedras extraídas entram na ficha como itens não identificados (os jogadores veem só a avaliação superficial).",
    scope: "world", config: true, type: Boolean, default: true
  });
});

Hooks.once("ready", async () => {
  if (!ligada("essencia")) return;
  game.modules.get(MODULO).api.essencia = { abrir: abrirEssencia, ler: dados.lerEssencia, solicitar: solicitarExtracao, liberar: liberarCorpo, imagens: () => new JanelaImagens().render(true), atualizarImagens: atualizarImagensExistentes };
  registrarSocket(); await garantirAcaoNosPersonagens();
});
Hooks.on("renderChatMessageHTML", (message, html) => { if (ligada("essencia")) aoRenderizarMensagem(message, html); });
Hooks.on("createChatMessage", (message) => { if (ligada("essencia")) aoCriarMensagem(message); });
Hooks.on("updateActor", (actor, mudancas, opcoes, userId) => { if (ligada("essencia")) aoAtualizarAtor(actor, mudancas, opcoes, userId); });

// ---- HUD do token (clique direito) ------------------------------------------
function botaoHUD(icone, dica, aoClicar, classeExtra = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `control-icon rotr-essencia-hud ${classeExtra}`;
  b.dataset.tooltip = dica;
  b.innerHTML = `<i class="${icone}"></i>`;
  b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); aoClicar(); });
  return b;
}

Hooks.on("renderTokenHUD", (hud, html) => {
  if (!game.user.isGM || !ligada("essencia")) return;
  const token = hud.object;
  const doc = token?.document;
  if (token?.actor?.type !== "npc") return;
  const coluna = elemento(html)?.querySelector(".col.right");
  if (!coluna || coluna.querySelector(".rotr-essencia-hud")) return;

  coluna.appendChild(botaoHUD("fa-solid fa-gem", "Essência da Criatura", () => abrirEssencia(doc)));

  if (estaMorto(doc)) {
    if (jaExtraido(doc)) {
      coluna.appendChild(botaoHUD("fa-solid fa-rotate-left", "Já extraído — clique para liberar de novo",
        async () => { await liberarCorpo(doc); hud.render(); }, "rotr-extraido"));
    } else {
      coluna.appendChild(botaoHUD("fa-solid fa-hand-holding-medical", "Solicitar Extração (todos os corpos selecionados)",
        () => {
          const selecionados = canvas.tokens.controlled.map(t => t.document);
          solicitarExtracao([doc, ...selecionados], { solicitante: "Mestre" });
          hud.close();
        }));
    }
  }
});

// ---- Botão na ficha do NPC --------------------------------------------------
itemCabecalho({
  label: "Essência", icon: "fa-solid fa-gem",
  pode: (a) => a?.type === "npc" && ligada("essencia"),
  acao: (sheet) => abrirEssencia(sheet.actor)
});

Hooks.on("getHeaderControlsActorSheetV2", (app, controles) => {
  if (!game.user.isGM || app.document?.type !== "npc" || !ligada("essencia")) return;
  controles.unshift({
    icon: "fa-solid fa-gem",
    label: "Essência",
    action: "rotrEssencia",
    onClick: () => abrirEssencia(app.document)
  });
});

