// Bugigangas e restos: textos próprios. [nome, descrição, imagem]. O Mestre acrescenta os dele nas Configurações.
const T = "icons/commodities/treasure/", M = "icons/sundries/misc/", O = "icons/commodities/bones/", G = "icons/commodities/claws/", B = "icons/commodities/biological/", L = "icons/commodities/leather/";
export const TIPOS = {
  gente: "Gente e gigantes", morto: "Mortos-vivos", fera: "Feras e monstros", dragao: "Dragões", bicho: "Insetos e aranhas", constructo: "Constructos", fada: "Fadas", infero: "Ínferos e celestiais", estranho: "Aberrações", planta: "Plantas e fungos", gosma: "Gosmas", elemental: "Elementais"
};
export const LUGARES = { "": "Qualquer lugar", cidade: "Cidade", estrada: "Estrada e ermo", masmorra: "Masmorra e ruína", mar: "Mar e costa", frio: "Neve e montanha", mata: "Floresta e pântano" };
export const BUGIGANGAS = {
  gente: [
    ["Dado viciado de osso", "Cai sempre no quatro. O dono achava que ninguém tinha notado.", `${O}bone-joint-tan.webp`],
    ["Carta que nunca foi enviada", "\"Volto antes da colheita.\" A tinta já está desbotada.", `${M}admission-ticket-white.webp`],
    ["Chave sem fechadura", "Está gasta de tanto uso. Nenhuma porta por perto combina com ela.", `${M}key-steel.webp`],
    ["Broche de escudo amassado", "O brasão foi raspado de propósito.", `${T}brooch-shield-grey.webp`],
    ["Cachimbo de osso", "Ainda cheira a fumo barato e a cravo.", `${M}pipe-bone.webp`],
    ["Coleira pequena com guizo", "Alguém, em algum lugar, espera por comida.", `${M}pet-collar-red.webp`],
    ["Bonequinha de pano", "Falta um olho. O outro foi costurado de novo, com capricho.", `${T}doll-voodoo.webp`],
    ["Ferradura da sorte", "Tem um nome de cavalo gravado por dentro.", `${M}horseshoe-iron.webp`],
    ["Figurinha de cachorro talhada", "Faca ruim, mão paciente. Uma pata ficou por terminar.", `${T}figurine-dog.webp`],
    ["Bilhete de penhor", "Vale um violino, numa loja que talvez nem exista mais.", `${M}admission-ticket-grey.webp`],
    ["Lista de dívidas", "Sete nomes. Cinco riscados. O sexto está sublinhado.", `${M}admission-ticket-blue.webp`],
    ["Cadeado aberto", "Do lado de dentro, um arranhão: três traços e um círculo.", `${M}lock-open-yellow.webp`]
  ],
  morto: [
    ["Anel preso ao dedo", "O dedo vem junto. O anel é de latão.", `${O}bones-hand-grey.webp`],
    ["Moeda de cobre dos olhos", "Uma só. A outra ficou pelo caminho.", "icons/commodities/currency/coin-inset-skull-copper.webp"],
    ["Fivela enferrujada", "Moda de uns duzentos anos atrás.", `${L}leather-buckle-steel-tan.webp`],
    ["Dente de prata", "Não era o dente original.", `${O}bone-jaw-white.webp`],
    ["Pedaço de mortalha bordada", "O bordado traz um nome de família.", `${T}doll-mummy.webp`],
    ["Punhado de terra de cova", "Fria, mesmo ao sol.", `${O}bone-fragments-grey.webp`]
  ],
  fera: [
    ["Garra inteira", "Boa para um colar ou para uma história.", `${G}claw-bear-brown.webp`],
    ["Presa lascada", "Lascou em metal. Não foi no de vocês.", `${O}bone-jaw-teeth-beige.webp`],
    ["Ponta de flecha antiga", "Estava dentro da carne, já cicatrizada.", `${O}bone-broken-grey.webp`],
    ["Tufo de pelo da nuca", "Os pescadores pagam por isso, para fazer isca.", `${L}fur-brown.webp`],
    ["Osso roído", "Não é de bicho.", `${O}bone-simple-white.webp`],
    ["Coleira arrebentada", "Então ele já teve dono.", `${M}pet-collar-spiked-brown.webp`],
    ["Chifre rachado", "Com um furo na ponta, vira corneta.", `${G}claw-worn-tan.webp`]
  ],
  dragao: [
    ["Escama solta", "Do tamanho de uma mão. Ainda guarda um resto de calor, ou de frio.", `${L}scales-green.webp`],
    ["Presa de dragão", "Pesada como pedra. Um colecionador não faria perguntas.", `${O}bone-jaw-teeth-white.webp`],
    ["Moeda derretida na pele", "Três moedas fundidas numa só, de tanto servir de cama.", "icons/commodities/currency/coin-plain-gold.webp"],
    ["Garra partida", "Risca vidro sem esforço.", `${G}claw-lizard-white-black.webp`]
  ],
  bicho: [
    ["Placa de quitina", "Leve e dura. Vira um bom prato.", `${L}scale-chitin-grey.webp`],
    ["Pata serrilhada", "Corta corda molhada melhor do que faca.", `${B}legs-insect-brown.webp`],
    ["Casulo vazio", "Alguma coisa saiu daqui há pouco tempo.", `${G}claw-insect-tan.webp`],
    ["Pinça pequena", "Ainda fecha, se apertar no lugar certo.", `${G}claw-pincer-grey.webp`]
  ],
  constructo: [
    ["Engrenagem com número", "Número 7. Onde estarão as outras?", `${M}key-angular-white.webp`],
    ["Plaqueta do fabricante", "O nome foi limado. A data ficou.", `${T}brooch-shield-grey.webp`],
    ["Lasca de runa apagada", "Aquece um pouco quando se fala perto dela.", `${T}gem-framed-spiral-purple.webp`],
    ["Chave de dar corda", "Não serve em nada que esteja à vista.", `${M}key-brass.webp`]
  ],
  fada: [
    ["Botão que muda de cor", "De manhã é azul. À noite, ninguém concorda.", `${T}brooch-pink-orbs.webp`],
    ["Risada numa garrafinha", "Abra uma vez só.", `${T}glass-crystal-green.webp`],
    ["Filtro de sonhos minúsculo", "Do tamanho de uma unha, com sete penas.", `${T}dreamcatcher-blue.webp`],
    ["Promessa num papel de folha", "Está assinada por alguém do grupo. Ninguém se lembra.", `${T}dreamcatcher-brown.webp`]
  ],
  infero: [
    ["Contrato chamuscado", "Falta justo a parte da assinatura.", `${M}admission-ticket-grey.webp`],
    ["Pluma que não queima", "Branca de um lado, cinza do outro.", `${T}dreamcatcher-purple.webp`],
    ["Medalha com o rosto virado", "Quem olha de frente vê sempre a nuca.", `${T}brooch-skull-dagger-grey.webp`],
    ["Pedaço de chifre polido", "Reflete o quarto, mas não quem segura.", `${G}talon-black.webp`]
  ],
  estranho: [
    ["Olho em âmbar", "Acompanha a vela de um lado ao outro.", `${B}eye-green-pink.webp`],
    ["Cubo de canto torto", "Tem cinco faces. Conte de novo.", `${T}glass-cube-teal.webp`],
    ["Dente sem raiz", "Morno. Isso não é bom sinal.", `${B}mouth-toothed-purple.webp`]
  ],
  planta: [
    ["Semente que pulsa", "Uma batida por hora. Gosta de água.", `${B}organ-heart-black.webp`],
    ["Raiz em forma de mão", "Os cinco dedos estão no lugar.", `${B}hand-gnarled-green.webp`],
    ["Fivela engolida pelo tronco", "A madeira cresceu em volta dela.", `${L}leather-buckle-steel-tan.webp`]
  ],
  gosma: [
    ["Moeda polida pelo ácido", "Ficou lisa como um espelho.", "icons/commodities/currency/coin-plain-portal-gold.webp"],
    ["Cabo de espada sem lâmina", "O resto foi o jantar.", `${O}bone-simple-grey.webp`],
    ["Botas, só as solas", "O tamanho serve para alguém do grupo.", `${L}boot-torn-tan.webp`]
  ],
  elemental: [
    ["Pedra sempre morna", "Boa para as mãos no inverno.", "icons/commodities/gems/gem-faceted-rough-red.webp"],
    ["Gota que não seca", "Rola na palma e volta sozinha.", "icons/commodities/gems/gem-faceted-rough-blue.webp"],
    ["Vidro de raio", "Areia fundida, com um galho desenhado por dentro.", "icons/commodities/gems/gem-faceted-rough-yellow.webp"]
  ]
};
export const DO_LUGAR = {
  cidade: [["Ingresso rasgado de teatro", "O segundo ato ficou para outro dia.", `${M}admission-ticket-blue.webp`], ["Chave de pensão", "Quarto 4. Pago até o fim do mês.", `${M}key-brass.webp`], ["Insígnia falsa da guarda", "De longe, engana.", `${M}badge-law-sheriff.webp`]],
  estrada: [["Mapa com um caminho riscado", "O risco é novo. O mapa, não.", `${M}admission-ticket-white.webp`], ["Bússola que aponta o sul", "Quem sabe disso nunca se perde.", "icons/commodities/currency/coin-inset-compass-silver.webp"], ["Colher de acampamento gravada", "Tem quatro iniciais. Três com um risco em cima.", `${T}figurine-boar.webp`]],
  masmorra: [["Toco de vela com nome", "Alguém marcava os dias com ele.", `${T}brass-lamp-yellow.webp`], ["Chave de ferro preto", "Pesa mais do que deveria.", `${M}key-ornate-iron-black.webp`], ["Lasca de estátua", "Um dedo de pedra, com unha e tudo.", `${T}bust-carved-stone.webp`]],
  mar: [["Moeda com polvo", "Nenhum porto aceita. Todo marujo conhece.", "icons/commodities/currency/coin-embossed-octopus-gold.webp"], ["Anzol de osso", "Grande demais para qualquer peixe conhecido.", `${G}claw-blue-grey.webp`], ["Conta de vidro do fundo", "Lisa de tanto mar.", `${T}glass-crystal-green.webp`]],
  frio: [["Amuleto de pele branca", "Cheira a fumaça e a gordura de foca.", `${L}fur-white.webp`], ["Coruja de osso", "Presente de quem fica para quem sobe a montanha.", `${T}figurine-owl.webp`], ["Pedra com runa de abrigo", "Marca uma caverna. Falta achar qual.", "icons/commodities/currency/coin-oval-rune-copper.webp"]],
  mata: [["Alce entalhado", "A madeira ainda tem seiva.", `${T}figurine-elk.webp`], ["Âmbar com inseto", "O inseto tem seis asas.", "icons/commodities/gems/gem-amber-insect-orange.webp"], ["Trança de capim e cabelo", "Serve para pedir passagem. A quem, ninguém diz.", `${T}dreamcatcher-brown.webp`]]
};
