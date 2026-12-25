// =============================================================================
// Cozinha de monstros — regras puras: o que dá para comer, quanto rende, o que
// cada carne faz por quem come e como o prato se chama.
// =============================================================================
const C = "icons/consumables/";
/** faz: ["pericia", seletor] | ["resist", tipo] | ["contra", salvamento, traço, texto] */
export const CLASSES = {
  fera: { nome: "Carne de fera", item: "Carne", icone: `${C}meat/shank-bone-red-white.webp`, prato: `${C}food/cooked-ribs-rack-glazed-bones-brown-white.webp`, faz: ["pericia", "athletics", "Atletismo"],
    preparo: "Tire o couro ainda morno e corte contra a fibra. O pernil pede fogo lento; o lombo, quase nenhum.", sabor: "Gosto de mato e de fumaça, firme no dente." },
  ave: { nome: "Carne de ave", item: "Carne", icone: `${C}meat/drumstick-bone-pink.webp`, prato: `${C}food/cooked-drumstick-glazed-turkey-leg.webp`, faz: ["pericia", "acrobatics", "Acrobacia"],
    preparo: "Escalde para soltar as penas e tire a glândula perto do rabo, que amarga tudo.", sabor: "Leve, com a pele estalando." },
  peixe: { nome: "Peixe", item: "Posta", icone: `${C}meat/fillet-fish-pink-silver-gray.webp`, prato: `${C}food/plate-fish-grilled-brown.webp`, faz: ["resist", "cold", "frio"],
    preparo: "Escame do rabo para a cabeça e lave em água corrente. Sal grosso por meia hora firma a posta.", sabor: "Gordo e macio, desmancha na língua." },
  casca: { nome: "Carne de carapaça", item: "Carne", icone: `${C}meat/claw-crab-lobster-red.webp`, prato: `${C}food/plate-lobster-red.webp`, faz: ["resist", "piercing", "perfuração"],
    preparo: "Quebre a carapaça nas juntas, nunca no meio. As patas dão mais carne do que parece.", sabor: "Doce, lembra lagosta de porto rico." },
  inseto: { nome: "Carne de bicho", item: "Patas e miolo", icone: `${C}food/skewer-bug-insect-worm-purple.webp`, prato: `${C}food/skewer-bug-insect-worm-purple.webp`, faz: ["pericia", "stealth", "Furtividade"],
    preparo: "Fora a cabeça e o saco de seda ou de veneno. O resto vai direto para a gordura quente.", sabor: "Crocante por fora, amendoado por dentro." },
  tentaculo: { nome: "Tentáculo", item: "Tentáculo", icone: `${C}meat/octopus-tentacle-cut-purple.webp`, prato: `${C}food/soup-broth-bowl-tentacle.webp`, faz: ["pericia", "thievery", "Ladroagem"],
    preparo: "Bata numa pedra até amolecer e mergulhe três vezes na água fervente antes de deixar cozinhar.", sabor: "Borrachudo se errar, manteiga se acertar." },
  reptil: { nome: "Carne de réptil", item: "Carne", icone: `${C}meat/hock-leg-skin-brown.webp`, prato: `${C}food/plate-steak-grilled-brown-green.webp`, faz: ["contra", "fortitude", "poison", "venenos"],
    preparo: "Corte fora a cabeça com um palmo de sobra. O couro sai inteiro, como uma meia.", sabor: "Entre galinha e peixe, sem gordura nenhuma." },
  dragao: { nome: "Carne de dragão", item: "Carne", icone: `${C}meat/steak-bone-magenta.webp`, prato: `${C}food/steak-cooked-grilled-brown.webp`, faz: ["pericia", "intimidation", "Intimidação"],
    preparo: "Drene a glândula do sopro primeiro, longe do fogo e longe de gente. O filé fica embaixo da asa.", sabor: "Forte, quente, dá vontade de rosnar." },
  planta: { nome: "Verdura de monstro", item: "Folhas e raízes", icone: `${C}vegetable/root-alien-green.webp`, prato: `${C}food/bowl-salad-green.webp`, faz: ["pericia", "survival", "Sobrevivência"],
    preparo: "Raspe os espinhos, jogue fora a seiva da primeira fervura e guarde as raízes para o caldo.", sabor: "Amargo no começo, doce no fim." },
  cogumelo: { nome: "Cogumelo", item: "Chapéus de cogumelo", icone: `${C}mushrooms/convex-bolete-brown.webp`, prato: `${C}food/plate-chicken-grilled-mushroom-brown.webp`, faz: ["pericia", "perception", "Percepção"],
    preparo: "Pano no nariz por causa dos esporos. Tire as lâminas de baixo e fique só com o chapéu.", sabor: "Terra molhada, castanha, um pouco de sonho." },
  gosma: { nome: "Gelatina de gosma", item: "Gelatina", icone: `${C}food/berries-cream-bowl-mint-red.webp`, prato: `${C}food/bowl-stew-tofu-potato-red.webp`, faz: ["resist", "acid", "ácido"],
    preparo: "Lave com limão até parar de chiar, estique num varal e deixe secar. Dura, vira macarrão; mole, vira sobremesa.", sabor: "Não tem gosto: pega o de tudo que está na panela." },
  estranha: { nome: "Carne estranha", item: "Carne estranha", icone: `${C}meat/steak-alien-pink.webp`, prato: `${C}food/soup-tentacle-blue-yellow.webp`, faz: ["contra", "will", "mental", "efeitos mentais"],
    preparo: "Cozinhe até parar de se mexer. Depois cozinhe mais um pouco.", sabor: "Cada um sente um gosto diferente, e ninguém quer comparar." }
};
export const METODOS = {
  brasa: { nome: "Na brasa", icone: "fa-fire", prato: (x) => `${x} na brasa`, dica: "Também dá PV temporários iguais ao nível de quem come.", conta: "Brasa baixa, sem pressa, virando uma vez só." },
  ensopado: { nome: "Ensopado", icone: "fa-bowl-food", prato: (x, de) => `Ensopado ${de} ${x}`, dica: "Rende mais: uma porção extra a cada duas.", conta: "Tudo na panela com raiz, erva e paciência." },
  fritura: { nome: "Fritura", icone: "fa-drumstick-bite", prato: (x, de) => `Fritura ${de} ${x}`, dica: "Sustenta mais: o efeito dura 12 h em vez de 8.", conta: "Gordura bem quente e farinha, se houver." },
  caldo: { nome: "Caldo", icone: "fa-mug-hot", prato: (x, de) => `Caldo ${de} ${x}`, dica: "O mais seguro: a CD cai 2 e a fervura tira o veneno.", conta: "Fervura longa, tirando a espuma." },
  conserva: { nome: "Conserva", icone: "fa-box-archive", prato: (x) => `Conserva de ${x}`, dica: "Sal e fumaça: dura 30 dias em vez de 1.", conta: "Tiras finas, sal, fumaça a noite inteira." }
};
/** Porções de um corpo, pelo tamanho. */
export const PORCOES = { tiny: 1, sm: 2, med: 4, lg: 8, huge: 16, grg: 32 };
export const MINUTOS = { tiny: 5, sm: 10, med: 20, lg: 40, huge: 90, grg: 180 };
const CD = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
export const cdDoNivel = (n) => CD[Math.min(25, Math.max(0, Math.round(n)))];
export const FRESCO = 24; // horas de um ingrediente cru
const NUNCA = { humanoid: "É gente. Não se cozinha.", undead: "Morto-vivo não alimenta ninguém.", construct: "Não há carne aqui.", incorporeal: "Não sobrou nada para pôr na panela.", fiend: "Carne de ínfero envenena o corpo e a alma.", celestial: "Nem pensar.", spirit: "Não sobrou nada para pôr na panela.", swarm: "Os bichos se espalharam." };

const RX = [
  ["tentaculo", /octopus|squid|kraken|polvo|lula|cephal|tentac|froghemoth|roper|otyugh|darkmantle/i], ["peixe", /shark|fish(?!er)|eel|ray\b|whale|seal|piranha|barracuda|orca|dolphin|swordfish|narwhal|helicoprion|gar\b|tubar|peixe|enguia|baleia/i],
  ["casca", /crab|lobster|crawfish|reefclaw|chuul|scorpion|beetle|ankhrav|ankheg|bulette|remorhaz|eurypterid|isopod|snail|nautil|caranguej|escorpi|besour|armadillo/i],
  ["inseto", /spider|centipede|\bants?\b|mantis|wasp|\bbees?\b|\bfl(y|ies)\b|dragonfly|moth|butterfly|cicada|tick\b|flea|solifugid|worm|maggot|slug|leech|cockroach|termite|locust|bore|aranha|centopeia|formiga|vespa|abelha|mosca|verme|lesma/i],
  ["ave", /eagle|hawk|falcon|\bowl\b|vulture|raven|crow|\broc\b|bird|axe beak|chicken|goose|swan|ibis|stork|dromornis|griffon|griffin|hippogriff|cockatrice|harpy eagle|peryton|\bavi|á?guia|falc|coruja|abutre|corvo|grifo|cocatriz|galinha/i],
  ["reptil", /snake|serpent|viper|lizard|crocod|alligator|basilisk|turtle|tortoise|python|cobra|gecko|chameleon|saur|raptor|ceratops|pteranodon|toad|frog|newt|salamander|hydra|iguana|skink|monitor|triceratops|pachy|stego|ankylo|rex\b|lagart|jacar|tartaruga|basilisco|sapo|\brã\b|hidra/i]
];
/**
 * O que dá para cozinhar. bicho: { nome, tracos, nivel, int, tamanho, imune: [], resiste: [], sopro: [], voa, veneno }.
 * Devolve { classe, elemento, veneno, pensa } ou { nao: motivo }.
 */
export function classificar(b) {
  const t = new Set(b.tracos ?? []); for (const [k, m] of Object.entries(NUNCA)) if (t.has(k)) return { nao: m };
  const vivo = ["animal", "beast", "plant", "fungus", "ooze", "aberration", "dragon"].some(x => t.has(x)); if (!vivo) return { nao: t.has("elemental") ? "Virou pó, água ou vento." : "Não há o que aproveitar daqui." };
  let classe = t.has("ooze") ? "gosma" : t.has("fungus") ? "cogumelo" : t.has("plant") ? "planta" : t.has("dragon") ? "dragao" : null;
  classe ??= RX.find(([, r]) => r.test(b.nome))?.[0] ?? (t.has("aberration") ? "estranha" : t.has("aquatic") ? "peixe" : b.voa && t.has("animal") ? "ave" : "fera");
  const elemento = ["fire", "cold", "electricity", "acid", "sonic", "poison"].find(e => b.sopro?.includes(e)) ?? ["fire", "cold", "electricity", "acid", "sonic", "poison"].find(e => b.imune?.includes(e)) ?? null;
  return { classe, elemento: classe === "gosma" && elemento === "acid" ? null : elemento, veneno: !!b.veneno, pensa: classe !== "dragao" && Number(b.int ?? -5) >= -1 };
}
/** Quanto vale uma porção crua, em peças de cobre. Carne de dragão é iguaria. */
export const precoDaPorcao = (classe, nivel) => Math.round((Math.max(0, nivel) + 1) * 3 * (classe === "dragao" ? 8 : 1));
/** Porções que o corte rende, pelo grau (3 crítico … 0 falha crítica). */
export const rende = (tamanho, grau) => { const n = PORCOES[tamanho] ?? 4; return grau >= 3 ? Math.ceil(n * 1.5) : grau === 2 ? n : grau === 1 ? Math.max(1, Math.floor(n / 2)) : 0; };

export const ELEMENTO = { fire: "fogo", cold: "frio", electricity: "eletricidade", acid: "ácido", sonic: "sônico", poison: "veneno" };
export const bonusDe = (nivel) => nivel >= 15 ? 2 : 1;
export const resistDe = (nivel) => 1 + Math.floor(Math.max(0, nivel) / 4);
/** Regras do PF2e e texto do que um ingrediente faz. */
export function efeitoDe(classe, nivel, elemento = null) {
  const c = CLASSES[classe], [q, a, b, d] = c.faz, regras = [], texto = [];
  if (q === "pericia") { regras.push({ key: "FlatModifier", selector: a, type: "status", value: bonusDe(nivel) }); texto.push(`+${bonusDe(nivel)} de status em ${b}`); }
  if (q === "resist") { regras.push({ key: "Resistance", type: a, value: resistDe(nivel) }); texto.push(`resistência ${resistDe(nivel)} a ${b}`); }
  if (q === "contra") { regras.push({ key: "FlatModifier", selector: a, type: "status", value: bonusDe(nivel) + 0, predicate: [`item:trait:${b}`] }); texto.push(`+${bonusDe(nivel)} de status em ${a === "will" ? "Vontade" : "Fortitude"} contra ${d}`); }
  if (elemento && !(q === "resist" && a === elemento)) { regras.push({ key: "Resistance", type: elemento, value: resistDe(nivel) }); texto.push(`resistência ${resistDe(nivel)} a ${ELEMENTO[elemento]}`); }
  return { regras, texto };
}
/** CD do prato: o ingrediente mais difícil manda. */
export function cdDoPrato(ingredientes, metodo, { utensilios = true, conhecida = 0 } = {}) {
  const veneno = metodo !== "caldo" && ingredientes.some(i => i.veneno), partes = [[`nível ${Math.max(0, ...ingredientes.map(i => i.nivel))}`, cdDoNivel(Math.max(0, ...ingredientes.map(i => i.nivel)))]];
  if (veneno) partes.push(["ingrediente venenoso", 2]); if (metodo === "caldo") partes.push(["caldo", -2]); if (!utensilios) partes.push(["sem utensílios de cozinha", 2]); if (conhecida) partes.push([conhecida > 1 ? "receita dominada" : "receita conhecida", -conhecida]);
  return { cd: partes.reduce((s, [, v]) => s + v, 0), partes, veneno };
}
/** Porções que saem da panela. */
export const servem = (porcoes, metodo) => metodo === "ensopado" ? porcoes + Math.floor(porcoes / 2) : porcoes;
/**
 * O prato pronto. ingredientes[0] é o principal. grau: 3 crítico, 2 sucesso, 1 falha, 0 falha crítica.
 * Sucesso: efeito do principal. Crítico: também o dos acompanhamentos.
 */
export function prato(ingredientes, metodo, grau, nome) {
  const m = METODOS[metodo], p = ingredientes[0], usa = grau >= 3 ? ingredientes : grau === 2 ? [p] : [], regras = [], texto = [];
  for (const i of usa) { const e = efeitoDe(i.classe, i.nivel, i.elemento); for (const [k, r] of e.regras.entries()) if (!regras.some(x => x.key === r.key && (x.selector ?? x.type) === (r.selector ?? r.type) && JSON.stringify(x.predicate) === JSON.stringify(r.predicate))) { regras.push(r); texto.push(e.texto[k]); } }
  if (usa.length && metodo === "brasa") { regras.push({ key: "TempHP", value: "@actor.level" }); texto.push("PV temporários iguais ao nível"); }
  const horas = metodo === "fritura" ? 12 : 8;
  return { nome, img: CLASSES[p.classe].prato, validade: metodo === "conserva" ? 720 : 24, ruim: grau <= 0,
    efeito: usa.length ? { nome, horas, grupo: "refeicao", regras, texto: `${texto.join("; ")}.`.replace(/^./, c => c.toUpperCase()), img: CLASSES[p.classe].prato } : null,
    desc: grau <= 0 ? "Tem cheiro de erro. Quem comer vai se arrepender." : grau === 1 ? "Passou do ponto. Enche a barriga, e só." : `${m.conta} ${CLASSES[p.classe].sabor}` };
}
/** A receita do caderno para esta criatura e modo, mesmo que o nome esteja em português na ficha. */
export const acharReceita = (cad, criatura, metodo) => cad[chaveDe(criatura, metodo)] ?? Object.values(cad).find(r => r.metodo === metodo && nomePt(r.criatura).nome === nomePt(criatura).nome) ?? null;
/** Chave da receita no caderno: criatura principal + modo. */
export const chaveDe = (criatura, metodo) => `${String(criatura).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}--${metodo}`;

// ---- nomes em português -----------------------------------------------------------------------
const N = "owlbear=urso-coruja,o;basilisk=basilisco,o;cockatrice=cocatriz,a;griffon=grifo,o;hippogriff=hipogrifo,o;manticore=manticora,a;chimera=quimera,a;hydra=hidra,a;wyvern=wyvern,o;pegasus=pégaso,o;unicorn=unicórnio,o;gorgon=gorgon,o;bulette=bulette,o;ankhrav=ankhrav,o;remorhaz=remorhaz,o;purple worm=verme púrpura,o;cave worm=verme das cavernas,o;gelatinous cube=cubo gelatinoso,o;black pudding=pudim negro,o;ochre jelly=geleia ocre,a;gray ooze=gosma cinzenta,a;sewer ooze=gosma de esgoto,a;violet fungus=fungo violeta,o;shrieker=fungo gritador,o;shambler=monte de musgo,o;assassin vine=vinha assassina,a;yellow musk=trepadeira-almíscar,a;mandragora=mandrágora,a;leshy=leshy,o;mimic=mímico,o;otyugh=otyugh,o;rust monster=monstro da ferrugem,o;chuul=chuul,o;roper=estrangulador,o;reefclaw=garra-do-recife,a;gibbering mouther=boca balbuciante,a;warg=warg,o;winter wolf=lobo invernal,o;dire wolf=lobo atroz,o;wolf=lobo,o;grizzly bear=urso-pardo,o;polar bear=urso-polar,o;cave bear=urso das cavernas,o;black bear=urso-negro,o;bear=urso,o;boar=javali,o;daeodon=daeodonte,o;elk=alce,o;moose=alce,o;deer=cervo,o;stag=cervo,o;horse=cavalo,o;pony=pônei,o;goat=bode,o;ram=carneiro,o;sheep=ovelha,a;bull=touro,o;aurochs=auroque,o;bison=bisão,o;ox=boi,o;camel=camelo,o;elephant=elefante,o;mammoth=mamute,o;mastodon=mastodonte,o;rhinoceros=rinoceronte,o;hippopotamus=hipopótamo,o;lion=leão,o;tiger=tigre,o;smilodon=dentes-de-sabre,o;leopard=leopardo,o;panther=pantera,a;cat=gato,o;hyena=hiena,a;dog=cão,o;jackal=chacal,o;fox=raposa,a;badger=texugo,o;wolverine=carcaju,o;weasel=doninha,a;skunk=gambá,o;porcupine=porco-espinho,o;rat=rato,o;bat=morcego,o;ape=macaco,o;gorilla=gorila,o;monkey=macaco,o;eagle=águia,a;hawk=gavião,o;owl=coruja,a;vulture=abutre,o;raven=corvo,o;roc=roca,a;axe beak=bico-de-machado,o;snapping turtle=tartaruga mordedora,a;turtle=tartaruga,a;tortoise=jabuti,o;crocodile=crocodilo,o;alligator=jacaré,o;monitor lizard=lagarto-monitor,o;lizard=lagarto,o;viper=víbora,a;python=píton,a;cobra=naja,a;constrictor=jiboia,a;snake=serpente,a;serpent=serpente,a;toad=sapo,o;frog=rã,a;newt=tritão,o;velociraptor=velociraptor,o;deinonychus=deinonico,o;triceratops=tricerátops,o;tyrannosaurus=tiranossauro,o;stegosaurus=estegossauro,o;ankylosaurus=anquilossauro,o;pteranodon=pteranodonte,o;brontosaurus=brontossauro,o;goblin shark=tubarão-duende,o;great white shark=tubarão-branco,o;shark=tubarão,o;octopus=polvo,o;squid=lula,a;kraken=kraken,o;moray eel=moreia,a;electric eel=enguia elétrica,a;eel=enguia,a;manta ray=raia-manta,a;stingray=arraia,a;orca=orca,a;whale=baleia,a;seal=foca,a;narwhal=narval,o;dolphin=golfinho,o;swordfish=peixe-espada,o;crab=caranguejo,o;lobster=lagosta,a;scorpion=escorpião,o;stag beetle=besouro-chifrudo,o;fire beetle=besouro-de-fogo,o;flash beetle=besouro-vaga-lume,o;bombardier beetle=besouro-bombardeiro,o;beetle=besouro,o;hunting spider=aranha caçadora,a;trapdoor spider=aranha-alçapão,a;ogre spider=aranha-ogra,a;tarantula=tarântula,a;spider=aranha,a;centipede=centopeia,a;ant=formiga,a;mantis=louva-a-deus,o;wasp=vespa,a;bee=abelha,a;fly=mosca,a;dragonfly=libélula,a;moth=mariposa,a;tick=carrapato,o;slug=lesma,a;leech=sanguessuga,a;ooze=gosma,a;slime=limo,o;pudding=pudim,o;jelly=geleia,a;puffball=cogumelo-bufa,o;mushroom=cogumelo,o;fungus=fungo,o;vine=vinha,a;red dragon=dragão vermelho,o;blue dragon=dragão azul,o;green dragon=dragão verde,o;black dragon=dragão negro,o;white dragon=dragão branco,o;river drake=draco do rio,o;flame drake=draco flamejante,o;frost drake=draco gélido,o;desert drake=draco do deserto,o;jungle drake=draco da selva,o;sea drake=draco do mar,o;shadow drake=draco das sombras,o;drake=draco,o;linnorm=linnorm,o;dragon=dragão,o;goblin dog=cão-goblin,o;shocker lizard=lagarto elétrico,o;giant gecko=lagartixa gigante,a;gecko=lagartixa,a;cave fisher=pescador das cavernas,o;griffin=grifo,o;peryton=períton,o;catoblepas=catóblepa,o".split(";").map(l => { const [en, r] = l.split("="), [pt, g] = r.split(","); return { en, pt, g, rx: new RegExp(`\\b${en}s?\\b`, "i") }; }).sort((a, b) => b.en.length - a.en.length);
/** { nome, g } em português, quando se conhece o bicho; senão o nome da ficha. */
export function nomePt(nome) {
  const limpo = String(nome).replace(/\s*[(\[].*$/, "").trim(), a = N.find(x => x.rx.test(limpo)); if (!a) return { nome: limpo.toLowerCase() === limpo ? limpo : limpo.replace(/^./, c => c.toLowerCase()), g: /a$/i.test(limpo) ? "a" : "o" };
  return { nome: a.pt + (/\b(giant|dire|enormous)\b/i.test(limpo) && !/atroz|gigante/.test(a.pt) ? " gigante" : ""), g: a.g };
}
const maiu = (s) => s.replace(/^./, c => c.toUpperCase());
export const nomeDoIngrediente = (classe, criatura) => { const { nome } = nomePt(criatura); return new RegExp(`^${CLASSES[classe].item}`, "i").test(nome) ? maiu(nome) : `${CLASSES[classe].item} de ${nome}`; };
export function nomeDoPrato(criatura, metodo) { return maiu(METODOS[metodo].prato(nomePt(criatura).nome, "de")); }
