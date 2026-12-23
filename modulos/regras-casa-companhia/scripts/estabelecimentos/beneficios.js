// =============================================================================
// Estabelecimentos — aplica a estadia na ficha (roda no cliente do GM)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { calcularPedido, RESULTADOS, formatarPreco } from "./regras.js";

const IMG_EFEITO = "icons/magic/life/heart-cross-strong-green.webp";
const DIA = 86400;

// ---- Lembretes: bônus condicional que não entrou sozinho --------------------
// Para cada bônus com condição (contra medo, para Sentir Motivação…), cria uma
// nota que aparece na rolagem SÓ quando a condição não foi detectada — por
// exemplo, quando o salvamento é rolado direto da ficha, sem o efeito de origem.

const TRACO_PT = {
  fear: "medo", emotion: "emoção", mental: "efeitos mentais", poison: "venenos", disease: "doenças",
  illusion: "ilusões", sleep: "sono", nightmare: "pesadelos", divination: "adivinhação",
  detection: "detecção", scrying: "vidência", trap: "armadilhas"
};
const ACAO_PT = {
  "treat-wounds": "Tratar Ferimentos", "recall-knowledge": "Recordar Conhecimento", demoralize: "Desmoralizar",
  "tumble-through": "Atravessar Acrobaticamente", "sense-motive": "Sentir Motivação", "identify-magic": "Identificar Magia",
  "decipher-writing": "Decifrar Escrita", "gather-information": "Obter Informações", "make-an-impression": "Causar Impressão",
  impersonate: "Disfarçar-se", request: "Pedir"
};
const SELETORES_SEM_ROLAGEM = new Set(["ac", "land-speed", "all-speeds"]);

function condicaoEmTexto(termo) {
  if (typeof termo === "string") {
    const traco = termo.match(/trait:(.+)$/)?.[1];
    if (traco) return `contra ${TRACO_PT[traco] ?? traco}`;
    const acao = termo.match(/^action:(.+)$/)?.[1];
    if (acao) return `para ${ACAO_PT[acao] ?? acao}`;
    if (termo === "encounter:round:1") return "na 1ª rodada";
    return termo;
  }
  if (termo?.or) return [...new Set(termo.or.map(condicaoEmTexto))].join(" ou ");
  return "";
}

export function lembretesDosBonus(rules) {
  const tipoPT = { status: "status", circumstance: "circ." };
  const condicionais = rules.filter(r => r.key === "FlatModifier" && r.predicate?.length && !SELETORES_SEM_ROLAGEM.has(r.selector));
  // Uma nota por tipo de rolagem, com todos os lembretes numa linha só.
  const porSeletor = new Map();
  for (const r of condicionais) {
    if (!porSeletor.has(r.selector)) porSeletor.set(r.selector, []);
    porSeletor.get(r.selector).push(r);
  }
  return [...porSeletor.entries()].map(([selector, lista]) => {
    const partes = lista.map(r => `+${r.value} ${tipoPT[r.type] ?? r.type} ${r.predicate.map(condicaoEmTexto).join(" e ")}`);
    const condicoes = lista.map(r => (r.predicate.length === 1 ? r.predicate[0] : { and: r.predicate }));
    return {
      key: "Note",
      selector,
      title: "Estadia (lembrete)",
      text: `${[...new Set(partes)].join(" • ")} <em>— adicione manualmente se valer</em>`,
      // Some quando qualquer um dos bônus já entrou sozinho nesta rolagem
      predicate: [{ not: condicoes.length === 1 ? condicoes[0] : { or: condicoes } }]
    };
  });
}

// ---- Histórico do personagem na casa ----------------------------------------

export function historico(actor, casaId) {
  return foundry.utils.deepClone(actor.getFlag(MODULO, `casas.${casaId}`) ?? { visitas: {}, acolhimento: {}, favoritoAte: 0 });
}

export function ehFavorito(actor, casaId) {
  return (historico(actor, casaId).favoritoAte ?? 0) > game.time.worldTime;
}

/** Modificadores do teste, com os automáticos já marcados. */
export function modificadoresDoTeste(actor, casa, pedido) {
  const h = historico(actor, casa.id);
  const calc = calcularPedido(casa, pedido.sel);
  const hp = actor.system?.attributes?.hp;
  const dama = calc.cortesa?.id;
  const temJantar = calc.gerais.some(g => g.bonusTeste) || !!calc.pacote.bonusTeste;
  return [
    { id: "familiaridade", nome: "Familiaridade (já foi atendido por ela)", valor: 1, marcado: !!(dama && h.visitas?.[dama]) },
    { id: "favorito", nome: "Favorito da Casa", valor: 1, marcado: ehFavorito(actor, casa.id) },
    { id: "jantar", nome: "Jantar Fino / Suíte dos Desejos", valor: 1, marcado: temJantar },
    { id: "presente", nome: "Presente elegante (1+ gp)", valor: 1, marcado: !!pedido.presente },
    { id: "acolhimento", nome: "Acolhimento da casa (após falha crítica com ela)", valor: 2, marcado: !!(dama && h.acolhimento?.[dama]) },
    { id: "ferido", nome: "Bêbado, doente ou com menos da metade dos PV", valor: -2, marcado: !!(hp && hp.value < hp.max / 2) },
    { id: "grosseiro", nome: "Abordagem grosseira / oposta ao estilo dela", valor: -2, marcado: false }
  ];
}

// ---- Ações pontuais ---------------------------------------------------------

async function executar(actor, acao, ctx) {
  const tem = (slug) => actor.itemTypes?.condition?.some(c => c.slug === slug);
  try {
    switch (acao.tipo) {
      case "removerCondicao":
        if (tem(acao.slug)) { await actor.decreaseCondition(acao.slug, { forceRemove: true }); ctx.log.push(`Removido: ${acao.slug}`); }
        break;
      case "reduzirCondicao":
        if (tem(acao.slug)) { await actor.decreaseCondition(acao.slug); ctx.log.push(`Reduzido: ${acao.slug}`); }
        break;
      case "pontoDeHeroi":
        ctx.heroi += 1; // aplicado de uma vez no fim (Suíte + Violette = 2)
        break;
      case "multDescanso":
        ctx.multDescanso *= acao.valor;
        break;
      case "vitalidadeDoSangue": {
        const pv = actor.system.attributes.hp;
        if (pv.value >= pv.max) {
          ctx.rules.push({ key: "Resistance", type: "physical", value: 2 });
          ctx.log.push("Vitalidade do Sangue: resistência 2 a dano físico");
        } else {
          const r = await new Roll("3d8+6").evaluate();
          ctx.curaExtra += r.total;
          ctx.log.push(`Vitalidade do Sangue: cura 3d8+6 = ${r.total}`);
        }
        break;
      }
    }
  } catch (err) {
    console.warn(`${MODULO} | ação "${acao.tipo}" falhou`, err);
  }
}

function itemDeAcao(dados, efeitoId, casaNome, damaId) {
  let efeitoAoUsar = null;
  if (dados.efeitoAoUsar) {
    const e = dados.efeitoAoUsar;
    efeitoAoUsar = { nome: e.nome, rules: e.rules, minutos: e.minutosComDama?.[damaId] ?? e.minutos };
  }
  return {
    name: dados.nome,
    type: "action",
    img: IMG_EFEITO,
    system: {
      actionType: { value: dados.tipo },
      actions: { value: null },
      category: dados.tipo === "reaction" ? "defensive" : "offensive",
      description: { value: `${dados.descricao}<p><em>${casaNome}</em></p>` },
      frequency: { max: 1, per: "day", value: 1 },
      traits: { value: dados.tracos ?? [] }
    },
    flags: { [MODULO]: { estadia: { acaoDe: efeitoId, ...(efeitoAoUsar ? { efeitoAoUsar } : {}) } } }
  };
}

/**
 * Hook createChatMessage: uma ação da casa com efeito (ex.: Canção dos Campeões)
 * foi usada → aplica o efeito no personagem.
 */
export async function aoUsarAcaoEstadia(message) {
  if (!(game.users.activeGM?.isSelf ?? game.user.isGM)) return;
  const uuid = message.flags?.pf2e?.origin?.uuid;
  if (!uuid) return;
  const item = fromUuidSync(uuid);
  const ef = item?.getFlag?.(MODULO, "estadia")?.efeitoAoUsar;
  if (!ef || !item.actor) return;
  await item.actor.createEmbeddedDocuments("Item", [{
    name: ef.nome,
    type: "effect",
    img: item.img,
    system: {
      description: { value: `<p>${ef.nome}: +1 de status em jogadas de ataque, testes de perícia e salvamentos.</p>` },
      duration: { value: ef.minutos, unit: "minutes", expiry: "turn-start", sustained: false },
      rules: ef.rules
    },
    flags: { [MODULO]: { estadia: { temporario: true } } }
  }]);
  ui.notifications.info(`${item.actor.name}: ${ef.nome} ativa por ${ef.minutos} minuto(s).`);
}

/** Remove bênçãos e ações de estadias anteriores (um benefício íntimo por vez). */
export async function limparEstadiasAnteriores(actor) {
  const ids = actor.items
    .filter(i => i.getFlag(MODULO, "estadia"))
    .map(i => i.id);
  if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
}

// ---- Aplicação --------------------------------------------------------------

/**
 * @param {Actor} actor
 * @param {object} casa
 * @param {object} pedido  { sel, intencao, presente, ... }
 * @param {number|null} grau  0-3, ou null quando não houve teste (sem cortesã)
 * @param {object} extra  { dado, debitar }
 * @returns resumo para o card
 */
export async function aplicarEstadia(actor, casa, pedido, grau, extra = {}) {
  const calc = calcularPedido(casa, pedido.sel);
  const comCortesa = !!calc.cortesa;
  const res = comCortesa ? RESULTADOS[grau] : RESULTADOS[2];
  const log = [];

  // 1. Pagamento
  let pago = null;
  if (extra.debitar && calc.total > 0 && actor.inventory?.removeCurrency) {
    const totalSp = Math.round(calc.total * 10);
    const ok = await actor.inventory.removeCurrency({ gp: Math.floor(totalSp / 10), sp: totalSp % 10 });
    pago = ok ? `${formatarPreco(calc.total)} debitados` : `moedas insuficientes para ${formatarPreco(calc.total)} (nada debitado)`;
  }

  // 2. Histórico
  const h = historico(actor, casa.id);
  if (comCortesa) h.visitas[calc.cortesa.id] = (h.visitas[calc.cortesa.id] ?? 0) + 1;

  // 3. Falha crítica: só Fatigado e o acolhimento
  if (comCortesa && grau === 0) {
    await limparEstadiasAnteriores(actor);
    try { await actor.increaseCondition("fatigued"); } catch { /* sem condição */ }
    h.acolhimento[calc.cortesa.id] = true;
    await actor.setFlag(MODULO, `casas.${casa.id}`, h);
    await actor.createEmbeddedDocuments("Item", [{
      name: `Noite Desastrosa (${calc.cortesa.nome})`,
      type: "effect", img: IMG_EFEITO,
      system: {
        description: { value: `<p>Constrangimento mútuo e exaustão. Você está <strong>Fatigado</strong> pelas próximas 4 horas (remova a condição quando o efeito acabar).</p><p>${calc.cortesa.nome} oferece acolhimento: +2 no próximo teste com ela.</p>` },
        duration: { value: 4, unit: "hours", expiry: "turn-start", sustained: false }
      },
      flags: { [MODULO]: { estadia: { efeito: true, casa: casa.id } } }
    }]);
    return { calc, res, pago, log: ["Fatigado por 4 horas", "Acolhimento: +2 no próximo teste com ela"], pvTemp: 0, cura: 0, acoes: [] };
  }
  if (comCortesa) delete h.acolhimento[calc.cortesa.id];
  if (comCortesa && extra.dado === 20) {
    h.favoritoAte = game.time.worldTime + 30 * DIA;
    log.push("Favorito da Casa por 1 mês (20 natural)");
  }
  await actor.setFlag(MODULO, `casas.${casa.id}`, h);

  // 4. Junta tudo que foi contratado
  const fontes = [];
  if (comCortesa) for (const b of calc.cortesa.bencaos) fontes.push({ ...b, origem: calc.cortesa.nome });
  for (const e of calc.proprias) fontes.push({ ...e, origem: calc.cortesa.nome });
  if (calc.externa) fontes.push({ ...calc.externa, origem: casa.cortesas.find(c => c.id === calc.externa.cortesa)?.nome });
  for (const g of calc.gerais) fontes.push({ ...g, origem: "Serviço geral" });

  const ctx = { rules: [], log, multDescanso: 1, curaExtra: 0, heroi: 0 };
  const pvFontes = [];
  const acoesDados = [];
  for (const f of fontes) {
    ctx.rules.push(...(f.rules ?? []));
    if (f.pv) pvFontes.push({ nome: f.nome, valor: f.pv }); // especialidades não escalam com o resultado
    if (f.acao) acoesDados.push(f.acao);
  }
  if (comCortesa) acoesDados.push(casa.satisfacao);

  await limparEstadiasAnteriores(actor);

  // 5. Ações pontuais (condições, ponto de herói, Ember…)
  const pontuais = [...fontes.flatMap(f => f.aoAplicar ?? []), ...(comCortesa ? calc.pacote.aoAplicar ?? [] : [])];
  for (const a of pontuais) await executar(actor, a, ctx);
  for (let i = 0; i < (comCortesa ? calc.pacote.reduzDrenado : 0); i++) {
    await executar(actor, { tipo: "reduzirCondicao", slug: "drained" }, ctx);
  }
  if (ctx.heroi > 0) {
    const hp = actor.system.resources?.heroPoints;
    if (hp) {
      const max = hp.max ?? 3, antes = hp.value ?? 0, depois = Math.min(max, antes + ctx.heroi);
      await actor.update({ "system.resources.heroPoints.value": depois });
      const ganhos = depois - antes;
      log.push(ganhos === ctx.heroi
        ? `+${ganhos} Ponto(s) de Herói`
        : `+${ganhos} Ponto(s) de Herói (de ${ctx.heroi}; limite de ${max} atingido)`);
    }
  }

  // 6. Descanso: ferido cura; com PV cheio ganha PV temporários
  let cura = 0;
  if (comCortesa) {
    const pv = actor.system.attributes.hp;
    const nivel = actor.level ?? 1;
    const con = Math.max(1, actor.system.abilities?.con?.mod ?? 0);
    const fator = calc.pacote.fatorDescanso * ctx.multDescanso;
    if (pv.value < pv.max) {
      cura = Math.round(con * nivel * fator) + ctx.curaExtra;
    } else {
      const extra = res.multPV > 1 ? " +50% crítico" : res.multPV < 1 ? " −50% falha" : "";
      const fatorPV = calc.pacote.fatorPV ?? calc.pacote.fatorDescanso;
      pvFontes.push({ nome: `Noite com ${calc.cortesa.nome} (nível ${nivel} × ${fatorPV}${extra})`, valor: Math.round(nivel * fatorPV * res.multPV) });
    }
    if (cura > 0) {
      await actor.update({ "system.attributes.hp.value": Math.min(pv.max, pv.value + cura) });
      log.push(`Descanso: +${cura} PV`);
    }
  }
  // Soma das fontes, cortada no teto (% do PV máximo)
  const somaPV = pvFontes.reduce((t, f) => t + f.valor, 0);
  const tetoPct = Number(game.settings.get(MODULO, "tetoPV")) || 0;
  const teto = tetoPct > 0 ? Math.max(1, Math.floor(actor.system.attributes.hp.max * tetoPct / 100)) : Infinity;
  const pvTemp = Math.min(somaPV, teto);
  const cortado = somaPV > pvTemp;
  if (pvTemp > 0) ctx.rules.push({ key: "TempHP", value: pvTemp });
  ctx.rules.push(...lembretesDosBonus(ctx.rules));

  // 7. Efeito único com tudo
  const linhas = fontes.map(f => `<li><strong>${f.nome}</strong> <em>(${f.origem})</em>: ${f.texto ?? ""}</li>`).join("");
  const titulo = comCortesa ? `Bênção — ${casa.nome}: ${calc.cortesa.nome}` : `Serviços — ${casa.nome}`;
  const [efeito] = await actor.createEmbeddedDocuments("Item", [{
    name: titulo,
    type: "effect",
    img: IMG_EFEITO,
    system: {
      description: { value: `<p>${comCortesa ? `${res.rotulo} • ${calc.pacote.nome}` : "Serviços avulsos"} • ${res.horas} horas</p>`
        + (pvTemp ? `<p><strong>PV temporários:</strong> ${pvTemp} (${pvFontes.map(f => `${f.nome} ${f.valor}`).join(" + ")}${cortado ? ` = ${somaPV}, teto de ${tetoPct}% do PV máximo` : ""})</p>` : "")
        + `<ul>${linhas}</ul>` },
      duration: { value: res.horas, unit: "hours", expiry: "turn-start", sustained: false },
      rules: ctx.rules,
      traits: { value: [] }
    },
    flags: { [MODULO]: { estadia: { efeito: true, casa: casa.id } } }
  }]);

  // 8. Ações que somem junto com o efeito
  if (acoesDados.length) {
    await actor.createEmbeddedDocuments("Item", acoesDados.map(a => itemDeAcao(a, efeito.id, casa.nome, calc.cortesa?.id)));
  }

  return { calc, res, pago, log, pvTemp, pvFontes, somaPV, cortado, tetoPct, cura, acoes: acoesDados.map(a => a.nome), fontes };
}

/** Hook deleteItem: quando a bênção acaba, as ações dela somem. */
export async function aoApagarItem(item) {
  if (!(game.users.activeGM?.isSelf ?? game.user.isGM)) return;
  if (!item.getFlag(MODULO, "estadia")?.efeito || !item.actor) return;
  const ids = item.actor.items
    .filter(i => i.getFlag(MODULO, "estadia")?.acaoDe === item.id)
    .map(i => i.id);
  if (ids.length) await item.actor.deleteEmbeddedDocuments("Item", ids);
}
