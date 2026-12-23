// =============================================================================
// Lojas — o caixa do mercador (só o Mestre vê): quanto ele tem para comprar dos
// jogadores. Sobe um tanto por dia de jogo até um teto. Nada fica rodando: o
// valor atual é calculado na hora, a partir da última anotação.
// Pode ficar negativo (a loja deve ao grupo).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { loja, formatarPC, emMoedas, personagensDoGrupo, esc } from "./dados.js";

const { DialogV2 } = foundry.applications.api;
const DIA = 86400;
export const CAIXA_PADRAO = { usar: false, valor: 0, max: 0, porDia: 0, marca: 0, somarVendas: true };

export function registrarCaixa(aoMudar) {
  game.settings.register(MODULO, "caixas", { scope: "world", config: false, type: Object, default: {}, onChange: aoMudar });
}
const lerTodos = () => foundry.utils.deepClone(game.settings.get(MODULO, "caixas") ?? {});
export const caixaBruto = (id) => ({ ...CAIXA_PADRAO, ...((game.settings.get(MODULO, "caixas") ?? {})[id] ?? {}) });

/** Valor de agora (em pc), com o que entrou pelos dias passados. */
export function caixaAtual(id) {
  const c = caixaBruto(id);
  if (!c.usar) return null;
  let valor = c.valor, dias = 0;
  if (c.porDia > 0 && valor < c.max) {
    dias = Math.max(0, Math.floor((game.time.worldTime - (c.marca ?? 0)) / DIA));
    valor = Math.min(c.max, valor + dias * c.porDia);
  }
  return { ...c, atual: valor, dias };
}

async function gravar(id, c) {
  const todos = lerTodos();
  todos[id] = { ...CAIXA_PADRAO, ...c };
  await game.settings.set(MODULO, "caixas", todos);
}

/** Muda um campo do caixa (valores em pc), guardando o que já entrou pelos dias. */
export async function ajustarCaixa(id, patch) {
  const c = caixaAtual(id) ?? { ...caixaBruto(id), atual: caixaBruto(id).valor };
  const base = { usar: c.usar, valor: c.atual, max: c.max, porDia: c.porDia, somarVendas: c.somarVendas, marca: game.time.worldTime };
  await gravar(id, { ...base, ...patch });
}

/** Soma (ou tira) do caixa, já contando os dias passados. */
export async function moverCaixa(id, deltaCp) {
  const c = caixaAtual(id);
  if (!c) return null;
  const novo = c.atual + Math.round(deltaCp);
  await gravar(id, { ...c, valor: novo, marca: game.time.worldTime });
  return novo;
}

const po = (cp) => Math.round(cp) / 100;
const dePO = (v) => Math.round((Number(String(v ?? "").replace(",", ".")) || 0) * 100);
const fmt = (cp) => cp < 0 ? `−${formatarPC(-cp)}` : formatarPC(cp);
export const textoCaixa = (id) => { const c = caixaAtual(id); return c ? fmt(c.atual) : null; };

/** Janela do caixa: ajustar valores e registrar compra de um jogador. */
export async function abrirCaixa(id) {
  const cat = loja(id);
  const c = caixaAtual(id) ?? { ...CAIXA_PADRAO, atual: 0 };
  const pcs = personagensDoGrupo();
  const res = await DialogV2.wait({
    window: { title: `Caixa — ${cat?.dono ?? cat?.nome ?? id}`, icon: "fa-solid fa-coins" },
    classes: ["rotr-dlg"], position: { width: 520 },
    content: `<div class="rotr-form rotr-caixa">
      <p class="rotr-caixa-agora">Agora: <b>${fmt(c.atual)}</b>${c.usar && c.atual < c.max && c.porDia ? ` <small>(sobe ${formatarPC(c.porDia)} por dia até ${formatarPC(c.max)})</small>` : ""}${c.atual < 0 ? ` <small>— está devendo</small>` : ""}</p>
      <label class="rotr-marca"><input type="checkbox" name="usar" ${c.usar ? "checked" : ""}> Contar o dinheiro deste mercador</label>
      <div class="rotr-caixa-grade">
        <label>Tem agora (po) <input type="number" name="valor" step="any" value="${po(c.atual)}"></label>
        <label>Teto (po) <input type="number" name="max" step="any" min="0" value="${po(c.max)}"></label>
        <label>Ganha por dia (po) <input type="number" name="porDia" step="any" min="0" value="${po(c.porDia)}"></label>
      </div>
      <label class="rotr-marca"><input type="checkbox" name="somarVendas" ${c.somarVendas !== false ? "checked" : ""}> O que os jogadores pagam na loja entra no caixa</label>
      <fieldset><legend><i class="fa-solid fa-hand-holding-dollar"></i> Comprar de um jogador (opcional)</legend>
        <div class="rotr-caixa-grade">
          <label>De <select name="de"><option value="">—</option>${pcs.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select></label>
          <label>Paga (po) <input type="number" name="paga" step="any" min="0" value=""></label>
          <label>O quê <input type="text" name="oque" placeholder="ex.: 3 poções de cura"></label>
        </div>
        <label class="rotr-marca"><input type="checkbox" name="moedas" checked> Pôr as moedas na ficha do personagem</label>
        <label class="rotr-marca"><input type="checkbox" name="anunciar" checked> Avisar no chat</label>
      </fieldset></div>`,
    buttons: [
      { action: "ok", label: "Salvar", icon: "fa-solid fa-check", default: true,
        callback: (e, btn) => {
          const f = btn.form.elements;
          return { usar: f.usar.checked, valor: dePO(f.valor.value), max: dePO(f.max.value), porDia: dePO(f.porDia.value), somarVendas: f.somarVendas.checked,
            de: f.de.value, paga: dePO(f.paga.value), oque: f.oque.value.trim(), moedas: f.moedas.checked, anunciar: f.anunciar.checked };
        } },
      { action: "nao", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!res || res === "nao") return;
  let valor = res.valor;
  if (res.de && res.paga > 0) {
    const a = game.actors.get(res.de);
    if (res.paga > valor) ui.notifications.warn(`O mercador só tinha ${fmt(valor)} — ficou devendo.`);
    valor -= res.paga;
    if (res.moedas && a?.inventory?.addCurrency) await a.inventory.addCurrency(emMoedas(res.paga));
    if (res.anunciar) ChatMessage.create({
      content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-hand-holding-dollar"></i> ${esc(cat?.nome ?? "")}</h3>
        <p>${esc(cat?.dono ?? cat?.nome ?? "")} compra${res.oque ? ` <b>${esc(res.oque)}</b>` : ""} de <strong>${esc(a?.name ?? "?")}</strong> por <b>${formatarPC(res.paga)}</b>${res.moedas ? "" : " <em>(moedas por fora)</em>"}.</p></div>`,
      speaker: { alias: cat?.dono ?? cat?.nome }
    });
  }
  await gravar(id, { usar: res.usar, valor, max: res.max, porDia: res.porDia, somarVendas: res.somarVendas, marca: game.time.worldTime });
}

/** Pedido pago na loja: entra no caixa (se ligado). */
export async function venderNoCaixa(id, totalCp) {
  const c = caixaAtual(id);
  if (!c || c.somarVendas === false || !totalCp) return;
  await moverCaixa(id, totalCp);
}

/** Ao importar uma ficha de mercador com moedas. */
export async function iniciarCaixa(id, cp) {
  const c = caixaBruto(id);
  await gravar(id, { ...c, usar: true, valor: cp, max: Math.max(c.max, cp), porDia: c.porDia || Math.round(cp / 30 / 100) * 100, marca: game.time.worldTime });
}
