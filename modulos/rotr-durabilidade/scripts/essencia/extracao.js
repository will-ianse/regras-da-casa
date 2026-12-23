// =============================================================================
// Pedras de Essência — fluxo de extração
//
//  1. Pedido: GM clica "Solicitar extração" no HUD (tokens mortos selecionados)
//     ou o jogador mira os corpos e usa a ação "Extrair Essência".
//  2. Card no chat, um por perícia principal, com botões de teste secreto.
//  3. Jogador clica → rola a perícia → resultado vai ao GM (socket).
//  4. GM cria as pedras na Ficha do Grupo e marca os corpos como extraídos.
//  Incorpóreos/esqueletos (modo "golpe"): o GM confirma a qualidade a partir
//  do último ataque que acertou a criatura.
// =============================================================================

import { MODULO, PERICIAS, QUALIDADES } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerEssencia } from "./dados.js";
import { grauDeSucesso, QUALIDADE_POR_GRAU, dadosDoItemPedra, imagemDaPedra, imagemEstilhacada } from "./pedras.js";

const SOCKET = `module.${MODULO}`;
const emProcesso = new Set();

export const souGMPrincipal = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);
const grupoDoMundo = () => game.actors.party ?? game.actors.find(a => a.type === "party") ?? null;
const pedraOculta = () => game.settings.get(MODULO, "pedraOculta");
const idsGM = () => game.users.filter(u => u.isGM).map(u => u.id);

// ---- Estado do corpo --------------------------------------------------------

export function estaMorto(tokenDoc) {
  const a = tokenDoc?.actor;
  if (!a) return false;
  const hp = a.system?.attributes?.hp?.value;
  return (typeof hp === "number" && hp <= 0) || !!a.statuses?.has?.("dead");
}

export const jaExtraido = (tokenDoc) => !!tokenDoc?.getFlag(MODULO, "extraido");

export async function liberarCorpo(tokenDoc) {
  await tokenDoc.unsetFlag(MODULO, "extraido");
  ui.notifications.info(`${tokenDoc.name}: liberado para nova extração.`);
}

/** Congela os dados da criatura no momento do pedido. */
export function fotografarCorpo(tokenDoc) {
  const info = lerEssencia(tokenDoc);
  const e = info.efetivo, p = info.pedra;
  return {
    tokenUuid: tokenDoc.uuid,
    baseId: info.base?.id ?? info.actor?.id,
    nome: info.actor?.name ?? tokenDoc.name,
    nivel: p.nivel, cor: p.cor, intensidade: p.intensidade, corKey: p.corKey,
    cd: p.cd, cdSecundaria: p.cdSecundaria,
    valor: p.valor, valorTabela: p.valorTabela, bonusProps: p.bonusProps,
    matriz: e.matriz, pecado: !!e.pecado, pecadoTipo: e.pecadoTipo,
    propriedades: e.propriedades ?? [],
    ajuste: info.resumo.ajuste,
    modo: e.modo ?? "pericia",
    pericia: e.pericia,
    periciaSecundaria: e.periciaSecundaria && e.periciaSecundaria !== "nenhuma" ? e.periciaSecundaria : null
  };
}

// ---- 1. Pedido ---------------------------------------------------------------

/**
 * Cria os pedidos de extração para uma lista de tokens (roda no cliente do GM).
 * @param {TokenDocument[]} tokens
 * @param {object} opts { solicitante }
 */
export async function solicitarExtracao(tokens, opts = {}) {
  const unicos = [...new Map(tokens.filter(Boolean).map(t => [t.uuid, t])).values()];
  const avisos = [];
  const porPericia = new Map();
  const golpes = [];

  for (const t of unicos) {
    if (t.actor?.type !== "npc") continue;
    if (!estaMorto(t)) { avisos.push(`${t.name}: ainda está vivo`); continue; }
    if (jaExtraido(t)) { avisos.push(`${t.name}: a pedra já foi extraída deste corpo`); continue; }
    const corpo = fotografarCorpo(t);
    if (corpo.modo === "nenhum") { avisos.push(`${t.name}: não há cristal de essência neste corpo`); continue; }
    if (corpo.modo === "golpe") { golpes.push(t); continue; }
    const chave = `${corpo.pericia}|${corpo.periciaSecundaria ?? ""}`;
    if (!porPericia.has(chave)) porPericia.set(chave, []);
    porPericia.get(chave).push(corpo);
  }

  const nadaValido = !porPericia.size && !golpes.length;
  if (nadaValido && !avisos.length) avisos.push("nenhum corpo de criatura entre os alvos");

  if (avisos.length) {
    ui.notifications.warn(`Extração — ${avisos.join("; ")}`);
    // Pedido de jogador: ele também precisa saber por que nada aconteceu
    if (opts.usuarioId && !game.users.get(opts.usuarioId)?.isGM) {
      await ChatMessage.create({
        speaker: { alias: "Extração de Essência" },
        content: `<div class="rotr-card"><p><b>${nadaValido ? "Não há essência para extrair" : "Alguns corpos foram ignorados"}:</b></p>`
          + `<ul class="rotr-corpos">${avisos.map(a => `<li>${a}</li>`).join("")}</ul></div>`,
        whisper: [...new Set([opts.usuarioId, ...idsGM()])]
      });
    }
  }
  if (nadaValido) return;

  for (const corpos of porPericia.values()) await postarPedido(corpos, opts);
  for (const t of golpes) await resolverGolpeFinal(t);
}

function linhasDosCorpos(corpos) {
  const grupos = new Map();
  for (const c of corpos) {
    const k = `${c.nome}|${c.cor}|${c.intensidade}`;
    grupos.set(k, { ...c, n: (grupos.get(k)?.n ?? 0) + 1 });
  }
  return [...grupos.values()];
}

async function postarPedido(corpos, opts) {
  const pericia = corpos[0].pericia;
  const sec = corpos[0].periciaSecundaria;
  const destino = grupoDoMundo();
  const pedido = {
    id: foundry.utils.randomID(),
    pericia, periciaSecundaria: sec,
    corpos, status: "aberto",
    destinoId: destino?.id ?? null
  };

  const linhas = linhasDosCorpos(corpos);
  const lista = linhas.map(l => `<li>${l.n > 1 ? `${l.n}× ` : ""}${l.nome} — matiz <b>${l.cor}</b> (${l.intensidade})</li>`).join("");
  const cdsGM = linhas.map(l => `${l.nome}: CD ${l.cd}${sec ? ` / ${l.cdSecundaria}` : ""}`).join("<br>");
  const total = corpos.length;

  const content = `
  <div class="rotr-card">
    <header>
      <img src="${imagemDaPedra(corpos[0].nivel, corpos[0].corKey)}" alt="">
      <div>
        <h4>Extração de Essência${total > 1 ? ` (${total} corpos)` : ""}</h4>
        <span>📦 ${destino?.name ?? "Inventário de quem extrair"}${opts.solicitante ? ` • pedido por ${opts.solicitante}` : ""}</span>
      </div>
    </header>
    <ul class="rotr-corpos">${lista}</ul>
    <div class="rotr-pedido-acoes">
      <p>Selecione o seu token e role (teste secreto):</p>
      <div class="rotr-botoes">
        <button type="button" data-rotr-rolar="principal"><i class="fa-solid fa-dice-d20"></i> ${PERICIAS[pericia] ?? pericia}</button>
        ${sec ? `<button type="button" data-rotr-rolar="secundaria" class="secundaria"><i class="fa-solid fa-dice-d20"></i> ${PERICIAS[sec] ?? sec} <small>(mais difícil)</small></button>` : ""}
      </div>
    </div>
    <div data-visibility="gm" class="rotr-gm"><b>[Mestre]</b> ${cdsGM}</div>
  </div>`;

  await ChatMessage.create({
    speaker: { alias: "Extração de Essência" },
    content,
    flags: { [MODULO]: { pedido } }
  });
}

// ---- 2/3. Botões do card e rolagem -----------------------------------------

export function aoRenderizarMensagem(message, html) {
  const pedido = message.getFlag(MODULO, "pedido");
  if (!pedido) return;
  const raiz = html instanceof HTMLElement ? html : html?.[0];
  if (!raiz) return;
  for (const botao of raiz.querySelectorAll("[data-rotr-rolar]")) {
    if (pedido.status !== "aberto") { botao.disabled = true; continue; }
    botao.addEventListener("click", (ev) => {
      ev.preventDefault();
      rolarExtracao(message, botao.dataset.rotrRolar);
    });
  }
}

function escolherExtrator() {
  const doToken = canvas.tokens?.controlled
    .map(t => t.actor)
    .find(a => a?.isOwner && a.type === "character");
  return doToken ?? game.user.character ?? null;
}

async function rolarExtracao(message, tipo) {
  const pedido = message.getFlag(MODULO, "pedido");
  if (!pedido || pedido.status !== "aberto") return ui.notifications.warn("Esta extração já foi feita.");

  const actor = escolherExtrator();
  if (!actor) return ui.notifications.warn("Selecione o token do seu personagem antes de rolar.");

  const pericia = tipo === "secundaria" ? pedido.periciaSecundaria : pedido.pericia;
  const stat = actor.skills?.[pericia] ?? actor.getStatistic?.(pericia);
  if (!stat) return ui.notifications.warn(`${actor.name} não tem a perícia ${PERICIAS[pericia] ?? pericia}.`);

  const cd = pedido.corpos[0][tipo === "secundaria" ? "cdSecundaria" : "cd"];
  // Sem CD na rolagem: o PF2e não mostra "sucesso por X" ao jogador.
  // O grau é calculado pelo Mestre em processarResultado.
  const roll = await stat.roll({
    rollMode: "blindroll",
    extraRollOptions: ["rotr:extracao"]
  });
  if (!roll) return;

  const dado = roll.dice?.[0]?.total ?? roll.terms?.[0]?.total ?? 10;
  const payload = {
    tipo: "resultado",
    messageId: message.id,
    actorUuid: actor.uuid,
    qual: tipo,
    total: roll.total,
    dado
  };
  if (souGMPrincipal()) await processarResultado(payload);
  else game.socket.emit(SOCKET, payload);
}

// ---- 4. Resultado (só no GM principal) -------------------------------------

export function registrarSocket() {
  game.socket.on(SOCKET, (payload) => {
    if (payload?.tipo === "resultado" && souGMPrincipal()) processarResultado(payload);
  });
}

export async function processarResultado(payload) {
  if (emProcesso.has(payload.messageId)) return;
  const msg = game.messages.get(payload.messageId);
  const pedido = msg?.getFlag(MODULO, "pedido");
  if (!pedido || pedido.status !== "aberto") return;
  emProcesso.add(payload.messageId);

  try {
    await msg.setFlag(MODULO, "pedido.status", "processando");
    const actor = await fromUuid(payload.actorUuid);
    const secundaria = payload.qual === "secundaria";
    const pericia = secundaria ? pedido.periciaSecundaria : pedido.pericia;
    const mod = payload.total - payload.dado;

    const contagem = new Map();   // chave → { corpo, qualidade, n }
    const detalhes = [];
    let estilhacadas = 0;

    for (let i = 0; i < pedido.corpos.length; i++) {
      const c = pedido.corpos[i];
      let dado = payload.dado, total = payload.total;
      if (i > 0) {
        const r = await new Roll("1d20 + @mod", { mod }).evaluate();
        dado = r.dice[0].total;
        total = r.total;
      }
      const cd = secundaria ? c.cdSecundaria : c.cd;
      const qk = QUALIDADE_POR_GRAU[grauDeSucesso(total, dado, cd)];
      detalhes.push(`#${i + 1} ${c.nome}: d20 [${dado}] ${mod >= 0 ? "+" : ""}${mod} = <b>${total}</b> vs CD ${cd} ➔ <span class="q-${qk}">${QUALIDADES[qk].label}</span>`);

      if (qk === "estilhacada") estilhacadas++;
      else {
        const k = `${c.baseId}|${c.nome}|${c.nivel}|${c.valor}|${qk}`;
        const atual = contagem.get(k) ?? { corpo: c, qualidade: qk, n: 0 };
        atual.n++;
        contagem.set(k, atual);
      }

      const tokenDoc = await fromUuid(c.tokenUuid);
      await tokenDoc?.setFlag(MODULO, "extraido", { qualidade: qk, por: actor?.name ?? "?", em: Date.now() });
      if (tokenDoc) Hooks.callAll("rotrEssenciaExtraida", tokenDoc, qk);   // bestiário: "Extraída" + pedra
    }

    const destino = game.actors.get(pedido.destinoId) ?? grupoDoMundo() ?? actor;
    const itens = [...contagem.values()].map(({ corpo, qualidade, n }) =>
      dadosDoItemPedra(corpo, qualidade, n, {
        oculta: pedraOculta(),
        extrator: actor?.name,
        pericia: PERICIAS[pericia],
        cd: secundaria ? corpo.cdSecundaria : corpo.cd
      })
    );
    if (itens.length && destino) await destino.createEmbeddedDocuments("Item", itens);

    await postarResultado({
      actor, destino, pericia,
      linhas: [...contagem.values()].map(({ corpo, qualidade, n }) => ({ corpo, qualidade, n })),
      estilhacadas, detalhes, corpoRef: pedido.corpos[0]
    });

    const concluido = `<p class="rotr-concluido">✔ Extração realizada por <b>${actor?.name ?? "?"}</b> (${PERICIAS[pericia]}).</p>`;
    const ini = msg.content.indexOf(`<div class="rotr-pedido-acoes">`);
    const fim = msg.content.indexOf(`<div data-visibility="gm"`);
    const novoConteudo = ini >= 0 && fim > ini
      ? msg.content.slice(0, ini) + concluido + msg.content.slice(fim)
      : msg.content + concluido;
    await msg.update({
      content: novoConteudo,
      [`flags.${MODULO}.pedido.status`]: "concluido"
    });
  } catch (err) {
    console.error(`${MODULO} | erro na extração`, err);
    ui.notifications.error("Erro ao processar a extração (veja o console F12).");
    await msg.setFlag(MODULO, "pedido.status", "aberto");
  } finally {
    emProcesso.delete(payload.messageId);
  }
}

async function postarResultado({ actor, destino, pericia, linhas, estilhacadas, detalhes, corpoRef }) {
  const total = linhas.reduce((s, l) => s + l.n, 0);
  const ref = linhas[0]?.corpo ?? corpoRef ?? {};
  const img = total ? imagemDaPedra(ref.nivel, ref.corKey) : imagemEstilhacada(ref.nivel, ref.corKey);
  const imgQuebrada = imagemEstilhacada(ref.nivel, ref.corKey);
  const lista = linhas.map(l =>
    `<li>💎 ${l.n}× Pedra ${l.corpo.cor} ${l.corpo.intensidade} <span class="q-${l.qualidade}">[${QUALIDADES[l.qualidade].label}]</span> — ${l.corpo.nome}</li>`
  ).join("");

  const content = `
  <div class="rotr-card">
    <header>
      <img src="${img}" alt="">
      <div>
        <h4>Extração Concluída</h4>
        <span>Extrator: <b>${actor?.name ?? "?"}</b>${pericia ? ` (${PERICIAS[pericia]})` : ""} • 📦 ${destino?.name ?? "—"}</span>
      </div>
    </header>
    ${total ? `<ul class="rotr-corpos">${lista}</ul>` : `<p>Nenhuma pedra sobreviveu à extração.</p>`}
    ${estilhacadas ? `<p class="q-estilhacada rotr-quebrada"><img src="${imgQuebrada}" alt=""> Cristais estilhaçados: ${estilhacadas}</p>` : ""}
    ${detalhes?.length ? `<div data-visibility="gm" class="rotr-gm"><b>[Mestre]</b><br>${detalhes.join("<br>")}</div>` : ""}
  </div>`;

  await ChatMessage.create({
    speaker: actor ? ChatMessage.getSpeaker({ actor }) : { alias: "Extração de Essência" },
    content
  });
}

// ---- Golpe final (incorpóreos, esqueletos) ---------------------------------

/** Procura no chat o último ataque que acertou (ou salvamento que falhou) desta criatura. */
export function ultimoGolpe(tokenDoc) {
  const msgs = game.messages.contents.slice(-150).reverse();
  for (const m of msgs) {
    const ctx = m.flags?.pf2e?.context;
    if (!ctx?.outcome) continue;
    const quem = m.speaker?.alias ?? m.author?.name ?? "?";

    if (["attack-roll", "spell-attack-roll"].includes(ctx.type)) {
      if (!JSON.stringify(ctx.target ?? {}).includes(tokenDoc.id)) continue;
      if (ctx.outcome === "criticalSuccess") return { qualidade: "pristina", texto: `${quem}: acerto crítico` };
      if (ctx.outcome === "success") return { qualidade: "padrao", texto: `${quem}: acerto` };
      continue; // erros não mataram
    }
    if (ctx.type === "saving-throw" && m.speaker?.token === tokenDoc.id) {
      const mapa = { criticalFailure: "pristina", failure: "padrao", success: "trincada", criticalSuccess: "trincada" };
      const nomes = { criticalFailure: "falha crítica", failure: "falha", success: "sucesso", criticalSuccess: "sucesso crítico" };
      return { qualidade: mapa[ctx.outcome], texto: `salvamento da criatura: ${nomes[ctx.outcome]}` };
    }
  }
  return null;
}

export async function resolverGolpeFinal(tokenDoc) {
  const corpo = fotografarCorpo(tokenDoc);
  const golpe = ultimoGolpe(tokenDoc);
  const sugerida = golpe?.qualidade ?? "padrao";
  const opcoes = ["pristina", "padrao", "trincada", "estilhacada"]
    .map(q => `<option value="${q}" ${q === sugerida ? "selected" : ""}>${QUALIDADES[q].label}</option>`).join("");

  const { DialogV2 } = foundry.applications.api;
  const escolha = await DialogV2.wait({
    window: { title: `Golpe final: ${corpo.nome}`, icon: "fa-solid fa-gem" },
    content: `
      <div class="rotr-golpe">
        <p><b>${corpo.nome}</b> não tem corpo para extrair: a pedra se forma no golpe final.</p>
        <p>${golpe ? `Último golpe encontrado no chat: <b>${golpe.texto}</b>.` : "Nenhum ataque contra esta criatura foi encontrado no chat."}</p>
        <label>Qualidade da pedra: <select name="qualidade">${opcoes}</select></label>
        <p class="rotr-dica">Pedra ${corpo.cor} ${corpo.intensidade} • Nível ${corpo.nivel}</p>
      </div>`,
    buttons: [
      { action: "ok", label: "Criar pedra", icon: "fa-solid fa-gem", default: true,
        callback: (event, button) => button.form.elements.qualidade.value },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!escolha || escolha === "cancelar") return;

  await tokenDoc.setFlag(MODULO, "extraido", { qualidade: escolha, por: "golpe final", em: Date.now() });
  const destino = grupoDoMundo();
  if (escolha !== "estilhacada" && destino) {
    await destino.createEmbeddedDocuments("Item", [
      dadosDoItemPedra(corpo, escolha, 1, { oculta: pedraOculta(), extrator: golpe?.texto ?? "golpe final" })
    ]);
  }
  await postarResultado({
    actor: null, destino, pericia: null,
    linhas: escolha === "estilhacada" ? [] : [{ corpo, qualidade: escolha, n: 1 }],
    estilhacadas: escolha === "estilhacada" ? 1 : 0,
    detalhes: [golpe ? `Golpe final: ${golpe.texto}` : "Qualidade escolhida pelo Mestre"],
    corpoRef: corpo
  });
}

// ---- Ação dos jogadores ----------------------------------------------------

const ACAO_EXTRAIR = {
  name: "Extrair Essência",
  type: "action",
  img: "https://i.imgur.com/AbOwsUI.png",
  system: {
    slug: "extrair-essencia",
    actionType: { value: "passive" },
    actions: { value: null },
    category: "interaction",
    traits: { value: ["exploration", "manipulate"], rarity: "common" },
    description: {
      value: "<p>Você abre cuidadosamente o corpo de uma criatura derrotada para remover o cristal de vitalidade formado em seu coração no instante da morte.</p>"
        + "<p><strong>Como usar:</strong> mire (alvo, tecla T) o corpo ou os corpos e <strong>ative esta atividade de exploração</strong>. "
        + "Um pedido de extração aparece no chat com o teste adequado ao tipo de criatura, e a atividade se desliga sozinha para poder ser usada de novo.</p>"
        + "<p><em>Humanoides costumam exigir Medicina; animais e bestas, Sobrevivência; constructos, Artesanato; plantas, Natureza.</em></p>"
    }
  },
  flags: { [MODULO]: { acao: "extrair" } }
};

const ehAcaoExtrair = (item) => item?.getFlag?.(MODULO, "acao") === "extrair" || item?.slug === "extrair-essencia";

export async function garantirAcaoNosPersonagens() {
  if (!souGMPrincipal() || !game.settings.get(MODULO, "acaoJogadores")) return;
  for (const a of game.actors.filter(x => x.type === "character" && x.hasPlayerOwner)) {
    const existente = a.items.find(ehAcaoExtrair);
    if (!existente) {
      await a.createEmbeddedDocuments("Item", [foundry.utils.deepClone(ACAO_EXTRAIR)]);
    } else if (existente.system?.description?.value !== ACAO_EXTRAIR.system.description.value) {
      await existente.update({ "system.description.value": ACAO_EXTRAIR.system.description.value });
    }
  }
}

/** Pedido feito por um jogador: usa os alvos (tecla T) dele. */
async function pedidoDoJogador(usuario, actor) {
  const alvos = Array.from(usuario?.targets ?? []).map(t => t.document);
  if (!alvos.length) {
    await ChatMessage.create({
      content: `<p><b>Extração de Essência:</b> ${actor?.name ?? usuario?.name ?? "Jogador"}, mire (tecla T) o corpo e ative a atividade de novo.</p>`,
      whisper: [...new Set([usuario?.id, ...idsGM()].filter(Boolean))]
    });
    return;
  }
  await solicitarExtracao(alvos, { solicitante: actor?.name ?? usuario?.name, usuarioId: usuario?.id });
}

/**
 * Hook updateActor: o jogador LIGOU a atividade de exploração "Extrair Essência".
 * Dispara o pedido e desliga a atividade, para poder ser usada de novo.
 */
export async function aoAtualizarAtor(actor, mudancas, opcoes, userId) {
  if (!souGMPrincipal() || actor?.type !== "character") return;
  const exploracao = mudancas?.system?.exploration;
  if (!Array.isArray(exploracao)) return;
  const acao = actor.items.find(ehAcaoExtrair);
  if (!acao || !exploracao.includes(acao.id)) return;

  await actor.update({ "system.exploration": exploracao.filter(id => id !== acao.id) });
  await pedidoDoJogador(game.users.get(userId), actor);
}

/** Hook createChatMessage: reserva, caso a ação seja enviada ao chat como card. */
export async function aoCriarMensagem(message) {
  if (!souGMPrincipal()) return;
  const uuid = message.flags?.pf2e?.origin?.uuid;
  if (!uuid) return;
  const item = fromUuidSync(uuid);
  if (!ehAcaoExtrair(item)) return;
  await pedidoDoJogador(message.author ?? game.users.get(message.user), item.actor);
}
