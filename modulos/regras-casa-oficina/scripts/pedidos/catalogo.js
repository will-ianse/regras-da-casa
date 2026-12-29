// Central de pedidos — catálogo (sem Foundry): ações por perícia, testes e condições, em português e inglês.
export const PERICIAS = { perception: "Percepção", acrobatics: "Acrobacia", arcana: "Arcanismo", athletics: "Atletismo", crafting: "Artesanato", deception: "Enganação", diplomacy: "Diplomacia", intimidation: "Intimidação", medicine: "Medicina", nature: "Natureza", occultism: "Ocultismo", performance: "Atuação", religion: "Religião", society: "Sociedade", stealth: "Furtividade", survival: "Sobrevivência", thievery: "Ladroagem" };
export const SALVAMENTOS = { fortitude: "Fortitude", reflex: "Reflexos", will: "Vontade" };
export const DEFESAS = { ...SALVAMENTOS, ...PERICIAS };
const a = (slug, nome, en, custo = "", { d = null, s = false, v = null, cd = null } = {}) => ({ slug, nome, en, custo, defesa: d, secreto: s, variante: v, cd });
const LEMBRAR = a("recall-knowledge", "Recordar Conhecimento", "Recall Knowledge", "1", { s: true }), DECIFRAR = a("decipher-writing", "Decifrar Escrita", "Decipher Writing", "", { s: true }), IDMAGIA = a("identify-magic", "Identificar Magia", "Identify Magic", "", { s: true }), APRENDER = a("learn-a-spell", "Aprender Magia", "Learn a Spell"), SUBSISTIR = a("subsist", "Subsistir", "Subsist");
/** custo: "1", "2", "3", "r" (reação) ou "" (exploração ou folga). d: defesa do alvo; s: secreta pelas regras; cd: CD fixa. */
export const ACOES = {
  perception: [a("seek", "Buscar", "Seek", "1", { s: true }), a("sense-motive", "Perceber Intenção", "Sense Motive", "1", { d: "deception", s: true })],
  acrobatics: [a("balance", "Equilibrar-se", "Balance", "1"), a("tumble-through", "Passar por Entre", "Tumble Through", "1", { d: "reflex" }), a("maneuver-in-flight", "Manobrar em Voo", "Maneuver in Flight", "1"), a("squeeze", "Espremer-se", "Squeeze"), a("escape", "Escapar", "Escape", "1"), a("grab-an-edge", "Agarrar-se à Borda", "Grab an Edge", "r")],
  arcana: [LEMBRAR, IDMAGIA, DECIFRAR, APRENDER, a("borrow-an-arcane-spell", "Pegar Magia Emprestada", "Borrow an Arcane Spell")],
  athletics: [a("climb", "Escalar", "Climb", "1"), a("swim", "Nadar", "Swim", "1"), a("grapple", "Agarrar", "Grapple", "1", { d: "fortitude" }), a("trip", "Derrubar", "Trip", "1", { d: "reflex" }), a("disarm", "Desarmar", "Disarm", "1", { d: "reflex" }), a("shove", "Empurrar", "Shove", "1", { d: "fortitude" }), a("reposition", "Reposicionar", "Reposition", "1", { d: "fortitude" }), a("force-open", "Arrombar", "Force Open", "1"), a("high-jump", "Salto em Altura", "High Jump", "2", { cd: 30 }), a("long-jump", "Salto em Distância", "Long Jump", "2"), a("escape", "Escapar", "Escape", "1")],
  crafting: [LEMBRAR, a("craft", "Fabricar", "Craft"), a("repair", "Consertar", "Repair"), a("identify-alchemy", "Identificar Alquimia", "Identify Alchemy", "", { s: true })],
  deception: [a("feint", "Fintar", "Feint", "1", { d: "perception" }), a("lie", "Mentir", "Lie", "", { d: "perception", s: true }), a("create-a-diversion", "Criar Distração: palavras", "Create a Diversion", "1", { d: "perception", v: "distracting-words" }), a("create-a-diversion", "Criar Distração: gesto", "Create a Diversion", "1", { d: "perception", v: "gesture" }), a("create-a-diversion", "Criar Distração: truque", "Create a Diversion", "1", { d: "perception", v: "trick" }), a("impersonate", "Personificar", "Impersonate", "", { d: "perception", s: true })],
  diplomacy: [a("make-an-impression", "Causar Impressão", "Make an Impression", "", { d: "will" }), a("request", "Pedir", "Request", "1", { d: "will" }), a("gather-information", "Obter Informação", "Gather Information", "", { s: true }), a("bon-mot", "Tirada Espirituosa", "Bon Mot", "1", { d: "will" }), a("encouraging-words", "Palavras de Ânimo", "Encouraging Words", "", { cd: 15 })],
  intimidation: [a("demoralize", "Desmoralizar", "Demoralize", "1", { d: "will" }), a("coerce", "Coagir", "Coerce", "", { d: "will" })],
  medicine: [a("treat-wounds", "Tratar Ferimentos", "Treat Wounds", "", { cd: 15 }), a("administer-first-aid", "Primeiros Socorros: estabilizar", "Administer First Aid", "2", { v: "stabilize" }), a("administer-first-aid", "Primeiros Socorros: sangramento", "Administer First Aid", "2", { v: "stop-bleeding" }), a("treat-poison", "Tratar Veneno", "Treat Poison", "1"), a("treat-disease", "Tratar Doença", "Treat Disease"), LEMBRAR],
  nature: [a("command-an-animal", "Comandar Animal", "Command an Animal", "1", { d: "will" }), LEMBRAR, IDMAGIA, APRENDER],
  occultism: [LEMBRAR, IDMAGIA, DECIFRAR, APRENDER],
  performance: [a("perform", "Atuar", "Perform", "1")],
  religion: [LEMBRAR, IDMAGIA, DECIFRAR, APRENDER],
  society: [LEMBRAR, DECIFRAR, a("create-forgery", "Falsificar", "Create Forgery", "", { s: true }), SUBSISTIR],
  stealth: [a("hide", "Esconder-se", "Hide", "1", { d: "perception", s: true }), a("sneak", "Esgueirar-se", "Sneak", "1", { d: "perception", s: true }), a("conceal-an-object", "Ocultar Objeto", "Conceal an Object", "1", { d: "perception", s: true }), a("avoid-notice", "Evitar ser Notado", "Avoid Notice", "", { d: "perception", s: true })],
  survival: [a("track", "Rastrear", "Track"), a("cover-tracks", "Cobrir Rastros", "Cover Tracks"), a("sense-direction", "Orientar-se", "Sense Direction", "", { s: true }), SUBSISTIR],
  thievery: [a("steal", "Furtar", "Steal", "1", { d: "perception" }), a("palm-an-object", "Surrupiar", "Palm an Object", "1", { d: "perception" }), a("disable-device", "Desarmar Dispositivo", "Disable a Device", "2"), a("pick-a-lock", "Abrir Fechadura", "Pick a Lock", "2")]
};
/** Nomes em inglês, para quando se lembra só do original. */
export const emIngles = (slug) => String(slug).split("-").map(p => /^(a|an|the|in|to|of|be)$/.test(p) ? p : p[0].toUpperCase() + p.slice(1)).join(" ");
export const nomeDaAcao = (x, en) => en ? `${x.en}${x.variante ? ` (${x.variante.replaceAll("-", " ")})` : ""}` : x.nome;
export const chaveDe = (stat, x) => `${stat}:${x.slug}${x.variante ? `:${x.variante}` : ""}`;
export const TODAS = new Map(Object.entries(ACOES).flatMap(([stat, l]) => l.map(x => [chaveDe(stat, x), { ...x, stat }])));

/** As formas de fazer uma ação com esta perícia (Criar Distração tem três). Fora do catálogo, serve a de outra perícia ou só o nome. */
export function acoesDe(stat, slug, nome = null) {
  slug = slug === "disable-a-device" ? "disable-device" : slug; const l = (ACOES[stat] ?? []).filter(x => x.slug === slug); if (l.length) return l;
  const outra = Object.values(ACOES).flat().find(x => x.slug === slug); return [outra ?? { slug, nome: nome ?? emIngles(slug), en: emIngles(slug), custo: "", defesa: null, secreto: false, variante: null, cd: null }];
}

/** [slug, nome, tem valor] */
export const CONDICOES = [["frightened", "Amedrontado", 1], ["sickened", "Enjoado", 1], ["off-guard", "Desprevenido"], ["prone", "Caído"], ["grabbed", "Agarrado"], ["restrained", "Contido"], ["immobilized", "Imobilizado"], ["slowed", "Lento", 1], ["stunned", "Atordoado", 1], ["quickened", "Acelerado"], ["clumsy", "Desajeitado", 1], ["enfeebled", "Enfraquecido", 1], ["stupefied", "Estupefato", 1], ["drained", "Drenado", 1], ["doomed", "Condenado", 1], ["dying", "Morrendo", 1], ["wounded", "Ferido", 1], ["unconscious", "Inconsciente"], ["blinded", "Cego"], ["dazzled", "Ofuscado"], ["deafened", "Surdo"], ["concealed", "Encoberto"], ["hidden", "Escondido"], ["undetected", "Não detectado"], ["invisible", "Invisível"], ["confused", "Confuso"], ["controlled", "Controlado"], ["fascinated", "Fascinado"], ["fleeing", "Fugindo"], ["paralyzed", "Paralisado"], ["petrified", "Petrificado"], ["fatigued", "Fatigado"], ["encumbered", "Sobrecarregado"], ["persistent-damage", "Dano persistente"]];

export const MODOS = { regras: ["Pelas regras", "fa-scale-balanced", "Secreto só nas ações que as regras mandam"], publico: ["Público", "fa-users", "Todos veem o resultado"], privado: ["Privado", "fa-user-shield", "Só quem rolou e o Mestre veem"], cego: ["Cego", "fa-eye-slash", "Só o Mestre vê o resultado"] };
export const modoFinal = (modo, secreto) => modo === "regras" ? (secreto ? "cego" : "publico") : modo in MODOS ? modo : "publico";
export const AJUSTES = [[-10, "Incrivelmente fácil"], [-5, "Muito fácil"], [-2, "Fácil"], [0, "Normal"], [2, "Difícil"], [5, "Muito difícil"], [10, "Incrivelmente difícil"]];
export const GRAUS = { criticalSuccess: ["Sucesso crítico", 3], success: ["Sucesso", 2], failure: ["Falha", 1], criticalFailure: ["Falha crítica", 0] };

/** Resultado de cada chamado: o último teste dele neste pedido. msgs: [{ actor, total, grau, id }] em ordem. */
export function placar(quem, msgs) { return quem.map(q => { const r = msgs.filter(m => m.uuid === q.uuid || (m.actor && m.actor === q.actor && !q.token)).at(-1) ?? null; return { ...q, r }; }); }
export const conta = (linhas) => ({ faltam: linhas.filter(l => !l.r).length, passou: linhas.filter(l => (GRAUS[l.r?.grau]?.[1] ?? -1) >= 2).length, falhou: linhas.filter(l => [0, 1].includes(GRAUS[l.r?.grau]?.[1])).length });
