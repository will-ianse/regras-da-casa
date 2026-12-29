import "./essencia/index.js"; // Pedras de Essência
// =============================================================================
// As Regras da Casa by Ianse — Durabilidade e Materiais: ponto de entrada
// =============================================================================

import { registrarListaRunas } from "./sistema.js";
import { MOD, TIPOS, ehGMAtivo } from "./constantes.js";
import { JanelaMateriais, invalidarTabela, tabela, material, materialDoItem, pf2eDe, precoChassi, precoBruto, volumeBruto, nomeMaterial } from "./materiais.js";
import { calcular, ler, gerenciado } from "./calculo.js";
import { aplicarDano, danificar, definirPV, definirPVTemp, reparar, bemCuidado, reforjar, precoReforjarPC, registrarClasses, sincronizarEscudo, sincronizarTodosEscudos, recalcularTudo, todosOsItens } from "./estado.js";
import { sincronizarEfeitos, sincronizarTodosEfeitos } from "./efeitos.js";
import { repararComPericia, atividadeBemCuidado } from "./atividades.js";
import { aoCriarMensagem, aoRenderizarMensagem } from "./gatilhos.js";
import { aoRenderizarFicha } from "./ficha.js";
import { registrarTiposPF2e, registrarFichaMaterial } from "./sistema.js";
import { conferirRunasNovas } from "./runas.js";
import { CalculadoraForja, JanelaRegrasForja, calcularEtapa, etapasDoItem, regras as regrasForja } from "./forja.js";
import { aoRenderizarFichaAtor } from "./ficha-ator.js";
import { BotaoDiario, atualizarTextoDoDiario, gerarDiario, registrarAutoDiario, sincronizarCompendioDiario } from "./diario.js";
import { registrarTracos, registrarAdamante } from "./tracos.js";
import { registrarNomes, porPalavraGolpe } from "./nomes.js";
import { registrarChatForja } from "./forja.js";

const recalcular = foundry.utils.debounce(async () => { await recalcularTudo(); await sincronizarTodosEfeitos(); }, 300);

function registrarOpcoes() {
  game.settings.registerMenu(MOD, "tabelaMenu", {
    name: "Tabela de materiais",
    label: "Abrir a tabela",
    hint: "Criar, esconder, renomear e ajustar a Dureza fina/item dos materiais.",
    icon: "fa-solid fa-cubes",
    type: JanelaMateriais,
    restricted: true
  });
  game.settings.registerMenu(MOD, "forjaMenu", {
    name: "Calculadora de forja",
    label: "Abrir a calculadora",
    hint: "Prazo, insumos e abatimento para forjar um item (spec v10 §7). Na ficha do item há um botão que já preenche os dados.",
    icon: "fa-solid fa-fire-burner",
    type: CalculadoraForja,
    restricted: false
  });
  try { game.settings.registerMenu(MOD, "diarioMenu", {
    name: "Diário de regras",
    label: "Gerar / atualizar o diário",
    hint: "Cria (ou atualiza) o diário \"As Regras da Casa — Durabilidade, Materiais e Forja\" com os números atuais do módulo. Páginas criadas por você no diário são mantidas.",
    icon: "fa-solid fa-book",
    type: BotaoDiario,
    restricted: true
  }); } catch (e) { console.error(`${MOD} | menu do diário`, e); }
  game.settings.registerMenu(MOD, "regrasForjaMenu", {
    name: "Regras de forja",
    label: "Editar os números",
    hint: "Dias-base, multiplicadores de nível, grau, volume, raridade e fórmula, alcance, abatimento e perdas.",
    icon: "fa-solid fa-sliders",
    type: JanelaRegrasForja,
    restricted: true
  });
  game.settings.register(MOD, "regrasForja", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(MOD, "efeitosMateriais", {
    scope: "world", config: false, type: Object, default: {},
    onChange: () => { registrarTracos(); if (ehGMAtivo()) sincronizarTodosEfeitos(); }
  });
  game.settings.register(MOD, "runasSoFormulas", {
    name: "Lista de runas: só as fórmulas conhecidas",
    hint: "Na ficha de arma e armadura, a lista de runas de propriedade mostra só as runas cuja fórmula o dono do item conhece (as já gravadas sempre aparecem). A lista já vem ordenada por nível.",
    scope: "world", config: true, type: Boolean, default: false
  });
  registrarNomes(() => recalcular());
  game.settings.register(MOD, "runasComoTracos", {
    name: "Runas de propriedade como traços",
    hint: "A arma e a armadura mostram cada runa de propriedade junto dos traços, na ficha, no inventário e no chat, com o que ela faz ao passar o mouse. Nada é gravado no item.",
    scope: "world", config: true, type: Boolean, default: true, onChange: () => recalcular()
  });
  game.settings.register(MOD, "diarioAuto", {
    name: "Atualizar o diário de regras sozinho",
    hint: "Quando uma configuração do módulo muda, as páginas geradas do diário se atualizam (só se o diário já existir).",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "danoFalhaReparo", {
    name: "Reparar: dano na falha crítica",
    hint: "Fórmula de dano ao item (ignora a Dureza). @rank = grau em Artesanato (1 treinado … 4 lendário). Padrão: (@rank+1)d6.",
    scope: "world", config: true, type: String, default: "(@rank+1)d6"
  });
  game.settings.register(MOD, "regrasPreco", {
    scope: "world", config: false, type: Object, default: {},
    onChange: () => { invalidarTabela(); recalcular(); }
  });
  game.settings.register(MOD, "materiais", {
    scope: "world", config: false, type: Object, default: { editados: {}, novos: [] },
    onChange: () => { invalidarTabela(); registrarTiposPF2e(); registrarTracos(); recalcular(); }
  });
  game.settings.register(MOD, "comunsBaixoGrau", {
    name: "Materiais comuns contam como baixo grau",
    hint: "Aço, couro, tecido e madeira comuns param no estágio 2 de runas (+3). Desligado, não têm teto.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => recalcular()
  });
  game.settings.register(MOD, "armaAtiva", {
    name: "Desgaste de armas",
    hint: "Falha crítica num Golpe gera o cartão de desgaste da arma para o Mestre.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "gatilhoArma", {
    name: "Gatilho da arma",
    hint: "Quais falhas críticas desgastam a arma.",
    scope: "world", config: true, type: String, default: "critico",
    choices: { critico: "Qualquer falha crítica", nat1: "Só com 1 natural", primeiro: "Só no 1º ataque do turno" }
  });
  game.settings.register(MOD, "percentualArma", {
    name: "Parte do dano do Golpe que vai para a arma (%)",
    hint: "Na falha crítica, rola o dano normal do Golpe (com atributo, runas de propriedade e traços) e a arma sofre esta parte, menos a Dureza.",
    scope: "world", config: true, type: Number, default: 50,
    range: { min: 10, max: 100, step: 5 }
  });
  game.settings.register(MOD, "armaduraAtiva", {
    name: "Desgaste de armaduras",
    hint: "Sofrer um acerto crítico gera o cartão de desgaste da armadura vestida.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "percentualArmadura", {
    name: "Parte do dano crítico que vai para a armadura (%)",
    scope: "world", config: true, type: Number, default: 50,
    range: { min: 10, max: 100, step: 5 }
  });
  game.settings.register(MOD, "tiposIgnorados", {
    name: "Tipos de dano que não afetam itens",
    hint: "Slugs do PF2e separados por vírgula. Padrão: spirit, poison, bleed, mental, void, vitality.",
    scope: "world", config: true, type: String, default: "spirit, poison, bleed, mental, void, vitality"
  });
  game.settings.register(MOD, "ignorarPersistente", {
    name: "Dano persistente não afeta itens",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "runasAcimaDoGrau", {
    name: "Runas de propriedade acima do grau do material",
    hint: "Baixo grau aceita runas até o nível 8, padrão até 15, alto até 20. Bloquear: a runa nova não é gravada. Avisar: grava, mas avisa. O painel do item sempre mostra as que passam do limite.",
    scope: "world", config: true, type: String, default: "bloquear",
    choices: { bloquear: "Bloquear", avisar: "Só avisar" }
  });
  game.settings.register(MOD, "taxaReforjar", {
    name: "Reforjar: % do preço do item (armas e armaduras)",
    hint: "Preço do serviço de reforjar um item destruído numa loja.",
    scope: "world", config: true, type: Number, default: 50, range: { min: 0, max: 100, step: 5 }
  });
  game.settings.register(MOD, "taxaReforjarEscudo", {
    name: "Reforjar: % do preço do item (escudos)",
    hint: "Escudos quebram mais, então a taxa é menor.",
    scope: "world", config: true, type: Number, default: 25, range: { min: 0, max: 100, step: 5 }
  });
  game.settings.register(MOD, "forjaPermissao", {
    name: "Fabricar: jogadores pedem ao Mestre",
    hint: "Ligado, o jogador monta tudo na calculadora, mas só rola depois que o Mestre liberar. O pedido chega ao Mestre com tempo, custo e CD.",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MOD, "forjaNaFicha", {
    name: "Fabricar pela calculadora de forja",
    hint: "Na aba Fabricação da ficha, cada fórmula mostra tempo, custo e CD, e o botão Fabricar abre a calculadora já preenchida. Shift + clique usa a fabricação comum do PF2e.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "frequencia", {
    name: "Frequência do desgaste",
    hint: "Quantas vezes o mesmo item pode se desgastar em combate. Fora de combate não há limite.",
    scope: "world", config: true, type: String, default: "rodada",
    choices: { rodada: "1× por item por rodada", turno: "1× por item por turno", encontro: "1× por item por encontro", livre: "Sem limite" }
  });
}

Hooks.once("init", () => {
  registrarOpcoes();
  const mod = game.modules.get(MOD);
  mod.api = {
    versao: mod.version,
    calcular, ler, gerenciado,
    aplicarDano, danificar, definirPV, definirPVTemp, reparar, bemCuidado,
    repararComPericia, atividadeBemCuidado, sincronizarEfeitos, reforjar, precoReforjarPC,
    materiais: { tabela, material, doItem: materialDoItem, pf2eDe, precoChassi, precoBruto, volumeBruto, nome: nomeMaterial, abrir: () => new JanelaMateriais().render(true) },
    recalcular: recalcularTudo,
    compendio: { gerar: (o) => import("./compendio.js").then(c => c.gerarCompendio(o)) },
    diario: { gerar: gerarDiario },
    forja: { calcularEtapa, etapasDoItem, regras: regrasForja, abrir: (item) => (item ? CalculadoraForja.deItem(item) : new CalculadoraForja()).render(true) }
  };
  registrarTiposPF2e(); registrarTracos();
  if (!registrarClasses()) Hooks.once("setup", () => {
    if (!registrarClasses()) console.warn(`${MOD} | classes de item do PF2e não encontradas.`);
  });
});

Hooks.once("setup", () => { porPalavraGolpe(); registrarTiposPF2e(); registrarTracos(); registrarAdamante(); });
Hooks.once("ready", async () => {
  registrarAutoDiario();
  sincronizarCompendioDiario().catch(e => console.warn(`${MOD} | diário no compêndio`, e));
  registrarChatForja();
  if (!registrarFichaMaterial()) console.warn(`${MOD} | ficha de item do PF2e sem lista de materiais; lista não alterada.`);
  registrarListaRunas();
  // descrição e link da matéria-prima no painel do item (todos os usuários)
  import("./compendio.js").then(c => c.carregarInfo()).catch(e => console.warn(`${MOD} | compêndio`, e));
  if (!ehGMAtivo()) return;
  await sincronizarTodosEscudos();
  for (const i of todosOsItens()) await converterBemCuidado(i);
  await sincronizarTodosEfeitos();
  // compêndio de materiais: preenche na primeira vez (depois, botão "Atualizar compêndio" na tabela)
  const pack = game.packs.get(`${MOD}.materiais`);
  if (pack) {
    const { gerarCompendio, talentosAntigos } = await import("./compendio.js");
    const vazio = !pack.index.size;
    if (vazio || await talentosAntigos(pack)) await gerarCompendio({ silencioso: !vazio }).catch(e => console.error(`${MOD} | compêndio`, e));
  }
  await atualizarTextoDoDiario().catch(e => console.warn(`${MOD} | diário`, e));
});

// ---- Bem cuidado vindo da loja (flag de pedido) ou da versão antiga do módulo da casa ------
const CASA = "rotr-sistemas-casa";
async function converterBemCuidado(item) {
  if (!ehGMAtivo() || !gerenciado(item)) return;
  const pct = Number(item.getFlag(MOD, "bemCuidadoPct")) || (item.flags?.[CASA]?.bemCuidado ? 25 : 0);
  if (!pct) return;
  if (item.getFlag(MOD, "bemCuidadoPct") != null) await item.unsetFlag(MOD, "bemCuidadoPct");
  if (item.flags?.[CASA]?.bemCuidado) await item.unsetFlag(CASA, "bemCuidado");
  await bemCuidado(item, pct);
}

// ---- Itens: escudos, efeitos de Quebrado no personagem, conversões --------------------------
const efeitosDe = (item) => { if (item.actor?.type === "character") sincronizarEfeitos(item.actor); };
Hooks.on("createItem", async (item, opcoes) => {
  if (!ehGMAtivo() || !TIPOS.includes(item.type)) return;
  if (!opcoes?.rdur && item.type === "shield") await sincronizarEscudo(item);
  await converterBemCuidado(item);
  efeitosDe(item);
});
Hooks.on("updateItem", async (item, mudancas, opcoes) => {
  if (!ehGMAtivo() || !TIPOS.includes(item.type)) return;
  if (!opcoes?.rdur && item.type === "shield" && (mudancas.system || mudancas.flags?.[MOD])) await sincronizarEscudo(item);
  if (mudancas.flags?.[CASA]?.bemCuidado || mudancas.flags?.[MOD]?.bemCuidadoPct) await converterBemCuidado(item);
  efeitosDe(item);
});
Hooks.on("deleteItem", (item) => { if (ehGMAtivo() && TIPOS.includes(item.type)) efeitosDe(item); });
Hooks.on("updateActor", (ator, mudancas) => {
  if (ehGMAtivo() && ator.type === "character" && mudancas.system?.abilities) sincronizarEfeitos(ator);
});

// ---- D3: runas de propriedade novas acima do grau --------------------------------------
Hooks.on("preUpdateItem", (item, mudancas, opcoes) => {
  try { conferirRunasNovas(item, mudancas, opcoes); } catch (e) { console.warn(`${MOD} | conferência de runas`, e); }
});

// ---- Chat ------------------------------------------------------------------------
Hooks.on("createChatMessage", (message) => aoCriarMensagem(message));
Hooks.on("renderChatMessageHTML", (message, html) => aoRenderizarMensagem(message, html));

// ---- Ficha do personagem: botão de forja na aba Artesanato, martelo de reparo no inventário ----
Hooks.on("renderActorSheet", (app, html) => { try { aoRenderizarFichaAtor(app, html); } catch (e) { console.warn(`${MOD} | ficha do personagem`, e); } });

// ---- Ficha do item -----------------------------------------------------------------
Hooks.on("renderItemSheet", (app, html) => aoRenderizarFicha(app, html));
Hooks.on("renderDocumentSheetV2", (app, html) => { if (app.document instanceof Item && TIPOS.includes(app.document.type)) aoRenderizarFicha(app, html); });
