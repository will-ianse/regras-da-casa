// =============================================================================
// Estabelecimentos — fluxo: pedido do jogador → aprovação do Mestre → teste → bênçãos
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { CASAS } from "./modelo.js";
import { calcularPedido, grauDeSucesso, RESULTADOS, ABORDAGENS, INTENCOES, formatarPreco, atributoDaPericia } from "./regras.js";
import { aplicarEstadia } from "./beneficios.js";

export { CASAS };
const SOCKET = `module.${MODULO}`;
const souGMPrincipal = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);
const idsGM = () => game.users.filter(u => u.isGM).map(u => u.id);
const nomePericia = (p) => Object.values(ABORDAGENS).map(a => a.pericias[p]).find(Boolean) ?? p;

// ---- 1. Pedido do jogador ---------------------------------------------------

/** Chamado pela janela de pedido (no cliente do jogador). */
export async function enviarPedido(pedido) {
  if (souGMPrincipal()) return criarCardPedido({ ...pedido, userId: game.user.id });
  game.socket.emit(SOCKET, { tipo: "estadia-pedido", pedido: { ...pedido, userId: game.user.id } });
  ui.notifications.info(`Pedido enviado a ${CASAS[pedido.casa]?.anfitria ?? "casa"}. Aguarde o Mestre.`);
}

async function criarCardPedido(pedido) {
  const casa = CASAS[pedido.casa];
  const actor = await fromUuid(pedido.actorUuid);
  const calc = calcularPedido(casa, pedido.sel);
  const itens = calc.itens.map(i => `<li>${i.nome}: ${i.gratis ? "<b>cortesia</b>" : formatarPreco(i.preco)}</li>`).join("");
  const content = `
  <div class="rotr-card rotr-estadia">
    <header>
      <img src="${calc.cortesa?.retratos?.[0] ?? casa.imagem}" alt="">
      <div><h4>Pedido de Estadia</h4><span>${actor?.name ?? "?"} • ${casa.nome}</span></div>
    </header>
    ${calc.cortesa ? `<p><b>Noite com ${calc.cortesa.nome}</b> — ${INTENCOES[pedido.intencao] ?? ""}</p>` : `<p>Serviços avulsos (sem noite com cortesã)</p>`}
    ${pedido.pericia ? `<p>Pretende usar: <b>${nomePericia(pedido.pericia)}</b></p>` : ""}
    ${pedido.observacao ? `<blockquote class="re-recado"><b>Recado:</b> "${foundry.utils.escapeHTML?.(pedido.observacao) ?? pedido.observacao}"</blockquote>` : ""}
    ${pedido.presente ? `<p>🎁 Leva um presente elegante</p>` : ""}
    <ul class="rotr-corpos">${itens}</ul>
    <p><b>Total: ${formatarPreco(calc.total)}</b></p>
    <div class="rotr-botoes rotr-estadia-acoes">
      <button type="button" data-rotr-estadia="analisar"><i class="fa-solid fa-scale-balanced"></i> Analisar e aprovar</button>
    </div>
  </div>`;
  await ChatMessage.create({
    speaker: { alias: casa.anfitria },
    content,
    whisper: idsGM(),
    flags: { [MODULO]: { estadiaPedido: { ...pedido, status: "aberto" } } }
  });
}

// ---- 2. Aprovação do Mestre --------------------------------------------------

/**
 * @param {ChatMessage} msgPedido
 * @param {object} decisao { pericia, cd, mods[], ajuste, debitar, recusar, motivo }
 */
export async function decidirPedido(msgPedido, decisao) {
  const pedido = msgPedido.getFlag(MODULO, "estadiaPedido");
  if (!pedido || pedido.status !== "aberto") return;
  const casa = CASAS[pedido.casa];
  const actor = await fromUuid(pedido.actorUuid);
  const calc = calcularPedido(casa, pedido.sel);
  const destinatarios = [...new Set([pedido.userId, ...idsGM()])];

  if (decisao.recusar) {
    await msgPedido.update({ [`flags.${MODULO}.estadiaPedido.status`]: "recusado", content: marcarConcluido(msgPedido.content, "✖ Pedido recusado.") });
    await ChatMessage.create({
      speaker: { alias: casa.anfitria }, whisper: destinatarios,
      content: `<div class="rotr-card"><p><b>${casa.anfitria}</b> lamenta: o pedido de ${actor?.name} não pôde ser atendido.${decisao.motivo ? `<br><em>${decisao.motivo}</em>` : ""}</p></div>`
    });
    return;
  }

  await msgPedido.update({ [`flags.${MODULO}.estadiaPedido.status`]: "aprovado", content: marcarConcluido(msgPedido.content, "✔ Pedido aprovado.") });

  // Sem cortesã: aplica direto, sem teste
  if (!calc.cortesa) {
    const resumo = await aplicarEstadia(actor, casa, pedido, null, { debitar: decisao.debitar });
    return postarResumo(actor, casa, pedido, resumo, null, destinatarios);
  }

  const teste = { ...pedido, pericia: decisao.pericia, cd: decisao.cd, debitar: decisao.debitar, status: "aberto" };
  await ChatMessage.create({
    speaker: { alias: casa.anfitria },
    whisper: destinatarios,
    content: `
    <div class="rotr-card rotr-estadia">
      <header>
        <img src="${calc.cortesa.retratos?.[0] ?? casa.imagem}" alt="">
        <div><h4>A noite com ${calc.cortesa.nome}</h4><span>${actor?.name} • ${calc.pacote.nome}</span></div>
      </header>
      <p>${casa.anfitria} aprovou a estadia. Quando estiver pronto, faça o seu teste:</p>
      <div class="rotr-botoes rotr-estadia-acoes">
        <button type="button" data-rotr-estadia="rolar"><i class="fa-solid fa-dice-d20"></i> ${nomePericia(decisao.pericia)}</button>
      </div>
      <div data-visibility="gm" class="rotr-gm"><b>[Mestre]</b> CD ${decisao.cd}${decisao.resumoMods ? ` • ${decisao.resumoMods}` : ""}</div>
    </div>`,
    flags: { [MODULO]: { estadiaTeste: teste } }
  });
}

function marcarConcluido(content, texto) {
  const ini = content.indexOf(`<div class="rotr-botoes rotr-estadia-acoes">`);
  if (ini < 0) return content + `<p class="rotr-concluido">${texto}</p>`;
  const fim = content.indexOf("</div>", content.indexOf("</button>", ini)) + 6;
  return content.slice(0, ini) + `<p class="rotr-concluido">${texto}</p>` + content.slice(fim);
}

// ---- 3. Teste do jogador ----------------------------------------------------

async function rolarTeste(message) {
  const teste = message.getFlag(MODULO, "estadiaTeste");
  if (!teste || teste.status !== "aberto") return ui.notifications.warn("Este teste já foi feito.");
  const actor = fromUuidSync(teste.actorUuid);
  if (!actor?.isOwner) return ui.notifications.warn("Só o dono do personagem pode rolar este teste.");
  const stat = actor.getStatistic?.(teste.pericia) ?? actor.skills?.[teste.pericia] ?? actor.saves?.[teste.pericia];
  if (!stat) return ui.notifications.warn(`Perícia não encontrada: ${teste.pericia}`);

  // Sem CD na rolagem: o jogador vê só o total, não o resultado nem a margem
  const roll = await stat.roll({ extraRollOptions: ["rotr:estadia"] });
  if (!roll) return;
  const payload = { tipo: "estadia-resultado", messageId: message.id, total: roll.total, dado: roll.dice?.[0]?.total ?? 10 };
  if (souGMPrincipal()) await processarTeste(payload);
  else game.socket.emit(SOCKET, payload);
}

const emProcesso = new Set();
async function processarTeste({ messageId, total, dado }) {
  if (emProcesso.has(messageId)) return;
  const msg = game.messages.get(messageId);
  const teste = msg?.getFlag(MODULO, "estadiaTeste");
  if (!teste || teste.status !== "aberto") return;
  emProcesso.add(messageId);
  try {
    await msg.setFlag(MODULO, "estadiaTeste.status", "processando");
    const casa = CASAS[teste.casa];
    const actor = await fromUuid(teste.actorUuid);
    const grau = grauDeSucesso(total, dado, teste.cd);
    const resumo = await aplicarEstadia(actor, casa, teste, grau, { dado, debitar: teste.debitar });
    await msg.update({
      [`flags.${MODULO}.estadiaTeste.status`]: "concluido",
      content: marcarConcluido(msg.content, `✔ ${RESULTADOS[grau].rotulo}`)
    });
    await postarResumo(actor, casa, teste, resumo, { total, dado, grau }, [...new Set([teste.userId, ...idsGM()])]);
  } catch (err) {
    console.error(`${MODULO} | erro ao aplicar estadia`, err);
    ui.notifications.error("Erro ao aplicar a estadia (veja o console F12).");
    await msg.setFlag(MODULO, "estadiaTeste.status", "aberto");
  } finally {
    emProcesso.delete(messageId);
  }
}

async function postarResumo(actor, casa, pedido, resumo, teste, destinatarios) {
  const { calc, res } = resumo;
  const narrativa = {
    3: "Uma noite lendária e inesquecível, digna das canções dos bardos.",
    2: "Uma conexão calorosa e revitalizante.",
    1: "Uma noite agradável, mas sem faíscas extraordinárias.",
    0: "Constrangimento mútuo e uma exaustão embaraçosa…"
  };
  const linhas = (resumo.fontes ?? []).map(f => `<li><b>${f.nome}</b>: ${f.texto ?? ""}</li>`).join("");
  const content = `
  <div class="rotr-card rotr-estadia">
    <header>
      <img src="${calc.cortesa?.retratos?.[0] ?? casa.imagem}" alt="">
      <div><h4>${casa.nome}</h4><span>${actor?.name}${calc.cortesa ? ` • ${calc.cortesa.nome}` : ""}</span></div>
    </header>
    ${teste ? `<p><em>${narrativa[teste.grau]}</em></p><p><b>${res.rotulo}</b> • bênçãos por ${res.horas} horas</p>` : `<p>Serviços aplicados por 24 horas.</p>`}
    ${resumo.pvTemp ? `<p>💚 PV temporários: <b>${resumo.pvTemp}</b>${resumo.pvFontes?.length > 1 || resumo.cortado ? ` <span class="rotr-dica">(${resumo.pvFontes.map(f => `${f.nome} ${f.valor}`).join(" + ")}${resumo.cortado ? ` = ${resumo.somaPV}; teto ${resumo.tetoPct}% do PV máximo` : ""})</span>` : ""}</p>` : ""}
    ${resumo.cura ? `<p>❤️ Descanso: <b>+${resumo.cura} PV</b></p>` : ""}
    ${linhas ? `<ul class="rotr-corpos">${linhas}</ul>` : ""}
    ${resumo.acoes?.length ? `<p>⚡ Ações na ficha: ${resumo.acoes.join(", ")}</p>` : ""}
    ${resumo.log?.length ? `<p class="rotr-dica">${resumo.log.join(" • ")}</p>` : ""}
    ${resumo.pago ? `<p class="rotr-dica">💰 ${resumo.pago}</p>` : ""}
    ${teste ? `<div data-visibility="gm" class="rotr-gm"><b>[Mestre]</b> d20 [${teste.dado}] = ${teste.total} vs CD ${pedido.cd}</div>` : ""}
  </div>`;
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), whisper: destinatarios, content });
}

// ---- Hooks e socket ---------------------------------------------------------

export function registrarSocketEstadia() {
  game.socket.on(SOCKET, (p) => {
    if (!souGMPrincipal()) return;
    if (p?.tipo === "estadia-pedido") criarCardPedido(p.pedido);
    if (p?.tipo === "estadia-resultado") processarTeste(p);
  });
}

/** Liga os botões dos cards (pedido → GM; teste → jogador). */
export function aoRenderizarEstadia(message, html, abrirAprovacao) {
  const raiz = html instanceof HTMLElement ? html : html?.[0];
  if (!raiz) return;
  const pedido = message.getFlag(MODULO, "estadiaPedido");
  const teste = message.getFlag(MODULO, "estadiaTeste");
  for (const b of raiz.querySelectorAll("[data-rotr-estadia]")) {
    const tipo = b.dataset.rotrEstadia;
    if ((tipo === "analisar" && pedido?.status !== "aberto") || (tipo === "rolar" && teste?.status !== "aberto")) {
      b.disabled = true;
      continue;
    }
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (tipo === "analisar") {
        if (!game.user.isGM) return;
        abrirAprovacao(message);
      } else if (tipo === "rolar") rolarTeste(message);
    });
  }
}

export { atributoDaPericia };
