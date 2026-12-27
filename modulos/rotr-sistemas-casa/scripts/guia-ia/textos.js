// =============================================================================
// Guia para a IA — os textos: regras gerais e o formato de cada coisa que os
// módulos importam. Sem Foundry aqui, para os testes conferirem os exemplos.
// =============================================================================
const F = "```";
export const GERAL = `Você vai escrever conteúdo para uma mesa de Pathfinder 2e (Remaster) no Foundry VTT, com os módulos "Regras da Casa". O Mestre copia a sua resposta e cola dentro do Foundry, então o formato precisa sair exato.

## Regras que valem para tudo
1. Responda com um único bloco de código no formato pedido. Se for JSON: aspas duplas, sem comentários e sem vírgula sobrando no fim. Fora do bloco, no máximo um resumo curto e a lista do que você inventou.
2. No máximo 8 itens por resposta. Se faltar, diga "continua" e espere.
3. Escreva em português do Brasil.
4. Itens, magias, criaturas e talentos do Pathfinder 2e: nome em inglês, igual ao do Archives of Nethys (Remaster). O módulo procura por esse nome.
5. Separe o que os jogadores podem ler do que é segredo do Mestre. Segredo vai só nos campos marcados "só o Mestre vê". Na dúvida, é segredo.
6. Não copie trechos de livros, wikis ou aventuras publicadas. Escreva com as suas palavras.
7. Use só os campos deste guia. Se faltar uma informação importante, pergunte antes de escrever.`;

const SIMPLES = `Nos campos de texto (\`texto\` e \`mestre\`), use só isto, porque HTML não funciona:
- uma linha comum vira um parágrafo; \`## Título\` vira subtítulo; \`- item\` vira lista;
- \`**negrito**\` e \`*itálico*\`;
- \`[[Nome]]\` vira link para outro lugar ou diário com esse nome, e \`[[Nome|texto]]\` muda o texto do link.
Para vários parágrafos, use uma lista de linhas: ["Primeiro parágrafo.", "## Hoje", "Segundo."].`;

export const GUIAS = [
  { id: "npcs", parte: "conhecidos", nome: "Pessoas (NPCs)", icone: "fa-address-book", onde: "Pessoas que conhecemos (Shift + K) › Importar",
    pedido: "Crie 4 pessoas para uma vila de pescadores: a dona da estalagem, um guarda corrupto, uma curandeira e um menino que viu demais.", texto: `## Pessoas (NPCs)
${F}json
{
  "pasta": "Conhecidos (importados)",
  "npcs": [
    {
      "nome": "Ravena Olmo",
      "nivel": 3,
      "pv": 45,
      "tracos": ["human", "humanoid"],
      "titulo": "Dona da estalagem do vau",
      "deLonge": "Mulher alta, avental manchado de tinta azul.",
      "aparencia": "Duas ou três frases visuais.",
      "personalidade": "Jeito, voz, o que ela quer.",
      "historia": "Segredos e passado. Só o Mestre vê.",
      "area": "Vau Cinzento",
      "categoria": "Recorrentes",
      "atitude": "amistosa",
      "revelado": { "todos": 1 },
      "fatos": [{ "texto": "Paga bem por notícias da estrada", "quem": "todos", "sessao": "S3" }],
      "lacos": [{ "rotulo": "Irmã de", "alvo": "Tomas Olmo" }]
    }
  ]
}
${F}
- tracos: em inglês (human, elf, dwarf, halfling, goblin, humanoid).
- nivel e pv: ficha simples. Plebeu -1 a 1, profissional 1 a 4, figura importante 4 ou mais. Para combate, sugira no resumo uma criatura pronta do PF2e.
- categoria: Principais, Recorrentes, Lojistas, Família, Autoridades ou Ocasionais.
- atitude: prestativa, amistosa, indiferente, inamistosa ou hostil.
- revelado: 0 de vista, 1 pelo nome, 2 conhecido, 3 de confiança. Use "todos" ou o nome de usuário do jogador.
- fatos: só o que os personagens já descobriram em jogo. O resto fica em "historia". "quem" é "todos" ou uma lista de jogadores.
- apelido e apelidoAte (0 ou 1), opcionais: nome falso pelo qual o grupo conhece a pessoa.
- Mandar um nome que já existe completa o cartão. Campo já preenchido só é trocado se vier em "sobrescrever", por exemplo: "sobrescrever": ["titulo"].` },

  { id: "missoes", parte: "missoes", nome: "Missões e avisos", icone: "fa-scroll", onde: "Quadro de missões (Shift + M) › Importar",
    pedido: "Crie 3 missões e 1 aviso para o mural da taverna, para um grupo de nível 3.", texto: `## Missões e avisos
${F}json
{
  "mural": "Estalagem do Vau",
  "fundo": "madeira",
  "folha": "pergaminho",
  "missoes": [
    {
      "tipo": "missao",
      "titulo": "Lobos na estrada",
      "resumo": "Três carroças não chegaram.",
      "texto": "Texto do cartaz, na voz de quem pregou.",
      "quem": "Ravena Olmo",
      "local": "Estrada do norte",
      "nivel": "3",
      "prazo": "antes da lua cheia",
      "escondida": true,
      "recompensas": [{ "moedas": "30 po", "itens": [{ "nome": "Healing Potion (Lesser)", "qtd": 2 }], "texto": "e cama de graça" }],
      "dificuldade": "4 Wolf e 1 Dire Wolf (moderado para nível 2). Só o Mestre vê.",
      "notas": "O que há de verdade. Só o Mestre vê."
    },
    { "tipo": "aviso", "titulo": "Feira da colheita", "texto": "Texto do aviso.", "quem": "O conselho", "escondida": true }
  ]
}
${F}
- fundo: cortica, madeira ou pedra. folha: pergaminho, papel, couro, papiro ou tabua. Só valem para mural novo.
- texto: escrito dentro do mundo, por quem pregou o cartaz. Nada de regra ou número de jogo.
- moedas: "15 po", "2 po 5 pp" (pl platina, po ouro, pp prata, pc cobre). Várias entradas em "recompensas" viram opções ("ou").
- prazoDias, opcional: número de dias a partir de hoje no jogo. Marca a data no calendário.
- livre: true para pedido que se repete, com recompensa por unidade.
- Aviso não tem recompensa nem nível.
- Mandar o mesmo mural e o mesmo título atualiza a missão, só nos campos enviados.` },

  { id: "diarios", parte: "diario", nome: "Diários (sessões, cartas, história)", icone: "fa-book", onde: "Diário (tecla J) › Organizar › Trazer",
    pedido: "Prepare a sessão 3: uma ponte caída, uma emboscada e um bilhete no bolso do guarda.", texto: `## Diários
${SIMPLES}
${F}json
{
  "tipo": "rotr-diarios",
  "pasta": "Sessão 3",
  "diarios": [
    {
      "nome": "Sessão 3: A ponte caída",
      "tipo": "sessoes",
      "paginas": [
        { "nome": "Resumo", "texto": ["O que deve acontecer, em poucas linhas."], "mestre": "" },
        { "nome": "Cena 1: a ponte", "texto": ["Texto para ler em voz alta."], "mestre": ["O que há de verdade.", "- CD 18 de Percepção para notar a corda cortada."] }
      ]
    },
    {
      "nome": "Bilhete no bolso do guarda",
      "tipo": "cartas",
      "paginas": [{ "nome": "Bilhete", "texto": ["*Não passe pela ponte hoje.*"], "mestre": "Escrito por Ravena." }]
    }
  ]
}
${F}
- tipo do diário: sessoes, cartas, lojas, locais, mapas, pessoas, faccoes, itens, missoes, historia, regras ou outros.
- texto: o que os jogadores podem ler. mestre: só o Mestre vê.
- Uma carta por diário, para o Mestre mostrar uma sem mostrar as outras.
- Se já existir um diário com o mesmo nome na mesma pasta, entram só as páginas novas.` },

  { id: "lugares", parte: "viagem", nome: "Lugares do mapa", icone: "fa-map-location-dot", onde: "Mapa de viagem › Lugares › Trazer textos",
    pedido: "Descreva 5 vilas e ruínas em volta da cidade principal do meu mapa.", texto: `## Lugares do mapa
${SIMPLES}
${F}json
{
  "tipo": "rotr-lugares",
  "mapa": "O Vale",
  "lugares": [
    {
      "nome": "Vau Cinzento",
      "outros": ["Greyford"],
      "tipo": "cidade",
      "regiao": "Vale do Rio Frio",
      "resumo": "Uma frase que aparece ao passar o mouse no pino.",
      "dados": { "Governo": "conselho de seis", "População": "cerca de 1.200 na vila", "Raças": "87% humanos, 5% anões, 3% gnomos, 2% halflings, 2% meio-elfos, 1% outras (estimativa)", "Conhecida por": "a ponte" },
      "texto": ["O que se vê ao chegar.", "## Hoje", "O que está acontecendo agora."],
      "mestre": ["**Ideias para o Mestre**", "- Um segredo que pode virar aventura."]
    }
  ]
}
${F}
- nome: igual ao escrito no mapa. outros: nome em inglês e apelidos, que ajudam a achar o pino.
- tipo: capital, cidade, porto, forte, templo, ruina, local (ponto de interesse) ou area (floresta, montanha, reino).
- dados: em cidade, vila e porto, sempre População e Raças, nessa ordem. As porcentagens somam 100, da maior para a menor. No fim, diga de onde vêm: (média da região) ou (estimativa).
- resumo: até 120 letras, sem segredo. texto: 100 a 200 palavras. mestre: só o Mestre vê.
- pos, opcional: [x, y] de 0 a 1, da esquerda para a direita e de cima para baixo. Só se o Mestre der a posição.
- Mandar o mesmo nome de novo troca o texto daquele lugar.` },

  { id: "loja", parte: "lojas", nome: "Loja, taverna ou templo", icone: "fa-store", onde: "Lojas (Shift + J) › Nova loja › lápis › JSON",
    pedido: "Crie uma loja de poções de uma gnoma desconfiada, numa vila pequena, com uma sala dos fundos.", texto: `## Loja
O Mestre já tem lojas prontas em Shift + J › Lojas prontas. Este formato é para uma loja própria. Uma loja por resposta.
${F}json
{
  "nome": "A Agulha e o Vento",
  "dono": "Ilsa Ventania",
  "verbo": "atende",
  "categoria": "Roupas",
  "local": "Vau Cinzento",
  "frase": "Capa boa é a que volta com você dentro.",
  "mostrarEfeitos": true,
  "compra": true,
  "pctCompra": 50,
  "notasMestre": "Só o Mestre vê: jeito, segredo e gancho.",
  "secoes": [
    { "id": "roupas", "nome": "Roupas", "icone": "fa-shirt", "pronta": true },
    { "id": "mesa", "nome": "Chá da casa", "icone": "fa-mug-hot" },
    { "id": "fundos", "nome": "Sala dos fundos", "icone": "fa-key", "secreta": true }
  ],
  "itens": [
    { "id": "capa", "secao": "roupas", "nome": "Capa de inverno", "tipo": "item", "item": { "nome": "Clothing (Cold-Weather)" }, "estoque": 2, "desc": "Forro de lã, cheiro de lavanda." },
    { "id": "ajuste", "secao": "roupas", "nome": "Ajustar uma roupa", "preco": { "sp": 2 }, "desc": "Fica pronto amanhã." },
    { "id": "cha", "secao": "mesa", "nome": "Chá de maçã", "preco": { "cp": 3 }, "desc": "Quente demais.", "efeito": { "nome": "Mãos Quentes", "texto": "+1 de estado em Ladroagem.", "horas": 1, "grupo": "bebida", "regras": [{ "key": "FlatModifier", "selector": "thievery", "type": "status", "value": 1 }] } }
  ]
}
${F}
- id: único, em minúsculas, sem espaço nem acento. Toda "secao" de item tem de existir em "secoes".
- Item do PF2e: "tipo": "item" e "item.nome" em inglês. O preço vem do compêndio; ponha "preco" só para mudar.
- Serviço ou comida: sem "item", com "preco" em gp, sp ou cp.
- efeito, opcional: grupo é refeicao, bebida, descanso, banho ou livre. Fique em +1 de estado; nunca acima de +2.
- Nível dos itens: aldeia até 2, vila até 4, cidade até 8, metrópole até 14.` },

  { id: "livro", parte: "livros", nome: "Livro para achar no jogo", icone: "fa-book-open", onde: "Aba Itens › Livros da casa › Criar › Histórias do capítulo",
    pedido: "Escreva um livro de 3 capítulos sobre a queda de uma torre de magos, contado por um sobrevivente.", texto: `## Livro
Livros não usam JSON. Mande o texto de cada capítulo em um bloco separado; o Mestre cola um capítulo por vez. Cada linha começa assim:
${F}text
O primeiro parágrafo do capítulo, escrito por alguém de dentro do mundo.
Outro parágrafo.
§ Um subtítulo
! Ano 1358 | O que aconteceu nessa data.
> O que alguém contou, com a voz da pessoa. — Berna, estalajadeira
? Nota para o jogador: explicação de fora do mundo.
${F}
Diga também, fora dos blocos: título, autor (um personagem do mundo), uma frase sobre o livro, prefácio de duas frases e o nome de cada capítulo. Dois a quatro capítulos de 200 a 400 palavras costumam bastar.` },

  { id: "bugigangas", parte: "saque", nome: "Bugigangas dos corpos", icone: "fa-sack", onde: "Saque › Minhas bugigangas",
    pedido: "Crie 20 bugigangas para corpos de goblins e bandidos, com pistas de que alguém está pagando os dois.", texto: `## Bugigangas
Objetos pequenos que aparecem nos corpos. Não usa JSON: uma por linha, no formato Nome | descrição curta | valor em po.
${F}text
Relógio parado | Marca sempre meia-noite | 2
# gente
Carta de amor | Sem assinatura, com um nome riscado | 0,1
# morto
Aliança enegrecida | Gravada por dentro: "volte logo" | 1
${F}
- Uma linha com # abre um grupo, que vale até o próximo #. Antes do primeiro #, valem para todos.
- Grupos de criatura: gente, morto, fera, dragao, bicho, constructo, fada, infero, estranho, planta, gosma, elemental.
- Grupos de lugar: cidade, estrada, masmorra, mar, frio, mata.
- valor: entre 0,1 e 5 po para criaturas de nível baixo. Pode ficar em branco, e o módulo calcula pelo nível.
- Esta lista aceita até 40 linhas por resposta. Nada mágico: são objetos comuns com uma história.` },

  { id: "casa", parte: "casa", nome: "Casa de companhia (estadias)", icone: "fa-heart", onde: "Editor da Casa › Exportar, e depois Importar",
    pedido: "Mude a casa do arquivo para uma hospedaria de marinheiros, com 4 pessoas novas e os mesmos tipos de bênção.", texto: `## Casa de companhia
Este formato é grande, então trabalhe em cima de um exemplo. O Mestre vai anexar o arquivo que saiu de "Exportar" no Editor da Casa.
- Devolva o arquivo inteiro, no mesmo formato, trocando só o que foi pedido.
- Não mude os nomes dos campos nem a estrutura das listas. Cada "id" é único, em minúsculas e sem acento.
- Efeitos: copie os que já existem no arquivo e mude nome, texto e valor. Fique em +1 de estado; nunca acima de +2.
- Todas as pessoas da casa são adultas. As cenas param antes de qualquer detalhe íntimo.` }
];

/** Junta as regras, os formatos escolhidos, o que o Mestre contou da mesa e o pedido. */
export function montar(ids, { mesa = "", contexto = "", pedido = "" } = {}) {
  const l = GUIAS.filter(g => ids.includes(g.id));
  return [GERAL, ...l.map(g => g.texto), mesa.trim() && `## Sobre a mesa\n${mesa.trim()}`, contexto.trim() && `## O que já existe no Foundry\n${contexto.trim()}`,
    pedido.trim() ? `## Pedido\n${pedido.trim()}` : `Leia este guia e responda só "pronto". Depois eu mando os pedidos.`].filter(Boolean).join("\n\n");
}
