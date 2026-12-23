// =============================================================================
// Lojas — "para levar": o prato/bebida vira um consumível no inventário com os
// USOS do PF2e (garrafa de 4 taças = 4 usos). Usar pelo PF2e ou pelo botão
// "Comer/Beber" da descrição aplica o efeito; o item nunca é apagado (fica com 0).
// Guarda a hora em que foi preparado; passou da validade, estragou (sem efeito).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { VALIDADE_PADRAO } from "./efeitos.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const H = 3600;

/** A entrada pode ir para levar? (consumo sem ação; com efeito de comida/bebida, ou marcada) */
export function podeLevar(e) {
  if (!e) return false;
  if ((e.tipo ?? "consumo") !== "consumo" || e.acao || e.alvo) return false;
  if (e.levarSempre || e.paraLevar === true) return true;
  if (e.paraLevar === false) return false;
  return !!e.efeito && ["refeicao", "bebida", undefined, ""].includes(e.efeito.grupo);
}

/** Horas de validade (0 = não estraga). */
export const validadeDe = (e) => e.validade != null ? Number(e.validade) : (VALIDADE_PADRAO[e.efeito?.grupo ?? ""] ?? 24);

/** Texto de quanto falta: "boa por mais 5 h", "boa por mais 3 dias", "estragou". */
export function textoValidade(feitoEm, validadeH, agora) {
  if (!validadeH) return "não estraga";
  const resta = feitoEm + validadeH * H - agora;
  if (resta <= 0) return "estragou";
  const h = resta / H;
  return h >= 48 ? `boa por mais ${Math.floor(h / 24)} dias` : `boa por mais ${Math.max(1, Math.ceil(h))} h`;
}
export const estragou = (feitoEm, validadeH, agora) => !!validadeH && agora > feitoEm + validadeH * H;

const ehBebida = (e) => e?.efeito?.grupo === "bebida" || /cerveja|vinho|ale\b|sidra|ch[aá]\b|dose|garrafa|barril|caneca|[aá]gua/i.test(e?.nome ?? "");

/** Data do relógio do mundo, legível. */
function quando(t) {
  // Simple Calendar, se estiver ativo
  try { const sc = globalThis.SimpleCalendar?.api?.formatTimestamp?.(t); if (sc?.date) return `${sc.date}${sc.time ? `, ${sc.time}` : ""}`; } catch { /* sem Simple Calendar */ }
  const dia = Math.floor(t / 86400) + 1, s = ((t % 86400) + 86400) % 86400;
  return `dia ${dia}, ${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
}

/** Descrição do item (HTML comum: o botão é um <a> com data-levar, sem enricher). */
function descricao({ desc, ef, beber, doses, validade, feitoEm, loja }) {
  return [
    desc ? `<p>${esc(desc)}</p>` : "",
    ef ? `<p><strong>${esc(ef.nome)}</strong>${ef.texto ? ` — ${esc(ef.texto)}` : ""} <em>(${ef.horas ?? 8} h)</em></p>` : "",
    doses > 1 ? `<p>Rende <strong>${doses}</strong> ${beber ? "doses" : "porções"} (os usos do item).</p>` : "",
    `<p><a class="rotr-levar" data-levar="${beber ? "beber" : "comer"}"><i class="fa-solid ${beber ? "fa-mug-hot" : "fa-utensils"}"></i> ${beber ? "Beber" : "Comer"}</a></p>`,
    `<p><small>Preparado: ${esc(quando(feitoEm))}${validade ? ` · validade ${validade >= 48 ? `${Math.round(validade / 24)} dias` : `${validade} h`}` : " · não estraga"}${loja ? ` · ${esc(loja)}` : ""}</small></p>`
  ].join("");
}

/** Cria o item "para levar" na ficha de quem recebe. Devolve o texto para o chat. */
export async function criarParaLevar(para, cat, e, qtd = 1) {
  if (!para) return `${esc(e.nome)}: ninguém para receber`;
  const validade = validadeDe(e), beber = ehBebida(e), feitoEm = game.time.worldTime;
  const doses = Math.max(1, Number(e.doses) || 1);
  const ef = e.efeito;
  await para.createEmbeddedDocuments("Item", [{
    name: e.nome, type: "consumable",
    img: ef?.img || e.img || cat?.img || (beber ? "icons/consumables/drinks/alcohol-beer-stein-wooden-metal-brown.webp" : "icons/consumables/food/bowl-stew-brown.webp"),
    system: {
      quantity: qtd, category: "other",
      description: { value: descricao({ desc: e.desc, ef, beber, doses, validade, feitoEm, loja: cat?.nome }) },
      price: { value: foundry.utils.deepClone(e.preco ?? {}) },
      uses: { value: doses, max: doses, autoDestroy: false }
    },
    flags: { [MODULO]: { levar: { efeito: ef ?? null, feitoEm, validade, loja: cat?.id ?? null, nome: e.nome, beber, v: 2 } } }
  }]);
  return `${qtd > 1 ? `${qtd}× ` : ""}${esc(e.nome)} <em>para levar${doses > 1 ? `, ${doses} ${beber ? "doses" : "porções"} cada` : ""}</em> para ${esc(para.name)}${validade ? ` (${textoValidade(feitoEm, validade, feitoEm)})` : ""}`;
}

// ---- Bolsas que conservam (regra da casa) ------------------------------------------
/** "Hora de preparo" efetiva: o tempo poupado dentro de bolsas que conservam empurra o preparo para frente. */
export const feitoEfetivo = (lv) => Number(lv?.feitoEm ?? 0) + Number(lv?.poupado ?? 0);

/** Fator de tempo onde o item está guardado: 1 = normal; 0,5 = metade; 0 = parado. Recipientes dentro de recipientes: vale o menor. */
export function fatorDoLugar(item) {
  let f = 1, id = item?.system?.containerId, n = 0;
  while (id && item.actor && n++ < 10) {
    const c = item.actor.items.get(id);
    if (!c) break;
    const cf = c.getFlag?.(MODULO, "conserva")?.fator ?? fatorEspacosa(c);
    if (cf != null && Number.isFinite(Number(cf))) f = Math.min(f, Math.max(0, Number(cf)));
    id = c.system?.containerId;
  }
  return f;
}

/** Opcional (configuração): a Spacious Pouch / Bag of Holding também conserva. */
const POR_TIPO = { i: 0.5, ii: 0.25, iii: 0.1, iv: 0 };
function fatorEspacosa(c) {
  let modo = "nao";
  try { modo = game.settings.get(MODULO, "espacosaConserva"); } catch { /* antes do init */ }
  if (modo === "nao") return null;
  const m = String(c.system?.slug ?? "").match(/^(?:spacious-pouch|bag-of-holding)-type-(i{1,3}|iv)$/);
  if (!m) return null;
  return modo === "parado" ? 0 : POR_TIPO[m[1]];
}

/** Mestre: o tempo do mundo andou; itens para levar dentro de bolsas que conservam ganham tempo "poupado". */
let acumulado = 0, timer = null;
function aoPassarTempo(_t, delta) {
  if (!(game.users.activeGM?.isSelf) || !(delta > 0)) return;
  acumulado += delta;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const dt = acumulado; acumulado = 0;
    for (const ator of game.actors) {
      const mudar = [];
      for (const it of ator.items) {
        const chave = it.getFlag?.(MODULO, "levar") ? "levar" : "ingrediente", lv = it.getFlag?.(MODULO, chave); // ingrediente cru da cozinha também conserva
        if (!lv) continue;
        const f = fatorDoLugar(it);
        if (f >= 1) continue;
        mudar.push({ _id: it.id, [`flags.${MODULO}.${chave}.poupado`]: Number(lv.poupado ?? 0) + dt * (1 - f) });
      }
      if (mudar.length) await ator.updateEmbeddedDocuments("Item", mudar, { rotrLevar: true }).catch(e => console.warn(`${MODULO} | conservar`, e));
    }
  }, 1500);
}

// ---- Usar = comer/beber ----------------------------------------------------------
const qtdDe = (it) => Number(it.system?.quantity ?? 1);
const usosDe = (it) => Number(it.system?.uses?.value ?? 1);
const maxDe = (it) => Math.max(1, Number(it.system?.uses?.max ?? 1));

const SOCKET = `module.${MODULO}`;
const ehPersonagem = (a) => a?.type === "character";

/** Personagens que podem comer/beber um item que está no estoque do grupo (ou outra ficha que não é de personagem). */
function quemPode(item) {
  const membros = item.actor?.members?.filter?.(ehPersonagem) ?? [];
  const base = membros.length ? membros : game.actors.filter(a => ehPersonagem(a) && a.hasPlayerOwner);
  return game.user.isGM ? base : base.filter(a => a.isOwner);
}

/** Pergunta quem come/bebe (só quando o item não está na ficha de um personagem). */
async function escolherQuem(item, beber) {
  const lista = quemPode(item);
  if (!lista.length) { ui.notifications.warn("Nenhum personagem seu para usar isto."); return null; }
  if (lista.length === 1) return lista[0];
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: `${beber ? "Quem bebe" : "Quem come"}?` },
    content: `<p>${esc(item.name)} está em <b>${esc(item.actor?.name ?? "")}</b>.</p>`,
    buttons: lista.map((a, i) => ({ action: a.id, label: a.name, default: i === 0 })),
    rejectClose: false
  });
  return r ? game.actors.get(r) : null;
}

/** Aplica o efeito (se não estragou) em quem usou e avisa no chat. Não mexe na quantidade. */
async function efeitoAoUsar(item, alvo = null) {
  const lv = item.getFlag(MODULO, "levar");
  if (!lv || !item.actor) return;
  const ator = alvo ?? (ehPersonagem(item.actor) ? item.actor : await escolherQuem(item, lv.beber));
  if (!ator) return;
  const podre = estragou(feitoEfetivo(lv), lv.validade, game.time.worldTime);
  const { aplicarEfeito } = await import("./pedidos.js");
  const { loja } = await import("./dados.js");
  if (!podre && lv.efeito) await aplicarEfeito(ator, lv.efeito, lv.loja ? loja(lv.loja) : null);
  const max = maxDe(item), q = qtdDe(item), u = usosDe(item);
  const resto = max > 1 ? ` <small>(${q > 0 && u > 0 ? `${u}/${max} na ${lv.beber ? "garrafa" : "porção"} aberta${q > 1 ? `, +${q - 1} fechada(s)` : ""}` : "acabou"})</small>` : (q > 0 ? ` <small>(sobram ${q})</small>` : "");
  const deOnde = ator.id !== item.actor.id ? ` <small>(de ${esc(item.actor.name)})</small>` : "";
  ChatMessage.create({
    content: `<p><i class="fa-solid ${lv.beber ? "fa-mug-hot" : "fa-utensils"}"></i> <strong>${esc(ator.name)}</strong> ${lv.beber ? "bebe" : "come"} ${esc(lv.nome ?? item.name)}${deOnde}${podre ? " — <em>estava estragado, não fez efeito</em>" : lv.efeito ? ` — <em>${esc(lv.efeito.nome)}</em>` : ""}.${resto}</p>`,
    speaker: ChatMessage.getSpeaker({ actor: ator })
  });
}

/** Gasta um uso: usos −1; acabou a unidade e ainda há outras, quantidade −1 e usos cheios; a última fica com 0. */
function gastoDeUmUso(item) {
  const q = qtdDe(item), u = usosDe(item), max = maxDe(item);
  if (u > 1) return { "system.uses.value": u - 1 };
  if (q > 1) return { "system.quantity": q - 1, "system.uses.value": max };
  return { "system.quantity": 0, "system.uses.value": 0 };
}

/** Botão Comer/Beber. */
export async function comerItem(item) {
  const lv = item?.getFlag?.(MODULO, "levar");
  if (!item || !lv) return false;
  if (!item.actor) { ui.notifications.warn("O item precisa estar numa ficha (personagem ou estoque do grupo)."); return true; }
  if (qtdDe(item) <= 0 || usosDe(item) <= 0) { ui.notifications.warn(`${item.name}: acabou.`); return true; }
  const alvo = ehPersonagem(item.actor) ? item.actor : await escolherQuem(item, lv.beber);
  if (!alvo) return true;
  if (!alvo.isOwner) { ui.notifications.warn("Só quem controla o personagem pode usar."); return true; }
  if (estragou(feitoEfetivo(lv), lv.validade, game.time.worldTime)) {
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Estragou" }, content: `<p><b>${esc(item.name)}</b> passou do ponto. ${lv.beber ? "Beber" : "Comer"} assim mesmo? (não dá o efeito)</p>` });
    if (!ok) return true;
  }
  if (item.isOwner) {
    await item.update(gastoDeUmUso(item), { rotrLevar: true });
    await efeitoAoUsar(item, alvo);
  } else {
    if (!game.users.activeGM) { ui.notifications.warn("O Mestre precisa estar conectado para tirar do estoque do grupo."); return true; }
    game.socket.emit(SOCKET, { tipo: "levar-usar", item: item.uuid, alvo: alvo.id, uid: game.user.id });
  }
  return true;
}

/** Mestre: um jogador usou um item do estoque do grupo (sem permissão para mexer nele). */
async function usarPeloMestre({ item: uuid, alvo: alvoId, uid }) {
  const item = fromUuidSync(uuid), alvo = game.actors.get(alvoId), u = game.users.get(uid);
  if (!item?.getFlag?.(MODULO, "levar") || !alvo || !u || !alvo.testUserPermission(u, "OWNER")) return;
  if (qtdDe(item) <= 0 || usosDe(item) <= 0) return;
  await item.update(gastoDeUmUso(item), { rotrLevar: true });
  await efeitoAoUsar(item, alvo);
}

/** Acha o item a partir do botão: janela do item, linha do inventário na ficha, ou mensagem do chat. */
export function itemDoBotao(a) {
  const app = a.closest(".application, .app");
  const v2 = app?.id ? foundry.applications.instances?.get?.(app.id) : null;
  const v1 = app?.dataset?.appid ? ui.windows?.[app.dataset.appid] : null;
  const doc = v2?.document ?? v1?.document ?? v1?.item ?? v1?.actor;
  if (doc?.documentName === "Item") return doc;
  const linha = a.closest("[data-item-id], [data-item-uuid], [data-uuid]");
  const uuid = linha?.dataset.itemUuid ?? (linha?.dataset.uuid?.includes(".Item.") ? linha.dataset.uuid : null);
  if (uuid) return fromUuidSync(uuid);
  if (doc?.documentName === "Actor" && linha?.dataset.itemId) return doc.items.get(linha.dataset.itemId) ?? null;
  const msg = game.messages.get(a.closest("[data-message-id]")?.dataset.messageId);
  const o = msg?.flags?.pf2e?.origin?.uuid ?? msg?.flags?.pf2e?.item?.uuid;
  return o ? fromUuidSync(o) : null;
}

/** Itens feitos antes (v0.45.x): botão novo, usos nativos e nunca se apagam. Só o Mestre, uma vez por item. */
async function migrarAntigos() {
  if (!(game.users.activeGM?.isSelf)) return;
  let n = 0;
  for (const ator of game.actors) {
    const mudar = [];
    for (const it of ator.items) {
      const lv = it.getFlag?.(MODULO, "levar");
      if (!lv || lv.v === 2) continue;
      const doses = Math.max(1, Number(lv.dosesMax) || 1);
      mudar.push({
        _id: it.id, name: lv.nome ?? it.name.replace(/\s*\(para levar\)$/, ""),
        "system.description.value": descricao({ desc: "", ef: lv.efeito, beber: lv.beber, doses, validade: lv.validade, feitoEm: lv.feitoEm, loja: null }),
        "system.uses": { value: Math.max(0, Number(lv.doses ?? doses)), max: doses, autoDestroy: false },
        [`flags.${MODULO}.levar.v`]: 2
      });
    }
    if (mudar.length) { await ator.updateEmbeddedDocuments("Item", mudar, { rotrLevar: true }); n += mudar.length; }
  }
  if (n) console.log(`${MODULO} | ${n} item(ns) para levar atualizados`);
}

export function registrarLevarInit() {
  game.settings.register(MODULO, "espacosaConserva", {
    name: "Bolsa espaçosa conserva comida (regra da casa)",
    hint: "A Spacious Pouch (Bag of Holding) também conserva os itens para levar guardados nela. Pelo tipo: I metade do tempo, II ¼, III 1/10, IV o tempo para. Pelas regras do PF2e, não conserva.",
    scope: "world", config: true, type: String, default: "nao",
    choices: { nao: "Não (regra do PF2e)", tipo: "Sim, pelo tipo (I ½ · II ¼ · III 1/10 · IV parado)", parado: "Sim, todas param o tempo" }
  });
}

export function registrarLevarReady() {
  Hooks.on("updateWorldTime", aoPassarTempo);
  game.socket.on(SOCKET, (p) => { if (p?.tipo === "levar-usar" && game.users.activeGM?.isSelf) usarPeloMestre(p).catch(e => console.warn(`${MODULO} | para levar`, e)); });
  // Botão na descrição
  document.body.addEventListener("click", async (ev) => {
    const a = ev.target.closest?.("a[data-levar], .rotr-levar");
    if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    const item = itemDoBotao(a);
    if (!item?.getFlag?.(MODULO, "levar")) return ui.notifications.warn("Não achei o item. Abra a ficha do item (clique no nome dele no inventário) e use o botão de lá.");
    await comerItem(item);
  }, true);

  // "Usar" do PF2e (ou qualquer coisa que gaste o item): vira comer/beber
  Hooks.on("preUpdateItem", (item, mudancas, opcoes, userId) => {
    if (opcoes.rotrLevar || userId !== game.user.id || !item.getFlag?.(MODULO, "levar")) return;
    const novaQ = foundry.utils.getProperty(mudancas, "system.quantity");
    const novosU = foundry.utils.getProperty(mudancas, "system.uses.value");
    const gastou = (novaQ != null && novaQ < qtdDe(item)) || (novosU != null && novosU < usosDe(item) && (novaQ == null || novaQ <= qtdDe(item)));
    if (gastou) opcoes.rotrUsou = true;
  });
  Hooks.on("updateItem", async (item, mudancas, opcoes, userId) => {
    if (!opcoes.rotrUsou || userId !== game.user.id) return;
    // O PF2e deixa a última unidade com 0 usos e quantidade 1: acerta para quantidade 0 (ou abre a próxima)
    if (usosDe(item) <= 0 && qtdDe(item) > 0) {
      const q = qtdDe(item) - 1;
      await item.update({ "system.quantity": q, "system.uses.value": q > 0 ? maxDe(item) : 0 }, { rotrLevar: true });
    }
    efeitoAoUsar(item).catch(e => console.warn(`${MODULO} | para levar`, e));
  });
  // O sistema quer apagar ao gastar o último uso: zera a quantidade em vez de apagar
  Hooks.on("preDeleteItem", (item, opcoes, userId) => {
    if (opcoes.rotrApagar || userId !== game.user.id || !item.getFlag?.(MODULO, "levar")) return;
    if (qtdDe(item) <= 1 && usosDe(item) <= 1 && item.system?.uses?.autoDestroy !== false) {
      item.update({ "system.quantity": 0, "system.uses.value": 0, "system.uses.autoDestroy": false }, { rotrLevar: true })
        .then(() => efeitoAoUsar(item)).catch(() => {});
      return false;
    }
  });
  migrarAntigos().catch(e => console.warn(`${MODULO} | migrar para levar`, e));
}
