// =============================================================================
// Ficha do grupo (Regras da Casa) — ficha trocável do ator de grupo do PF2e.
// Abas: Grupo, Estoque, Viagem, Conquistas, Aflições.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { personagensDe, companheirosDe, salvarCompanheiros, cartaoPersonagem, cartaoCompanheiro, donoProvavel, tipoDoCompanheiro, resumoDoGrupo } from "./dados.js";
import { trocarOrdem } from "./calculos.js";
import { xpDaFicha, historico, aMao, subir, voltar } from "./xp.js";
import { compartimentos, itensAgrupados, textoMoedas, cartasDoGrupo, viagem, conquistasDe, conquistasSeparadas, migrarConquistas, aflicoes, imprimirInventario, moedasComImagem, calculadora, atividadesDeFolga, folgaDoGrupo } from "./abas.js";
import { viagensAtivas, irParaViagem, encerrarViagem } from "../viagem/ativa.js";
import { simbolos, usarSimbolo, tamanhoDoSimbolo, escolherImagem } from "./simbolo.js";
import { moverItem, passarHeroi, definirVigilia, definirFolga, fichasDoGrupo } from "./acoes.js";

const { HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const FP = () => foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

// ---- Tooltip com a descrição da ação (exploração e folga) ----
const descricoes = new Map();
async function mostrarDescricao(alvo) {
  const uuid = alvo.dataset.desc;
  if (!uuid) return;
  if (!descricoes.has(uuid)) {
    const item = await fromUuid(uuid).catch(() => null);
    let html = item?.system?.description?.value ?? "";
    html = await (foundry.applications.ux?.TextEditor?.implementation ?? TextEditor).enrichHTML(html, { relativeTo: item, secrets: false });
    const acoes = item?.system?.actionType?.value === "action" && item.system.actions?.value ? ` · ${item.system.actions.value} ação(ões)` : "";
    const tracos = (item?.system?.traits?.value ?? []).map(t => game.i18n.localize(CONFIG.PF2E?.actionTraits?.[t] ?? CONFIG.PF2E?.featTraits?.[t] ?? t)).join(", ");
    descricoes.set(uuid, `<div class="rotr-tip-acao"><h4>${foundry.utils.escapeHTML(item?.name ?? "")}${acoes}</h4>${tracos ? `<p class="tr">${foundry.utils.escapeHTML(tracos)}</p>` : ""}${html || "<p><em>Sem descrição.</em></p>"}</div>`);
  }
  if (!alvo.matches(":hover")) return;
  const div = document.createElement("div");
  div.innerHTML = descricoes.get(uuid);
  game.tooltip.activate(alvo, { html: div, direction: "UP", cssClass: "rotr-tip" });
}

export class FichaGrupo extends HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["rotr-grupo"],
    position: { width: 940, height: 760 },
    window: { resizable: true, icon: "fa-solid fa-people-group" },
    actions: {
      aba: FichaGrupo.#aba, abrirFicha: FichaGrupo.#abrirFicha, atalho: FichaGrupo.#atalho,
      importarCompanheiros: FichaGrupo.#importarCompanheiros, tirarCompanheiro: FichaGrupo.#tirarCompanheiro, fichaPF2e: FichaGrupo.#fichaPF2e,
      passarHeroi: FichaGrupo.#passarHeroi,
      comp: FichaGrupo.#comp, abrirRecipiente: FichaGrupo.#abrirRecipiente, pegar: FichaGrupo.#pegar, mandar: FichaGrupo.#mandar,
      comer: FichaGrupo.#comer, verItem: FichaGrupo.#verItem, apagarItem: FichaGrupo.#apagarItem,
      moedasMais: FichaGrupo.#moedasMais, moedasMenos: FichaGrupo.#moedasMenos, dividirMoedas: FichaGrupo.#dividirMoedas, imprimir: FichaGrupo.#imprimir,
      atividade: FichaGrupo.#atividade, maisTurno: FichaGrupo.#maisTurno, menosTurno: FichaGrupo.#menosTurno,
      novaConquista: FichaGrupo.#novaConquista, editarConquista: FichaGrupo.#editarConquista, apagarConquista: FichaGrupo.#apagarConquista, moverConquista: FichaGrupo.#moverConquista,
      ampliar: FichaGrupo.#ampliar, rolar: FichaGrupo.#rolar, verPericias: FichaGrupo.#verPericias, grupoItens: FichaGrupo.#grupoItens,
      moverMembro: FichaGrupo.#moverMembro, tirarMembro: FichaGrupo.#tirarMembro, folgaFazer: FichaGrupo.#folgaFazer, avancarRelogio: FichaGrupo.#avancarRelogio,
      verViagem: (ev, el) => irParaViagem(el.dataset.id), andarViagem: (ev, el) => irParaViagem(el.dataset.id, "dia"), encerrarViagem: (ev, el) => encerrarViagem(el.dataset.id),
      simbolo: function (ev, el) { return usarSimbolo(this.actor, el.dataset.src); }, simboloTamanho: function (ev, el) { return tamanhoDoSimbolo(this.actor, el.dataset.tamanho); }, outroSimbolo: function () { return escolherImagem(this.actor); },
      xpMais: function () { return aMao(this.actor); }, xpNivel: function () { return subir(this.actor); }, xpVoltar: function () { return voltar(this.actor); }
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-grupo/templates/grupo.hbs`, scrollable: [".rg-corpo", ".rg-lista"] } };

  aba = "grupo";
  compId = null;
  busca = "";
  abertos = new Set();
  fechados = new Set();
  pericias = false;
  calc = {};

  get title() { return this.actor?.name ?? "Grupo"; }

  async _prepareContext() {
    const party = this.actor, gm = game.user.isGM;
    if (gm) migrarConquistas(party).catch(() => {});
    const membros = personagensDe(party);
    const niveis = membros.map(a => Number(a.level) || 0);
    const api = game.modules.get(MODULO).api, harrower = ligada("harrow") && membros.some(m => api?.harrow?.harrowerDe?.(m)?.dedicacao || api?.harrow?.harrowerDe?.(m)?.ritual);
    const atalhos = [...(api?.barra?.lista?.() ?? []).map(x => ({ id: x.k, icone: x.icone.replace("fa-solid ", ""), nome: x.nome, soMestre: x.soMestre })), ...(harrower ? [{ id: "harrow", icone: "fa-diamond", nome: "Baralho Harrow" }] : [])].sort((a, b) => !!a.soMestre - !!b.soMestre);
    const rotas = ["grupo", "viagem"].includes(this.aba) ? viagensAtivas() : [];
    const ctx = {
      rotas,
      gm, xp: gm ? { ...xpDaFicha(party), dica: historico(party) || "Nada somado ainda" } : null, aba: this.aba, nome: party.name, img: party.img,
      nivelMedio: niveis.length ? Math.round(niveis.reduce((s, n) => s + n, 0) / niveis.length) : "—",
      nPersonagens: membros.length, nComp: companheirosDe(party).length, atalhos,
      moedasTopo: moedasComImagem(party), podeImprimir: gm || game.settings.get(MODULO, "imprimirJogadores"),
      abas: [["grupo", "fa-people-group", "Grupo"], ["estoque", "fa-sack", "Estoque"], ["viagem", "fa-route", "Viagem"], ["folga", "fa-mug-saucer", "Folga"], ["conquistas", "fa-trophy", "Conquistas"], ["aflicoes", "fa-skull-crossbones", "Aflições"]]
        .map(([id, icone, nome]) => ({ id, icone, nome, ativa: id === this.aba }))
    };
    if (this.aba === "grupo") {
      const troca = game.settings.get(MODULO, "heroiTroca");
      Object.assign(ctx, {
        personagens: membros.map(a => ({ ...cartaoPersonagem(a), podePassar: (gm || (troca && a.isOwner)) && (a.system.resources?.heroPoints?.value ?? 0) > 0 && membros.length > 1 })),
        companheiros: companheirosDe(party).map(cartaoCompanheiro),
        donos: membros.map(a => ({ id: a.id, nome: a.name })),
        resumo: resumoDoGrupo(membros), verPericias: this.pericias, nMembros: membros.length,
        podeImportar: gm && game.actors.some(a => a.type === "party" && a.id !== party.id && (a.members ?? []).some(m => m.type !== "character"))
      });
    } else if (this.aba === "estoque") {
      const comps = compartimentos(party);
      if (!comps.some(c => c.id === this.compId)) this.compId = party.id;
      const atual = game.actors.get(this.compId);
      const grupos = itensAgrupados(atual, this.busca);
      const marcarAbertos = (l) => l.forEach(i => { i.aberto = this.abertos.has(i.id) || !!this.busca; marcarAbertos(i.filhos); });
      grupos.forEach(g => { marcarAbertos(g.itens); g.fechado = this.fechados.has(g.id) && !this.busca; g.n = g.itens.length; });
      Object.assign(ctx, {
        comps: comps.map(c => ({ ...c, ativo: c.id === this.compId })), grupos, busca: this.busca,
        noEstoque: this.compId === party.id, cartas: cartasDoGrupo(party),
        podeCom: gm || party.isOwner, donos: membros.map(a => ({ id: a.id, nome: a.name }))
      });
    } else if (this.aba === "viagem") {
      ctx.viagem = viagem(party); if (gm) ctx.simbolos = simbolos(party);
      ctx.calc = calculadora(party, this.calc, ctx.viagem.minimo);
    } else if (this.aba === "folga") {
      ctx.folga = folgaDoGrupo(party, await atividadesDeFolga());
    } else if (this.aba === "conquistas") {
      ctx.secoes = conquistasSeparadas(party);
    } else if (this.aba === "aflicoes") {
      ctx.aflicoes = aflicoes(party);
    }
    return ctx;
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    const el = this.element;
    el.querySelectorAll("[data-comp-campo]").forEach(sel => sel.addEventListener("change", async (ev) => {
      const lista = companheirosDe(this.actor);
      const c = lista.find(x => x.actorId === ev.target.dataset.comp);
      if (!c) return;
      c[ev.target.dataset.compCampo] = ev.target.value || null;
      await salvarCompanheiros(this.actor, lista);
    }));
    el.querySelector(".rg-busca")?.addEventListener("input", foundry.utils.debounce((ev) => { this.busca = ev.target.value; this.render().then(() => { const b = this.element.querySelector(".rg-busca"); b?.focus(); b?.setSelectionRange(b.value.length, b.value.length); }); }, 300));
    el.querySelectorAll("select[data-com-item]").forEach(sel => {
      sel.addEventListener("click", (ev) => ev.stopPropagation());
      sel.addEventListener("change", async (ev) => {
        const it = this.actor.items.get(ev.target.dataset.comItem);
        if (!it) return;
        if (ev.target.value) await it.setFlag(MODULO, "comQuem", ev.target.value); else await it.unsetFlag(MODULO, "comQuem");
      });
    });
    el.querySelectorAll("[data-vigia]").forEach(cb => cb.addEventListener("change", () => this.#salvarVigilia()));
    el.querySelectorAll("[data-desc]").forEach(alvo => {
      alvo.addEventListener("mouseenter", () => mostrarDescricao(alvo));
      alvo.addEventListener("mouseleave", () => game.tooltip.deactivate());
    });
    el.querySelectorAll("[data-vig-campo]").forEach(i => i.addEventListener("change", () => this.#salvarVigilia()));
    el.querySelectorAll("[data-calc]").forEach(i => i.addEventListener("change", (ev) => { this.calc[ev.target.dataset.calc] = ev.target.value; if (ev.target.dataset.calc === "meio") delete this.calc.horasDia; this.render(); }));
    el.querySelectorAll("[data-folga]").forEach(i => i.addEventListener("change", (ev) => {
      const linha = ev.target.closest("[data-folga-ator]");
      const pega = (k) => linha.querySelector(`[data-folga="${k}"]`)?.value ?? "";
      definirFolga(linha.dataset.folgaAtor, { acao: pega("acao"), dias: pega("dias"), nota: pega("nota") }, this.actor);
    }));
    // Arrastar itens da lista (para outro compartimento, para a ficha de um personagem ou para a mesa)
    el.querySelectorAll(".rg-item[data-uuid]").forEach(li => {
      li.setAttribute("draggable", "true");
      li.addEventListener("dragstart", (ev) => { ev.stopPropagation(); ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "Item", uuid: li.dataset.uuid })); });
    });
    // Soltar num compartimento (aba à esquerda)
    el.querySelectorAll(".rg-comp-aba[data-id]").forEach(b => {
      b.addEventListener("dragover", (ev) => { ev.preventDefault(); b.classList.add("alvo"); });
      b.addEventListener("dragleave", () => b.classList.remove("alvo"));
      b.addEventListener("drop", async (ev) => {
        ev.preventDefault(); ev.stopPropagation(); b.classList.remove("alvo");
        let d; try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
        if (d?.type === "Item" && d.uuid) await this.#moverComQuantidade(d.uuid, b.dataset.id);
      });
    });
  }

  // ---- Soltar na ficha: ator (membro/companheiro) ou item (vai para o compartimento aberto) ----
  async _onDrop(event) {
    let d;
    try { d = JSON.parse(event.dataTransfer.getData("text/plain")); } catch { return; }
    if (d?.type === "Item" && d.uuid) {
      if (event.target.closest?.(".rg-comp-aba")) return;
      const destino = this.aba === "estoque" ? (this.compId ?? this.actor.id) : this.actor.id;
      const item = await fromUuid(d.uuid);
      if (!item) return;
      if (!item.actor) {
        // Item do diretório ou compêndio: só o Mestre cria direto
        if (!game.user.isGM) return ui.notifications.warn("Só o Mestre põe itens novos no grupo.");
        return game.actors.get(destino)?.createEmbeddedDocuments("Item", [item.toObject()]);
      }
      if (item.actor.id === destino) return;
      return this.#moverComQuantidade(d.uuid, destino);
    }
    if (d?.type !== "Actor" || !game.user.isGM) return;
    const a = await fromUuid(d.uuid);
    if (!a || a.id === this.actor.id) return;
    if (a.type === "character") return this.actor.addMembers?.(a);
    const lista = companheirosDe(this.actor);
    if (lista.some(c => c.actorId === a.id)) return ui.notifications.info(`${a.name} já está no grupo.`);
    lista.push({ actorId: a.id, dono: donoProvavel(a), montado: null, tipo: tipoDoCompanheiro(a) });
    await salvarCompanheiros(this.actor, lista);
  }

  async #moverComQuantidade(uuid, destino) {
    const item = await fromUuid(uuid);
    if (!item?.actor || item.actor.id === destino) return;
    const q = Number(item.quantity ?? item.system?.quantity ?? 1);
    let qtd = q;
    if (q > 1) {
      qtd = await DialogV2.prompt({
        window: { title: `Quantos? — ${item.name}` },
        content: `<label style="display:flex;gap:8px;align-items:center">Quantidade <input type="number" name="q" value="${q}" min="1" max="${q}" autofocus> de ${q}</label>`,
        ok: { label: "Passar", callback: (e, b) => Math.max(1, Math.min(q, Number(b.form.elements.q.value) || q)) },
        rejectClose: false
      });
      if (!qtd) return;
    }
    return moverItem(uuid, destino, qtd, this.actor);
  }

  /** Personagens de quem está usando (o jogador: os dele; o Mestre: todos). */
  #meusPersonagens() {
    const membros = personagensDe(this.actor);
    return game.user.isGM ? membros : membros.filter(a => a.isOwner);
  }

  async #escolherAtor(titulo, lista) {
    if (!lista.length) return null;
    if (lista.length === 1) return lista[0];
    const r = await DialogV2.wait({ window: { title: titulo }, content: `<p>${esc(titulo)}</p>`, buttons: lista.map((a, i) => ({ action: a.id, label: a.name, default: i === 0 })), rejectClose: false });
    return r ? game.actors.get(r) : null;
  }

  // ---- Ações: geral ---------------------------------------------------------------
  static #aba(ev, alvo) { this.aba = alvo.dataset.aba; this.render(); }
  static #abrirFicha(ev, alvo) {
    const a = game.actors.get(alvo.dataset.id);
    if (!a) return;
    if (!a.testUserPermission(game.user, "LIMITED")) return ui.notifications.warn("Você não pode abrir essa ficha.");
    a.sheet.render(true);
  }
  static #atalho(ev, alvo) {
    const api = game.modules.get(MODULO).api ?? {};
    return alvo.dataset.id === "harrow" ? api.harrow?.abrir?.() : api.barra?.usar?.(alvo.dataset.id, ev);
  }
  static async #rolar(ev, alvo) {
    const a = game.actors.get(alvo.dataset.ator);
    if (!a) return;
    if (!a.isOwner) return ui.notifications.warn(`Só quem controla ${a.name} rola por ele.`);
    const { tipo, slug } = alvo.dataset;
    const stat = tipo === "save" ? a.saves?.[slug] : tipo === "per" ? a.perception : a.skills?.[slug];
    await stat?.roll?.({ event: ev });
  }
  static #verPericias() { this.pericias = !this.pericias; this.render(); }
  static #grupoItens(ev, alvo) { const id = alvo.dataset.id; this.fechados.has(id) ? this.fechados.delete(id) : this.fechados.add(id); this.render(); }
  // ---- Membros (Mestre) ----
  static async #moverMembro(ev, alvo) {
    if (!game.user.isGM) return;
    const l = trocarOrdem(personagensDe(this.actor).map(a => a.id), alvo.dataset.id, Number(alvo.dataset.dir)); if (l) await this.actor.setFlag(MODULO, "ordem", l);
  }
  static async #tirarMembro(ev, alvo) {
    if (!game.user.isGM) return;
    const a = game.actors.get(alvo.dataset.id);
    if (!a) return;
    const ok = await DialogV2.confirm({ window: { title: "Tirar do grupo" }, content: `<p>Tirar <b>${esc(a.name)}</b> de ${esc(this.actor.name)}? A ficha do personagem não é apagada; para voltar, solte a ficha aqui de novo.</p>` });
    if (ok) await this.actor.removeMembers(a);
  }
  // ---- Folga ----
  static async #folgaFazer(ev, alvo) {
    const a = game.actors.get(alvo.dataset.id);
    const uuid = (this.actor.getFlag(MODULO, "folga") ?? {})[a?.id]?.acao;
    if (!a || !uuid) return ui.notifications.info("Escolha a atividade primeiro.");
    if (!a.isOwner) return ui.notifications.warn(`Só quem controla ${a.name} faz a atividade dele.`);
    const item = await fromUuid(uuid);
    if (!item) return;
    const slug = item.system?.slug ?? item.slug;
    if (slug === "earn-income" && game.pf2e?.actions?.earnIncome) return game.pf2e.actions.earnIncome(a);
    if (slug === "craft") return a.sheet.render(true, { tab: "crafting" });
    const temp = item.actor ? item : new CONFIG.Item.documentClass(item.toObject(), { parent: a });
    return temp.toMessage?.(undefined, { create: true });
  }
  static async #avancarRelogio(ev, alvo) {
    if (!game.user.isGM) return;
    const horas = Number(alvo.dataset.horas) || 0;
    if (!horas) return;
    const ok = await DialogV2.confirm({ window: { title: "Avançar o relógio" }, content: `<p>Avançar o relógio do mundo em <b>${horas >= 24 ? `${Math.round(horas / 24 * 10) / 10} dia(s)` : `${Math.round(horas * 10) / 10} h`}</b>?</p>` });
    if (ok) await game.time.advance(Math.round(horas * 3600));
  }

  /** Jogador com permissão limitada: o Foundry desabilita todos os botões da ficha; aqui cada ação confere a permissão. */
  _toggleDisabled(disabled) {
    super._toggleDisabled(disabled);
    if (disabled) this.form?.querySelectorAll?.("button, input, select, textarea").forEach(e => { if (!e.closest("[data-so-mestre]")) e.disabled = false; });
  }

  static #ampliar(ev, alvo) { game.modules.get(MODULO).api?.zoom?.abrir?.(alvo.dataset.src ?? alvo.src, { titulo: alvo.dataset.titulo ?? "" }); }
  static #fichaPF2e() {
    const Cls = CONFIG.Actor.sheetClasses.party?.["pf2e.PartySheetPF2e"]?.cls;
    if (Cls) new Cls(this.actor).render(true);
  }

  // ---- Grupo -------------------------------------------------------------------------
  static async #importarCompanheiros() {
    const outras = game.actors.filter(a => a.type === "party" && a.id !== this.actor.id);
    const lista = companheirosDe(this.actor), novos = [];
    for (const p of outras) for (const m of p.members ?? []) {
      if (m.type === "character" || lista.some(c => c.actorId === m.id) || novos.some(c => c.actorId === m.id)) continue;
      novos.push({ actorId: m.id, dono: donoProvavel(m), montado: null, tipo: tipoDoCompanheiro(m) });
    }
    if (!novos.length) return ui.notifications.info("Nenhum companheiro novo nas outras fichas de grupo.");
    const ok = await DialogV2.confirm({ window: { title: "Trazer companheiros" },
      content: `<p>Trazer para <b>${esc(this.actor.name)}</b>:</p><ul>${novos.map(c => `<li>${esc(game.actors.get(c.actorId)?.name)}${c.dono ? ` — de ${esc(game.actors.get(c.dono)?.name)}` : ""}</li>`).join("")}</ul>` });
    if (ok) await salvarCompanheiros(this.actor, [...lista, ...novos]);
  }
  static async #tirarCompanheiro(ev, alvo) {
    await salvarCompanheiros(this.actor, companheirosDe(this.actor).filter(c => c.actorId !== alvo.dataset.id));
  }
  static async #passarHeroi(ev, alvo) {
    const de = game.actors.get(alvo.dataset.id);
    const outros = (this.actor.members ?? []).filter(a => a.type === "character" && a.id !== de?.id);
    const para = await this.#escolherAtor(`${de?.name} passa um ponto de herói para quem?`, outros);
    if (de && para) passarHeroi(de.id, para.id);
  }

  // ---- Estoque -----------------------------------------------------------------------
  static #comp(ev, alvo) { this.compId = alvo.dataset.id; this.render(); }
  static #abrirRecipiente(ev, alvo) { const id = alvo.dataset.id; this.abertos.has(id) ? this.abertos.delete(id) : this.abertos.add(id); this.render(); }
  static async #pegar(ev, alvo) {
    const quem = await this.#escolherAtor("Para quem?", this.#meusPersonagens());
    if (quem) await this.#moverComQuantidade(alvo.dataset.uuid, quem.id);
  }
  static async #mandar(ev, alvo) {
    const item = await fromUuid(alvo.dataset.uuid);
    const destinos = fichasDoGrupo(this.actor).filter(a => a.id !== item?.actor?.id && (a.type !== "character" || game.user.isGM || a.isOwner)
      && !(a.type === "familiar" || companheirosDe(this.actor).find(c => c.actorId === a.id)?.tipo === "familiar"));
    const para = await this.#escolherAtor(`Mandar ${item?.name} para…`, destinos);
    if (para) await this.#moverComQuantidade(alvo.dataset.uuid, para.id);
  }
  static async #comer(ev, alvo) {
    const item = await fromUuid(alvo.dataset.uuid);
    const { comerItem } = await import("../pontes/lojas-levar.js");
    if (item) await comerItem(item);
  }
  static async #verItem(ev, alvo) {
    const item = await fromUuid(alvo.dataset.uuid);
    if (!item) return;
    if (item.testUserPermission(game.user, "LIMITED")) return item.sheet.render(true);
    item.toMessage?.(undefined, { create: true }) ?? ui.notifications.info(item.name);
  }
  static async #apagarItem(ev, alvo) {
    const item = await fromUuid(alvo.dataset.uuid);
    if (!item || !game.user.isGM) return;
    const ok = await DialogV2.confirm({ window: { title: "Apagar item" }, content: `<p>Apagar <b>${esc(item.name)}</b> de ${esc(item.actor?.name)}?</p>` });
    if (ok) await item.delete();
  }
  static async #moedasMais() { await this.#moedas(+1); }
  static async #moedasMenos() { await this.#moedas(-1); }
  async #moedas(sinal) {
    if (!game.user.isGM) return;
    const r = await DialogV2.prompt({ window: { title: sinal > 0 ? "Pôr moedas no estoque" : "Tirar moedas do estoque" },
      content: `<div class="rotr-cd-dlg">${["pp", "gp", "sp", "cp"].map(k => `<label>${{ pp: "Platina (pl)", gp: "Ouro (po)", sp: "Prata (pp)", cp: "Cobre (pc)" }[k]} <input type="number" name="${k}" value="0" min="0"></label>`).join("")}</div>`,
      ok: { label: "Confirmar", callback: (e, b) => Object.fromEntries(["pp", "gp", "sp", "cp"].map(k => [k, Math.max(0, Number(b.form.elements[k].value) || 0)])) }, rejectClose: false });
    if (!r || !Object.values(r).some(v => v > 0)) return;
    const inv = this.actor.inventory;
    if (sinal > 0) await inv.addCurrency(r); else if (await inv.removeCurrency(r) === false) ui.notifications.warn("O estoque não tem essas moedas.");
  }
  static async #dividirMoedas() {
    if (!game.user.isGM) return;
    const membros = personagensDe(this.actor);
    const c = this.actor.inventory?.coins ?? {};
    const total = (Number(c.pp) || 0) * 1000 + (Number(c.gp) || 0) * 100 + (Number(c.sp) || 0) * 10 + (Number(c.cp) || 0);
    const r = await DialogV2.wait({ window: { title: "Dividir moedas" }, position: { width: 420 },
      content: `<p>O estoque tem <b>${esc(textoMoedas(c))}</b>. Dividir igualmente entre:</p><div class="rotr-cd-dlg">${membros.map(a => `<label class="cd-dlg-check"><input type="checkbox" name="m" value="${a.id}" checked> ${esc(a.name)}</label>`).join("")}</div>
        <p class="rlc-dica">Cada um recebe a mesma parte em po/pp/pc; o que não divide certinho fica no estoque.</p>`,
      buttons: [{ action: "ok", label: "Dividir", default: true, callback: (e, b) => [...b.form.querySelectorAll("input[name=m]:checked")].map(i => i.value) }], rejectClose: false });
    if (!Array.isArray(r) || !r.length || !total) return;
    const parte = Math.floor(total / r.length);
    if (!parte) return ui.notifications.warn("Moedas de menos para dividir.");
    const moedas = { gp: Math.floor(parte / 100), sp: Math.floor((parte % 100) / 10), cp: parte % 10 };
    const tirar = parte * r.length;
    if (await this.actor.inventory.removeCurrency({ gp: Math.floor(tirar / 100), sp: Math.floor((tirar % 100) / 10), cp: tirar % 10 }) === false) return ui.notifications.warn("Não consegui tirar as moedas do estoque (troque em moedas menores e tente de novo).");
    for (const id of r) await game.actors.get(id)?.inventory?.addCurrency(moedas);
    ChatMessage.create({ content: `<p><i class="fa-solid fa-coins"></i> Moedas do grupo divididas: ${r.map(id => esc(game.actors.get(id)?.name)).join(", ")} recebem ${esc(textoMoedas(moedas))} cada.</p>` });
  }
  static async #imprimir() {
    const comPreco = game.user.isGM ? await DialogV2.confirm({ window: { title: "Imprimir inventário" }, content: "<p>Mostrar os preços?</p>" }) : false;
    imprimirInventario(this.actor, !!comPreco);
  }

  // ---- Viagem ------------------------------------------------------------------------------
  static async #atividade(ev, alvo) {
    const a = game.actors.get(alvo.dataset.ator);
    if (!a?.isOwner) return ui.notifications.warn("Só quem controla o personagem escolhe a atividade dele.");
    const atuais = new Set(a.system.exploration ?? []);
    atuais.has(alvo.dataset.id) ? atuais.delete(alvo.dataset.id) : atuais.add(alvo.dataset.id);
    await a.update({ "system.exploration": [...atuais] });
    this.render();
  }
  #turnos() { return foundry.utils.deepClone(this.actor.getFlag(MODULO, "vigilia")?.turnos ?? [[], [], []]); }
  #salvarVigilia() {
    const n = this.#turnos().length;
    const turnos = Array.from({ length: n }, (_, t) => [...this.element.querySelectorAll(`[data-vigia="${t}"]:checked`)].map(c => c.value));
    const inicio = this.element.querySelector('[data-vig-campo="inicio"]')?.value, horas = this.element.querySelector('[data-vig-campo="horas"]')?.value;
    definirVigilia({ turnos, inicio, horas }, this.actor);
  }
  static #maisTurno() { const t = this.#turnos(); if (t.length < 8) { t.push([]); definirVigilia({ turnos: t }, this.actor); } }
  static #menosTurno() { const t = this.#turnos(); if (t.length > 1) { t.pop(); definirVigilia({ turnos: t }, this.actor); } }

  // ---- Conquistas -------------------------------------------------------------------------
  async #salvarConquistas(lista) { await this.actor.setFlag(MODULO, "conquistas", lista); }
  async #editorConquista(c = {}) {
    const membros = personagensDe(this.actor);
    const opcoes = [`<option value="">${esc(this.actor.name)} (grupo)</option>`, ...membros.map(a => `<option value="${a.id}" ${a.id === c.dono ? "selected" : ""}>${esc(a.name)}</option>`)].join("");
    return DialogV2.wait({ window: { title: c.titulo ? "Editar conquista" : "Nova conquista", icon: "fa-solid fa-trophy" }, position: { width: 480 },
      content: `<div class="rotr-cd-dlg">
        <label>De quem <select name="dono">${opcoes}</select></label>
        <label>Título <input type="text" name="titulo" value="${esc(c.titulo ?? "")}" autofocus></label>
        <label>Texto <textarea name="texto" rows="4">${esc(c.texto ?? "")}</textarea></label>
        <label>Imagem <span class="cd-dlg-linha"><input type="text" name="img" value="${esc(c.img ?? "")}"><button type="button" class="cd-escolher"><i class="fa-solid fa-folder-open"></i></button></span></label></div>`,
      render: (e, dlg) => { const el = dlg.element ?? dlg; el.querySelector(".cd-escolher")?.addEventListener("click", () => { const f = el.querySelector("[name=img]"); new (FP())({ type: "image", current: f.value, callback: (p) => { f.value = p; } }).render(true); }); },
      buttons: [{ action: "ok", label: "Salvar", default: true, callback: (e, b) => ({ titulo: b.form.elements.titulo.value.trim(), texto: b.form.elements.texto.value.trim(), img: b.form.elements.img.value.trim(), dono: b.form.elements.dono.value }) }],
      rejectClose: false });
  }
  static async #novaConquista(ev, alvo) {
    const c = await this.#editorConquista({ dono: alvo?.dataset?.dono ?? "" });
    if (c?.titulo) await this.#salvarConquistas([...conquistasDe(this.actor), c]);
  }
  static async #editarConquista(ev, alvo) {
    const l = conquistasDe(this.actor), i = Number(alvo.dataset.i);
    const c = await this.#editorConquista(l[i]);
    if (c?.titulo) { l[i] = c; await this.#salvarConquistas(l); }
  }
  static async #apagarConquista(ev, alvo) {
    const l = conquistasDe(this.actor), i = Number(alvo.dataset.i);
    if (await DialogV2.confirm({ window: { title: "Apagar conquista" }, content: `<p>Apagar <b>${esc(l[i]?.titulo)}</b>?</p>` })) { l.splice(i, 1); await this.#salvarConquistas(l); }
  }
  static async #moverConquista(ev, alvo) {
    const l = conquistasDe(this.actor), i = Number(alvo.dataset.i), dir = Number(alvo.dataset.dir);
    const dono = l[i]?.dono ?? "";
    let j = i + dir;
    while (j >= 0 && j < l.length && (l[j].dono ?? "") !== dono) j += dir;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    await this.#salvarConquistas(l);
  }
}

/** Redesenha as fichas de grupo abertas quando um membro, companheiro ou item deles muda. */
let timer = null;
export function redesenharFichasGrupo(ator) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const app of foundry.applications.instances.values()) {
      if (!(app instanceof FichaGrupo) || !app.rendered) continue;
      const ids = new Set(fichasDoGrupo(app.actor).map(a => a.id));
      if (!ator || ids.has(ator.id)) app.render();
    }
  }, 250);
}
