// Casa de exemplo, para ver o sistema funcionando e copiar no Editor da Casa.
// Hospitalidade, conversa e companhia de adultos; a cena fecha a cortina antes de qualquer detalhe.
const FM = (selector, type, value, label, predicate) => ({ key: "FlatModifier", selector, type, value, label, ...(predicate ? { predicate } : {}) });
const G = "icons/environment/people";

export const SATISFACAO = { nome: "Alma Leve", tipo: "reaction", tracos: [], descricao: "<p><strong>Frequência:</strong> 1 vez durante a bênção.</p><p><strong>Gatilho:</strong> você rola um salvamento e vê o resultado.</p><p>Adicione +1 de status ao resultado.</p>" };

export const CASA_MODELO = {
  id: "lanterna-de-ambar", nome: "A Lanterna de Âmbar", cidade: "Porto Velho", anfitria: "Dona Isaura Venn",
  lema: "Luz acesa, porta aberta e ninguém janta sozinho.", imagem: "icons/sundries/lights/lantern-iron-yellow.webp",
  boasVindas: "Entre, limpe as botas e esqueça a estrada. Aqui se paga por uma boa noite: mesa farta, conversa honesta, música e, para quem os dois quiserem, companhia.",
  citacao: "Quem volta de uma masmorra não precisa de festa. Precisa de alguém que pergunte como foi.",
  regrasCasa: ["Pagamento adiantado.", "Aqui todos são adultos e um não encerra o assunto, dos dois lados.", "Até três serviços gerais por visita.", "Uma bênção por vez: entre uma noite e outra, ao menos um dia."],
  comoFunciona: ["Folheie o livro e escolha quem vai lhe fazer companhia, ou só os serviços da casa.", "Escolha a acomodação e as especialidades.", "Na última página está a conta. Envie o pedido e a casa cuida do resto."],
  tiers: {
    1: { nome: "Gente da Casa", nivel: 2, ajustes: { pref: -2, sec: 0, dif: 2 }, citacao: "Comece por aqui.", descricao: "Os que recebem na porta, servem a mesa e lembram o seu nome na segunda visita." },
    2: { nome: "Os Artistas", nivel: 4, ajustes: { pref: 0, sec: 2, dif: 5 }, citacao: "Peça uma história. Pague pela segunda.", descricao: "Gente que viveu de palco, de estrada ou de corte, e hoje escolhe para quem se apresenta." }
  },
  regras: { maxGerais: 3, maxExternas: 1, incompativeis: [] },
  cortesas: [
    { id: "marina", nome: "Marina Sal", raca: "Humana", tier: 1, preco: 2, titulo: "A Filha do Faroleiro", frase: "Senta. A chuva não vai a lugar nenhum, e eu também não.", retratos: [`${G}/commoner.webp`],
      descricao: "Cresceu num farol e aprendeu a escutar: o mar, os barcos e quem chega molhado. Faz uma sopa que resolve metade dos problemas.", noite: { nome: "Janela para o Mar", texto: "Sopa, manta e silêncio dos bons. Você dorme antes de terminar de contar." },
      estilos: { pref: { attr: "Carisma", label: "Carinho" }, sec: { attr: "Destreza", label: "Leveza" }, dif: { attr: "Constituição", label: "Vigor" } },
      bencaos: [{ nome: "Porto Seguro", texto: "+1 de status em salvamentos contra medo e emoção.", rules: [FM("will", "status", 1, "Porto Seguro (Marina)", [{ or: ["item:trait:fear", "item:trait:emotion"] }])] }] },
    { id: "tobias", nome: "Tobias Freixo", raca: "Halfling", tier: 1, preco: 2.5, titulo: "O Melhor Perdedor de Cartas do Reino", frase: "Eu deixo você ganhar. Faz parte do preço.", retratos: [`${G}/commoner.webp`],
      descricao: "Foi cozinheiro de caravana e perdeu a carroça num jogo. Diz que foi o melhor negócio que fez.", noite: { nome: "Três Mãos e uma Garrafa", texto: "Cartas, risada e um baralho que ninguém jura que está completo." },
      estilos: { pref: { attr: "Destreza", label: "Truques" }, sec: { attr: "Carisma", label: "Conversa" }, dif: { attr: "Constituição", label: "Força bruta" } },
      bencaos: [{ nome: "Sorte Emprestada", texto: "+1 de status em Ladinagem e em iniciativa.", rules: [FM("thievery", "status", 1, "Sorte Emprestada (Tobias)"), FM("initiative", "status", 1, "Sorte Emprestada (Tobias)")] }] },
    { id: "ravena", nome: "Ravena Doril", raca: "Elfa", tier: 2, preco: 5, titulo: "A Voz do Teatro Queimado", frase: "Já morri em cena quatrocentas vezes. Pergunte-me sobre a melhor.", retratos: [`${G}/cleric-orange.webp`],
      descricao: "Cantou para reis até o teatro pegar fogo. Hoje canta para seis mesas e jura que a acústica é melhor.", noite: { nome: "O Último Bis", texto: "Uma canção só para você, que ela não repete e não explica." },
      estilos: { pref: { attr: "Carisma", label: "Presença" }, sec: { attr: "Constituição", label: "Fôlego" }, dif: { attr: "Destreza", label: "Pressa" } },
      bencaos: [{ nome: "Boca de Cena", texto: "+1 de status em Atuação, Diplomacia e Enganação.", rules: ["performance", "diplomacy", "deception"].map(p => FM(p, "status", 1, "Boca de Cena (Ravena)")) }] }
  ],
  especialidades: [
    { id: "sopa-do-farol", cortesa: "marina", nome: "Sopa do Farol", preco: 1, texto: "+5 PV temporários.", pv: 5, narrativa: "Peixe, batata e um segredo que ela diz ser só sal.", nota: "" },
    { id: "baralho-marcado", cortesa: "tobias", nome: "Lição de Trapaça", preco: 1.5, texto: "+1 de circunstância em Percepção para Sentir Motivação.", rules: [FM("perception", "circumstance", 1, "Lição de Trapaça", ["action:sense-motive"])], narrativa: "Ele mostra onde olhar. As mãos mentem; os ombros, não.", nota: "" },
    { id: "cancao-de-guerra", cortesa: "ravena", nome: "Canção de Guerra", preco: 3, texto: "+1 de status no ataque na primeira rodada do combate.", rules: [FM("attack", "status", 1, "Canção de Guerra", ["encounter:round:1"])], narrativa: "O refrão volta à cabeça bem na hora em que a espada sai da bainha.", nota: "" }
  ],
  gerais: [
    { id: "banho-quente", nome: "Banho Quente", preco: 0.5, texto: "Remove Fatigado.", aoAplicar: [{ tipo: "removerCondicao", slug: "fatigued" }], narrativa: "Água de verdade, sabão de verdade. Ninguém bate na porta." },
    { id: "roupa-lavada", nome: "Roupa Lavada e Remendada", preco: 0.3, texto: "+1 de circunstância para Causar Impressão.", rules: [FM("diplomacy", "circumstance", 1, "Roupa Lavada", ["action:make-an-impression"])], narrativa: "Volta dobrada, cheirando a alecrim e sem aquela mancha." },
    { id: "mapa-de-boatos", nome: "Mesa dos Boatos", preco: 0.5, texto: "+1 de circunstância para Obter Informações.", rules: [FM("diplomacy", "circumstance", 1, "Mesa dos Boatos", ["action:gather-information"])], narrativa: "Sente perto da lareira e finja que não está ouvindo." }
  ],
  pacotes: [
    { id: "visita", nome: "Visita (sem pernoite)", preco: 0, fatorDescanso: 2, fatorPV: 1, reduzDrenado: 0, texto: "Descanso 2× a taxa natural; com PV cheio, PV temporários = nível.", narrativa: "Jantar, conversa e a porta destrancada na saída." },
    { id: "quarto", nome: "Quarto da Lanterna (pernoite)", preco: 1.5, fatorDescanso: 3, fatorPV: 2, reduzDrenado: 1, exigeCortesa: true, texto: "Descanso 3× a taxa natural, remove Fatigado, reduz Drenado em 1. Com PV cheio: PV temporários = nível × 2.", aoAplicar: [{ tipo: "removerCondicao", slug: "fatigued" }], narrativa: "Lençol limpo, lareira acesa e café sem hora marcada." }
  ],
  satisfacao: SATISFACAO
};
