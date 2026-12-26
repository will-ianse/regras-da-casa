// =============================================================================
// Lojas — editor do catálogo (Mestre), sem precisar mexer no JSON
// Dados da loja, seções, itens (arrastar do compêndio ou da aba Itens),
// preço/prazo/descrição em linha, runas do compêndio, JSON avançado.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todasLojas, loja, salvarLoja, restaurarLoja, lojaPadrao, paraPC, formatarPC, resolverItem, esc } from "./dados.js";
import { ehRuna, entradaDeRuna, runasDoCompendio } from "./runas.js";
import { importarMercador, entradaDeDoc, entradaFormula, SECOES_ALQUIMIA, precoFormula } from "./mercador.js";
import { iniciarCaixa } from "./caixa.js";
import { trabalhaComMateriais } from "./material.js";
import { CATEGORIAS, filtrar, sortearPorCategoria, estoqueEntre, ordenar } from "./gerador.js";
import { editarEfeito, resumoRegras } from "./efeitos.js";
import { entradaDeMagia, TIPOS_MAGIA } from "./magias.js";
import { ARTESAO_PADRAO, apiForja, artesaoDaLoja, tempoDoDoc, tempoDaEntrada, statsDoAtor } from "./forja.js";

const RANKS = ["Destreinado", "Treinado", "Especialista", "Mestre", "Lendário"];
const fmtH = (h) => `${(Math.round(h * 10) / 10).toLocaleString("pt-BR")} h`;

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const ALVOS = [["", "—"], ["arma", "Arma"], ["armadura", "Armadura"], ["escudo", "Escudo"], ["armaOuArmadura", "Arma, armadura ou escudo"], ["equipamento", "Equipamento"]];
const ICONES = ["fa-box", "fa-khanda", "fa-shield-halved", "fa-wand-sparkles", "fa-gem", "fa-screwdriver-wrench", "fa-bread-slice", "fa-bowl-food", "fa-beer-mug-empty", "fa-bed", "fa-horse", "fa-flask", "fa-scroll", "fa-hammer", "fa-shirt", "fa-coins"];
const normN = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const slug = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || foundry.utils.randomID(6);

/** Preço em po (número com decimais) ↔ objeto {gp, sp, cp}. */
const paraPO = (preco) => preco == null ? "" : Math.round(paraPC(preco)) / 100;
function dePO(txt) {
  if (txt === "" || txt == null) return null;
  const cp = Math.round(Number(String(txt).replace(",", ".")) * 100);
  if (!Number.isFinite(cp) || cp < 0) return null;
  return { gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 };
}

export class EditorLoja extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(lojaId, options = {}) {
    super({ id: `rotr-editor-loja-${lojaId}`, ...options });
    this.lojaId = lojaId;
    this.r = foundry.utils.deepClone(loja(lojaId) ?? { id: lojaId, nome: "Nova loja", secoes: [], itens: [] });
    this.r.secoes ??= []; this.r.itens ??= [];
    for (const s of this.r.secoes) if (s.pronta === undefined && /pronta/i.test(`${s.id} ${s.nome}`)) s.pronta = true;
    this.aba = this.r.secoes[0]?.id ?? "_dados";
    this.sujo = false;
    this.precos = {};
    this.tempos = {};
    this.calc = null;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-essencia", "rotr-editor-loja"],
    window: { title: "Editar loja", icon: "fa-solid fa-store", resizable: true },
    position: { width: Math.min(window.innerWidth - 60, 980), height: Math.min(window.innerHeight - 60, 760) },
    actions: {
      aba: EditorLoja.#aba, salvar: EditorLoja.#salvar, json: EditorLoja.#json, restaurar: EditorLoja.#restaurar, apagarLoja: EditorLoja.#apagarLoja,
      novaSecao: EditorLoja.#novaSecao, moverSecao: EditorLoja.#moverSecao, tirarSecao: EditorLoja.#tirarSecao,
      novoItem: EditorLoja.#novoItem, moverItem: EditorLoja.#moverItem, tirarItem: EditorLoja.#tirarItem,
      duplicar: EditorLoja.#duplicar, runas: EditorLoja.#runas, imagem: EditorLoja.#imagem,
      recalcular: EditorLoja.#recalcular, apagarItens: EditorLoja.#apagarItens, criarFormula: EditorLoja.#criarFormula,
      abrirLojista: EditorLoja.#abrirLojista, desligarLojista: EditorLoja.#desligarLojista, limparCalc: EditorLoja.#limparCalc, verSecreta: EditorLoja.#verSecreta,
      materiaisCompendio: EditorLoja.#materiaisCompendio,
      gerarEstoque: EditorLoja.#gerarEstoque,
      efeito: EditorLoja.#efeito
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/loja-editor.hbs`, scrollable: [".le-corpo"] } };

  get title() { return `Editar loja — ${this.r.nome}${this.sujo ? " (não salvo)" : ""}`; }

  async _prepareContext() {
    const r = this.r;
    const doSecao = r.itens.map((e, i) => ({ e, i })).filter(x => x.e.secao === this.aba);
    const itens = [];
    const art = artesaoDaLoja(r);
    const secao = r.secoes.find(s => s.id === this.aba);
    for (const [pos, { e, i }] of doSecao.entries()) {
      if (art && e.item && e.tipo !== "formula" && !secao?.pronta && this.tempos[e.id] === undefined) {
        try { this.tempos[e.id] = await tempoDaEntrada(r, e); } catch { this.tempos[e.id] = null; }
      }
      const t = art ? this.tempos[e.id] : null;
      let oficial = this.precos[e.id];
      if (oficial === undefined && e.item) {
        const ref = await resolverItem(e.item);
        oficial = this.precos[e.id] = ref ? { cp: ref.precoCp, img: ref.img, nivel: ref.nivel } : null;
      }
      itens.push({
        i, id: e.id, nome: e.nome, desc: e.desc ?? "", dias: e.dias ?? "", estoque: e.estoque ?? "", reposicao: e.reposicao ?? "", oculto: !!e.oculto, bemCuidado: !!e.bemCuidado,
        preco: paraPO(e.preco), precoOficial: oficial ? formatarPC(oficial.cp) : null, img: e.img ?? oficial?.img ?? null,
        nivel: oficial?.nivel ?? null, temItem: !!e.item, faltando: !!e.item && !oficial,
        formula: e.tipo === "formula", semCompendio: !e.item && !!e.dados,
        podeFormula: e.tipo === "item" && !!e.item && !e.magia && !r.itens.some(x => x.tipo === "formula" && x.item?.uuid === e.item?.uuid),
        temFormula: e.tipo === "item" && !!e.item && r.itens.some(x => x.tipo === "formula" && x.item?.uuid === e.item?.uuid),
        magia: e.magia ? `${TIPOS_MAGIA[e.magia.tipo] ?? ""} · ${e.magia.nome} ${e.magia.rank}º` : "",
        tipo: e.tipo ?? "consumo", acao: e.acao ?? "", efeito: e.efeito?.nome ?? "",
        efeitoDica: e.efeito ? `${e.efeito.texto || resumoRegras(e.efeito.regras ?? [])} (${e.efeito.horas ?? 8} h)${e.paraLevar === false ? "" : " · pode levar"}` : "",
        podeEfeito: !e.acao && e.tipo !== "formula" && !e.magia,
        calc: t ? { dias: t.dias, horas: fmtH(t.horas), difere: Number(e.dias ?? 0) !== t.dias, impede: t.impedimentos.join("; ") } : null,
        runa: e.acao === "runa" ? (e.runa?.propriedade ? "propriedade" : "fundamental") : "",
        alvos: ALVOS.map(([v, n]) => ({ v, n, sel: (e.alvo ?? "") === v })),
        primeiro: pos === 0, ultimo: pos === doSecao.length - 1,
        secoes: r.secoes.map(s => ({ id: s.id, nome: s.nome, sel: s.id === e.secao }))
      });
    }
    return {
      categoriasLojas: [...new Set(["Ferreiro", "Alquimista", "Taverna", "Mercado", "Estábulo", "Templo", "Magia", ...todasLojas().map(c => c.categoria).filter(Boolean)])].sort(),
      lojista: this.#lojista(), estoqueNoLojista: r.estoqueNoLojista !== false,
      r, aba: this.aba, naDados: this.aba === "_dados", sujo: this.sujo, compraLigada: r.compra !== false, materiaisLigado: trabalhaComMateriais(r),
      temPadrao: !!lojaPadrao(this.lojaId),
      naArtesao: this.aba === "_artesao",
      artesao: { ...ARTESAO_PADRAO, ...(r.artesao ?? {}) }, semFila: r.artesao?.fila === false,
      ranks: RANKS.map((n, v) => ({ v, n, sel: v === Number((r.artesao ?? ARTESAO_PADRAO).rank) })),
      semForja: !apiForja(),
      calc: this.calc,
      jogadores: game.users.filter(u => !u.isGM).map(u => ({ id: u.id, nome: u.name })),
      abas: [{ id: "_dados", nome: "Loja e seções", icone: "fa-sliders", ativa: this.aba === "_dados" },
        { id: "_artesao", nome: "Artesão (oculto)", icone: "fa-hammer", ativa: this.aba === "_artesao" },
        ...r.secoes.map(s => ({ id: s.id, nome: s.nome, icone: s.icone || "fa-box", ativa: s.id === this.aba,
          qtd: r.itens.filter(e => e.secao === s.id).length }))],
      secoes: r.secoes.map((s, i) => ({ ...s, i, primeiro: i === 0, ultimo: i === r.secoes.length - 1,
        icones: ICONES.map(c => ({ c, sel: c === s.icone })), qtd: r.itens.filter(e => e.secao === s.id).length,
        veem: game.users.filter(u => !u.isGM).map(u => ({ id: u.id, nome: u.name, sel: (s.visivelPara ?? []).includes(u.id) })) })),
      itens, secaoAtual: r.secoes.find(s => s.id === this.aba)
    };
  }

  _onRender(ctx, opts) {
    super._onRender?.(ctx, opts);
    if (this._ligado) return;
    this._ligado = true;
    const el = this.element;
    el.addEventListener("change", (ev) => {
      const t = ev.target, r = this.r;
      if (t.dataset.artesao) {
        r.artesao = { ...ARTESAO_PADRAO, ...(r.artesao ?? {}) };
        const c = t.dataset.artesao;
        r.artesao[c] = t.type === "checkbox" ? t.checked : (["nome", "atorUuid"].includes(c) ? t.value : Number(t.value));
        this.tempos = {}; this.sujo = true; this.render(); return;
      }
      if (t.dataset.secaoMarca != null) {
        const s = r.secoes[Number(t.dataset.secaoMarca)];
        s[t.dataset.campo] = t.checked;
        this.sujo = true; this.render(); return;
      }
      if (t.dataset.loja) {
        r[t.dataset.loja] = t.type === "checkbox" ? t.checked : t.value;
      } else if (t.dataset.secao != null) {
        const s = r.secoes[Number(t.dataset.secao)];
        s[t.dataset.campo] = t.value;
      } else if (t.dataset.item != null) {
        const e = r.itens[Number(t.dataset.item)], c = t.dataset.campo;
        if (c === "preco") { const p = dePO(t.value); if (p) e.preco = p; else delete e.preco; }
        else if (c === "reposicao") { const d = Math.max(0, Math.round(Number(t.value) || 0)); if (d) e.reposicao = d; else delete e.reposicao; }
        else if (c === "estoque") { if (t.value === "") delete e.estoque; else e.estoque = Math.max(0, Math.round(Number(t.value) || 0)); }
        else if (c === "dias") { const d = Math.max(0, Math.round(Number(t.value) || 0)); if (d) e.dias = d; else delete e.dias; }
        else if (c === "oculto" || c === "bemCuidado") { if (t.checked) e[c] = true; else delete e[c]; }
        else if (c === "alvo") { if (t.value) { e.alvo = t.value; e.tipo = e.tipo === "item" ? e.tipo : "servicoItem"; } else delete e.alvo; }
        else if (c === "secao") { e.secao = t.value; this.sujo = true; return this.render(); }
        else e[c] = t.value;
      } else return;
      this.sujo = true;
      this.window?.title && (this.window.title.textContent = this.title);
    });
    // Arrastar itens do compêndio ou da aba Itens
    el.addEventListener("dragover", (ev) => { if (ev.target.closest?.(".le-soltar, .le-itens")) ev.preventDefault(); });
    el.addEventListener("drop", async (ev) => {
      if (!ev.target.closest?.(".le-soltar, .le-itens")) return;
      ev.preventDefault();
      let d;
      try { d = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      const doc = d?.uuid ? await fromUuid(d.uuid) : null;
      if (ev.target.closest(".le-lojista")) {
        if (doc?.documentName !== "Actor") return ui.notifications.warn("Arraste a ficha (ator) do NPC lojista.");
        return this.#vincularLojista(doc);
      }
      if (doc?.documentName === "Item" && doc.type === "spell") {
        if (this.aba.startsWith("_")) return ui.notifications.warn("Abra a aba de uma seção para soltar a magia.");
        return this.#adicionarMagia(doc);
      }
      if (this.aba === "_artesao") {
        if (doc?.documentName === "Actor") return this.#lerAtor(doc);
        if (doc?.documentName !== "Item") return ui.notifications.warn("Solte um item para calcular, ou a ficha do lojista para ler os números.");
        if (!artesaoDaLoja(this.r)) return ui.notifications.warn("Ligue “Esta loja fabrica” primeiro.");
        const t = tempoDoDoc(this.r, doc, { runa: ehRuna(doc) });
        this.calc = t ? { nome: doc.name, img: doc.img, ...t, horasTxt: fmtH(t.horas),
          partes: t.partes.map(p => ({ ...p, horasTxt: fmtH(p.horas), rank: RANKS[p.exigido] })) } : null;
        if (!t) ui.notifications.warn("Não consegui calcular este item (o módulo de Durabilidade está ativo?).");
        return this.render();
      }
      if (doc?.documentName === "Actor") return this.#importarAtor(doc);
      if (!doc || doc.documentName !== "Item") return ui.notifications.warn("Solte aqui um item (do compêndio ou da aba Itens) ou a ficha de um mercador.");
      if (this.aba === "_dados") return ui.notifications.warn("Abra a aba de uma seção para soltar itens nela.");
      this.#adicionarDoc(doc);
    });
  }

  #lerAtor(a) {
    const r = this.r;
    r.artesao = { ...ARTESAO_PADRAO, ...(r.artesao ?? {}), usar: true, atorUuid: a.uuid, ...statsDoAtor(a) };
    this.tempos = {}; this.sujo = true; this.render();
    ui.notifications.info(`Números lidos da ficha de ${a.name}. Confira a proficiência (NPCs não guardam o grau).`);
  }

  #adicionarDoc(doc) {
    const r = this.r;
    let e;
    const secao = r.secoes.find(s => s.id === this.aba);
    if (secao?.formulas) {
      e = entradaFormula(doc, this.aba);
      if (!e) return ui.notifications.warn("Para vender a fórmula, arraste o item do compêndio.");
    } else if (ehRuna(doc)) e = entradaDeRuna(doc, this.aba);
    else e = entradaDeDoc(doc, this.aba);
    if (secao?.pronta || e.tipo === "formula") delete e.dias;
    else if (artesaoDaLoja(r)) {
      const t = tempoDoDoc(r, doc, { runa: ehRuna(doc) });
      if (t) e.dias = t.dias;
    }
    while (r.itens.some(x => x.id === e.id)) e.id = `${e.id}-${foundry.utils.randomID(3)}`;
    r.itens.push(e);
    this.sujo = true; this.render();
  }

  #lojista() {
    const a = this.r.lojistaUuid ? fromUuidSync(this.r.lojistaUuid) : null;
    return a ? { nome: a.name, img: a.img, uuid: a.uuid } : null;
  }

  async #vincularLojista(a) {
    const r = this.r;
    r.lojistaUuid = a.uuid;
    if (!r.dono) r.dono = a.name;
    r.estoqueNoLojista ??= true;
    // o cartão de Pessoas que conhecemos ganha o botão para esta loja
    try {
      const { lerNPC, salvarNPC } = await import("../conhecidos/dados.js");
      const n = lerNPC(a.id);
      if (n && !n.loja?.catalogo) await salvarNPC({ ...n, loja: { ...(n.loja ?? {}), catalogo: this.lojaId } });
    } catch (e) { console.warn("rotr | vincular cartão", e); }
    this.tempos = {}; this.sujo = true; this.render();
    ui.notifications.info(`${a.name} vinculado à loja.`);
  }
  static async #abrirLojista() { (await fromUuid(this.r.lojistaUuid))?.sheet?.render(true); }
  static #desligarLojista() {
    delete this.r.lojistaUuid;
    if (this.r.artesao) this.r.artesao.daFicha = false;
    this.sujo = true; this.render();
  }

  /** Magia solta numa seção: vira pergaminho ou varinha. */
  async #adicionarMagia(magia) {
    const base = magia.baseRank ?? magia.system?.level?.value ?? 1;
    if (magia.isCantrip) return ui.notifications.warn("Truques não viram pergaminho nem varinha.");
    const ranks = Array.from({ length: 10 - base + 1 }, (_, k) => base + k);
    const res = await DialogV2.wait({
      window: { title: magia.name, icon: "fa-solid fa-wand-magic-sparkles" }, classes: ["rotr-dlg"],
      content: `<div class="rotr-form"><label>Nível da magia <select name="rank">${ranks.map(n => `<option value="${n}">${n}º</option>`).join("")}</select></label></div>`,
      buttons: [
        { action: "scroll", label: "Pergaminho", icon: "fa-solid fa-scroll", default: true, callback: (e, b) => ({ tipo: "scroll", rank: Number(b.form.elements.rank.value) }) },
        { action: "wand", label: "Varinha", icon: "fa-solid fa-wand-magic-sparkles", callback: (e, b) => ({ tipo: "wand", rank: Number(b.form.elements.rank.value) }) },
        { action: "nao", label: "Cancelar" }],
      rejectClose: false
    });
    if (!res || res === "nao") return;
    if (res.tipo === "wand" && res.rank > 9) return ui.notifications.warn("Varinha vai até o 9º nível.");
    const e = entradaDeMagia(magia, this.aba, res.tipo, res.rank);
    if (!e.item) ui.notifications.warn("Não achei o pergaminho/varinha genérico do PF2e para esse nível.");
    while (this.r.itens.some(x => x.id === e.id)) e.id = `${e.id}-${foundry.utils.randomID(3)}`;
    this.r.itens.push(e);
    this.sujo = true; this.render();
  }

  /** Vende também a fórmula de um item da loja. */
  /** Põe lingotes, pedaços, pranchas… do compêndio da Durabilidade na seção Materiais, com estoque. */
  static async #materiaisCompendio() {
    const pack = game.packs.get("rotr-durabilidade.materiais");
    if (!pack) return ui.notifications.warn("Compêndio de materiais da Durabilidade não encontrado (módulo rotr-durabilidade ativo?).");
    const DUR = "rotr-durabilidade";
    const idx = await pack.getIndex({ fields: [`flags.${DUR}.compendio`, "system.price"] });
    const api = game.modules.get(DUR)?.api?.materiais;
    const r = this.r;
    const naLoja = (doc) => r.itens.find(e => e.item && (e.item.uuid === doc.uuid || (e.item.pack === pack.collection && normN(e.item.nome) === normN(doc.name))));
    const FORMA_INTEIRA = ["lingote", "prancha", "pele", "fardo"];
    const grupos = new Map();
    for (const d of idx) {
      const f = d.flags?.[DUR]?.compendio;
      if (!f?.material) continue;
      d.uuid ??= `Compendium.${pack.collection}.Item.${d._id}`;
      if (!grupos.has(f.material)) {
        const m = api?.material?.(f.material);
        grupos.set(f.material, { nome: m ? (api.nome?.(m) ?? m.base ?? f.material) : f.material, nivel: m?.nivel ?? 0, itens: [] });
      }
      grupos.get(f.material).itens.push({ d, forma: f.forma, inteira: FORMA_INTEIRA.includes(f.forma) });
    }
    if (!grupos.size) return ui.notifications.warn("O compêndio de materiais está vazio.");
    const lista = [...grupos.entries()].sort((a, b) => (a[1].nivel - b[1].nivel) || a[1].nome.localeCompare(b[1].nome));
    const h = foundry.utils.escapeHTML;
    const linhas = lista.map(([mid, g]) => `<tbody data-mat="${h(normN(g.nome))}"><tr class="le-mat-cab"><th colspan="3">${h(g.nome)}${g.nivel ? ` <small>nível ${g.nivel}</small>` : ""}</th></tr>` +
      g.itens.sort((a, b) => Number(b.inteira) - Number(a.inteira)).map(({ d, inteira }) => {
        const ja = naLoja(d);
        const est = ja?.estoque ?? (inteira ? 2 : 10);
        return `<tr><td><label><input type="checkbox" name="m-${d._id}" ${ja ? "checked" : ""}> ${h(d.name)}</label></td>
          <td>${ja ? `<small>já na loja</small>` : ""}</td>
          <td><input type="number" name="q-${d._id}" value="${est}" min="0" title="Estoque (vazio = sem limite)"></td></tr>`;
      }).join("") + "</tbody>").join("");
    const res = await DialogV2.wait({
      window: { title: `Materiais do compêndio — ${r.nome}`, icon: "fa-solid fa-cubes" }, classes: ["rotr-dlg", "le-mat-dlg"],
      position: { width: 560, height: Math.min(window.innerHeight - 120, 680) }, rejectClose: false,
      content: `<p>Marque o que a loja vende e quanto tem. Vai para a seção <b>Materiais</b> (pronta entrega) e liga "Trabalha com materiais". Desmarcar tira da loja.</p>
        <input type="search" name="filtro" placeholder="Filtrar material (ferro frio, prata, madeira…)">
        <div class="le-mat-lista"><table>${linhas}</table></div>`,
      render: (ev, dlg) => {
        const el = dlg.element;
        el.querySelector("[name=filtro]")?.addEventListener("input", (e2) => {
          const q = normN(e2.target.value);
          el.querySelectorAll("tbody[data-mat]").forEach(tb => { tb.hidden = !!q && !tb.dataset.mat.includes(q); });
        });
      },
      buttons: [{ action: "ok", label: "Aplicar", icon: "fa-solid fa-check", default: true, callback: (ev, b, dlg) => {
        const el = dlg.element, out = [];
        for (const [, g] of lista) for (const { d } of g.itens) {
          const q = el.querySelector(`[name="q-${d._id}"]`)?.value;
          out.push({ d, marcado: !!el.querySelector(`[name="m-${d._id}"]`)?.checked, estoque: q === "" ? null : Math.max(0, Number(q) || 0) });
        }
        return out;
      } }, { action: "fechar", label: "Cancelar" }]
    });
    if (!Array.isArray(res)) return;
    if (!r.secoes.some(s => s.id === "materiais")) r.secoes.push({ id: "materiais", nome: "Materiais", icone: "fa-cubes", pronta: true });
    let novos = 0, tirados = 0;
    for (const { d, marcado, estoque } of res) {
      const ja = naLoja(d);
      if (marcado && ja) { if (estoque == null) delete ja.estoque; else ja.estoque = estoque; }
      else if (marcado) {
        let id = `m-${slug(d.name)}`;
        while (r.itens.some(e => e.id === id)) id += "-2";
        const e = { id, secao: "materiais", nome: d.name, tipo: "item", item: { uuid: d.uuid }, desc: "" };
        if (estoque != null) e.estoque = estoque;
        r.itens.push(e); novos++;
      } else if (ja) { r.itens.splice(r.itens.indexOf(ja), 1); tirados++; }
    }
    if (res.some(x => x.marcado)) r.materiais = true;
    this.aba = "materiais"; this.sujo = true;
    ui.notifications.info(`Materiais: ${novos} novo(s), ${tirados} tirado(s). Salve a loja para valer.`);
    this.render();
  }

  /** Sorteia itens do compêndio (categorias, nível, raridade) para uma seção nova ou existente. */
  static async #gerarEstoque() {
    const r = this.r;
    const packs = game.packs.filter(p => p.documentName === "Item" && /equipment/i.test(p.collection));
    if (!packs.length) return ui.notifications.warn("Não achei o compêndio de equipamentos do PF2e.");
    const nivelGrupo = Math.max(1, ...game.actors.filter(a => a.type === "character" && a.hasPlayerOwner).map(a => Number(a.level) || 1));
    const secAtual = r.secoes.find(s => s.id === this.aba);
    const h = foundry.utils.escapeHTML;
    const cats = Object.entries(CATEGORIAS).map(([id, c]) => `<label class="le-ger-cat"><input type="checkbox" name="cat" value="${id}"> <i class="fa-solid ${c.icone}"></i> ${h(c.nome)}</label>`).join("");
    const res = await DialogV2.wait({
      window: { title: "Gerar estoque do compêndio", icon: "fa-solid fa-dice" }, classes: ["rotr-dlg"], position: { width: 560 },
      content: `<div class="le-ger">
        <p>Sorteia itens do compêndio e cria uma seção de <b>pronta entrega</b>. Revise e <b>salve a loja</b> depois. Pergaminhos e varinhas ficam de fora (solte a magia numa seção).</p>
        <div class="le-ger-cats">${cats}</div>
        <div class="le-ger-linha">
          <label>Nível de <input type="number" name="nmin" value="0" min="0" max="25"></label>
          <label>até <input type="number" name="nmax" value="${nivelGrupo + 1}" min="0" max="25"></label>
          <label><input type="checkbox" name="incomum"> Incomuns também</label>
        </div>
        <div class="le-ger-linha">
          <label>Quantos itens <input type="number" name="qtd" value="12" min="1" max="100"></label>
          <label>Estoque de cada: de <input type="number" name="emin" value="1" min="0"></label>
          <label>até <input type="number" name="emax" value="3" min="0"></label>
          <small>(vazio = sem limite)</small>
        </div>
        <div class="le-ger-linha">
          <label>Seção <select name="secao"><option value="_nova">Nova seção…</option>${r.secoes.map(s => `<option value="${h(s.id)}" ${s.id === secAtual?.id ? "selected" : ""}>${h(s.nome)}</option>`).join("")}</select></label>
          <label>Nome da nova <input type="text" name="nome" value="Estoque do dia"></label>
        </div>
        <div class="le-ger-linha"><label>Compêndio <select name="pack">${packs.map(p => `<option value="${p.collection}" ${p.collection === "pf2e.equipment-srd" ? "selected" : ""}>${h(p.title)}</option>`).join("")}</select></label></div>
      </div>`,
      buttons: [{ action: "ok", label: "Sortear", icon: "fa-solid fa-dice", default: true, callback: (e, b) => {
        const f = b.form.elements, num = (x) => (x.value === "" ? "" : Number(x.value));
        return {
          categorias: [...b.form.querySelectorAll("input[name=cat]:checked")].map(i => i.value),
          nivelMin: Number(f.nmin.value) || 0, nivelMax: Number(f.nmax.value) || 0, incomum: f.incomum.checked,
          qtd: Math.max(1, Number(f.qtd.value) || 1), emin: num(f.emin), emax: num(f.emax),
          secao: f.secao.value, nome: f.nome.value.trim() || "Estoque", pack: f.pack.value
        };
      } }],
      rejectClose: false
    });
    if (!res || typeof res !== "object") return;
    if (!res.categorias.length) return ui.notifications.warn("Marque pelo menos uma categoria.");
    const pack = game.packs.get(res.pack);
    const indice = [...await pack.getIndex({ fields: ["system.level.value", "system.traits.rarity", "system.traits.value", "system.price.value", "system.category", "system.group", "system.slug"] })];
    const base = filtrar(indice, { categorias: res.categorias, nivelMin: Math.min(res.nivelMin, res.nivelMax), nivelMax: Math.max(res.nivelMin, res.nivelMax), raridades: res.incomum ? ["common", "uncommon"] : ["common"] });
    if (!base.length) return ui.notifications.warn("Nenhum item do compêndio com esses filtros.");
    // não repete o que a loja já vende
    const ja = new Set(r.itens.map(e => e.item?.uuid).filter(Boolean));
    const escolhidos = ordenar(sortearPorCategoria(base.filter(e => !ja.has(e.uuid)), res.qtd, res.categorias));
    let secaoId = res.secao;
    if (secaoId === "_nova") {
      secaoId = `ger-${foundry.utils.randomID(5)}`;
      r.secoes.push({ id: secaoId, nome: res.nome, icone: "fa-box-open", pronta: true });
    }
    const pronta = r.secoes.find(s => s.id === secaoId)?.pronta;
    for (const d of escolhidos) {
      let id = `i-${d.system?.slug || slug(d.name)}`;
      while (r.itens.some(e => e.id === id)) id = `${id}-${foundry.utils.randomID(3)}`;
      const e = { id, secao: secaoId, nome: d.name, tipo: "item", item: { uuid: d.uuid }, desc: "" };
      const est = estoqueEntre(res.emin, res.emax);
      if (est != null) e.estoque = est;
      if (!pronta && artesaoDaLoja(r)) { try { const t = tempoDoDoc(r, d, {}); if (t) e.dias = t.dias; } catch { /* índice sem dados de forja */ } }
      r.itens.push(e);
    }
    this.aba = secaoId; this.sujo = true;
    ui.notifications.info(`${escolhidos.length} item(ns) sorteado(s)${escolhidos.length < res.qtd ? ` (só havia ${escolhidos.length} com esses filtros)` : ""}. Revise e salve a loja.`);
    this.render();
  }

  static #criarFormula(ev, alvo) {
    const r = this.r, e = r.itens[Number(alvo.dataset.i)];
    if (!e?.item?.uuid && !e?.item) return;
    let s = r.secoes.find(x => x.formulas);
    if (!s) { s = { id: "formulas", nome: "Fórmulas", icone: "fa-book", formulas: true }; while (r.secoes.some(x => x.id === s.id)) s.id = `formulas-${foundry.utils.randomID(3)}`; r.secoes.push(s); }
    const ref = this.precos[e.id];
    const f = { id: `f-${e.id.replace(/^i-/, "")}`, secao: s.id, nome: `Fórmula: ${e.nome}`, tipo: "formula", item: foundry.utils.deepClone(e.item),
      preco: precoFormula(ref?.nivel ?? 0), img: "icons/sundries/scrolls/scroll-bound-sealed-brown.webp", desc: "" };
    if (e.item.uuid) f.formulas = [e.item.uuid];
    while (r.itens.some(x => x.id === f.id)) f.id = `${f.id}-${foundry.utils.randomID(3)}`;
    r.itens.push(f);
    this.sujo = true; this.render();
    ui.notifications.info(`Fórmula de ${e.nome} na seção ${s.nome} (${Math.round(paraPC(f.preco)) / 100} po).`);
  }

  /** Ficha de mercador solta no editor: traz os itens, separados por tipo. */
  async #importarAtor(ator) {
    const r = this.r;
    const plano = await importarMercador(ator, r);
    if (!plano) return;
    const mapa = {};
    for (const k of plano.secoes) {
      const def = SECOES_ALQUIMIA[k];
      const id0 = plano.secreta ? `${k}-secreta` : k, nome0 = plano.secreta ? `${def.nome} (secreta)` : def.nome;
      let s = r.secoes.find(x => x.id === id0 || normN(x.nome) === normN(nome0));
      if (!s) {
        s = { id: id0, nome: nome0, icone: def.icone };
        while (r.secoes.some(x => x.id === s.id)) s.id = `${id0}-${foundry.utils.randomID(3)}`;
        if (def.formulas) s.formulas = true;
        if (plano.secreta) { s.secreta = true; s.visivelPara = []; }
        r.secoes.push(s);
      }
      mapa[k] = s.id;
    }
    const art = artesaoDaLoja(r);
    for (const { e, doc } of plano.itens) {
      e.secao = mapa[e.secao] ?? e.secao;
      const s = r.secoes.find(x => x.id === e.secao);
      if (e.tipo !== "formula" && doc && art && !s?.pronta) { const t = tempoDoDoc(r, doc); if (t) e.dias = t.dias; }
      while (r.itens.some(x => x.id === e.id)) e.id = `${e.id}-${foundry.utils.randomID(3)}`;
      r.itens.push(e);
    }
    if (plano.caixaCp != null) await iniciarCaixa(this.lojaId, plano.caixaCp);
    if (!r.dono) r.dono = ator.name;
    if (!r.img && ator.img && !ator.img.includes("mystery-man")) r.img = ator.img;
    this.aba = mapa[plano.secoes[0]] ?? this.aba;
    this.sujo = true; this.render();
    ui.notifications.info(`${plano.itens.length} entrada(s) de ${ator.name} na loja. Confira e salve.`);
  }

  static #aba(ev, alvo) { this.aba = alvo.dataset.id; this.render(); }

  static #novaSecao() {
    const nome = "Nova seção";
    let id = slug(nome); while (this.r.secoes.some(s => s.id === id)) id = `${slug(nome)}-${foundry.utils.randomID(3)}`;
    this.r.secoes.push({ id, nome, icone: "fa-box" });
    this.sujo = true; this.render();
  }
  static #moverSecao(ev, alvo) {
    const l = this.r.secoes, i = Number(alvo.dataset.i), j = i + Number(alvo.dataset.dir);
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    this.sujo = true; this.render();
  }
  static async #tirarSecao(ev, alvo) {
    const s = this.r.secoes[Number(alvo.dataset.i)];
    const n = this.r.itens.filter(e => e.secao === s.id).length;
    if (n && !(await DialogV2.confirm({ window: { title: "Remover seção" }, content: `<p>A seção <b>${esc(s.nome)}</b> tem ${n} item(ns). Remover a seção e os itens dela?</p>`, rejectClose: false }))) return;
    this.r.itens = this.r.itens.filter(e => e.secao !== s.id);
    this.r.secoes.splice(Number(alvo.dataset.i), 1);
    this.sujo = true; this.render();
  }

  static #novoItem() {
    if (this.aba === "_dados") return;
    let id = `novo-${foundry.utils.randomID(5)}`;
    this.r.itens.push({ id, secao: this.aba, nome: "Novo serviço", preco: { sp: 1 }, desc: "" });
    this.sujo = true; this.render();
  }
  static #moverItem(ev, alvo) {
    const l = this.r.itens, i = Number(alvo.dataset.i), dir = Number(alvo.dataset.dir);
    // vizinho na mesma seção
    let j = i + dir;
    while (j >= 0 && j < l.length && l[j].secao !== l[i].secao) j += dir;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    this.sujo = true; this.render();
  }
  static #tirarItem(ev, alvo) { this.r.itens.splice(Number(alvo.dataset.i), 1); this.sujo = true; this.render(); }
  static async #efeito(ev, alvo) {
    const e = this.r.itens[Number(alvo.dataset.i)];
    if (!e) return;
    const res = await editarEfeito(e, this.r.img);
    if (!res) return;
    if (!res.efeito) { delete e.efeito; delete e.paraLevar; delete e.validade; delete e.levarSempre; delete e.doses; }
    else {
      e.efeito = res.efeito;
      if (res.paraLevar === false) e.paraLevar = false; else delete e.paraLevar;
      if (res.validade == null) delete e.validade; else e.validade = res.validade;
      if (res.levarSempre) e.levarSempre = true; else delete e.levarSempre;
      if (res.doses) e.doses = res.doses; else delete e.doses;
    }
    this.sujo = true; this.render();
  }

  static #duplicar(ev, alvo) {
    const e = foundry.utils.deepClone(this.r.itens[Number(alvo.dataset.i)]);
    e.id = `${e.id}-${foundry.utils.randomID(3)}`; e.nome = `${e.nome} (cópia)`;
    this.r.itens.splice(Number(alvo.dataset.i) + 1, 0, e);
    this.sujo = true; this.render();
  }

  /** Recalcula o prazo de todos os itens (menos os das seções de pronta entrega). */
  static async #recalcular() {
    if (!artesaoDaLoja(this.r)) return ui.notifications.warn("Ligue “Esta loja fabrica” primeiro.");
    const pronta = new Set(this.r.secoes.filter(s => s.pronta).map(s => s.id));
    let n = 0;
    for (const e of this.r.itens) {
      if (!e.item || e.tipo === "formula" || pronta.has(e.secao)) continue;
      const t = await tempoDaEntrada(this.r, e);
      if (t && t.dias !== e.dias) { e.dias = t.dias; n++; }
      this.tempos[e.id] = t;
    }
    this.sujo = n > 0 || this.sujo; this.render();
    ui.notifications.info(`${n} prazo(s) atualizado(s). Lembre de salvar.`);
  }
  static async #apagarItens() {
    const ok = await DialogV2.confirm({ window: { title: "Apagar todos os itens" }, rejectClose: false,
      content: `<p>Tirar <b>todos os ${this.r.itens.length} itens</b> e as seções vazias desta loja? (Só vale ao salvar; dá para fechar sem salvar.)</p>` });
    if (!ok) return;
    this.r.itens = [];
    this.r.secoes = this.r.secoes.filter(s => ["cuidados"].includes(s.id));
    this.aba = "_dados"; this.sujo = true; this.render();
  }
  static #limparCalc() { this.calc = null; this.render(); }
  static #verSecreta(ev, alvo) {
    const s = this.r.secoes[Number(alvo.dataset.i)], uid = alvo.dataset.uid;
    const l = new Set(s.visivelPara ?? []);
    l.has(uid) ? l.delete(uid) : l.add(uid);
    s.visivelPara = [...l];
    this.sujo = true; this.render();
  }

  static #imagem() {
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "image", current: this.r.img ?? "", callback: (c) => { this.r.img = c; this.sujo = true; this.render(); } }).render(true);
  }

  /** Escolher runas do compêndio por nível. */
  static async #runas() {
    if (this.aba === "_dados") return ui.notifications.warn("Abra primeiro a aba da seção onde as runas vão ficar (ex.: Runas).");
    const todas = await runasDoCompendio();
    if (!todas.length) return ui.notifications.warn("Não achei runas no compêndio de equipamentos do PF2e.");
    const ja = new Set(this.r.itens.map(e => e.item?.uuid).filter(Boolean));
    const linha = (x, k) => `<tr data-nivel="${x.nivel}" data-uso="${x.uso}">
      <td><input type="checkbox" name="r${k}" ${ja.has(x.uuid) ? "disabled checked" : ""}></td>
      <td>${x.nivel}</td><td><img src="${x.img}" width="22" height="22" style="vertical-align:middle;border:none"> ${esc(x.nome)}${x.raridade !== "common" ? ` <small>(${x.raridade})</small>` : ""}</td>
      <td>${/weapon/.test(x.uso) ? "arma" : /shield/.test(x.uso) ? "escudo" : "armadura"}</td><td style="text-align:right">${formatarPC(x.precoCp)}</td></tr>`;
    const res = await DialogV2.wait({
      window: { title: "Runas do compêndio", icon: "fa-solid fa-wand-sparkles" },
      classes: ["rotr-dlg"],
      position: { width: 620 },
      content: `<p>Marque as runas que esta loja faz. Elas entram na seção atual com o preço do compêndio e um prazo (você ajusta depois).</p>
        <p><label>Até o nível <input type="number" name="max" value="4" min="0" max="20" style="width:60px"></label>
        <label style="margin-left:12px">Tipo <select name="uso"><option value="">todas</option><option value="weapon">arma</option><option value="armor">armadura</option><option value="shield">escudo</option></select></label></p>
        <div class="rotr-dlg-lista"><table class="rotr-dup"><tbody>${todas.map(linha).join("")}</tbody></table></div>`,
      render: (ev, dlg) => {
        const el = dlg.element ?? dlg;
        const filtrar = () => {
          const max = Number(el.querySelector("[name=max]").value), uso = el.querySelector("[name=uso]").value;
          el.querySelectorAll("tr[data-nivel]").forEach(tr => {
            const ok = Number(tr.dataset.nivel) <= max && (!uso || tr.dataset.uso.includes(uso === "armor" ? "armor" : uso));
            tr.style.display = ok ? "" : "none";
          });
        };
        el.addEventListener("input", filtrar); el.addEventListener("change", filtrar); filtrar();
      },
      buttons: [
        { action: "ok", label: "Adicionar marcadas", icon: "fa-solid fa-plus", default: true,
          callback: (ev, btn) => todas.filter((x, k) => { const c = btn.form.elements[`r${k}`]; return c?.checked && !c.disabled; }) },
        { action: "cancelar", label: "Cancelar" }
      ],
      rejectClose: false
    });
    if (!Array.isArray(res) || !res.length) return;
    for (const x of res) {
      const doc = await fromUuid(x.uuid);
      if (doc) {
        const e = entradaDeRuna(doc, this.aba);
        while (this.r.itens.some(y => y.id === e.id)) e.id = `${e.id}-${foundry.utils.randomID(3)}`;
        this.r.itens.push(e);
      }
    }
    this.sujo = true; this.render();
    ui.notifications.info(`${res.length} runa(s) adicionada(s). Lembre de salvar.`);
  }

  static async #salvar() {
    const r = this.r;
    if (!r.nome?.trim()) return ui.notifications.warn("A loja precisa de um nome.");
    const ids = new Set(r.secoes.map(s => s.id));
    r.itens = r.itens.filter(e => ids.has(e.secao));
    r.id = this.lojaId;
    await salvarLoja(r);
    this.sujo = false; this.render();
    ui.notifications.info("Loja salva.");
  }

  static async #restaurar() {
    if (!(await DialogV2.confirm({ window: { title: "Restaurar" }, content: "<p>Voltar ao catálogo original do módulo? As suas mudanças nesta loja se perdem.</p>", rejectClose: false }))) return;
    await restaurarLoja(this.lojaId);
    this.r = foundry.utils.deepClone(loja(this.lojaId));
    this.sujo = false; this.render();
  }

  /** Só lojas criadas no mundo: as que vêm com o módulo voltam ao original. */
  static async #apagarLoja() {
    if (lojaPadrao(this.lojaId)) return;
    if (!(await DialogV2.confirm({ window: { title: "Apagar a loja" }, content: `<p>Apagar <b>${esc(this.r.nome)}</b> de vez, com os itens e o caixa? Não dá para desfazer.</p>`, rejectClose: false }))) return;
    await restaurarLoja(this.lojaId);
    const caixas = foundry.utils.deepClone(game.settings.get(MODULO, "caixas") ?? {}); delete caixas[this.lojaId]; await game.settings.set(MODULO, "caixas", caixas);
    this.sujo = false; await this.close();
    for (const app of [...foundry.applications.instances.values()]) if (app.rotrLoja && app.lojaId === this.lojaId) { if (app.fecharAbaAtiva) await app.fecharAbaAtiva(); else await app.close(); }
    ui.notifications.info(`${this.r.nome} foi apagada.`);
  }

  static async #json() {
    const r = await DialogV2.wait({
      window: { title: `JSON: ${this.r.nome}`, resizable: true },
      classes: ["rotr-dlg"],
      position: { width: 760 },
      content: `<p class="hint">Modo avançado: efeitos com "regras" do PF2e, ações especiais etc. "Aplicar" troca o rascunho; depois salve.</p><p><a class="rotr-guia-link" data-guia-ia="loja"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p>
        <textarea name="json" style="width:100%;height:55vh;font-family:monospace;font-size:12px">${foundry.utils.escapeHTML(JSON.stringify(this.r, null, 2))}</textarea>`,
      buttons: [{ action: "ok", label: "Aplicar", icon: "fa-solid fa-check", default: true, callback: (e, btn) => btn.form.elements.json.value },
        { action: "cancelar", label: "Cancelar" }],
      rejectClose: false
    });
    if (!r || r === "cancelar") return;
    try {
      const novo = JSON.parse(r);
      if (!Array.isArray(novo.itens)) throw new Error("faltam os itens");
      novo.secoes ??= []; novo.id = this.r.id; // texto feito por IA costuma vir sem o id desta loja
      this.r = novo; this.sujo = true; this.precos = {}; this.render();
    } catch (e) { ui.notifications.error(`JSON inválido: ${e.message}`); }
  }
}

export function abrirEditorLoja(id) {
  if (!game.user.isGM) return;
  const ja = foundry.applications.instances?.get(`rotr-editor-loja-${id}`);
  if (ja) return ja.render({ force: true });
  return new EditorLoja(id).render({ force: true });
}

/** Cria uma loja nova (vazia, com uma seção) e abre o editor. */
export async function novaLoja() {
  const nome = await DialogV2.prompt({
    window: { title: "Nova loja", icon: "fa-solid fa-store" },
    content: `<label>Nome da loja <input type="text" name="nome" placeholder="ex.: Estábulo do Bento" autofocus></label>`,
    ok: { label: "Criar", callback: (e, btn) => btn.form.elements.nome.value.trim() },
    rejectClose: false
  });
  if (!nome) return;
  let id = slug(nome);
  while (loja(id)) id = `${slug(nome)}-${foundry.utils.randomID(3)}`;
  await salvarLoja({ id, nome, dono: "", verbo: "atende", frase: "", mostrarEfeitos: true, secoes: [{ id: "geral", nome: "Geral", icone: "fa-box" }], itens: [] });
  return abrirEditorLoja(id);
}
