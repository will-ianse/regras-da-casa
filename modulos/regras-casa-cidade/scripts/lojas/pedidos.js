// =============================================================================
// Lojas — pedidos: preço, aprovação do Mestre, pagamento, entrega, encomendas
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import {
  SOCKET, loja, salvarLoja, paraPC, formatarPC, emMoedas, saldoPC, resolverItem, fundoDoGrupo, esc
} from "./dados.js";
import { durabilidade, repararItem, deixarBemCuidado, precoReforjarPC, reforjarItem } from "./durabilidade.js";
import { gravarRuna } from "./runas.js";
import { venderNoCaixa, moverCaixa, caixaAtual } from "./caixa.js";
import { dadosDeMagia } from "./magias.js";
import { creditoDe, gastarCredito, criarCarta } from "./compras.js";
import { negociacaoDeHoje } from "./negociacao.js";
import { podeLevar, criarParaLevar } from "./levar.js";
import { calcularPrazo, contratadosUteis, diariaDoNivel, limparAjudantes, urgenciaDaLoja, vagasDaOficina } from "./prazo-regras.js";
import { apiForja } from "./forja.js";
import { extraMaterialPC, planoDoPedido, textoPlano, textoFalta, consumirDoJogador, aplicarMaterialNoItem, nomeDoMaterial, docDaEntrada, aceitaMaterial, infoMaterial } from "./material.js";

const elemento = (html) => (html instanceof HTMLElement ? html : html?.[0]);
const ehMestreAtivo = () => game.users.activeGM?.isSelf ?? game.user.isGM;
const DIA = 86400;

export const entradaDe = (cat, id) => cat?.itens?.find(i => i.id === id) ?? null;

/** Preço unitário de uma entrada (em pc). Reparo depende do item escolhido; material escolhido soma a parte dele. */
export async function precoEntrada(entrada, linha = {}) {
  const base = await precoBaseEntrada(entrada, linha);
  return linha?.material ? base + await extraMaterialPC(entrada, linha) : base;
}

async function precoBaseEntrada(entrada, linha = {}) {
  if (entrada.acao === "reparar" && entrada.precoPorPV != null) {
    const item = alvoDaLinha(linha);
    if (!item) return 0;
    const d = durabilidade(item);
    return Math.max(paraPC(entrada.preco), (d.max - d.pv) * paraPC(entrada.precoPorPV));
  }
  if (entrada.acao === "reforjar") {
    const item = alvoDaLinha(linha);
    return item ? Math.max(paraPC(entrada.preco ?? { cp: 0 }), precoReforjarPC(item)) : 0;
  }
  if (entrada.preco != null) return paraPC(entrada.preco);
  if (entrada.item) {
    const r = await resolverItem(entrada.item);
    return Math.round((r?.precoCp ?? 0) * (entrada.fatorPreco ?? 1));
  }
  return 0;
}

function alvoDaLinha(linha) {
  const a = game.actors.get(linha.para);
  return a?.items.get(linha.alvo) ?? null;
}
/** Linha que mira um item do mesmo pedido ("linha:3"): índice da linha-alvo. */
const linhaAlvo = (l) => /^linha:\d+$/.test(l?.alvo ?? "") ? Number(l.alvo.split(":")[1]) : null;

export async function totalDoPedido(pedido, planos = null) {
  const cat = loja(pedido.loja);
  let total = 0;
  for (const l of pedido.linhas) {
    const e = entradaDe(cat, l.entrada);
    if (e) total += (await precoEntrada(e, l)) * (l.qtd || 1);
  }
  // Matéria-prima trazida pelo jogador sai do preço
  if (pedido.linhas.some(l => l.material)) {
    planos ??= await planoDoPedido(cat, pedido.linhas);
    total -= planos.reduce((s, x) => s + (x?.desconto ?? 0), 0);
  }
  total += (await prazosDoPedido(cat, pedido.linhas)).reduce((s, p) => s + (p ? p.taxa + p.salario : 0), 0);
  return Math.max(0, total);
}

/**
 * Prazo de cada linha que vai para a oficina (as outras ficam null): ajudantes, urgência e o que isso custa.
 * O que está na prateleira e o que a loja compra fora não têm prazo de oficina.
 */
export async function prazosDoPedido(cat, linhas) {
  const usados = new Map(), saida = [], R = apiForja()?.regras?.() ?? {}, art = cat?.artesao;
  for (const [i, l] of linhas.entries()) {
    const e = entradaDe(cat, l.entrada);
    saida.push(null);
    if (!e || linhaAlvo(l) != null) continue;
    const qtd = l.qtd || 1, comEstoque = e.estoque != null;
    let unidades = qtd;
    if (comEstoque) {
      const tem = Math.max(0, e.estoque - (usados.get(e.id) ?? 0));
      usados.set(e.id, (usados.get(e.id) ?? 0) + qtd);
      unidades = Math.max(0, qtd - tem);
    }
    if (!unidades || !e.dias || (comEstoque && e.reposicao)) continue;
    // serviços que miram este item vão junto (a não ser que parte dele já saia na hora)
    const juntos = unidades === qtd ? linhas.filter(x => linhaAlvo(x) === i).map(x => ({ x, e: entradaDe(cat, x.entrada) })).filter(o => o.e) : [];
    let valor = (await precoEntrada(e, l)) * unidades;
    for (const o of juntos) valor += (await precoEntrada(o.e, o.x)) * (o.x.qtd || 1);
    const { dias } = await diasDeOficina(cat, e, { ...l, qtd: unidades }, juntos.reduce((s, o) => s + (o.e.dias ?? 0), 0));
    const vagas = vagasDaOficina(art), quem = limparAjudantes(l.ajudantes, vagas).filter(a => a === "contratar" || game.actors.get(a));
    const base = { dias, daCasa: art?.usar ? Number(art.ajudantes) || 0 : 0, deFora: quem.length, corte: l.corte, urgencia: urgenciaDaLoja(cat.urgencia),
      porAjudante: R.porAjudante, limite: R.limiteGrupo, extra: R.janela }, p = calcularPrazo(base);
    const pedidos = quem.filter(a => a === "contratar").length, contratados = contratadosUteis(base, pedidos);
    const nivel = e.item ? (await resolverItem(e.item))?.nivel ?? art?.nivel : art?.nivel;
    const diaria = Number(art?.diaria) > 0 ? Math.round(Number(art.diaria) * 100) : diariaDoNivel(nivel);
    saida[i] = { ...p, valor, vagas, quem, contratados, sobram: pedidos - contratados, diaria, nomes: quem.filter(a => a !== "contratar").map(a => game.actors.get(a).name),
      taxa: Math.round(valor * p.pct / 100), salario: contratados * diaria * p.dias };
  }
  return saida;
}

/** "urgência −3 dias: +12 po · ajudam: Ana, 1 contratado (4 po)" */
export function textoPrazo(p) {
  if (!p) return "";
  const ajudam = [...p.nomes, ...(p.contratados ? [`${p.contratados} contratado${p.contratados > 1 ? "s" : ""} (${formatarPC(p.salario)})`] : [])];
  return [ajudam.length ? `ajudam: ${ajudam.join(", ")}` : "", p.corte ? `urgência, ${p.corte} dia${p.corte > 1 ? "s" : ""} a menos: +${formatarPC(p.taxa)}` : ""].filter(Boolean).join(" · ");
}

/** Nome da entrada com o material escolhido. */
const nomeComMaterial = (e, l) => l?.material ? `${e.nome} — ${nomeDoMaterial(l.material)}` : e.nome;

// ---- Envio -------------------------------------------------------------------
export async function enviarPedido(pedido) {
  pedido.uid = game.user.id;
  pedido.id = foundry.utils.randomID();
  if (game.user.isGM) return processarPedido(pedido, { desconto: 0, debitar: true });
  game.socket.emit(SOCKET, { tipo: "loja-pedido", pedido });
  ui.notifications.info("Pedido enviado.");
}

export function registrarSocketLojas() {
  game.socket.on(SOCKET, async (p) => {
    if (p?.tipo === "loja-pedido" && ehMestreAtivo()) return receberPedido(p.pedido);
    if (p?.tipo === "loja-aceite" && ehMestreAtivo()) return receberAceite(p);
  });
}

async function receberPedido(pedido) {
  // Parte do pagamento sai da ficha de outro jogador: ele precisa aceitar antes
  if (!pedido.aceito && precisamAceitar(pedido).length) return pedirAceites(pedido);
  if (!game.settings.get(MODULO, "lojaAprovacao")) return processarPedido(pedido, { desconto: 0, debitar: true });
  return cartaoDeAprovacao(pedido);
}

// ---- Pagamento dividido -------------------------------------------------------
/** Personagens da divisão que não são de quem pediu (precisam aceitar). O fundo do grupo não pede aceite. */
export function precisamAceitar(pedido) {
  const quem = game.users.get(pedido.uid);
  return (pedido.divisao ?? []).map(d => game.actors.get(d.ator))
    .filter(a => a && a.type !== "party" && !(quem && a.testUserPermission(quem, "OWNER")));
}

/** Texto da divisão: "Fundo do grupo 10 po, Ana 5 po". */
export function textoDivisao(pedido) {
  return (pedido.divisao ?? []).filter(d => d.valor > 0).map(d => `${game.actors.get(d.ator)?.name ?? "?"} ${formatarPC(d.valor)}`).join(", ");
}

/** Cartão no chat para os donos dos personagens aceitarem pagar a parte deles. */
async function pedirAceites(pedido) {
  const cat = loja(pedido.loja);
  const atores = precisamAceitar(pedido);
  const donos = new Set(game.users.filter(u => u.isGM).map(u => u.id));
  for (const a of atores) for (const u of game.users) if (!u.isGM && a.testUserPermission(u, "OWNER")) donos.add(u.id);
  const quem = game.actors.get(pedido.comprador)?.name ?? game.users.get(pedido.uid)?.name ?? "?";
  const linhas = atores.map(a => `<li>${esc(a.name)}: <strong>${formatarPC(pedido.divisao.find(d => d.ator === a.id)?.valor ?? 0)}</strong></li>`).join("");
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-people-arrows"></i> Dividir a conta — ${esc(cat?.nome)}</h3>
      <p><strong>${esc(quem)}</strong> pede ajuda para pagar:</p><ul>${linhas}</ul>
      <div class="rlc-aceites"></div></div>`,
    whisper: [...donos],
    flags: { [MODULO]: { aceiteLoja: { pedido, pendentes: atores.map(a => a.id), aceitos: [] } } }
  });
  ChatMessage.create({ content: `<p>Pedido em <strong>${esc(cat?.nome)}</strong> aguardando ${atores.map(a => esc(a.name)).join(", ")} aceitar(em) a parte no pagamento.</p>`, whisper: [pedido.uid] });
}

/** Botões Aceitar/Recusar para quem é dono de um personagem pendente. */
export function aoRenderizarAceite(message, html) {
  const raiz = elemento(html);
  const dado = message.getFlag?.(MODULO, "aceiteLoja");
  const caixa = raiz?.querySelector(".rlc-aceites");
  if (!dado || !caixa || dado.fechado) return;
  for (const id of dado.pendentes) {
    const a = game.actors.get(id);
    if (!a) continue;
    if (dado.aceitos.includes(id)) { caixa.insertAdjacentHTML("beforeend", `<p class="rlc-status ok"><i class="fa-solid fa-check"></i> ${esc(a.name)} aceitou</p>`); continue; }
    if (!a.isOwner) { caixa.insertAdjacentHTML("beforeend", `<p><i class="fa-solid fa-hourglass-half"></i> ${esc(a.name)}: aguardando</p>`); continue; }
    const div = document.createElement("div");
    div.className = "rlc-botoes";
    div.innerHTML = `<button type="button" data-ok="1"><i class="fa-solid fa-check"></i> ${esc(a.name)} paga</button><button type="button" data-ok="0"><i class="fa-solid fa-xmark"></i> Não</button>`;
    div.querySelectorAll("button").forEach(b => b.addEventListener("click", (ev) => {
      ev.preventDefault();
      const r = { tipo: "loja-aceite", msg: message.id, ator: id, ok: b.dataset.ok === "1", uid: game.user.id };
      if (ehMestreAtivo()) receberAceite(r); else game.socket.emit(SOCKET, r);
      div.innerHTML = "<em>Resposta enviada.</em>";
    }));
    caixa.appendChild(div);
  }
}

/** Mestre: registra o aceite; recusou → cancela; todos aceitaram → segue o pedido. */
async function receberAceite({ msg, ator, ok, uid }) {
  const m = game.messages.get(msg);
  const dado = foundry.utils.deepClone(m?.getFlag(MODULO, "aceiteLoja"));
  if (!dado || dado.fechado || !dado.pendentes.includes(ator)) return;
  const a = game.actors.get(ator), u = game.users.get(uid);
  if (!a || !u || !(u.isGM || a.testUserPermission(u, "OWNER"))) return;
  const cat = loja(dado.pedido.loja);
  if (!ok) {
    dado.fechado = true;
    await m.update({ [`flags.${MODULO}.aceiteLoja`]: dado, content: m.content.replace(`<div class="rlc-aceites"></div>`, `<p class="rlc-status nao"><i class="fa-solid fa-xmark"></i> ${esc(a.name)} não aceitou — pedido cancelado</p>`) });
    ChatMessage.create({ content: `<p>${esc(a.name)} não aceitou pagar parte do pedido em <strong>${esc(cat?.nome)}</strong>. Pedido cancelado — refaça sem essa parte.</p>`, whisper: [...new Set([dado.pedido.uid, ...game.users.filter(x => x.isGM).map(x => x.id)])] });
    return;
  }
  if (!dado.aceitos.includes(ator)) dado.aceitos.push(ator);
  const todos = dado.pendentes.every(id => dado.aceitos.includes(id));
  if (todos) dado.fechado = true;
  await m.update({ [`flags.${MODULO}.aceiteLoja`]: dado, ...(todos ? { content: m.content.replace(`<div class="rlc-aceites"></div>`, `<p class="rlc-status ok"><i class="fa-solid fa-check"></i> Todos aceitaram</p>`) } : {}) });
  if (todos) await receberPedido({ ...dado.pedido, aceito: true });
}

/** Cartão no chat (só Mestre) com Aprovar / Recusar. Também usado para deixar um pedido pendente. */
async function cartaoDeAprovacao(pedido, aviso = "") {
  const cat = loja(pedido.loja);
  const total = await totalDoPedido(pedido);
  const comprador = game.actors.get(pedido.comprador);
  const linhas = await descreverLinhas(cat, pedido);
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-receipt"></i> Pedido — ${esc(cat?.nome)}</h3>
      <p><strong>${esc(comprador?.name ?? "?")}</strong> (${esc(game.users.get(pedido.uid)?.name ?? "")}) pede:</p>
      <ul>${linhas}</ul>
      ${pedido.obs ? `<p class="rlc-obs">“${esc(pedido.obs)}”</p>` : ""}
      ${aviso ? `<p class="rlc-obs"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(aviso)}</p>` : ""}
      ${(() => { const n = comprador ? negociacaoDeHoje(comprador, pedido.loja, "compra") : null; return n?.ajuste ? `<p><i class="fa-solid fa-comments-dollar"></i> Negociado hoje: ${n.ajuste > 0 ? "+" : "−"}${Math.abs(n.ajuste)}% (já entra na aprovação)</p>` : ""; })()}
      <p>Total: <strong>${formatarPC(total)}</strong> — paga: ${textoDivisao(pedido) ? `${esc(textoDivisao(pedido))}; o resto, ` : ""}${pedido.pagador === "grupo" ? "fundo do grupo" : esc(comprador?.name)}</p>
      <div class="rlc-botoes"><button type="button" data-rotr-loja-aprovar><i class="fa-solid fa-check"></i> Aprovar</button>
      <button type="button" data-rotr-loja-recusar><i class="fa-solid fa-xmark"></i> Recusar</button></div></div>`,
    whisper: game.users.filter(u => u.isGM).map(u => u.id),
    flags: { [MODULO]: { pedidoLoja: pedido } }
  });
}

async function descreverLinhas(cat, pedido) {
  const out = [];
  const planos = pedido.linhas.some(l => l.material) ? await planoDoPedido(cat, pedido.linhas) : [];
  const prazos = await prazosDoPedido(cat, pedido.linhas);
  for (const [i, l] of pedido.linhas.entries()) {
    const e = entradaDe(cat, l.entrada);
    if (!e) continue;
    const tp = textoPrazo(prazos[i]), prazo = prazos[i] ? `<br><small><i class="fa-solid fa-hourglass-half"></i> ${prazos[i].dias} dia(s) de oficina${tp ? ` · ${esc(tp)}` : ""}</small>` : "";
    const para = game.actors.get(l.para);
    const alvo = alvoDaLinha(l);
    const k = linhaAlvo(l);
    const noPedido = k != null ? entradaDe(cat, pedido.linhas[k]?.entrada)?.nome : null;
    const preco = await precoEntrada(e, l);
    const x = planos[i];
    const mat = x ? `<br><small><i class="fa-solid fa-cubes"></i> ${esc(textoPlano(x))}${x.desconto ? ` (−${formatarPC(x.desconto)} pelo material trazido)` : ""}${x.plano.falta ? ` — <strong>${esc(textoFalta(x))}</strong>` : ""}</small>` : "";
    out.push(`<li>${l.qtd > 1 ? `${l.qtd}× ` : ""}${esc(nomeComMaterial(e, l))}${l.levar ? " <em>(para levar)</em>" : ""}${alvo ? ` <em>(${esc(alvo.name)})</em>` : noPedido ? ` <em>(na ${esc(noPedido)} encomendada)</em>` : ""}${para && para.id !== pedido.comprador ? ` → ${esc(para.name)}` : ""} — ${formatarPC(preco * (l.qtd || 1))}${mat}</li>`);
  }
  return out.join("");
}

/** Botões no cartão de pedido (só Mestre). */
export function aoRenderizarPedido(message, html) {
  const raiz = elemento(html);
  const pedido = message.getFlag?.(MODULO, "pedidoLoja");
  if (!raiz || !pedido) return;
  const botoes = raiz.querySelector(".rlc-botoes");
  if (!game.user.isGM) { botoes?.remove(); return; }
  raiz.querySelector("[data-rotr-loja-aprovar]")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const r = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Aprovar pedido" },
      content: `<div class="rotr-form"><label>Desconto (%) <input type="number" name="desc" value="0" min="-100" max="100" step="5" title="Negativo = mais caro"></label>
        <label class="rotr-marca"><input type="checkbox" name="debitar" checked> Debitar as moedas</label></div>`,
      ok: { label: "Aprovar", callback: (e, btn) => ({ desconto: Number(btn.form.elements.desc.value) || 0, debitar: btn.form.elements.debitar.checked }) },
      rejectClose: false
    });
    if (!r) return;
    const ok = await processarPedido(pedido, { ...r, deCartao: true });
    if (ok === true) await fecharCartao(message, `<p class="rlc-status ok"><i class="fa-solid fa-check"></i> Aprovado${r.desconto ? ` (−${r.desconto}%)` : ""}</p>`);
    else if (ok === "recusado") await fecharCartao(message, `<p class="rlc-status nao"><i class="fa-solid fa-xmark"></i> Recusado (sem moedas)</p>`);
  });
  raiz.querySelector("[data-rotr-loja-recusar]")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    await fecharCartao(message, `<p class="rlc-status nao"><i class="fa-solid fa-xmark"></i> Recusado</p>`);
    ChatMessage.create({ content: `<p>Seu pedido em <strong>${esc(loja(pedido.loja)?.nome)}</strong> não foi aceito desta vez.</p>`, whisper: [pedido.uid] });
  });
}

/** Quem paga não tem moedas: o Mestre escolhe. → "grupo" | "fiado" | "pendente" | "recusar" */
async function escolherSemSaldo(cat, pedido, pagador, total, saldo) {
  const grupo = pedido.pagador === "grupo" ? null : fundoDoGrupo();
  const saldoGrupo = grupo ? saldoPC(grupo) : null;
  const grupoCobre = grupo && saldoGrupo != null && saldoGrupo >= total;
  const botoes = [];
  if (grupoCobre) botoes.push({ action: "grupo", label: `Pagar pelo fundo do grupo (tem ${formatarPC(saldoGrupo)})`, icon: "fa-solid fa-people-group", default: true });
  botoes.push({ action: "fiado", label: `Aceitar: cobrar ${formatarPC(Math.max(0, saldo))} e o resto fica fiado`, icon: "fa-solid fa-handshake" });
  botoes.push({ action: "pendente", label: "Deixar pendente no chat", icon: "fa-solid fa-hourglass-half", default: !grupoCobre });
  botoes.push({ action: "recusar", label: "Recusar", icon: "fa-solid fa-xmark" });
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: `${cat.nome}: faltam moedas` },
    content: `<p><strong>${esc(pagador.name)}</strong> precisa pagar <strong>${formatarPC(total)}</strong> e tem <strong>${formatarPC(Math.max(0, saldo))}</strong>.</p>${grupo && !grupoCobre ? `<p>O fundo do grupo também não cobre (tem ${formatarPC(saldoGrupo ?? 0)}).</p>` : ""}`,
    buttons: botoes, rejectClose: false
  }).catch(() => null);
  return r ?? "pendente";
}

async function fecharCartao(message, status) {
  const c = message.content ?? "";
  const i = c.indexOf('<div class="rlc-botoes">');
  const novo = i >= 0 ? `${c.slice(0, i)}${status}</div>` : `${c}${status}`;
  await message.update({ content: novo, [`flags.${MODULO}.pedidoLoja`]: null });
}

// ---- Processamento (Mestre) --------------------------------------------------
export async function processarPedido(pedido, { desconto = 0, debitar = true, deCartao = false } = {}) {
  const cat = loja(pedido.loja);
  if (!cat) { ui.notifications.error("Loja não encontrada."); return false; }
  const comprador = game.actors.get(pedido.comprador);
  const pagador = pedido.pagador === "grupo" ? fundoDoGrupo() : comprador;
  // Estoque: não vende mais do que tem
  const pedidos = new Map();
  for (const l of pedido.linhas) pedidos.set(l.entrada, (pedidos.get(l.entrada) ?? 0) + (l.qtd || 1));
  const faltam = [...pedidos].map(([id, q]) => ({ e: entradaDe(cat, id), q })).filter(x => x.e?.estoque != null && !x.e.reposicao && !x.e.dias && x.q > x.e.estoque);
  if (faltam.length) {
    const txt = faltam.map(x => `${x.e.nome} (pediu ${x.q}, tem ${x.e.estoque})`).join(", ");
    ui.notifications.warn(`Sem estoque: ${txt}.`);
    ChatMessage.create({ content: `<p>${esc(cat.nome)}: não há estoque suficiente — ${esc(txt)}.</p>`, whisper: [...new Set([pedido.uid, ...game.users.filter(u => u.isGM).map(u => u.id)])] });
    return false;
  }
  // Matéria-prima: da loja e, se faltar, da ficha de quem recebe
  const planos = pedido.linhas.some(l => l.material) ? await planoDoPedido(cat, pedido.linhas) : [];
  const semMaterial = planos.filter(x => x?.plano.falta).map(textoFalta);
  if (semMaterial.length) {
    ui.notifications.warn(semMaterial.join(" "));
    ChatMessage.create({ content: `<p>${esc(cat.nome)}: falta matéria-prima — ${semMaterial.map(esc).join(" ")}</p>`, whisper: [...new Set([pedido.uid, ...game.users.filter(u => u.isGM).map(u => u.id)])] });
    return false;
  }
  const bruto = await totalDoPedido(pedido, planos);
  const neg = comprador ? negociacaoDeHoje(comprador, cat.id, "compra") : null;
  const total = Math.max(0, Math.round(bruto * (1 + (neg?.ajuste ?? 0) / 100) * (1 - Math.min(100, desconto) / 100)));
  // Crédito na loja (cartas de crédito de quem paga)
  let pagoCredito = 0;
  if (pedido.usarCredito && pagador && total > 0) {
    const disp = creditoDe(pagador, cat.id);
    pagoCredito = Math.min(disp, total);
  }
  // Partes da divisão (outros personagens, fundo do grupo): conferidas antes de cobrar qualquer coisa
  const partes = [];
  let restoDivisao = total - pagoCredito;
  for (const d of (debitar ? pedido.divisao ?? [] : [])) {
    const a = game.actors.get(d.ator), v = Math.min(Math.max(0, Math.round(Number(d.valor) || 0)), restoDivisao);
    if (!a || v <= 0 || a.id === pagador?.id) continue;
    partes.push({ a, v });
    restoDivisao -= v;
  }
  const semParte = partes.filter(p => (saldoPC(p.a) ?? Infinity) < p.v).map(p => `${p.a.name} (tem ${formatarPC(saldoPC(p.a))}, a parte é ${formatarPC(p.v)})`);
  if (semParte.length) {
    const txt = `${cat.nome}: não dá para dividir assim — ${semParte.join("; ")}.`;
    ui.notifications.warn(txt);
    ChatMessage.create({ content: `<p>${esc(txt)}</p>`, whisper: [...new Set([pedido.uid, ...game.users.filter(u => u.isGM).map(u => u.id)])] });
    return false;
  }
  // O que foi cobrado de quem (para o botão "Devolver o dinheiro")
  const pagos = [];
  let creditoGasto = 0;
  const debitarPartes = async () => {
    for (const p of partes) {
      const ok = await p.a.inventory.removeCurrency(emMoedas(p.v));
      if (ok === false) ui.notifications.warn(`Não consegui tirar ${formatarPC(p.v)} de ${p.a.name}.`);
      else { pagos.push({ ator: p.a.id, cp: p.v }); await venderNoCaixa(cat.id, p.v).catch(e => console.warn(`${MODULO} | caixa`, e)); }
    }
  };
  const emMoedasTotal = restoDivisao;

  if (debitar && emMoedasTotal > 0) {
    if (!pagador?.inventory?.removeCurrency) { ui.notifications.error("Não achei quem paga (personagem ou fundo do grupo)."); return false; }
    const saldo = saldoPC(pagador);
    let cobrar = emMoedasTotal;
    if (saldo != null && saldo < emMoedasTotal) {
      // Não recusa sozinho: o Mestre escolhe (fundo do grupo, fiado, deixar pendente ou recusar)
      const escolha = await escolherSemSaldo(cat, pedido, pagador, emMoedasTotal, saldo);
      if (escolha === "grupo") return processarPedido({ ...pedido, pagador: "grupo" }, { desconto, debitar, deCartao });
      if (escolha === "recusar") {
        ChatMessage.create({ content: `<p>Seu pedido em <strong>${esc(cat.nome)}</strong> não foi aceito: ${esc(pagador.name)} não tinha ${formatarPC(emMoedasTotal)}.</p>`, whisper: [pedido.uid] });
        return "recusado";
      }
      if (escolha !== "fiado") {
        // Pendente: o pedido continua no chat para aprovar depois (não some)
        if (!deCartao) await cartaoDeAprovacao(pedido, `${pagador.name} não tinha ${formatarPC(emMoedasTotal)} (tinha ${formatarPC(saldo)}).`);
        ChatMessage.create({ content: `<p>Pedido em <strong>${esc(cat.nome)}</strong> aguardando: ${esc(pagador.name)} não tem ${formatarPC(emMoedasTotal)}. Dá para pagar pelo fundo do grupo.</p>`, whisper: [pedido.uid] });
        return false;
      }
      cobrar = Math.max(0, saldo);
      const devendo = emMoedasTotal - cobrar;
      ChatMessage.create({ content: `<p><strong>${esc(pagador.name)}</strong> pagou ${formatarPC(cobrar)} em <strong>${esc(cat.nome)}</strong> e ficou devendo <strong>${formatarPC(devendo)}</strong>.</p>`, whisper: [...new Set([pedido.uid, ...game.users.filter(u => u.isGM).map(u => u.id)])] });
    }
    if (pagoCredito) creditoGasto = await gastarCredito(pagador, cat.id, pagoCredito) ?? pagoCredito;
    await debitarPartes();
    if (cobrar > 0) {
      const ok = await pagador.inventory.removeCurrency(emMoedas(cobrar));
      if (ok === false) { ui.notifications.warn("Moedas insuficientes."); return false; }
      pagos.push({ ator: pagador.id, cp: cobrar });
      await venderNoCaixa(cat.id, cobrar).catch(e => console.warn(`${MODULO} | caixa`, e));
    }
  } else if (debitar) {
    if (pagoCredito) creditoGasto = await gastarCredito(pagador, cat.id, pagoCredito) ?? pagoCredito;
    await debitarPartes();
  }

  const prazos = await prazosDoPedido(cat, pedido.linhas);   // antes de mexer no estoque
  await consumirDoJogador(planos);
  const resultados = [];
  // Serviços que miram um item do mesmo pedido vão junto com ele
  const anexos = new Map();
  pedido.linhas.forEach((l, i) => { const k = linhaAlvo(l); if (k != null) { if (!anexos.has(k)) anexos.set(k, []); anexos.get(k).push(i); } });
  // Estoque disponível; o que passar (itens com reposição) vira encomenda
  const disp = new Map(), consumo = new Map();
  for (const [i, l] of pedido.linhas.entries()) {
    const e = entradaDe(cat, l.entrada);
    if (!e || linhaAlvo(l) != null) continue;
    const extras = (anexos.get(i) ?? []).map(j => pedido.linhas[j]).filter(x => entradaDe(cat, x.entrada));
    const diasExtra = extras.reduce((s, x) => s + (entradaDe(cat, x.entrada)?.dias ?? 0), 0);
    let agora = l.qtd || 1, depois = 0;
    const comEstoque = e.estoque != null;
    if (comEstoque) {
      if (!disp.has(e.id)) disp.set(e.id, e.estoque);
      const tem = disp.get(e.id);
      if ((e.reposicao || e.dias) && agora > tem) { depois = agora - tem; agora = tem; }
      disp.set(e.id, Math.max(0, tem - agora));
      consumo.set(e.id, (consumo.get(e.id) ?? 0) + agora);
    }
    if (agora > 0) {
      const la = { ...l, qtd: agora };
      // o que está na prateleira sai na hora; sem estoque controlado, segue o prazo do item
      if (diasExtra || (!comEstoque && e.dias)) resultados.push(await criarEncomenda(cat, e, la, pedido, { anexos: extras, diasExtra, prazo: comEstoque ? null : prazos[i] }));
      else resultados.push(await executarLinha(cat, e, la, { anexos: extras }));
    }
    if (depois > 0) {
      const op = { anexos: agora > 0 ? [] : extras, diasExtra: agora > 0 ? 0 : diasExtra };
      if (e.reposicao) op.diasFixos = Number(e.reposicao); else op.prazo = prazos[i];
      resultados.push(await criarEncomenda(cat, e, { ...l, qtd: depois }, pedido, op));
    }
  }

  for (const x of planos) for (const u of x?.daLoja ?? []) consumo.set(u.id, (consumo.get(u.id) ?? 0) + u.qtd);
  if (consumo.size) {
    const novo = foundry.utils.deepClone(cat);
    for (const [id, q] of consumo) { const e = entradaDe(novo, id); if (e?.estoque != null) e.estoque = Math.max(0, e.estoque - q); }
    await salvarLoja(novo);
  }

  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-store"></i> ${esc(cat.nome)}</h3>
      <p>${esc(cat.dono ?? cat.nome)} ${esc(cat.verbo ?? "atende")} <strong>${esc(comprador?.name ?? "")}</strong>:</p>
      <ul>${resultados.filter(Boolean).map(r => `<li>${r}</li>`).join("")}</ul>
      <p class="rlc-total">${total ? `Total: <strong>${formatarPC(total)}</strong>${pagoCredito ? ` <em>(${formatarPC(pagoCredito)} em crédito da loja)</em>` : ""}${neg?.ajuste ? ` <em>(negociado: ${neg.ajuste > 0 ? "+" : "−"}${Math.abs(neg.ajuste)}%)</em>` : ""}${desconto ? ` <em>(${desconto > 0 ? `${desconto}% de desconto` : `+${-desconto}%`})</em>` : ""}${partes.length ? ` — dividido: ${esc(partes.map(p => `${p.a.name} ${formatarPC(p.v)}`).join(", "))}; o resto, ${esc(pagador?.name ?? "")}` : pedido.pagador === "grupo" ? " — do fundo do grupo" : ""}` : "Por conta da casa."}</p></div>`,
    speaker: { alias: cat.dono ?? cat.nome },
    flags: { [MODULO]: { reembolso: { loja: cat.id, pagos, credito: creditoGasto ? { ator: pagador?.id, cp: creditoGasto } : null } } }
  });
  return true;
}

// ---- Devolver o dinheiro (pedido errado) ----------------------------------------
/** Botão do Mestre no cartão da venda: devolve as moedas a quem pagou e o crédito em carta; o caixa desconta. */
export function aoRenderizarReembolso(message, html) {
  const r = message.getFlag?.(MODULO, "reembolso");
  const raiz = elemento(html);
  if (!r || !raiz || !game.user.isGM) return;
  const total = (r.pagos ?? []).reduce((s, p) => s + p.cp, 0) + (r.credito?.cp ?? 0);
  if (r.feito) { raiz.querySelector(".rotr-loja-chat")?.insertAdjacentHTML("beforeend", `<p class="rlc-status nao"><i class="fa-solid fa-rotate-left"></i> Dinheiro devolvido</p>`); return; }
  if (!total) return;
  const p = document.createElement("p");
  p.className = "rlc-botoes rlc-reembolso";
  p.innerHTML = `<button type="button"><i class="fa-solid fa-rotate-left"></i> Devolver o dinheiro</button>`;
  p.querySelector("button").addEventListener("click", (ev) => { ev.preventDefault(); devolverDinheiro(message); });
  raiz.querySelector(".rotr-loja-chat")?.appendChild(p);
}

async function devolverDinheiro(message) {
  const r = foundry.utils.deepClone(message.getFlag(MODULO, "reembolso"));
  if (!r || r.feito) return;
  const cat = loja(r.loja);
  const linhas = (r.pagos ?? []).map(p => `<li>${esc(game.actors.get(p.ator)?.name ?? "?")}: ${formatarPC(p.cp)} em moedas</li>`);
  if (r.credito?.cp) linhas.push(`<li>${esc(game.actors.get(r.credito.ator)?.name ?? "?")}: ${formatarPC(r.credito.cp)} de volta em carta de crédito</li>`);
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: "Devolver o dinheiro" },
    content: `<p>Devolver o pagamento desta venda em <b>${esc(cat?.nome ?? "")}</b>?</p><ul>${linhas.join("")}</ul>
      <p class="rlc-dica">O caixa da loja desconta o que recebeu. Itens, efeitos, encomendas e estoque <b>não</b> voltam sozinhos — tire-os à mão (ou cancele a encomenda na aba Encomendas).</p>`
  });
  if (!ok) return;
  let moedas = 0;
  for (const p of r.pagos ?? []) {
    const a = game.actors.get(p.ator);
    if (!a?.inventory?.addCurrency) continue;
    await a.inventory.addCurrency(emMoedas(p.cp));
    moedas += p.cp;
  }
  if (r.credito?.cp) { const a = game.actors.get(r.credito.ator); if (a && cat) await criarCarta(a, cat, r.credito.cp); }
  if (moedas && caixaAtual(r.loja) && caixaAtual(r.loja).somarVendas !== false) await moverCaixa(r.loja, -moedas).catch(e => console.warn(`${MODULO} | caixa`, e));
  await message.update({ [`flags.${MODULO}.reembolso.feito`]: true });
  ChatMessage.create({ content: `<p><i class="fa-solid fa-rotate-left"></i> ${esc(cat?.dono ?? cat?.nome ?? "A loja")} devolveu ${formatarPC(moedas)}${r.credito?.cp ? ` e ${formatarPC(r.credito.cp)} em crédito` : ""}.</p>`, speaker: { alias: cat?.dono ?? cat?.nome } });
}

/** Entrega uma linha: efeito, item, serviço num item. Devolve a descrição para o chat. */
export async function executarLinha(cat, e, l, { anexos = [] } = {}) {
  const para = game.actors.get(l.para);
  const qtd = l.qtd || 1;
  const nomeQ = `${qtd > 1 ? `${qtd}× ` : ""}${esc(nomeComMaterial(e, l))}`;
  const praQuem = para ? ` para ${esc(para.name)}` : "";
  const tipo = e.tipo ?? "consumo";

  if (tipo === "formula") {
    if (!para) return `${esc(e.nome)}: ninguém para receber`;
    const uuids = [...(e.formulas ?? [])];
    if (!uuids.length && e.item) { const r = await resolverItem(e.item); if (r) uuids.push(r.uuid); }
    if (!uuids.length) return `${esc(e.nome)}${praQuem} — <em>entregar à mão (fórmula não reconhecida)</em>`;
    const atuais = foundry.utils.deepClone(para.system?.crafting?.formulas ?? []);
    const novas = uuids.filter(u => !atuais.some(f => f.uuid === u));
    if (!novas.length) return `${esc(e.nome)}: ${esc(para.name)} já conhecia`;
    await para.update({ "system.crafting.formulas": [...atuais, ...novas.map(uuid => ({ uuid }))] });
    return `${esc(e.nome)}${praQuem} (${novas.length} no livro de fórmulas, aba Fabricação)${e.desc && uuids.length ? "" : ""}`;
  }

  if (tipo === "item") {
    if (!para) return `${nomeQ}: ninguém para receber`;
    let dados;
    if (e.magia) {
      dados = await dadosDeMagia(e.magia, e.nome);
      if (!dados) return `${nomeQ}: não achei a magia ou o pergaminho/varinha no compêndio`;
    } else if (e.item) {
      const r = await resolverItem(e.item);
      const doc = r ? await fromUuid(r.uuid) : null;
      if (!doc) return `${nomeQ}: item não encontrado no compêndio`;
      dados = doc.toObject();
    } else if (e.dados) dados = foundry.utils.deepClone(e.dados);
    else return nomeQ;
    delete dados._id;
    dados.system ??= {};
    dados.system.quantity = (dados.system.quantity ?? 1) * qtd * (e.quantidade ?? 1);
    if (e.bemCuidado) foundry.utils.setProperty(dados, "flags.rotr-durabilidade.bemCuidadoPct", 25);   // o módulo de durabilidade converte em PV temporários
    if (l.material) aplicarMaterialNoItem(dados, l.material);   // material do PF2e + da durabilidade
    const [criado] = await para.createEmbeddedDocuments("Item", [dados]);
    const extras = [];
    for (const x of anexos) {
      const ex = entradaDe(cat, x.entrada);
      if (!ex || !criado) continue;
      extras.push(await executarLinha(cat, ex, { ...x, para: para.id, alvo: criado.id }));
    }
    return `${nomeQ}${praQuem} (na ficha)${extras.length ? `<br>${extras.join("<br>")}` : ""}`;
  }

  if (tipo === "servicoItem") {
    const item = alvoDaLinha(l);
    if (!item) return `${nomeQ}: item não encontrado`;
    const acao = e.acao;
    if (acao === "reparar") {
      if (durabilidade(item).semModulo) return `${esc(item.name)}: o módulo de durabilidade está desligado`;
      if (durabilidade(item).pv <= 0) return `${esc(item.name)} está destruído — precisa ser reforjado`;
      const d = await repararItem(item);
      return `${esc(e.nome)}: ${esc(item.name)} de ${esc(para.name)} restaurado (${d.pv}/${d.max} PV)`;
    }
    if (acao === "reforjar") {
      const d0 = durabilidade(item);
      if (d0.semModulo) return `${esc(item.name)}: o módulo de durabilidade está desligado`;
      if (d0.pv > 0) return `${esc(item.name)} não está destruído — use o Reparo`;
      const d = await reforjarItem(item);
      return `${esc(e.nome)}: ${esc(item.name)} de ${esc(para.name)} foi reforjado (${d.pv}/${d.max} PV)`;
    }
    if (acao === "manutencao") {
      const d0 = durabilidade(item);
      if (d0.semModulo) return `${esc(item.name)}: o módulo de durabilidade está desligado`;
      if (d0.pv <= 0) return `${esc(item.name)} está destruído`;
      const d = await deixarBemCuidado(item, 25);
      return `${esc(e.nome)}: ${esc(item.name)} de ${esc(para.name)} fica <strong>Bem cuidado</strong> (+${d.pvTemp} PV temporários, absorvem o próximo dano)`;
    }
    if (acao === "runa") {
      const r = await gravarRuna(item, e.runa);
      if (!r.ok) return `${esc(e.nome)}: ${esc(item.name)} — ${esc(r.texto)} (nada feito)`;
      return `${esc(e.nome)} gravada em ${esc(item.name)} de ${esc(para.name)}`;
    }
    if (e.efeito) {
      await aplicarEfeito(para, e.efeito, cat, { itemId: item.id, itemNome: item.name });
      return `${esc(e.nome)}: ${esc(item.name)} de ${esc(para.name)} — ${esc(e.efeito.nome)}`;
    }
    return `${esc(e.nome)}: ${esc(item.name)}`;
  }

  // consumo / serviço comum
  if ((l.levar || e.levarSempre) && podeLevar(e)) return criarParaLevar(para, cat, e, qtd);
  if (e.efeito && para) {
    await aplicarEfeito(para, e.efeito, cat);
    return `${nomeQ}${praQuem} — <em>${esc(e.efeito.nome)}</em>`;
  }
  return `${nomeQ}${praQuem}`;
}

/** Cria o efeito do PF2e. Efeitos do mesmo grupo (ex.: "refeicao") se substituem. */
export async function aplicarEfeito(actor, ef, cat, vars = {}) {
  if (!actor) return;
  let def = foundry.utils.deepClone(ef);
  if (vars.itemId) {
    def = JSON.parse(JSON.stringify(def).replaceAll("{itemId}", vars.itemId).replaceAll("{itemNome}", vars.itemNome ?? ""));
  }
  if (def.grupo) {
    const ids = actor.items.filter(i => i.type === "effect" && i.getFlag(MODULO, "lojaGrupo") === def.grupo).map(i => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  }
  const horas = def.horas ?? 8;
  await actor.createEmbeddedDocuments("Item", [{
    name: def.nome, type: "effect", img: def.img ?? cat?.img ?? "icons/svg/upgrade.svg",
    system: {
      description: { value: `<p>${esc(def.texto ?? "")}</p><p><em>${esc(cat?.nome ?? "")}</em></p>` },
      duration: { value: horas, unit: "hours", expiry: "turn-start", sustained: false },
      rules: def.regras ?? [],
      tokenIcon: { show: true }
    },
    flags: { [MODULO]: { lojaGrupo: def.grupo ?? null, loja: cat?.id ?? null } }
  }]);
}

// ---- Encomendas --------------------------------------------------------------
const lerEncomendas = () => foundry.utils.deepClone(game.settings.get(MODULO, "encomendas") ?? {});

/** Quantas unidades saem juntas num período de trabalho (consumíveis: lote de até 4). */
async function loteDe(e) {
  if (e.lote) return Math.max(1, Number(e.lote));
  if (e.tipo !== "item" || !e.item) return 1;
  const ref = await resolverItem(e.item);
  const doc = ref ? await fromUuid(ref.uuid).catch(() => null) : null;
  return doc && ["consumable", "ammo"].includes(doc.type) ? 4 : 1;
}
/** Quando a oficina fica livre (fim da última encomenda fabricada desta loja). */
function oficinaLivre(lojaId, todas) {
  return Object.values(todas).filter(x => x.loja === lojaId && x.fab).reduce((m, x) => Math.max(m, x.prontaEm), game.time.worldTime);
}

/** Dias de oficina de uma linha: lotes × prazo (o do material escolhido, se houver) + o que vai junto. */
async function diasDeOficina(cat, e, l, diasExtra = 0) {
  // No material escolhido, o prazo é o da calculadora de forja para esse material (nível e grau mudam)
  let porLote = e.dias;
  if (l.material) {
    const doc = await docDaEntrada(e);
    const info = aceitaMaterial(e, doc, cat) ? infoMaterial(cat, doc, l.material) : null;
    if (info?.dias) porLote = info.dias;
  }
  const lotes = Math.ceil((l.qtd || 1) / await loteDe(e));
  return { lotes, dias: lotes * porLote + diasExtra };
}

/** Dias que uma encomenda nova espera até a oficina terminar o que já está fazendo. */
export const esperaDaOficina = (cat) => cat?.artesao?.usar && cat.artesao.fila !== false ? Math.max(0, Math.ceil((oficinaLivre(cat.id, lerEncomendas()) - game.time.worldTime) / DIA - 1e-6)) : 0;

/**
 * Cria a encomenda. Fabricada (prazo da oficina): conta por lote (8 consumíveis = 2 lotes = 2× o prazo)
 * e, se a loja tem artesão com fila, começa quando a oficina terminar o que já está fazendo.
 * diasFixos (reposição de estoque comprada fora): prazo corrido, sem lote nem fila.
 */
async function criarEncomenda(cat, e, l, pedido, { anexos = [], diasExtra = 0, diasFixos = null, prazo = null } = {}) {
  const todas = lerEncomendas();
  const id = foundry.utils.randomID();
  const para = game.actors.get(l.para);
  const qtd = l.qtd || 1;
  const fab = diasFixos == null && !!e.dias;
  let dias, lotes = 1;
  if (fab) { ({ lotes, dias } = await diasDeOficina(cat, e, l, diasExtra)); if (prazo) dias = prazo.dias; }
  else dias = (diasFixos ?? e.dias ?? 0) + diasExtra;
  const comFila = fab && !!cat.artesao?.usar && cat.artesao.fila !== false;
  const inicio = comFila ? oficinaLivre(cat.id, todas) : game.time.worldTime;
  const prontaEm = inicio + dias * DIA;
  const total = Math.max(0, Math.ceil((prontaEm - game.time.worldTime) / DIA - 1e-6));
  const nomesAnexos = anexos.map(x => entradaDe(cat, x.entrada)?.nome).filter(Boolean);
  todas[id] = {
    id, loja: cat.id, entrada: e.id, nome: nomeComMaterial(e, l) + (nomesAnexos.length ? ` + ${nomesAnexos.join(", ")}` : ""), linha: l, anexos, uid: pedido.uid, combinado: textoPrazo(prazo),
    criadaEm: game.time.worldTime, prontaEm, dias: total, fab
  };
  await game.settings.set(MODULO, "encomendas", todas);
  const det = [lotes > 1 ? `${lotes} lotes` : "", inicio > game.time.worldTime ? "depois do que já está na oficina" : "", esc(textoPrazo(prazo))].filter(Boolean).join(", ");
  return `${qtd > 1 ? `${qtd}× ` : ""}${esc(todas[id].nome)}${para ? ` para ${esc(para.name)}` : ""} — encomenda, pronta em ${total} dia(s)${det ? ` <em>(${det})</em>` : ""}`;
}

/** Mestre: muda o prazo de uma encomenda (dias a mais ou a menos). */
export async function ajustarPrazo(id, dias) {
  const todas = lerEncomendas();
  const x = todas[id];
  if (!x) return;
  x.prontaEm = Math.max(game.time.worldTime, x.prontaEm + dias * DIA);
  x.avisada = x.prontaEm <= game.time.worldTime ? x.avisada : false;
  await game.settings.set(MODULO, "encomendas", todas);
  avisarProntas();
}

/** Avisa no chat (uma vez) as encomendas que ficaram prontas. */
export async function avisarProntas() {
  if (!(game.users.activeGM?.isSelf ?? game.user.isGM)) return;
  const todas = lerEncomendas();
  const agora = game.time.worldTime;
  const prontas = Object.values(todas).filter(x => x.prontaEm <= agora && !x.avisada);
  if (!prontas.length) return;
  for (const x of prontas) {
    x.avisada = true;
    const cat = loja(x.loja);
    const para = game.actors.get(x.linha?.para);
    const donos = para ? game.users.filter(u => !u.isGM && para.testUserPermission(u, "OWNER")).map(u => u.id) : [];
    await ChatMessage.create({
      content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-bell"></i> Encomenda pronta — ${esc(cat?.nome ?? "")}</h3>
        <p>${esc(x.nome)}${para ? ` para <strong>${esc(para.name)}</strong>` : ""} está pronta para buscar.</p>
        <p><button type="button" data-rotr-loja="${esc(x.loja)}"><i class="fa-solid fa-store"></i> Abrir a loja</button></p></div>`,
      speaker: { alias: cat?.dono ?? cat?.nome ?? "Loja" },
      whisper: [...new Set([x.uid, ...donos, ...game.users.filter(u => u.isGM).map(u => u.id)])].filter(Boolean)
    });
  }
  await game.settings.set(MODULO, "encomendas", todas);
}

export function encomendasDaLoja(lojaId, uid = null) {
  return Object.values(game.settings.get(MODULO, "encomendas") ?? {})
    .filter(x => x.loja === lojaId && (!uid || x.uid === uid))
    .map(x => {
      const falta = Math.ceil((x.prontaEm - game.time.worldTime) / DIA);
      const para = game.actors.get(x.linha?.para);
      return { ...x, para: para?.name ?? "", falta: Math.max(0, falta), pronta: falta <= 0 };
    })
    .sort((a, b) => a.prontaEm - b.prontaEm);
}

export async function entregarEncomenda(id) {
  const todas = lerEncomendas();
  const x = todas[id];
  if (!x) return;
  const cat = loja(x.loja);
  const e = entradaDe(cat, x.entrada);
  const txt = e ? await executarLinha(cat, { ...e, bemCuidado: e.bemCuidado ?? true }, x.linha, { anexos: x.anexos ?? [] }) : x.nome;
  delete todas[id];
  await game.settings.set(MODULO, "encomendas", todas);
  ChatMessage.create({ content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-box-open"></i> Encomenda pronta — ${esc(cat?.nome)}</h3><p>${txt}</p></div>`, speaker: { alias: cat?.dono ?? cat?.nome } });
}

export async function cancelarEncomenda(id) {
  const todas = lerEncomendas();
  delete todas[id];
  await game.settings.set(MODULO, "encomendas", todas);
  ui.notifications.info("Encomenda cancelada (devolva as moedas à mão, se for o caso).");
}
