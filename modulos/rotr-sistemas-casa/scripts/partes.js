// =============================================================================
// Partes do módulo: o Mestre liga e desliga cada sistema (vale para a mesa toda)
// Desligada, a parte não põe botões, atalhos, ganchos nem configurações à vista;
// os dados guardados continuam intactos para quando ela voltar.
// =============================================================================

import { MODULO } from "./essencia/config.js";

export const PARTES = [
  { id: "essencia", modulo: "rotr-durabilidade", nome: "Pedras de Essência", icone: "fa-gem",
    dica: "Janela Essência nos NPCs, extração pelo chat, ação Extrair Essência nas fichas.",
    configs: ["acaoJogadores", "imagensMenu", "usarCatalogo", "pedraOculta"],
    sai: "o botão Extrair pedra (Saque e clique direito no token), a ação nas fichas e a pedra no Bestiário. Ficam: materiais, desgaste e forja." },
  { id: "lojas", modulo: "regras-casa-cidade", nome: "Lojas", icone: "fa-store",
    dica: "Lojas, encomendas, caixa, cartas de crédito, compra dos jogadores (Shift+J). Sem ela, os cartões perdem o botão Pedir.",
    configs: ["lojaAprovacao", "lojasAbas", "espacosaConserva"],
    sai: "as lojas do grupo, os pedidos e o botão Pedir nos cartões. As pessoas e as cidades continuam." },
  { id: "casa", modulo: "regras-casa-companhia", nome: "Casas de companhia (estadias)", icone: "fa-heart",
    dica: "Livro da casa (coração na barra, Shift+L), pedidos de estadia, bênçãos e Editor da Casa.",
    configs: ["editorMenu", "casaAberta", "tetoPV", "debitarMoedas"] },
  { id: "conhecidos", modulo: "regras-casa-cidade", nome: "Pessoas que conhecemos", icone: "fa-address-book",
    dica: "Cartões de NPC, apresentar aos jogadores, duplo clique no token, cartões do grupo (Shift+K, Shift+C).",
    configs: ["conhecidosGrupo", "conhecidosPastaImagens"],
    sai: "os cartões de NPC e os nomes ligados a eles nas missões e nas cidades." },
  { id: "bestiario", modulo: "regras-casa-bestiario", nome: "Bestiário", icone: "fa-dragon",
    dica: "Criaturas que o grupo encontrou, com o que já sabem; Recordar Conhecimento pelo chat (Shift+B). O Explorar Vulnerabilidade do Taumaturgo também ensina.",
    configs: ["taumaturgoEnsina"],
    sai: "a janela e o Recordar Conhecimento pelo chat. Os livros de bestiário ficam sem onde anotar o que ensinam." },
  { id: "livros", modulo: "regras-casa-bestiario", nome: "Livros (receitas e bestiários)", icone: "fa-book-open",
    dica: "Compêndio \"Livros da casa\": livros de receitas ensinam fórmulas (1 dia de folga por capítulo) e livros de bestiário contam das criaturas por alto, com teste de estudo para ter certeza. O Mestre cria outros na aba Itens.",
    configs: ["livrosCenario"],
    sai: "ler, estudar e copiar receitas de livros. Os livros que já estão nas fichas viram itens comuns." },
  { id: "missoes", modulo: "regras-casa-cidade", nome: "Quadro de missões", icone: "fa-scroll",
    dica: "Murais (um por taverna) com missões em pergaminhos; jogador pede, Mestre aprova e paga a recompensa (Shift+M).",
    configs: [] },
  { id: "grupo", modulo: "regras-casa-grupo", nome: "Ficha do grupo", icone: "fa-people-group",
    dica: "Ficha própria para o ator de grupo (escolha em \"Folha\" no topo da ficha): personagens, montarias e companheiros, estoque, viagem, conquistas e aflições. A ficha do PF2e continua disponível.",
    configs: ["heroiTroca", "imprimirJogadores", "xpSugerir", "xpEsconder", "estoqueBase"],
    sai: "a nossa ficha de grupo, com a barra de XP. A do PF2e volta. O estoque é o mesmo e não se perde." },
  { id: "cidades", modulo: "regras-casa-cidade", nome: "Caderno da Cidade", icone: "fa-map-location-dot",
    dica: "Mapa de cada cidade com pinos, lista dos locais, pessoas e lojas de cada um; o Mestre libera local por local (Shift+U).",
    configs: [] },
  { id: "anotacoes", modulo: "regras-casa-cidade", nome: "Anotações do grupo", icone: "fa-feather-pointed",
    dica: "Bloco de notas comum: cada jogador anota (todos veem ou só ele), com o nome de quem escreveu; o Mestre vê tudo (Shift+N). A anotação pode ficar presa a um pino do mapa de viagem ou a um dia do calendário.",
    configs: [] },
  { id: "caderno", modulo: "regras-casa-cidade", nome: "Caderno dos personagens", icone: "fa-book-bookmark",
    dica: "Um lugar só para os jogadores: cartas, bilhetes, símbolos, mapas e objetos que receberam, e mais os lugares, as pessoas e as missões que já conhecem. O Mestre solta um diário e escolhe quem lê.",
    configs: [] },
  { id: "harrow", modulo: "regras-casa-combate", nome: "Baralho Harrow", icone: "fa-diamond",
    dica: "Presságio do dia (Harrower), Conjurar com Harrow e o ritual Harrowing, com o refazer pelo chat. Substitui o Harrowing Helper e a macro Leitura Harrow.",
    configs: [] },
  { id: "destaque", modulo: "rotr-sistemas-casa", nome: "Destacar na tela", icone: "fa-highlighter",
    dica: "Ctrl + clique do meio destaca um pedaço da tela para os outros (abre a ficha/diário se precisar). Substitui o Remote Highlight UI.",
    configs: ["destaqueReceber", "destaqueTecla", "destaquePermissao", "destaqueAbrir"] },
  { id: "voz", modulo: "rotr-sistemas-casa", nome: "Quem fala no chat", icone: "fa-comment-dots",
    dica: "Uma barra em cima da caixa do chat mostra e escolhe quem fala no que você digita. O Mestre começa sempre como ele mesmo, mesmo com um token selecionado, e a barra muda de cor quando fala como outro. Ações e rolagens das fichas não são mexidas. Substitui o Speak As; fica parada enquanto ele estiver ligado. Com o Polyglot ligado, a fala começa em Comum e volta para ele. No Cautious Gamemaster's Pack, deixe o \"GM Speaker mode\" em Default: o modo \"Always out-of-character\" apaga de quem foi cada ação.",
    configs: ["vozVolta"] },
  { id: "chamar", modulo: "rotr-sistemas-casa", nome: "Chamar com @", icone: "fa-at",
    dica: "Digite @ no chat e escolha um jogador, o Mestre ou todos: quem foi chamado recebe um aviso grande, a borda da tela pisca e toca um som. O jogador também é avisado quando o personagem dele é atacado, leva dano ou ganha uma condição ou efeito. Cada um ajusta o som e os avisos nas configurações.",
    configs: ["chamarSom", "chamarCombate"] },
  { id: "deslocamentos", modulo: "regras-casa-combate", nome: "Deslocamentos na ficha", icone: "fa-shoe-prints",
    dica: "Deslocamentos (terrestre, voo, natação, escalada, escavação, viagem) na lateral da ficha do personagem, em pés e metros, com a montaria de quem está montado. Substitui o PF2e Speeds in Sidebar.",
    configs: [] },
  { id: "movimento", herda: "deslocamentos", modulo: "regras-casa-combate", nome: "Movimento no mapa", icone: "fa-person-running",
    dica: "Régua colorida pelas ações (verde, amarela, vermelha, roxa), token que desvia sozinho dos obstáculos, entrar, atacar e sair, movimento guardado e o que fazer com quem anda fora do turno.",
    configs: ["reguaCores", "reguaCoresLista", "dividirMovimento", "guardarMovimento", "guardarPct", "guardarReacao", "foraDoTurno", "mestreForaDoTurno", "presoAoAndar", "acoesTurno", "desviar"],
    sai: "tudo isso de uma vez. Para tirar só uma coisa, abra os ajustes." },
  { id: "conferencia", modulo: "regras-casa-combate", nome: "Conferência de fichas e lista de talentos", icone: "fa-scale-balanced",
    dica: "O que o jogador pega de incomum, raro ou sem o pré-requisito entra marcado: ele é avisado para confirmar com o Mestre, e o Mestre aprova ou não numa lista. No navegador de compêndios, cada talento mostra se o personagem pode pegar.",
    configs: ["conferenciaAviso", "conferenciaItens", "talentosModo"] },
  { id: "guiaPericias", modulo: "regras-casa-combate", nome: "Guia das perícias", icone: "fa-book-open",
    dica: "Na aba de proficiências: passar o mouse no nome da perícia diz para que ela serve, e clicar abre um guia com os usos, o que dá para lembrar e as ações.",
    configs: [] },
  { id: "pericias", modulo: "regras-casa-combate", nome: "Contagem de perícias na ficha", icone: "fa-list-check",
    dica: "Na aba de proficiências: quantas perícias treinadas e quantos aumentos cabem no nível, o que falta ou passou, e em que nível cada aumento foi gasto.",
    configs: ["periciasNaFicha"] },
  { id: "magias", modulo: "regras-casa-combate", nome: "Contagem de magias na ficha", icone: "fa-book-sparkles",
    dica: "Na aba de magias: quantos espaços, truques e magias conhecidas cabem no nível, por classe e arquétipo, com o que vem de talentos e um lugar para o que veio por fora. Um botão acerta os espaços.",
    configs: ["magiasNaFicha"] },
  { id: "ajuda", modulo: "regras-casa-combate", nome: "Ajudar (Aid) com o botão direito", icone: "fa-handshake-angle",
    dica: "Botão direito no token do aliado ajuda antes da rolagem; numa rolagem do chat, ajuda depois e refaz o resultado. Várias pessoas podem ajudar.",
    configs: ["ajudaQuando", "ajudaSoma", "ajudaCD"] },
  { id: "classes", modulo: "regras-casa-combate", nome: "Ajudantes de classe", icone: "fa-wand-magic-sparkles",
    dica: "Magus: botão na ficha que monta o Spellstrike com uma rolagem só, cuida da recarga e da Arcane Cascade. Bardo: a Martial Performance aumenta a duração do canto quando o golpe fere um inimigo, uma vez por conjuração.",
    configs: [] },
  { id: "cartas", modulo: "regras-casa-combate", nome: "Cartas de crítico e falha crítica", icone: "fa-thumbs-up",
    dica: "No ataque crítico ou na falha crítica, um botão tira a carta do PF2e, já na parte certa para aquele ataque, e aplica no alvo ou em quem errou as condições, o sangramento e os efeitos, com o prazo. Dá para desfazer, trocar a parte e tirar outra.",
    configs: ["cartasQuando", "cartasSo", "cartasMinimo", "cartasEspecializacao"] },
  { id: "criticoMagia", modulo: "regras-casa-combate", nome: "Crítico de magia de ataque", icone: "fa-wand-sparkles",
    dica: "Acertou crítico com uma magia de ataque? O dano dela já sai dobrado, na regra da mesa (o dobro dos dados ou o dobro do total), e combina com as cartas de crítico. Magia com salvamento continua como está no PF2e.",
    configs: [] },
  { id: "acoes", modulo: "regras-casa-combate", nome: "Contador de ações", icone: "fa-stopwatch",
    dica: "Conta sozinho as ações, a reação e a penalidade por ataque múltiplo de cada um, pelo chat e pelo movimento, no rastreador de combate e no PF2e HUD. Botão direito desfaz e devolve o que foi gasto. Fica parado enquanto o PF2e Automated Action Tracker estiver ligado.",
    configs: ["acoesNoRastreador", "acoesNoHud", "acoesDesfazer", "acoesDevolver", "acoesCondicoes", "acoesSustentar", "acoesAvisaPassou", "acoesAvisaSobrou"],
    sai: "a contagem no rastreador e no HUD, e o desfazer pelo contador." },
  { id: "hud", modulo: "regras-casa-combate", nome: "Cores do HUD e ícones de ação", icone: "fa-palette",
    dica: "Temas de cor para o PF2e HUD, ícones e botões coloridos (cada um escolhe nas configurações) e o símbolo do custo nas ações sem arte própria. Substitui o PF2e HUD Colors e o PF2E Smart Action Icons.",
    configs: ["iconesAcao", "hudTema", "hudIcones", "hudBotoes"] },
  { id: "registro", modulo: "rotr-sistemas-casa", nome: "Registro de mudanças", icone: "fa-clock-rotate-left",
    dica: "PV, moedas, itens, condições, talentos e características, nível e mensagens apagadas em linhas finas entre as mensagens do chat, sem criar mensagens. Substitui o Nik's Tiny Change Logs.",
    configs: ["registroMostrar", "registroJogadores", "registroNpcs", "registroDias"] },
  { id: "pedidos", modulo: "regras-casa-oficina", nome: "Central de pedidos", icone: "fa-hand-point-up",
    dica: "O Mestre pede ações, testes e salvamentos ao grupo ou aos tokens selecionados, em público, privado ou cego, com a regra junto; põe e tira condições e vê num placar quem já rolou. O botão do olho rola a Percepção do grupo na hora, em segredo, e pode ser arrastado para a barra de macros. Os jogadores também podem pedir uma ação, e o Mestre aceita ou recusa.",
    configs: ["pedidosJogador", "pedidosNaFicha"],
    sai: "a janela de pedidos, o atalho na ficha e os pedidos dos jogadores." },
  { id: "encontros", modulo: "regras-casa-oficina", nome: "Construtor de encontros (Mestre)", icone: "fa-chess-knight",
    dica: "Monta o encontro, dá um papel a cada criatura (linha de frente, flanqueador, atirador, conjurador, chefe, lacaio), sugere onde cada uma começa conforme as paredes e a entrada do grupo, e abre o combate.",
    configs: [] },
  { id: "tokens", modulo: "regras-casa-oficina", nome: "Oficina de tokens (Mestre)", icone: "fa-circle-user",
    dica: "Faz os tokens a partir das artes de uma pasta, com as suas bordas; liga retrato e token às fichas pelo nome; criaturas com várias imagens sorteiam uma a cada token.",
    configs: [] },
  { id: "mapas", modulo: "regras-casa-oficina", nome: "Oficina de mapas (Mestre)", icone: "fa-map",
    dica: "Névoa com o mapa apagado no lugar do preto, paredes grossas (que mostram o desenho da parede), paredes a partir do chão pintado, portas e janelas num clique e remendos para cobrir coisas do mapa. Desligada, as cenas com paredes grossas continuam funcionando, mas as portas delas não acompanham.",
    configs: [] },
  { id: "webp", modulo: "regras-casa-oficina", nome: "Imagens leves (WebP)", icone: "fa-feather",
    dica: "Toda imagem PNG ou JPG enviada ao Foundry vira WebP, bem mais leve. O Mestre também converte as que o mundo já usa e troca os endereços, com volta.",
    configs: ["webpAuto", "webpQualidade"],
    sai: "a conversão. As imagens já convertidas continuam funcionando." },
  { id: "luzCena", dentro: "mapas", modulo: "regras-casa-oficina", nome: "Luz por tipo de cena", icone: "fa-sun",
    dica: "Ao ar livre a cena escurece e clareia com o relógio; construção e subterrâneo têm a luz deles. Dá para marcar interiores escuros dentro de um mapa ao ar livre.",
    configs: [],
    sai: "a escolha do tipo de cena. As cenas ficam com a luz que tinham." },
  { id: "obstaculos", modulo: "regras-casa-combate", nome: "Obstáculos, vãos e queda", icone: "fa-person-falling",
    dica: "Muretas, cercas e buracos marcados na Oficina de mapas param o token e perguntam como passar; queda com o que a ficha amortece; aviso de Tumble Through.",
    configs: ["obstaculos", "obstaculosCD", "criaturasDificeis", "quedaAcrobacia", "avisoTumble", "travaTumble"],
    sai: "parar em mureta e buraco, a queda e o aviso de Tumble Through. O que foi marcado no mapa continua guardado." },
  { id: "traducao", modulo: "regras-casa-traducao", nome: "Tradução para o português", icone: "fa-language",
    dica: "Traduz com o Gemini as fichas de monstros, magias, itens e diários que estão em inglês. O texto traduzido aparece por cima do original, que não muda, e cada um alterna com Alt + T.",
    configs: ["traducaoVer", "traducaoMelhores"],
    sai: "o texto em português por cima dos originais. As traduções feitas continuam guardadas." },
  { id: "cozinha", modulo: "regras-casa-grupo", precisa: "regras-casa-cidade", nome: "Cozinha de monstros", icone: "fa-utensils",
    dica: "Destrinchar os inimigos caídos, cozinhar no acampamento e guardar as receitas descobertas num caderno. O que cada prato faz depende da criatura e do modo de preparo. Usa o estoque da ficha do grupo.",
    configs: ["cozinhaJogadores"],
    sai: "Destrinchar (aqui e na janela do Saque), cozinhar no acampamento e copiar receitas dos livros de cozinha. Ficam: Saque, Esfolar e glândulas." },
  { id: "saque", modulo: "regras-casa-grupo", nome: "Saque de corpos e baús", icone: "fa-sack",
    dica: "O Mestre prepara e libera os corpos caídos; os jogadores pegam moedas, itens e bugigangas numa janela só, com Extrair pedra, Destrinchar e Esfolar. Os baús do PF2e abrem na mesma janela.",
    configs: ["saqueQuanto", "saqueAvisar", "saqueClique", "saqueFicha"],
    sai: "revistar corpos, Esfolar e recolher glândulas. Os baús voltam para a ficha do PF2e. Destrinchar continua na Cozinha." },
  { id: "saqueSortear", dentro: "saque", modulo: "regras-casa-grupo", nome: "Sortear moedas e bugigangas sozinho", icone: "fa-dice",
    dica: "Ao abrir ou liberar um corpo, o módulo já sorteia. Desligado, o corpo traz só o que está na ficha da criatura, e o botão Sortear continua na janela para quando você quiser.",
    configs: [] },
  { id: "saqueCouro", dentro: "saque", modulo: "regras-casa-grupo", nome: "Esfolar e recolher glândulas", icone: "fa-scroll",
    dica: "Tirar couro, veneno e glândulas dos corpos, com teste de perícia.",
    configs: [] },
  { id: "viagem", modulo: "regras-casa-grupo", nome: "Mapa de viagem", icone: "fa-route",
    dica: "Num mapa de região, o Mestre marca escala, cidades, estradas, rios e terrenos, à mão ou deixando o módulo reconhecer o desenho do mapa. Todos traçam rotas e veem distância, dias de viagem, onde acampam e se a comida dá. O token do grupo anda pela rota.",
    configs: ["viagemClima"],
    sai: "as rotas, os pinos e o andar do grupo no mapa. O que foi marcado continua guardado." },
  { id: "imprevistos", dentro: "viagem", modulo: "regras-casa-grupo", nome: "Imprevistos de estrada", icone: "fa-road-barrier",
    dica: "Testa se acontece algo no caminho (todo dia, a cada 3 dias ou por semana) e dá ao Mestre quatro opções: sem perigo, perigos e criaturas, com saídas e CDs do nível do grupo.",
    configs: ["viagemImprevistos", "viagemPerigo"],
    sai: "o sorteio e a janela dos imprevistos. Os que você escreveu ficam guardados." },
  { id: "diario", modulo: "regras-casa-cidade", nome: "Diário com abas", icone: "fa-book",
    dica: "Os diários abrem numa janela só, com abas (J). Desligado, voltam ao padrão do Foundry.",
    configs: ["diarioAbas", "diarioAbasJogador", "diarioFonteMax", "diarioPorTipo"] },
  { id: "calendario", modulo: "rotr-sistemas-casa", nome: "Calendário", icone: "fa-calendar-days",
    dica: "Mês inteiro com os nomes do mundo e os nossos, estações, clima, festas, eventos e prazos (públicos ou só do Mestre) e botões para passar os dias. Usa o relógio do PF2e, o mesmo das lojas, da comida e da viagem.",
    configs: ["calendarioMundo", "calendarioJogadores", "calendarioFestas", "calendarioRelogio", "calendarioClima", "calendarioClimaVazio", "calendarioTopo", "calendarioTopoMeu"] },
  { id: "olhar", modulo: "rotr-sistemas-casa", nome: "Olhar de perto", icone: "fa-magnifying-glass-plus",
    dica: "Parar o mouse num token que não é seu mostra a imagem dele grande.",
    configs: ["olharQuem", "olharLigado"] },
  { id: "morto", modulo: "rotr-sistemas-casa", nome: "\"Morto\" grande sobre o token", icone: "fa-skull",
    dica: "A condição Morto cobre o token inteiro, venha de onde vier.",
    configs: ["mortoGrande"] }
];

/** Estado de cada parte: ligada, a não ser que tenha sido salva como false. */
export function estadoPartes(salvo) {
  const s = salvo && typeof salvo === "object" ? salvo : {};
  const r = Object.fromEntries(PARTES.map(p => [p.id, (s[p.id] ?? (p.herda ? s[p.herda] : undefined)) !== false]));
  for (const p of PARTES) if (p.dentro && !r[p.dentro]) r[p.id] = false; // a de dentro não vive sem a de fora
  return r;
}

/** Chaves das configurações que somem da tela de Configurações (partes desligadas). */
export const configsOcultas = (estado) => PARTES.filter(p => estado[p.id] === false).flatMap(p => p.configs);

// ---- Foundry ----------------------------------------------------------------
export function registrarPartes() {
  // O menu das Configurações precisa de uma classe de janela: esta só abre a caixa de escolha
  class JanelaPartes extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "rotr-partes", window: { title: "Partes do módulo" } };
    async _renderHTML() { return ""; }
    _replaceHTML() {}
    async render() { await escolherPartes(); return this; }
  }
  game.settings.register(MODULO, "modulosVistos", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MODULO, "partes", { scope: "world", config: false, type: Object, default: {} });
  game.settings.registerMenu(MODULO, "partesMenu", {
    name: "Partes do módulo",
    label: "Ligar / desligar partes",
    hint: "Escolha quais sistemas da casa ficam ativos na mesa (Lojas, Diário, Bestiário…). Os dados não são apagados.",
    icon: "fa-solid fa-toggle-on",
    type: JanelaPartes,
    restricted: true
  });
  // Botão na coluna de ícones da esquerda, por último (embaixo da lupa do Quick Insert)
  Hooks.on("renderSceneControls", (app) => { if (game.user.isGM) setTimeout(() => {
    const m = (app.element ?? document).querySelector("#scene-controls-layers"); if (!m || m.querySelector(".rotr-barra")) return; m.querySelector(".rotr-recarregar")?.closest("li").remove();
    const li = document.createElement("li"); li.innerHTML = `<button type="button" class="control ui-control layer icon fa-solid fa-rotate rotr-recarregar" data-tooltip="Recarregar a página dos jogadores" aria-label="Recarregar a página dos jogadores"></button>`;
    li.firstChild.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); confirmarRecarregar(); }); m.append(li);
  }, 0); });
  // Quando o Mestre muda as partes, a página de todos recarrega
  Hooks.once("ready", () => game.socket.on(`module.${MODULO}`, (p) => { if (p?.tipo === "partes-recarregar" && (!p.para || p.para.includes(game.user.id))) foundry.utils.debouncedReload(); }));
  Hooks.on("getUserContextOptions", (_app, opcoes) => opcoes.push({ name: "Recarregar a página deste jogador", icon: '<i class="fa-solid fa-rotate"></i>', condition: (li) => game.user.isGM && !!game.users.get(li.dataset.userId)?.active && li.dataset.userId !== game.user.id, callback: (li) => recarregarAlguns([li.dataset.userId]) }));
  // Esconde as configurações das partes desligadas
  Hooks.on("renderSettingsConfig", (app, html) => {
    const el = html instanceof HTMLElement ? html : html?.[0] ?? app.element;
    for (const k of configsOcultas(estadoPartes(lerSalvo()))) {
      el?.querySelectorAll(`[name="${MODULO}.${k}"], [data-key="${MODULO}.${k}"]`)
        .forEach(c => { const g = c.closest(".form-group"); if (g) g.style.display = "none"; });
    }
  });
}

export const lerSalvo = () => { try { return game.settings.get(MODULO, "partes"); } catch { return {}; } };

/** A parte está ligada? (lida a cada chamada; mudar pede recarregar a página) */
export const ligada = (id) => { const p = PARTES.find(x => x.id === id); return !!p && instalada(p) && estadoPartes(lerSalvo())[id] !== false; };

export const ativo = (id) => !id || !!game.modules.get(id)?.active;
/** O módulo da parte (e o de que ela depende) está ligado neste mundo? */
export const instalada = (p) => ativo(p.modulo) && ativo(p.precisa);

/** Os módulos da família, para oferecer os que estão instalados e desligados. */
export const FAMILIA = { "regras-casa-cidade": "Cidade e Diário", "regras-casa-grupo": "Grupo e Viagem", "regras-casa-bestiario": "Bestiário e Livros", "regras-casa-combate": "Combate e Fichas", "regras-casa-oficina": "Oficina do Mestre", "regras-casa-traducao": "Tradução", "regras-casa-companhia": "Casas de Companhia", "rotr-durabilidade": "Materiais e Forja", "rotr-campanha": "Campanha (só do Mestre)" };

/** Um módulo de campanha diz de que mundos ele é (flags.mundos); nos outros, nem é oferecido. */
export const desteMundo = (id) => { const m = game.modules.get(id)?.flags?.[MODULO]?.mundos; return !m || m.includes(game.world.id); };

/** Ao abrir o mundo: há módulos da família instalados e desligados? Pergunta uma vez por módulo. */
export async function oferecerModulos() {
  if (!game.users.activeGM?.isSelf) return;
  const vistos = game.settings.get(MODULO, "modulosVistos") ?? [], novos = Object.keys(FAMILIA).filter(id => game.modules.has(id) && !ativo(id) && !vistos.includes(id) && desteMundo(id));
  if (!novos.length) return;
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Regras da Casa: módulos novos", icon: "fa-solid fa-puzzle-piece" }, classes: ["rotr-dlg", "rotr-partes"], position: { width: 480 }, rejectClose: false,
    content: `<p>As Regras da Casa agora são vários módulos. Estes estão instalados e ainda desligados neste mundo. Nada do que você já guardou se perde.</p>${novos.map(id => `<label class="rotr-parte"><input type="checkbox" name="${id}" checked><i class="fa-solid fa-puzzle-piece"></i><span><b>${FAMILIA[id]}</b></span></label>`).join("")}`,
    buttons: [{ action: "ok", label: "Ligar e recarregar", icon: "fa-solid fa-check", default: true, callback: (ev, b, dlg) => novos.filter(id => dlg.element.querySelector(`[name="${id}"]`)?.checked) }, { action: "nao", label: "Agora não" }]
  });
  if (!r) return; await game.settings.set(MODULO, "modulosVistos", [...new Set([...vistos, ...novos])]);
  if (!Array.isArray(r) || !r.length) return;
  await game.settings.set("core", "moduleConfiguration", { ...game.settings.get("core", "moduleConfiguration"), ...Object.fromEntries(r.map(id => [id, true])) });
  recarregarTodos();
}

/** Recarrega a página de todos os conectados (ex.: depois de atualizar o módulo). */
export function recarregarTodos() {
  game.socket.emit(`module.${MODULO}`, { tipo: "partes-recarregar" });
  foundry.utils.debouncedReload();
}

/** Recarrega só a página de quem está na lista (ids de usuário). */
export function recarregarAlguns(ids) {
  const outros = ids.filter(id => id !== game.user.id);
  if (outros.length) { game.socket.emit(`module.${MODULO}`, { tipo: "partes-recarregar", para: outros }); ui.notifications.info(`Recarregando: ${outros.map(id => game.users.get(id)?.name ?? "?").join(", ")}.`); }
  if (ids.includes(game.user.id)) foundry.utils.debouncedReload();
}

/** Pergunta quem vai recarregar. */
export async function confirmarRecarregar() {
  const h = foundry.utils.escapeHTML, eu = game.user.id, todos = game.users.filter(u => u.active).sort((a, b) => (a.id === eu) - (b.id === eu) || a.name.localeCompare(b.name));
  const linha = (u) => `<label class="rotr-rec-linha"><input type="checkbox" name="${u.id}" ${u.id === eu && todos.length > 1 ? "" : "checked"}><i class="fa-solid fa-circle" style="color:${u.color?.css ?? u.color ?? "#999"}"></i><b>${h(u.name)}</b>${u.character ? ` <small>${h(u.character.name)}</small>` : ""}${u.id === eu ? " <small>(você)</small>" : ""}</label>`;
  const marcados = (d) => todos.filter(u => d.element.querySelector(`[name="${u.id}"]`)?.checked).map(u => u.id);
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Recarregar a página de quem?", icon: "fa-solid fa-rotate" }, classes: ["rotr-dlg"], position: { width: 420 }, rejectClose: false,
    content: `<div class="rotr-rec">${todos.map(linha).join("")}</div><p>Janelas abertas se fecham. O rascunho das Anotações do grupo é guardado; outros textos sem salvar se perdem.</p>`,
    buttons: [{ action: "ok", label: "Recarregar os marcados", icon: "fa-solid fa-rotate", callback: (ev, b, d) => marcados(d) }, ...(todos.length > 1 ? [{ action: "todos", label: "Todos", icon: "fa-solid fa-users", callback: () => "todos" }] : []), { action: "nao", label: "Cancelar", icon: "fa-solid fa-xmark", default: true, callback: () => null }]
  });
  if (r === "todos") recarregarTodos(); else if (Array.isArray(r) && r.length) recarregarAlguns(r);
}

/** Janela de ligar e desligar (Mestre). modulo: já abre naquele módulo. */
export const escolherPartes = async (modulo = "") => { if (!game.user.isGM) return ui.notifications.warn("Só o Mestre liga e desliga partes."); return (await import("./partes-janela.js")).abrirPartes(modulo); };
