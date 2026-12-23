// =============================================================================
// Lojas — a loja compra dos jogadores.
// O jogador arrasta itens da ficha e faz uma oferta; o Mestre vê o preço de
// mercado, a porcentagem e pode dar um valor à mão (barganha). Ao aceitar, o
// item sai da ficha, vai para o estoque do mercador (não para a loja) e o
// jogador recebe as moedas. Se o caixa não der, o resto vira uma Carta de
// crédito no inventário do grupo.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { SOCKET, loja, salvarLoja, paraPC, formatarPC, emMoedas, fundoDoGrupo, esc } from "./dados.js";
import { caixaAtual, moverCaixa } from "./caixa.js";
import { negociacaoDeHoje } from "./negociacao.js";

const { DialogV2 } = foundry.applications.api;
const ehMestreAtivo = () => game.users.activeGM?.isSelf ?? game.user.isGM;
const IMG_CARTA = "icons/sundries/documents/document-sealed-signatures-red.webp";
const NAO_VENDE = ["effect", "condition", "feat", "action", "spell", "lore", "class", "ancestry", "heritage", "background", "deity", "melee", "spellcastingEntry"];

export function registrarCompras(aoMudar) {
  game.settings.register(MODULO, "ofertas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
}
const lerOfertas = () => foundry.utils.deepClone(game.settings.get(MODULO, "ofertas") ?? {});
const gravarOfertas = (o) => game.settings.set(MODULO, "ofertas", o);

export const podeVender = (item) => !!item && !NAO_VENDE.includes(item.type) && item.system?.price != null && !item.getFlag?.(MODULO, "carta");
export const pctPadrao = (cat, tipo) => tipo === "treasure" ? 100 : Number(cat?.pctCompra ?? 50);

/** Preço de mercado (pc) de qtd unidades. */
export function precoMercado(item, qtd = 1) {
  const p = item?.system?.price;
  const per = Number(p?.per) || 1;
  return Math.round(paraPC(p?.value) * qtd / per);
}

/** Valor que a loja paga por uma linha da oferta. */
export function valorLinha(cat, it) {
  if (it.manual != null && it.manual !== "") return Math.max(0, Math.round(Number(it.manual)));
  const pct = it.pct ?? pctPadrao(cat, it.tipo);
  return Math.round(it.mercado * pct / 100);
}
export const totalOferta = (cat, of) => of.itens.reduce((s, it) => s + valorLinha(cat, it), 0);

export function ofertasDaLoja(lojaId, uid = null) {
  return Object.values(game.settings.get(MODULO, "ofertas") ?? {})
    .filter(o => o.loja === lojaId && (!uid || o.uid === uid))
    .sort((a, b) => (a.criadaEm ?? 0) - (b.criadaEm ?? 0));
}

// ---- Jogador: enviar / cancelar ----------------------------------------------
export async function enviarOferta({ lojaId, atorId, linhas, obs = "", querMoedas = null }) {
  const ator = game.actors.get(atorId);
  if (!ator) return ui.notifications.warn("Escolha o personagem que vende.");
  const itens = [];
  for (const l of linhas) {
    const it = ator.items.get(l.itemId);
    if (!it) continue;
    const qtd = Math.max(1, Math.min(Number(l.qtd) || 1, Number(it.system?.quantity ?? 1)));
    itens.push({ itemId: it.id, nome: it.name, img: it.img, tipo: it.type, qtd, mercado: precoMercado(it, qtd) });
  }
  if (!itens.length) return ui.notifications.warn("Nada para vender.");
  const oferta = { id: foundry.utils.randomID(), loja: lojaId, uid: game.user.id, ator: atorId, itens, obs, criadaEm: Date.now(),
    querMoedas: querMoedas == null || querMoedas === "" ? null : Math.max(0, Math.round(Number(querMoedas))) };
  if (game.user.isGM) return receberOferta(oferta);
  game.socket.emit(SOCKET, { tipo: "loja-oferta", oferta });
  ui.notifications.info("Oferta enviada ao Mestre.");
}

export function cancelarOferta(id) {
  if (game.user.isGM) return apagarOferta(id);
  game.socket.emit(SOCKET, { tipo: "loja-oferta-cancelar", id, uid: game.user.id });
}

export function registrarSocketCompras() {
  game.socket.on(SOCKET, async (p) => {
    if (!ehMestreAtivo()) return;
    if (p?.tipo === "loja-oferta") return receberOferta(p.oferta);
    if (p?.tipo === "loja-oferta-cancelar") {
      const o = lerOfertas()[p.id];
      if (o && o.uid === p.uid) return apagarOferta(p.id);
    }
  });
}

async function receberOferta(oferta) {
  const todas = lerOfertas();
  todas[oferta.id] = oferta;
  await gravarOfertas(todas);
  const cat = loja(oferta.loja);
  const ator = game.actors.get(oferta.ator);
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-hand-holding-dollar"></i> Oferta — ${esc(cat?.nome)}</h3>
      <p><strong>${esc(ator?.name ?? "?")}</strong> quer vender: ${oferta.itens.map(i => `${i.qtd > 1 ? `${i.qtd}× ` : ""}${esc(i.nome)}`).join(", ")}
      <br><small>Mercado: ${formatarPC(oferta.itens.reduce((s, i) => s + i.mercado, 0))}</small></p>
      ${oferta.obs ? `<p class="rlc-obs">“${esc(oferta.obs)}”</p>` : ""}
      ${oferta.querMoedas != null ? `<p><i class="fa-solid fa-file-signature"></i> Quer <b>${formatarPC(oferta.querMoedas)}</b> em moedas e o resto em crédito na loja.</p>` : ""}
      <p><button type="button" data-rotr-loja="${esc(oferta.loja)}" data-rotr-aba="_vender"><i class="fa-solid fa-scale-balanced"></i> Avaliar</button></p></div>`,
    whisper: game.users.filter(u => u.isGM).map(u => u.id)
  });
}

async function apagarOferta(id) {
  const todas = lerOfertas();
  delete todas[id];
  await gravarOfertas(todas);
}

// ---- Mestre: ajustar, aceitar, recusar -----------------------------------------
export async function ajustarOferta(id, k, campo, valor) {
  const todas = lerOfertas();
  const it = todas[id]?.itens?.[k];
  if (!it) return;
  if (campo === "pct") { if (valor === "" || valor == null) delete it.pct; else it.pct = Math.max(0, Number(valor)); delete it.manual; }
  else if (campo === "manual") { if (valor === "" || valor == null) delete it.manual; else it.manual = Math.max(0, Math.round(Number(String(valor).replace(",", ".")) * 100)); }
  await gravarOfertas(todas);
}

export async function recusarOferta(id) {
  const o = lerOfertas()[id];
  if (!o) return;
  await apagarOferta(id);
  const cat = loja(o.loja);
  ChatMessage.create({ content: `<p>${esc(cat?.dono ?? cat?.nome)} não quis comprar desta vez.</p>`, whisper: [o.uid], speaker: { alias: cat?.dono ?? cat?.nome } });
}

/** Ficha que guarda o que o mercador comprou (criada na primeira compra). */
export async function estoqueDaLoja(lojaId, { criar = true } = {}) {
  const cat = loja(lojaId);
  if (!cat) return null;
  if (cat.lojistaUuid && cat.estoqueNoLojista !== false) {
    const l = await fromUuid(cat.lojistaUuid).catch(() => null);
    if (l) return l;
  }
  let a = cat.estoqueUuid ? await fromUuid(cat.estoqueUuid).catch(() => null) : null;
  if (a || !criar) return a;
  let pasta = game.folders.find(f => f.type === "Actor" && f.name === "Estoques das lojas");
  pasta ??= await Folder.create({ name: "Estoques das lojas", type: "Actor" });
  a = await Actor.create({ name: `Estoque — ${cat.dono ?? cat.nome}`, type: "loot", img: cat.img || "icons/containers/chest/chest-reinforced-steel-cherry.webp", folder: pasta.id,
    ownership: { default: 0 }, flags: { [MODULO]: { estoqueDe: lojaId } } });
  await salvarLoja({ ...foundry.utils.deepClone(cat), estoqueUuid: a.uuid });
  return a;
}

export async function aceitarOferta(id) {
  const todas = lerOfertas();
  const o = todas[id];
  if (!o) return;
  const cat = loja(o.loja);
  const vendedor = game.actors.get(o.ator);
  if (!vendedor) return ui.notifications.error("A ficha de quem vende não existe mais.");

  // Confere o que ainda está na ficha
  const linhas = [];
  for (const it of o.itens) {
    const item = vendedor.items.get(it.itemId);
    if (!item) continue;
    const qtd = Math.min(it.qtd, Number(item.system?.quantity ?? 1));
    if (qtd <= 0) continue;
    const ajust = qtd === it.qtd ? it : { ...it, qtd, mercado: precoMercado(item, qtd), manual: it.manual != null ? Math.round(it.manual * qtd / it.qtd) : undefined };
    linhas.push({ item, it: ajust, valor: valorLinha(cat, ajust) });
  }
  if (!linhas.length) { await apagarOferta(id); return ui.notifications.warn("Os itens não estão mais na ficha."); }
  let total = linhas.reduce((s, l) => s + l.valor, 0);

  // Moedas e crédito: o jogador propôs quanto quer em moedas; o Mestre confirma ou ajusta.
  // O que não vai em moedas vira Carta de crédito, na taxa de crédito da loja (ex.: Vorvashali 60% contra 50%).
  const pctCred = Number(cat?.pctCredito) > 0 ? Number(cat.pctCredito) : null;
  const neg = negociacaoDeHoje(vendedor, cat.id, "venda"), fNeg = 1 + (neg?.ajuste ?? 0) / 100;
  if (neg?.ajuste) total = Math.round(total * fNeg);
  const totalCredito = pctCred ? Math.round(linhas.reduce((s, l) => s + (l.it.manual != null ? l.valor : Math.round(l.it.mercado * pctCred / 100)), 0) * fNeg) : total;
  const taxa = total > 0 ? totalCredito / total : 1;
  const credDe = (moedas) => Math.round(Math.max(0, total - moedas) * taxa);
  let moedas = o.querMoedas == null ? total : Math.min(total, o.querMoedas);
  if (pctCred || o.querMoedas != null) {
    const r = await DialogV2.wait({
      window: { title: "Como pagar", icon: "fa-solid fa-scale-balanced" }, classes: ["rotr-dlg"], position: { width: 440 },
      content: `<p><b>${esc(vendedor.name)}</b> vende por <b>${formatarPC(total)}</b> em moedas${pctCred ? ` ou <b>${formatarPC(totalCredito)}</b> em crédito na loja (${pctCred}%)` : ""}.</p>
        ${o.querMoedas != null ? `<p>O jogador pediu <b>${formatarPC(o.querMoedas)}</b> em moedas e o resto em crédito.</p>` : ""}
        <div class="rotr-form"><label>Em moedas (po) <input type="number" name="moedas" min="0" max="${total / 100}" step="0.01" value="${moedas / 100}"></label>
        <p class="rlc-dica">O resto vira uma Carta de crédito: <b class="cred">${formatarPC(credDe(moedas))}</b></p></div>`,
      render: (ev, dlg) => {
        const el = dlg.element ?? dlg;
        const campo = el.querySelector("[name=moedas]"), alvo = el.querySelector(".cred");
        campo?.addEventListener("input", () => { const m = Math.min(total, Math.max(0, Math.round((Number(campo.value) || 0) * 100))); alvo.textContent = formatarPC(credDe(m)); });
      },
      buttons: [
        { action: "ok", label: "Pagar assim", icon: "fa-solid fa-check", default: true,
          callback: (e, b) => Math.min(total, Math.max(0, Math.round((Number(b.form.elements.moedas.value) || 0) * 100))) },
        { action: "tudoMoedas", label: "Tudo em moedas", icon: "fa-solid fa-coins", callback: () => total },
        ...(pctCred ? [{ action: "tudoCredito", label: "Tudo em crédito", icon: "fa-solid fa-file-signature", callback: () => 0 }] : []),
        { action: "nao", label: "Voltar", callback: () => "nao" }
      ],
      rejectClose: false
    });
    if (r == null || r === "nao") return;
    moedas = Number(r);
  }
  let credito = credDe(moedas);

  // Dinheiro do mercador
  const cx = moedas > 0 ? caixaAtual(o.loja) : null;
  if (cx && cx.atual < moedas) {
    const pode = Math.max(0, cx.atual), extra = moedas - pode;
    const grupo = fundoDoGrupo();
    const r = await DialogV2.wait({
      window: { title: "O mercador não tem tudo", icon: "fa-solid fa-coins" },
      classes: ["rotr-dlg"],
      content: `<p>${esc(cat?.dono ?? cat?.nome)} tem <b>${cx.atual < 0 ? `−${formatarPC(-cx.atual)}` : formatarPC(cx.atual)}</b> e precisa pagar <b>${formatarPC(moedas)}</b> em moedas.</p>
        <p>Pagar <b>${formatarPC(pode)}</b> em moedas e dar uma <b>Carta de crédito de ${formatarPC(credito + extra)}</b> para ${esc(grupo?.name ?? vendedor.name)}?</p>`,
      buttons: [{ action: "carta", label: "Moedas + carta de crédito", icon: "fa-solid fa-file-signature", default: true },
        { action: "tudo", label: "Pagar assim mesmo (caixa fica negativo)", icon: "fa-solid fa-coins" },
        { action: "nao", label: "Voltar" }],
      rejectClose: false
    });
    if (!r || r === "nao") return;
    if (r === "carta") { moedas = pode; credito += extra; }
  }

  // Itens: da ficha do jogador para o estoque do mercador
  const estoque = await estoqueDaLoja(o.loja);
  const novos = linhas.map(({ item, it }) => {
    const d = item.toObject(); delete d._id; delete d.sort;
    foundry.utils.setProperty(d, "system.quantity", it.qtd);
    foundry.utils.setProperty(d, "system.containerId", null);
    if (d.system?.equipped) d.system.equipped = { carryType: "worn", handsHeld: 0 };
    foundry.utils.setProperty(d, `flags.${MODULO}.compradoDe`, { ator: vendedor.name, por: it.qtd ? Math.round(valorLinha(cat, it)) : 0, quando: game.time.worldTime });
    return d;
  });
  if (estoque) await estoque.createEmbeddedDocuments("Item", novos);
  const apagar = [], mudar = [];
  for (const { item, it } of linhas) {
    const q = Number(item.system?.quantity ?? 1);
    if (it.qtd >= q) apagar.push(item.id); else mudar.push({ _id: item.id, "system.quantity": q - it.qtd });
  }
  if (mudar.length) await vendedor.updateEmbeddedDocuments("Item", mudar);
  if (apagar.length) await vendedor.deleteEmbeddedDocuments("Item", apagar);

  // Pagamento
  if (moedas > 0) await vendedor.inventory?.addCurrency?.(emMoedas(moedas));
  if (cx && moedas) await moverCaixa(o.loja, -moedas);
  let cartaTxt = "";
  if (credito > 0) {
    const dono = vendedor;
    await criarCarta(dono, cat, credito);
    cartaTxt = ` e uma <b>Carta de crédito de ${formatarPC(credito)}</b> (no inventário de ${esc(dono.name)})`;
  }
  delete todas[id];
  await gravarOfertas(todas);
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-hand-holding-dollar"></i> ${esc(cat?.nome)}</h3>
      <p>${esc(cat?.dono ?? cat?.nome)} compra de <strong>${esc(vendedor.name)}</strong>:</p>
      <ul>${linhas.map(l => `<li>${l.it.qtd > 1 ? `${l.it.qtd}× ` : ""}${esc(l.item.name)} — ${formatarPC(l.valor)}</li>`).join("")}</ul>
      <p class="rlc-total">Paga <strong>${formatarPC(moedas)}</strong>${cartaTxt}${neg?.ajuste ? ` <em>(negociado: ${neg.ajuste > 0 ? "+" : "−"}${Math.abs(neg.ajuste)}%)</em>` : ""}.</p></div>`,
    speaker: { alias: cat?.dono ?? cat?.nome }
  });
}

// ---- Cartas de crédito ---------------------------------------------------------
function textoCarta(cat, valor) {
  return `<p>Carta de crédito assinada por <strong>${esc(cat?.dono ?? cat?.nome)}</strong> (${esc(cat?.nome)}).</p>
    <p>Vale <strong>${formatarPC(valor)}</strong>, a receber quando ${esc(cat?.dono ?? "o mercador")} tiver o dinheiro — ou como crédito em compras na loja.</p>`;
}
/** Crédito que um ator tem nesta loja (soma das cartas). */
export const creditoDe = (ator, lojaId) => (ator?.items ?? []).filter(i => i.getFlag?.(MODULO, "carta")?.loja === lojaId)
  .reduce((s, i) => s + (Number(i.getFlag(MODULO, "carta").valor) || 0), 0);

/** Gasta crédito das cartas do ator (as menores primeiro). Devolve quanto gastou. */
export async function gastarCredito(ator, lojaId, valor) {
  const cat = loja(lojaId);
  let resta = valor, gasto = 0;
  const cartas = ator.items.filter(i => i.getFlag?.(MODULO, "carta")?.loja === lojaId)
    .sort((a, b) => a.getFlag(MODULO, "carta").valor - b.getFlag(MODULO, "carta").valor);
  for (const c of cartas) {
    if (resta <= 0) break;
    const v = Number(c.getFlag(MODULO, "carta").valor) || 0, usa = Math.min(v, resta);
    resta -= usa; gasto += usa;
    if (v - usa <= 0) await c.delete();
    else await c.update({ name: `Carta de crédito — ${cat?.dono ?? cat?.nome} (${formatarPC(v - usa)})`,
      "system.description.value": textoCarta(cat, v - usa), [`flags.${MODULO}.carta.valor`]: v - usa });
  }
  return gasto;
}

export async function criarCarta(ator, cat, valor) {
  await ator.createEmbeddedDocuments("Item", [{
    name: `Carta de crédito — ${cat?.dono ?? cat?.nome} (${formatarPC(valor)})`, type: "treasure", img: IMG_CARTA,
    system: { quantity: 1, price: { value: {} }, bulk: { value: 0 }, description: { value: textoCarta(cat, valor) } },
    flags: { [MODULO]: { carta: { loja: cat.id, valor } } }
  }]);
}

/** Muda o valor de uma carta (0 ou menos = apaga). */
export async function definirCarta(item, cat, valor) {
  if (!item) return;
  if (!(valor > 0)) return item.delete();
  return item.update({ name: `Carta de crédito — ${cat?.dono ?? cat?.nome} (${formatarPC(valor)})`,
    "system.description.value": textoCarta(cat, valor), [`flags.${MODULO}.carta.valor`]: valor });
}

/** Cartas em aberto desta loja (em qualquer ficha). */
export function cartasDaLoja(lojaId) {
  const out = [];
  for (const a of game.actors) for (const i of a.items) {
    const c = i.getFlag?.(MODULO, "carta");
    if (c?.loja === lojaId) out.push({ ator: a, item: i, valor: Number(c.valor) || 0 });
  }
  return out;
}

/** Paga as cartas com o que houver no caixa (ou o valor dado). */
export async function pagarCartas(lojaId, { limite = null } = {}) {
  const cat = loja(lojaId);
  const cx = caixaAtual(lojaId);
  let disp = limite ?? (cx ? Math.max(0, cx.atual) : Infinity);
  const pagos = [];
  for (const c of cartasDaLoja(lojaId)) {
    if (disp <= 0) break;
    const pago = Math.min(disp, c.valor);
    disp -= pago;
    await c.ator.inventory?.addCurrency?.(emMoedas(pago));
    const resto = c.valor - pago;
    if (resto <= 0) await c.item.delete();
    else await c.item.update({ name: `Carta de crédito — ${cat?.dono ?? cat?.nome} (${formatarPC(resto)})`,
      "system.description.value": textoCarta(cat, resto), [`flags.${MODULO}.carta.valor`]: resto });
    pagos.push({ nome: c.ator.name, pago, resto });
  }
  const totalPago = pagos.reduce((s, p) => s + p.pago, 0);
  if (!totalPago) return ui.notifications.info(cx && cx.atual <= 0 ? "O caixa está vazio." : "Nenhuma carta em aberto.");
  if (cx) await moverCaixa(lojaId, -totalPago);
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-file-signature"></i> ${esc(cat?.nome)}</h3>
      <p>${esc(cat?.dono ?? cat?.nome)} paga cartas de crédito:</p>
      <ul>${pagos.map(p => `<li>${esc(p.nome)}: ${formatarPC(p.pago)}${p.resto > 0 ? ` (ainda deve ${formatarPC(p.resto)})` : " — quitada"}</li>`).join("")}</ul></div>`,
    speaker: { alias: cat?.dono ?? cat?.nome }
  });
}
