// Janela do saque: corpos e baús à esquerda; o que há em cada um à direita.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { alvos, alvoDe, podeAbrir, conteudo, acoesDe, destinos, preparar, liberar, mudarCorpo, porItem, pegar, dividirMoedas, pedirEssencia, esfolar, recolher, somaDoDia, nivelDoGrupo, grupo } from "./mesa.js";
import { emCobre, textoMoedas, TESOURO_NIVEL, QUANTO } from "./regras.js";
import { LUGARES, TIPOS } from "./tabelas.js";
import { pericias, cozinheiros, destrinchar } from "../cozinha/mesa.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), po = (n) => `${(Math.round(n * 100) / 100).toLocaleString("pt-BR")} po`;

class Saque extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-saque", classes: ["rotr-saque"], position: { width: 780, height: 600 }, window: { title: "Saque", icon: "fa-solid fa-sack", resizable: true } };
  foco = null; extra = null; destino = null; ocupado = false;
  lista() { const l = alvos(); if (this.extra && !l.some(x => x.uuid === this.extra)) { const x = alvoDe(fromUuidSync(this.extra)); if (podeAbrir(x)) l.push(x); } return l; }
  async _renderHTML() {
    const gm = game.user.isGM, l = this.lista(), x = l.find(y => y.uuid === this.foco) ?? l[0] ?? null; this.foco = x?.uuid ?? null; const ds = destinos(); if (!ds.some(d => d.id === this.destino)) this.destino = ds[0]?.id ?? null;
    const lado = l.map(y => { const c = conteudo(y, gm), n = c.itens.filter(i => !i.fora).length + (emCobre(c.moedas) ? 1 : 0); return `<a class="sq-alvo ${y === x ? "on" : ""} ${gm && !y.aberto ? "fechado" : ""}" data-faz="ver" data-uuid="${h(y.uuid)}"><img src="${h(y.img)}" alt=""><span><b>${h(y.nome)}</b><small>${gm ? (y.aberto ? "liberado" : y.tipo === "corpo" && !y.pronto ? "a preparar" : "fechado") + " · " : ""}${n ? `${n} ${n > 1 ? "coisas" : "coisa"}` : "vazio"}</small></span></a>`; }).join("");
    return `<div class="sq"><nav class="sq-lado">${lado || `<p class="sq-vazio">${gm ? "Nenhum corpo caído nem baú nesta cena." : "Nada para revistar agora."}</p>`}</nav><section class="sq-corpo">${x ? this.miolo(x, gm, ds) : ""}</section>${gm ? this.rodape(l) : ""}</div>`;
  }
  miolo(x, gm, ds) {
    const c = conteudo(x, gm), ac = acoesDe(x), moedas = emCobre(c.moedas) ? textoMoedas(c.moedas) : "", total = c.itens.filter(i => !i.fora).reduce((s, i) => s + (i.total ?? 0), 0), tem = c.itens.some(i => !i.fora) || moedas;
    const cab = gm ? `<div class="sq-mestre">${x.tipo === "corpo" ? `<button type="button" data-faz="preparar" data-tooltip="Sorteia moedas e bugigangas deste corpo"><i class="fa-solid fa-dice"></i> ${x.pronto && (emCobre(x.f?.moedas) || x.f?.itens?.length) ? "Sortear de novo" : "Sortear"}</button><button type="button" data-faz="fichaCorpo"><i class="fa-solid fa-table-list"></i> Ficha</button>` : `<button type="button" data-faz="ficha"><i class="fa-solid fa-table-list"></i> Ficha do PF2e</button>`}<button type="button" data-faz="${x.aberto ? "fechar" : "liberar"}" class="${x.aberto ? "" : "forte"}"><i class="fa-solid ${x.aberto ? "fa-lock" : "fa-lock-open"}"></i> ${x.aberto ? "Fechar para os jogadores" : "Liberar para os jogadores"}</button></div>` : "";
    return `<header><img src="${h(x.img)}" alt="" data-faz="ampliar"><div><h2>${h(x.nome)}</h2><small>${total ? `Itens somam ${po(total)}` : tem ? "" : gm && x.tipo === "corpo" && !x.pronto ? "Ainda não sorteado" : "Nada nos bolsos"}</small>${ac.length ? `<div class="sq-acoes">${ac.map(a => `<button type="button" data-faz="${a.trava && gm ? "liberarCarne" : a.id}" ${a.feito || (a.trava && !gm) ? "disabled" : ""} data-tooltip="${h(a.feito ? "Já foi feito" : a.trava ? (gm ? "Esta criatura pensa. Clique para permitir que seja destrinchada" : "Esta criatura pensa: só o Mestre permite") : a.dica)}"><i class="fa-solid ${a.icone}"></i> ${a.trava && gm ? "Permitir carne" : a.nome}${a.feito ? ` <i class="fa-solid fa-check"></i>` : gm && a.cd ? ` <small>CD ${a.cd}</small>` : ""}</button>`).join("")}</div>` : ""}</div></header>${cab}
      <div class="sq-para"><label>Vai para <select name="destino">${ds.map(d => `<option value="${d.id}" ${d.id === this.destino ? "selected" : ""}>${h(d.id === grupo()?.id ? "Estoque do grupo" : d.name)}</option>`).join("")}</select></label><button type="button" class="forte" data-faz="tudo" ${tem && ds.length ? "" : "disabled"}><i class="fa-solid fa-hands"></i> Pegar tudo</button></div>
      <div class="sq-itens">${moedas ? `<div class="sq-item moedas"><img src="icons/commodities/currency/coins-assorted-mix-copper-silver-gold.webp" alt=""><span><b>${moedas}</b></span><button type="button" data-faz="dividir" data-tooltip="Partes iguais para os personagens do grupo">Dividir</button><button type="button" data-faz="pegar" data-chave="moedas">Pegar</button>${gm ? `<a data-faz="moedas" data-tooltip="Mudar as moedas"><i class="fa-solid fa-pen"></i></a>` : ""}</div>` : gm && x.tipo === "corpo" && x.pronto ? `<a class="sq-mais" data-faz="moedas"><i class="fa-solid fa-coins"></i> Pôr moedas</a>` : ""}
      ${c.itens.map(i => `<div class="sq-item ${i.fora ? "fora" : ""}"><img src="${h(i.img)}" alt="" ${i.uuid ? `data-faz="item" data-uuid="${h(i.uuid)}"` : ""}><span><b>${i.qtd > 1 ? `${i.qtd}× ` : ""}${h(i.nome)}</b><small>${[i.desc && h(i.desc), i.dentro && `${i.dentro} dentro`, i.total ? po(i.total) : "", i.fora && "escondido dos jogadores"].filter(Boolean).join(" · ")}</small></span>${i.fora ? "" : `<button type="button" data-faz="pegar" data-chave="${h(i.chave)}" data-qtd="${i.qtd}" ${ds.length ? "" : "disabled"}>Pegar</button>`}${gm ? (i.gerado ? `<a data-faz="tirar" data-chave="${h(i.chave)}" data-tooltip="Tirar do saque"><i class="fa-solid fa-xmark"></i></a>` : x.tipo === "corpo" ? `<a data-faz="olho" data-chave="${h(i.chave)}" data-tooltip="${i.fora ? "Mostrar" : "Esconder dos jogadores"}"><i class="fa-solid ${i.fora ? "fa-eye-slash" : "fa-eye"}"></i></a>` : "") : ""}</div>`).join("")}
      ${gm ? `<p class="sq-dica">Solte aqui um item de um compêndio ou da lista para acrescentar.</p>` : ""}</div>`;
  }
  rodape(l) {
    const n = nivelDoGrupo(), s = somaDoDia(), falta = l.filter(x => x.tipo === "corpo" && !x.aberto).length;
    return `<footer class="sq-pe"><label data-tooltip="Quanto o módulo sorteia nos corpos: moedas, bugigangas e couro">Quantidade <select name="quanto">${Object.entries(QUANTO).map(([k, q]) => `<option value="${k}" ${k === game.settings.get(MODULO, "saqueQuanto") ? "selected" : ""}>${q.nome}</option>`).join("")}</select></label><label>Lugar <select name="lugar">${Object.entries(LUGARES).map(([k, v]) => `<option value="${k}" ${k === game.settings.get(MODULO, "saqueLugar") ? "selected" : ""}>${v}</option>`).join("")}</select></label><button type="button" data-faz="minhas"><i class="fa-solid fa-list"></i> Minhas bugigangas</button><small data-tooltip="O que o módulo sorteou nos corpos liberados e o valor das Pedras de Essência que eles podem dar. O que já estava nas fichas não entra na conta.">Hoje: ${po(s.po)}${s.pedras ? ` e até ${po(s.pedras)} em pedras` : ""}. Tesouro do nível ${n} inteiro: ${po(TESOURO_NIVEL[Math.min(20, Math.max(1, n))])}</small><button type="button" class="forte" data-faz="todos" ${falta ? "" : "disabled"}><i class="fa-solid fa-lock-open"></i> Liberar todos (${falta})</button></footer>`;
  }
  /** O Mestre abriu um corpo ainda não sorteado: já sorteia (fica fechado para os jogadores). */
  _onRender(c, o) { super._onRender?.(c, o); const x = game.user.isGM && !this.ocupado ? this.atual() : null; if (x?.tipo === "corpo" && !x.pronto) { this.ocupado = true; preparar(x).catch(e => console.error("rotr | saque", e)).finally(() => { this.ocupado = false; if (this.rendered) this.render(); }); } }
  _replaceHTML(r, c) { const y = [".sq-lado", ".sq-itens"].map(s => c.querySelector(s)?.scrollTop ?? 0); c.innerHTML = r; [".sq-lado", ".sq-itens"].forEach((s, i) => { const e = c.querySelector(s); if (e) e.scrollTop = y[i]; }); }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element;
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-faz]"); if (!b || b.disabled) return; e.preventDefault(); this.fazer(b); });
    el.addEventListener("change", async (e) => { if (e.target.name === "destino") this.destino = e.target.value; if (e.target.name === "quanto") await game.settings.set(MODULO, "saqueQuanto", e.target.value); if (e.target.name === "lugar") await game.settings.set(MODULO, "saqueLugar", e.target.value); });
    el.addEventListener("dragover", (e) => { if (game.user.isGM) e.preventDefault(); });
    el.addEventListener("drop", async (e) => { if (!game.user.isGM) return; e.preventDefault(); const d = foundry.applications.ux.TextEditor.implementation.getDragEventData(e), i = d?.type === "Item" ? await fromUuid(d.uuid) : null, x = this.atual(); if (!i?.isOfType?.("physical") || !x) return ui.notifications.warn("Solte aqui um item físico."); await porItem(x, i); this.render(); });
  }
  atual() { return this.foco ? alvoDe(fromUuidSync(this.foco)) : null; }
  async fazer(b) {
    const f = b.dataset.faz; if (f === "ver") { this.foco = b.dataset.uuid; return this.render(); }
    if (f === "item") return (await fromUuid(b.dataset.uuid))?.sheet?.render(true); if (f === "minhas") return minhas();
    const x = this.atual(); if (!x && f !== "todos") return this.render(); if (f === "ampliar") return game.modules.get(MODULO).api.zoom?.abrir?.(x.img, x.nome); if (f === "ficha") return fichaDoSistema(x.a); if (f === "fichaCorpo") return x.a.sheet.render(true); if (this.ocupado) return; this.ocupado = true;
    try {
      if (f === "preparar") await preparar(x, true); else if (f === "liberar") await liberar([x]); else if (f === "fechar") await liberar([x], false); else if (f === "todos") await liberar(this.lista().filter(y => y.tipo === "corpo"));
      else if (f === "olho") await mudarCorpo(x, d => { const id = b.dataset.chave.slice(2); d.fora = d.fora.includes(id) ? d.fora.filter(z => z !== id) : [...d.fora, id]; });
      else if (f === "tirar") await mudarCorpo(x, d => { d.itens = d.itens.filter(z => z.id !== b.dataset.chave.slice(2)); });
      else if (f === "moedas") await this.moedas(x);
      else if (f === "tudo") await pegar(x, "tudo", this.destino); else if (f === "dividir") await dividirMoedas(x);
      else if (f === "pegar") { const q = Number(b.dataset.qtd) > 1 ? await quantos(Number(b.dataset.qtd)) : 1; if (q) await pegar(x, [b.dataset.chave], this.destino, q); }
      else if (f === "essencia") await pedirEssencia(x);
      else if (f === "liberarCarne") await x.token.setFlag(MODULO, "cozinhaLiberado", true);
      else if (f.startsWith("glandula:")) { const r = await quem("Recolher", "glandula"); if (r) await recolher(x, f.slice(9), r.a, r.p); }
      else if (f === "carne" || f === "couro") { const r = await quem(f === "carne" ? "Destrinchar" : "Esfolar"); if (r) f === "carne" ? await destrinchar(x.uuid, r.a, r.p, false) : await esfolar(x, r.a, r.p); }
    } catch (e) { console.error("rotr | saque", e); ui.notifications.error(e.message); } finally { this.ocupado = false; if (this.rendered) this.render(); }
  }
  async moedas(x) {
    const m = x.f?.moedas ?? {}, r = await DialogV2.prompt({ window: { title: "Moedas" }, classes: ["rotr-dlg"], rejectClose: false, content: [["gp", "Ouro"], ["sp", "Prata"], ["cp", "Cobre"]].map(([k, n]) => `<div class="form-group"><label>${n}</label><input type="number" name="${k}" min="0" value="${m[k] ?? 0}"></div>`).join(""), ok: { label: "Gravar", callback: (e, b) => Object.fromEntries(["gp", "sp", "cp"].map(k => [k, Math.max(0, Math.floor(Number(b.form.elements[k].value) || 0))])) } });
    if (r) await mudarCorpo(x, d => { d.moedas = r; });
  }
  _onClose(o) { super._onClose(o); if (janela === this) janela = null; }
}
const quantos = (max) => DialogV2.prompt({ window: { title: "Quantos?" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>De 1 a ${max}</label><input type="number" name="q" min="1" max="${max}" value="${max}" autofocus></div>`, ok: { label: "Pegar", callback: (e, b) => Number(b.form.elements.q.value) || 0 } });
async function quem(titulo, para = "corte") {
  const l = cozinheiros().flatMap(a => pericias(a, para).slice(0, 2).map(p => ({ a, p }))).sort((x, y) => y.p.mod - x.p.mod); if (!l.length) return void ui.notifications.warn("Nenhum personagem seu pode fazer isso."); if (l.length === 1) return { a: l[0].a, p: l[0].p.id };
  const i = await DialogV2.prompt({ window: { title: titulo }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Quem faz</label><select name="q">${l.map((z, k) => `<option value="${k}">${h(z.a.name)}: ${h(z.p.nome)} ${z.p.mod >= 0 ? "+" : ""}${z.p.mod}</option>`).join("")}</select></div>`, ok: { label: "Rolar", callback: (e, b) => b.form.elements.q.value } }); return i == null ? null : { a: l[i].a, p: l[i].p.id };
}
export async function minhas() {
  const r = await DialogV2.prompt({ window: { title: "Minhas bugigangas", icon: "fa-solid fa-list" }, classes: ["rotr-dlg"], position: { width: 560 }, rejectClose: false, content: `<p>Uma por linha: <b>Nome | descrição | valor em po</b>. Só o nome já serve.</p><p>Para um grupo só, ponha antes uma linha com <b>#</b>: ${[...Object.keys(TIPOS), ...Object.keys(LUGARES).filter(Boolean)].map(k => `#${k}`).join(", ")}.</p><p><a class="rotr-guia-link" data-guia-ia="bugigangas"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p><textarea name="t" rows="12" placeholder="Relógio parado | Marca sempre meia-noite | 2&#10;# gente&#10;Carta de amor | Sem assinatura">${h(game.settings.get(MODULO, "saqueMinhas"))}</textarea>`, ok: { label: "Gravar", callback: (e, b) => b.form.elements.t.value } });
  if (r != null) await game.settings.set(MODULO, "saqueMinhas", r);
}
/** A ficha de saque do PF2e, para o Mestre e para as lojas do sistema. */
export function fichaDoSistema(a) { const C = CONFIG.Actor.sheetClasses.loot?.["pf2e.LootSheetPF2e"]?.cls; return C ? new C(a, { editable: a.isOwner }).render(true) : null; }
let janela = null;
export function abrirSaque(uuid = null) { if (janela?.rendered && !uuid) { janela.close(); return null; } janela ??= new Saque(); if (uuid) janela.foco = janela.extra = uuid; janela.render({ force: true }); return janela; }
export const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && !janela.ocupado) janela.render(); }, 150);
