// =============================================================================
// Lojas — importar a ficha de mercador (ator "loot" do PF2e) para o catálogo,
// separando por tipo (poções, elixires, bombas…) e criando fórmulas à venda.
// =============================================================================

import { paraPC } from "./dados.js";

const { DialogV2 } = foundry.applications.api;
const slug = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || foundry.utils.randomID(6);
const FISICOS = ["weapon", "armor", "shield", "equipment", "consumable", "treasure", "backpack", "book", "kit"];

/** Preço da fórmula pelo nível do item (tabela do PF2e, em po). */
const PRECO_FORMULA = [0.5, 1, 2, 3, 5, 8, 13, 18, 25, 35, 50, 70, 100, 150, 225, 325, 500, 750, 1200, 2000, 3500];
export function precoFormula(nivel) {
  const cp = Math.round(PRECO_FORMULA[Math.max(0, Math.min(20, Number(nivel) || 0))] * 100);
  return { gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 };
}

export const SECOES_ALQUIMIA = {
  pocoes: { nome: "Poções", icone: "fa-flask" },
  elixires: { nome: "Elixires", icone: "fa-flask-vial" },
  bombas: { nome: "Bombas", icone: "fa-bomb" },
  venenos: { nome: "Venenos", icone: "fa-skull-crossbones" },
  alquimicos: { nome: "Outros alquímicos", icone: "fa-vial" },
  talismas: { nome: "Talismãs", icone: "fa-gem" },
  pergaminhos: { nome: "Pergaminhos", icone: "fa-scroll" },
  outros: { nome: "Outros", icone: "fa-box" },
  formulas: { nome: "Fórmulas", icone: "fa-book", formulas: true }
};

export function categoria(doc) {
  const t = doc.system?.traits?.value ?? [];
  const cat = doc.system?.category;
  if (t.includes("potion")) return "pocoes";
  if (t.includes("elixir") || t.includes("mutagen")) return "elixires";
  if (t.includes("bomb")) return "bombas";
  if (t.includes("poison")) return "venenos";
  if (t.includes("talisman")) return "talismas";
  if (t.includes("scroll") || cat === "scroll") return "pergaminhos";
  if (t.includes("alchemical")) return "alquimicos";
  return "outros";
}

/** UUID do compêndio de onde o item veio (para a entrada não depender da ficha). */
export function fonteDoItem(doc) {
  if (doc.uuid?.startsWith("Compendium.")) return doc.uuid;
  const f = doc._stats?.compendiumSource ?? doc.sourceId ?? doc.flags?.core?.sourceId;
  if (f?.startsWith?.("Compendium.")) return f;
  if (!doc.parent && doc.uuid?.startsWith("Item.")) return doc.uuid;   // item do mundo (aba Itens)
  return null;
}

/** Entrada de catálogo para um item (de compêndio, da aba Itens ou de uma ficha). */
export function entradaDeDoc(doc, secao) {
  const fonte = fonteDoItem(doc);
  const e = { id: `i-${doc.system?.slug || slug(doc.name)}`, secao, nome: doc.name, tipo: "item", desc: "" };
  if (fonte) e.item = { uuid: fonte };
  else {
    const dados = doc.toObject(); delete dados._id; delete dados.sort;
    foundry.utils.setProperty(dados, "system.quantity", 1);
    e.dados = dados; e.img = doc.img;
    const p = doc.system?.price?.value;
    if (p) e.preco = foundry.utils.deepClone(p);
  }
  return e;
}

export function entradaFormula(doc, secao) {
  const fonte = fonteDoItem(doc);
  if (!fonte) return null;
  return { id: `f-${doc.system?.slug || slug(doc.name)}`, secao, nome: `Fórmula: ${doc.name}`, tipo: "formula",
    item: { uuid: fonte }, preco: precoFormula(doc.system?.level?.value), img: "icons/sundries/scrolls/scroll-bound-sealed-brown.webp", desc: "" };
}

// ---- Reconhecer itens feitos à mão na ficha --------------------------------------
// Ex.: "Elixir da Vida Menor / Minor Elixir of Life (3 po)" → nome PT, nome EN e preço;
//      "[FÓRMULA Nv 1] Antídoto & Antiplaga (Pacote 2 Fórmulas - 2 po)" → fórmula(s).
const semAc = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const chave = (t) => semAc(t).replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).sort().join(" ");
const RE_PRECO = /\(([^()]*?)(\d+(?:[.,]\d+)?)\s*(po|pp|pc|gp|sp|cp)\s*\)\s*$/i;
const RE_FORMULA = /^\s*\[\s*f[oó]rmulas?\s*(?:nv\.?|n[ií]vel)?\s*(\d+)?\s*\]\s*/i;

function precoDoTexto(t) {
  const m = RE_PRECO.exec(t ?? "");
  if (!m) return null;
  const v = Number(m[2].replace(",", ".")), u = m[3].toLowerCase();
  const cp = Math.round(v * ({ po: 100, gp: 100, pp: 10, sp: 10, pc: 1, cp: 1 }[u] ?? 100));
  return { gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 };
}
export function lerNome(nome) {
  let t = String(nome ?? "").trim();
  const f = RE_FORMULA.exec(t);
  const formula = f ? { nivel: f[1] != null ? Number(f[1]) : null } : null;
  if (f) t = t.slice(f[0].length);
  const preco = precoDoTexto(t);
  t = t.replace(RE_PRECO, "").trim();
  const [pt, en] = t.split(/\s+\/\s+/);
  return { pt: pt?.trim() || t, en: en?.trim() || null, preco, formula };
}

let INDICE = null;
async function indiceCompendio() {
  if (INDICE) return INDICE;
  INDICE = new Map();
  const pack = game.packs.get("pf2e.equipment-srd");
  if (!pack) return INDICE;
  const idx = await pack.getIndex({ fields: ["system.slug", "system.level", "system.traits", "system.price", "system.category", "img"] });
  for (const e of idx) {
    const uuid = e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`;
    const v = { uuid, nome: e.name, img: e.img, nivel: e.system?.level?.value ?? 0, system: e.system };
    for (const k of [chave(e.name), chave(e.system?.slug?.replace(/-/g, " "))]) if (k && !INDICE.has(k)) INDICE.set(k, v);
  }
  return INDICE;
}

/** Entende um item da ficha: de onde vem, nome, preço, tipo. */
async function analisar(doc) {
  const ln = lerNome(doc.name);
  const fonte = fonteDoItem(doc);
  if (fonte) {
    const nivel = doc.system?.level?.value ?? 0;
    return { doc, fonte, nome: ln.en ? ln.pt : doc.name, preco: ln.preco, img: doc.img, nivel, cat: categoria(doc), traits: doc.system?.traits?.value ?? [], formula: ln.formula, ln };
  }
  const I = await indiceCompendio();
  const achado = (ln.en && I.get(chave(ln.en))) || I.get(chave(ln.pt)) || I.get(chave(doc.name)) || null;
  if (achado) return { doc, fonte: achado.uuid, nome: ln.pt, preco: ln.preco, img: achado.img, nivel: achado.nivel,
    cat: categoria({ system: achado.system }), traits: achado.system?.traits?.value ?? [], formula: ln.formula, ln, achado: true };
  return { doc, fonte: null, nome: ln.pt, preco: ln.preco ?? (paraPC(doc.system?.price?.value) ? doc.system.price.value : null),
    img: doc.img, nivel: doc.system?.level?.value ?? 0, cat: ln.formula ? "formulas" : categoria(doc), traits: doc.system?.traits?.value ?? [], formula: ln.formula, ln };
}

const IMG_FORMULA = "icons/sundries/scrolls/scroll-bound-sealed-brown.webp";

/** Fórmula vendida na ficha como item ("[FÓRMULA Nv 1] A & B"): acha A e B entre os itens da ficha. */
function entradaFormulaDeFicha(a, analisados, secao) {
  const partes = a.nome.split(/\s*(?:&|\+|,|\be\b)\s*/i).map(x => x.trim()).filter(Boolean);
  const uuids = [];
  for (const p of partes) {
    const k = semAc(p);
    const cand = analisados.filter(x => !x.formula && x.fonte && semAc(x.nome).includes(k)).sort((x, y) => x.nivel - y.nivel);
    if (cand[0] && !uuids.includes(cand[0].fonte)) uuids.push(cand[0].fonte);
  }
  return {
    id: `f-${slug(a.nome)}`, secao, nome: `Fórmula: ${a.nome}`, tipo: "formula",
    ...(uuids[0] ? { item: { uuid: uuids[0] } } : {}), formulas: uuids,
    preco: a.preco ?? precoFormula(a.formula?.nivel ?? a.nivel), img: IMG_FORMULA,
    desc: uuids.length < partes.length ? "Parte das fórmulas não foi reconhecida — o Mestre entrega à mão." : ""
  };
}

/**
 * Pergunta o que trazer da ficha e devolve { secoes, itens, caixaCp, secreta } para o editor juntar.
 * r = catálogo em edição (para não repetir itens já presentes).
 */
export async function importarMercador(ator, r) {
  const docs = ator.items.filter(i => FISICOS.includes(i.type));
  if (!docs.length) { ui.notifications.warn(`${ator.name} não tem itens na ficha.`); return null; }
  ui.notifications.info("Reconhecendo os itens da ficha…");
  const analisados = [];
  for (const d of docs) analisados.push(await analisar(d));
  const grupos = {};
  for (const a of analisados) (grupos[a.formula ? "formulas" : a.cat] ??= []).push(a);
  const jaTem = new Set(r.itens.map(e => e.item?.uuid).filter(Boolean));
  const moedas = ator.inventory?.coins?.copperValue ?? paraPC(ator.inventory?.coins);
  const alq = analisados.filter(a => !a.formula && a.fonte && a.traits.includes("alchemical"));
  const temFormulasNaFicha = analisados.some(a => a.formula);
  const h = foundry.utils.escapeHTML;
  const fmt = (p) => p ? `${Math.round(paraPC(p)) / 100} po` : "";

  const linhas = Object.entries(SECOES_ALQUIMIA).filter(([k]) => grupos[k]).map(([k, s]) => `
    <fieldset class="rotr-imp-grupo"><legend><label><input type="checkbox" data-grupo="${k}" checked> <i class="fa-solid ${s.icone}"></i> ${s.nome} (${grupos[k].length})</label></legend>
    ${grupos[k].map(a => `<label class="rotr-imp-item"><input type="checkbox" name="i-${a.doc.id}" data-de="${k}" checked> ${h(a.nome)}
      <small>${a.preco ? `${fmt(a.preco)} · ` : ""}nível ${a.formula?.nivel ?? a.nivel}${a.formula ? "" : a.fonte ? (a.achado ? " · <b>achado no compêndio</b>" : "") : " · <b>sem compêndio (cópia)</b>"}${a.fonte && jaTem.has(a.fonte) ? " · já na loja" : ""}</small></label>`).join("")}
    </fieldset>`).join("");

  const res = await DialogV2.wait({
    window: { title: `Importar a ficha de ${ator.name}`, icon: "fa-solid fa-file-import" },
    classes: ["rotr-dlg"], position: { width: 600 },
    content: `<p>Os itens entram na loja separados por tipo. Itens feitos à mão no formato <em>“Nome / English Name (3 po)”</em> são procurados no compêndio pelo nome em inglês: ganham imagem, descrição e tipo certos, e o preço escrito no nome vale.</p>
      <div class="rotr-dlg-lista">${linhas}</div>
      ${alq.length && !temFormulasNaFicha ? `<label class="rotr-marca"><input type="checkbox" name="formulas"> Vender também as <b>fórmulas</b> dos alquímicos (${alq.length})</label>` : ""}
      <label class="rotr-marca"><input type="checkbox" name="secreta"> Esta é a <b>loja secreta</b>: as seções entram como secretas (só você vê, até liberar)</label>
      ${moedas ? `<label class="rotr-marca"><input type="checkbox" name="caixa" checked> Usar as moedas da ficha (${Math.round(moedas / 100)} po) como o dinheiro do mercador</label>` : ""}
      <p><small>A ficha não é alterada. Depois de conferir a loja, pode apagá-la.</small></p>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? ev?.target?.element;
      el?.querySelectorAll("[data-grupo]").forEach(g => g.addEventListener("change", () =>
        el.querySelectorAll(`[data-de="${g.dataset.grupo}"]`).forEach(c => { c.checked = g.checked; })));
    },
    buttons: [
      { action: "ok", label: "Importar", icon: "fa-solid fa-check", default: true,
        callback: (e, btn) => {
          const f = btn.form.elements;
          return { ids: docs.filter(d => f[`i-${d.id}`]?.checked).map(d => d.id), formulas: !!f.formulas?.checked, caixa: !!f.caixa?.checked, secreta: !!f.secreta?.checked };
        } },
      { action: "nao", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!res || res === "nao") return null;

  const secoes = new Set(), itens = [];
  for (const a of analisados.filter(x => res.ids.includes(x.doc.id))) {
    if (a.formula) {
      const f = entradaFormulaDeFicha(a, analisados, "formulas");
      secoes.add("formulas"); itens.push({ e: f, doc: null, formula: true });
      continue;
    }
    if (a.fonte && jaTem.has(a.fonte)) continue;
    const k = a.cat;
    secoes.add(k);
    let e;
    if (a.fonte) {
      e = { id: `i-${slug(a.nome)}`, secao: k, nome: a.nome, tipo: "item", item: { uuid: a.fonte }, desc: "" };
      if (a.preco) e.preco = a.preco;
    } else {
      e = entradaDeDoc(a.doc, k);
      e.nome = a.nome;
      if (a.preco) e.preco = a.preco;
    }
    const docT = a.fonte ? await fromUuid(a.fonte).catch(() => null) : a.doc;
    itens.push({ e, doc: docT ?? a.doc });
    if (res.formulas && a.fonte && a.traits.includes("alchemical")) {
      const f = { id: `f-${slug(a.nome)}`, secao: "formulas", nome: `Fórmula: ${a.nome}`, tipo: "formula", item: { uuid: a.fonte }, formulas: [a.fonte],
        preco: precoFormula(a.nivel), img: IMG_FORMULA, desc: "" };
      if (!r.itens.some(x => x.tipo === "formula" && x.item?.uuid === a.fonte) && !itens.some(x => x.e.tipo === "formula" && x.e.item?.uuid === a.fonte)) {
        secoes.add("formulas"); itens.push({ e: f, doc: null, formula: true });
      }
    }
  }
  return { secoes: [...secoes], itens, caixaCp: res.caixa ? moedas : null, secreta: res.secreta };
}
