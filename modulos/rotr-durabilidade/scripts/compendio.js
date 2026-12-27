// =============================================================================
// Compêndio "Durabilidade: Materiais" — matéria-prima para forja e lojas
//   Metais: Lingote (Volume 1) e Pedaço (Volume L, 1/10) · Madeiras: Prancha e Lasca
//   Couros: Pele Curtida e Retalho · Tecidos: Fardo e Retalho
//   Grau: Bruto (baixo), Refinado (padrão), Puro (alto)
// Preço por Volume = Base × Grau × 0,25 (documento de preços); nível e raridade da tabela.
// Ao atualizar, nome/preço/nível/raridade são refeitos; imagem e descrição
// que o Mestre mudar no compêndio são preservadas (a descrição gerada pelo módulo é atualizada).
// Lore: Forgotten Realms onde existe (adamantina, mitral, prata, ferro frio);
// os materiais só de Golarion ficam com descrição neutra.
// =============================================================================

import { MOD, NOME_GRAU, esc } from "./constantes.js";
import { tabela, prefixoDe, precoBruto } from "./materiais.js";

export const PACOTE = `${MOD}.materiais`;
const GRAU_M = { baixo: "Bruto", padrao: "Refinado", alto: "Puro" };
const GRAU_F = { baixo: "Bruta", padrao: "Refinada", alto: "Pura" };
const RARIDADE = { comum: "common", incomum: "uncommon", raro: "rare" };
const PASTA = { metal: "Metais", couro: "Couros", tecido: "Tecidos", madeira: "Madeiras" };
const SUBPASTA = { metal: "Pedaços", couro: "Retalhos", tecido: "Retalhos", madeira: "Lascas" };

const I = "icons/commodities/";
const IMAGEM = {
  adamante: "metal/ingot-stamped-steel-purple.webp", mitril: "metal/ingot-engraved-silver.webp",
  prata: "metal/ingot-silver.webp", "ferro-frio": "metal/ingot-worn-iron.webp", "aco-damasco": "metal/ingot-stamped-spiral.webp",
  "aco-anao": "metal/ingot-hammered-silver.webp", "aco-soberano": "metal/ingot-stamped-steel.webp", siccatite: "metal/ingot-stamped-copper.webp",
  inubrix: "metal/ingot-rough-steel.webp", djezet: "metal/ingot-teal.webp", noqual: "metal/ingot-rough-white.webp",
  oricalco: "metal/ingot-stamped-gold.webp",
  "couro-monstro": "leather/leather-bolt-grey.webp", "couro-dragao": "leather/leather-pelt-cured.webp", "couro-ancestral": "leather/leather-bolt-brown.webp",
  "seda-aranha": "cloth/cloth-bolt-grey.webp", "seda-planar": "cloth/cloth-bolt-glow-white.webp", "seda-sombria": "cloth/cloth-bolt-purple.webp", "fio-fenix": "cloth/cloth-bolt-gold-red.webp",
  "madeira-negra": "wood/lumber-plank-brown.webp", "madeira-ferrea": "wood/lumber-square-beam.webp", pessego: "wood/lumber-plank-pink.webp"
};
const IMAGEM_PADRAO = { metal: "metal/ingot-steel.webp", couro: "leather/leather-bolt-tan.webp", tecido: "cloth/cloth-bolt-tan.webp", madeira: "wood/lumber-plank.webp" };
const IMAGEM_PEDACO = { metal: "stone/ore-chunk-grey.webp", couro: "leather/leather-scrap-tan.webp", tecido: "cloth/cloth-bolt-tan.webp", madeira: "wood/lumber-plank-beige.webp" };

/** Lore por material (prefixo do id). Texto próprio, a partir do material de Forgotten Realms. */
const LORE = {
  adamante: `<p><strong>Adamantina</strong> é a liga que os ferreiros de Faerûn fazem a partir do <em>adamant</em> — um metal negro puro, duríssimo e leve, mas quebradiço demais para virar arma sozinho — ou da <em>adamantita</em>, o minério misto e ferroso que se acha em veios de antigas zonas vulcânicas e, às vezes, em pequenos meteoritos. A liga sai negra como azeviche, puxa para o verde à luz de vela e para um branco-violeta sob luz mágica.</p>
<p>A receita mais citada funde o minério com mitral; textos antigos falam também de adamant com prata e electro. Exige fornos muito quentes e mão delicada, e quase todos os mestres desse ofício são anões — que a chamam de <em>ohloro</em> ou <em>grumdek</em> (e o minério, de <em>oro</em>). Os drow também a trabalham no Subterrâneo. Conduz magia muito bem, o que a torna ideal para encantamentos, e as armas feitas dela cortam quase qualquer coisa.</p>`,
  mitril: `<p><strong>Mitral</strong> (ou mitril) é um metal precioso extraído de certas cordilheiras de Faerûn e do Subterrâneo, fundido por um processo parecido com o do aço. Peças de mitral pesam cerca de metade de uma peça igual de aço; armaduras feitas dele são tão leves que deixam o corpo se mover com naturalidade e atrapalham menos a conjuração.</p>
<p>Há bardos que juram que mitral misturado a aço vira adamantina. Os anões acham graça.</p>`,
  prata: `<p><strong>Prata</strong> de combate. Não é aço folheado: no grau baixo já é uma liga de prata com aço, boa contra licantropos, mortos-vivos e diabos, mas mais macia que o aço. Os graus acima são processos melhores, não só "mais prata": no refinado, a liga é trabalhada e temperada; no puro, os ferreiros chegam à <em>prata lunar</em>, prata quase pura transmutada com sais sagrados e têmpera mística, rígida o bastante para o combate sem perder a ressonância contra as criaturas que a temem.</p>`,
  "ferro-frio": `<p><strong>Ferro frio</strong> é ferro extraído de veios profundos e trabalhado sem fogo forte, martelado quase a frio para não perder a pureza. É a ruína das fadas e dos demônios, que sentem a sua mordida mais do que a de qualquer aço.</p>`,
  "aco-damasco": `<p><strong>Aço damasco</strong>: aço de cadinho forjado em muitas camadas, dobrado e soldado até mostrar o padrão ondulado típico na lâmina. É a entrada mais acessível para peças de grau padrão — sem nada de sobrenatural, só uma integridade física excelente.</p>`,
  "aco-anao": `<p><strong>Aço anão</strong>: aço de cadinho ligado a uma pequena parte de <em>mitral</em> ou de <em>adamant</em> — quase sempre as aparas e a limalha que sobram quando um clã forja adamantina ou mitral. Cada forja guarda a sua proporção como segredo de família.</p>
<p>Não é adamantina, e os anões riem de quem diz que é (a mesma piada dos bardos que juram que mitral com aço vira adamantina). Mas sai mais duro e mais fiel que qualquer aço de forja humana, e é o que um anão chama de “aço de verdade”.</p>`,
  "aco-soberano": `<p><strong>Aço soberano</strong>: liga mágica de ferro frio que protege a mente de quem a carrega contra controle e ilusões.</p>`,
  siccatite: `<p><strong>Siccatite</strong>: metal de instabilidade térmica que, conforme a forja, guarda calor ou frio extremos — quem o empunha sente a lâmina queimar ou congelar ao toque.</p>`,
  inubrix: `<p><strong>Inubrix</strong> (“ferro fantasma”): metal mole como chumbo que atravessa ligas metálicas como se não estivessem ali.</p>`,
  djezet: `<p><strong>Djezet</strong>: metal que existe quase líquido e serve de catalisador místico, reforçando as magias de quem o porta.</p>`,
  noqual: `<p><strong>Noqual</strong>: metal claro e antimágico, que repele a magia — e atrapalha quem tenta conjurar vestido nele.</p>`,
  oricalco: `<p><strong>Oricalco</strong>: o metal mais raro e lendário da tabela, de brilho dourado-avermelhado, ligado ao próprio tempo; aceita mais runas do que qualquer outro.</p>`,
  "couro-monstro": `<p><strong>Couro de monstro</strong>: pele curtida de criaturas resistentes, obtida por caçadores especializados ou no mercado exótico.</p>`,
  "couro-dragao": `<p><strong>Couro de dragão</strong>: escamas e pele de dragão tratadas por um artesão mestre; guardam a resistência do dragão ao próprio elemento.</p>`,
  "couro-ancestral": `<p><strong>Couro de besta ancestral</strong>: pele de criaturas antigas e colossais, grossa o bastante para segurar golpes físicos e o clima mais duro.</p>`,
  "seda-aranha": `<p><strong>Seda de aranha / lã mágica</strong>: fios de aranhas gigantes (escorregadios contra teias e agarrões) ou lã tratada contra calor e frio extremos.</p>`,
  "seda-sombria": `<p><strong>Seda sombria</strong>: seda das aranhas do Subterrâneo, fiada e tratada pelos drow. Mais frágil que a seda de aranha comum, porém muito mais leve; armaduras feitas dela pesam menos, atrapalham menos e abafam o corpo nas sombras. Nos graus mais altos, o tratamento drow a torna resistente aos venenos que os próprios drow usam.</p>`,
  "seda-planar": `<p><strong>Seda planar</strong>: fios etéreos colhidos nos planos exteriores, que resistem a força e a energia espiritual.</p>`,
  "fio-fenix": `<p><strong>Fio de fênix</strong>: fio tecido com penas e cinzas de fênix; resiste ao fogo e se recompõe devagar.</p>`,
  "madeira-negra": `<p><strong>Madeira negra</strong> (duskwood): madeira escura e leve, dura como ferro, preferida para armas e armaduras que precisam ser ágeis.</p>`,
  "madeira-ferrea": `<p><strong>Madeira férrea</strong> (ironwood): madeira tratada até ganhar a dureza do aço — o material dos druidas que não usam metal.</p>`,
  pessego: `<p><strong>Madeira de pessegueiro</strong>: madeira consagrada contra espíritos e mortos-vivos.</p>`
};

// [chave, nome, feminino?, Volume, fração do preço]
const FORMAS = {
  metal: [["lingote", "Lingote", false, 1, 1], ["pedaco", "Pedaço", false, 0.1, 0.1]],
  madeira: [["prancha", "Prancha", true, 1, 1], ["lasca", "Lasca", true, 0.1, 0.1]],
  couro: [["pele", "Pele Curtida", true, 1, 1], ["retalho", "Retalho", false, 0.1, 0.1]],
  tecido: [["fardo", "Fardo", false, 1, 1], ["retalho", "Retalho", false, 0.1, 0.1]]
};

const nomeItem = (m, rotulo, fem) => `${rotulo} ${(fem ? GRAU_F : GRAU_M)[m.grau] ?? ""} de ${m.base}`.replace(/\s+/g, " ");

function descricao(m, forma, preco) {
  const p = prefixoDe(m);
  const uso = m.familia === "metal"
    ? (forma === "lingote" ? "Um lingote é 1 Volume de matéria-prima." : "10 pedaços = 1 lingote.")
    : ["prancha", "pele", "fardo"].includes(forma) ? "1 Volume de matéria-prima." : "10 destes = 1 Volume de matéria-prima.";
  return `${LORE[p] ?? ""}<hr><p><strong>${esc(m.base)} — grau ${NOME_GRAU[m.grau] ?? m.grau}.</strong> ${uso}</p>
<p><em>Na forja:</em> o item pede Volume × Tipo de matéria-prima (arma e escudo ×1, armadura ×1,5; Volume L ×0,5, 2 ×1,5, 3 ×2, 4 ×2,5) — sempre 25% do preço do material. Os outros 25% dos insumos são reagentes ou Pedras Mágicas.</p>
<p><em>Durabilidade:</em> Dureza fina ${m.fina}, item ${m.item}.</p>`;
}

/** Itens que a tabela atual pede (materiais não comuns e não escondidos). */
export function itensDesejados() {
  const lista = [];
  for (const m of tabela()) {
    if (m.comum || m.escondido) continue;
    const bruto = precoBruto(m);
    const p = prefixoDe(m);
    for (const [forma, rotulo, fem, volume, fracao] of FORMAS[m.familia] ?? []) {
      const preco = Math.round(bruto * fracao * 100) / 100;
      const img = I + (volume >= 1 ? (IMAGEM[p] ?? IMAGEM_PADRAO[m.familia]) : IMAGEM_PEDACO[m.familia]);
      lista.push({
        chave: `${m.id}:${forma}`, pasta: volume < 1 ? `${PASTA[m.familia]}/${SUBPASTA[m.familia]}` : PASTA[m.familia],
        dados: {
          name: nomeItem(m, rotulo, fem), type: "treasure", img,
          system: {
            description: { value: descricao(m, forma, preco) },
            level: { value: Number(m.nivel) || 0 },
            price: { value: { gp: preco } },
            bulk: { value: volume },
            traits: { value: ["precious"], rarity: RARIDADE[m.raridade] ?? "common" }
          },
          flags: { [MOD]: { compendio: { chave: `${m.id}:${forma}`, material: m.id, forma, desc: null } } }
        }
      });
    }
  }
  return lista;
}

/** material id → { uuid, nome, descricao } do item de Volume 1 no compêndio (para o painel do item). */
export const INFO = new Map();
export async function carregarInfo() {
  const pack = game.packs.get(PACOTE);
  if (!pack) return;
  INFO.clear();
  for (const d of await pack.getDocuments()) {
    const f = d.getFlag(MOD, "compendio");
    if (!f?.material || !["lingote", "prancha", "pele", "fardo"].includes(f.forma)) continue;
    INFO.set(f.material, { uuid: d.uuid, nome: d.name, img: d.img, descricao: d.system?.description?.value ?? "" });
  }
}

// ---- Talentos da casa (ficam na pasta "Talentos" do compêndio) ----
/** Sobe quando o texto dos talentos muda: o compêndio se refaz sozinho ao abrir o mundo. */
export const VERSAO_TALENTOS = 3;
const TALENTOS = [
  {
    chave: "talento:forja-em-dupla", nome: "Forja em Dupla (Cooperative Crafting)", nivel: 2, raridade: "uncommon",
    img: "icons/commodities/metal/ingot-stamped-steel.webp", pre: "especialista em Artesanato",
    desc: `<p><em>Versão da casa do Cooperative Crafting (Highhelm).</em> Acesso: a critério do Mestre (ex.: ferreiros que aprenderam e trabalham juntos).</p>
<p>Você e um parceiro forjam como se fossem um só par de mãos. O parceiro precisa ter este talento. Você só pode ter um por vez, e trocar exige uma semana de downtime trabalhando juntos.</p>
<p>Quando vocês dois fabricam o mesmo item, do começo ao fim, na mesma oficina:</p>
<ul>
<li><strong>Papéis.</strong> Um é o artesão principal e faz o teste de abertura. O outro faz o Aid com Artesanato, contra a CD do teste −5. Os dois podem dividir os insumos.</li>
<li><strong>Mãos afinadas.</strong> O principal conta como 1 nível acima para o alcance e o M_Nível.</li>
<li><strong>Ritmo de dupla.</strong> O parceiro conta como dois ajudantes no M_Grupo (−30%, o limite). Não há espaço para outros ajudantes.</li>
<li><strong>Confiança de bancada.</strong> O Aid do parceiro dá +2 no sucesso e +3 no sucesso crítico (+4 se ele é mestre, +5 se é lendário).</li>
<li><strong>No mesmo compasso.</strong> Se o Aid for um sucesso crítico, um sucesso no teste de abertura vira sucesso crítico. Se for uma falha crítica, o Aid dá −1 e o resultado do teste piora um grau. <em>(O Mestre pode desligar este item em Regras de forja.)</em></li>
</ul>`
  },
  {
    chave: "talento:communal-crafting", nome: "Communal Crafting (regras da casa)", nivel: 2, raridade: "common",
    img: "icons/commodities/metal/ingot-stack-steel.webp", pre: "especialista em Artesanato",
    desc: `<p><em>Talento do Player Core, com o encaixe nas regras da casa.</em></p>
<p>Você dirige outras pessoas na fabricação de um item. Só você precisa deste talento.</p>
<ul>
<li><strong>Ajudantes.</strong> Cada um rola o Aid com uma perícia em que é treinado: Artesanato ou outra que o Mestre considere ligada ao item.</li>
<li><strong>Aid.</strong> A mesma CD do teste. Sucesso +1; crítico +2 (+3 se o ajudante é mestre, +4 se é lendário); falha crítica −1. Valem só o melhor bônus e a pior penalidade.</li>
<li><strong>Grupo.</strong> Cada ajudante presente no projeto inteiro tira 15% do tempo, até 2 ajudantes (−30%).</li>
<li><strong>Mão emprestada.</strong> Você também pode ser o ajudante quando outra pessoa fabrica, se ela aceitar.</li>
</ul>`
  }
];

/** Os talentos do compêndio foram gerados com um texto mais velho que o deste módulo? */
export async function talentosAntigos(pack) {
  const idx = await pack.getIndex({ fields: [`flags.${MOD}.compendio`] });
  return idx.some(d => String(d.flags?.[MOD]?.compendio?.chave ?? "").startsWith("talento:") && (Number(d.flags[MOD].compendio.texto) || 0) < VERSAO_TALENTOS);
}

async function gerarTalentos(pack, pastaId) {
  const existentes = await pack.getDocuments();
  for (const t of TALENTOS) {
    const dados = {
      name: t.nome, type: "feat", img: t.img, folder: pastaId,
      system: {
        level: { value: t.nivel }, category: "skill", actionType: { value: "passive" },
        traits: { value: ["general", "skill"], rarity: t.raridade },
        prerequisites: { value: [{ value: t.pre }] },
        description: { value: t.desc }
      },
      flags: { [MOD]: { compendio: { chave: t.chave, texto: VERSAO_TALENTOS } } }
    };
    const atual = existentes.find(d => d.getFlag(MOD, "compendio")?.chave === t.chave);
    if (atual) await atual.update({ name: dados.name, folder: pastaId, system: dados.system, flags: dados.flags });
    else await Item.create(dados, { pack: pack.collection });
  }
}

export async function gerarCompendio({ silencioso = false } = {}) {
  if (!game.user.isGM) return;
  const pack = game.packs.get(PACOTE);
  if (!pack) return ui.notifications.error("Compêndio de materiais não encontrado. Volte à tela inicial do Foundry e abra o mundo de novo (o módulo ganhou um compêndio).");
  const travado = pack.locked;
  if (travado) await pack.configure({ locked: false });
  try {
    // pastas por família, com uma subpasta para os pedaços de Volume L
    const pastas = {};
    const pasta = async (nome, pai = null) => {
      let f = pack.folders.find(x => x.name === nome && (x.folder?.id ?? null) === pai);
      if (!f) f = await Folder.create({ name: nome, type: "Item", folder: pai }, { pack: pack.collection });
      return f.id;
    };
    for (const fam of Object.keys(PASTA)) {
      const pai = await pasta(PASTA[fam]);
      pastas[PASTA[fam]] = pai;
      pastas[`${PASTA[fam]}/${SUBPASTA[fam]}`] = await pasta(SUBPASTA[fam], pai);
    }
    const pastaTalentos = await pasta("Talentos");
    const desejados = itensDesejados();
    const existentes = await pack.getDocuments();
    const porChave = new Map(existentes.filter(d => d.getFlag(MOD, "compendio")?.chave).map(d => [d.getFlag(MOD, "compendio").chave, d]));
    const criar = [], atualizar = [];
    for (const d of desejados) {
      const atual = porChave.get(d.chave);
      const descNova = d.dados.system.description.value;
      if (!atual) {
        d.dados.flags[MOD].compendio.desc = descNova;
        criar.push({ ...d.dados, folder: pastas[d.pasta] });
        continue;
      }
      porChave.delete(d.chave);
      // descrição: só é trocada se o Mestre não a mudou desde a última geração
      const guardada = atual.getFlag(MOD, "compendio")?.desc;
      const intocada = guardada == null || guardada === atual.system.description.value;
      const desc = intocada && atual.system.description.value !== descNova
        ? { "system.description.value": descNova, [`flags.${MOD}.compendio.desc`]: descNova } : {};
      atualizar.push({ ...desc,
        _id: atual.id, name: d.dados.name, folder: pastas[d.pasta],
        "system.level.value": d.dados.system.level.value, "system.price.value": d.dados.system.price.value,
        "system.bulk.value": d.dados.system.bulk.value, "system.traits.rarity": d.dados.system.traits.rarity
      });
    }
    for (const t of TALENTOS) porChave.delete(t.chave);
    const apagar = [...porChave.values()].map(d => d.id);   // materiais escondidos/removidos da tabela
    if (criar.length) await Item.createDocuments(criar, { pack: pack.collection });
    if (atualizar.length) await Item.updateDocuments(atualizar, { pack: pack.collection });
    if (apagar.length) await Item.deleteDocuments(apagar, { pack: pack.collection });
    await gerarTalentos(pack, pastaTalentos);
    await carregarInfo();
    if (!silencioso || criar.length || apagar.length) ui.notifications.info(`Compêndio de materiais: ${criar.length} criados, ${atualizar.length} atualizados, ${apagar.length} removidos.`);
  } finally {
    if (travado) await pack.configure({ locked: true });
  }
}
