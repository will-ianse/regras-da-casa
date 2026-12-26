// =============================================================================
// Quadro de missões — importar missões de um JSON (colado ou de arquivo)
// Formatos aceitos:
//   { "mural": "O Dragão Enferrujado", "missoes": [ {...}, ... ] }
//   { "murais": [ { "nome": "...", "fundo": "madeira", "folha": "pergaminho", "missoes": [...] } ] }
//   [ {...}, ... ]   (vão para o mural aberto na janela)
// Missão com o mesmo "id", ou o mesmo título no mesmo mural, é atualizada
// (estado, quem aceitou, posição e pin ficam como estavam).
// =============================================================================

import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { mais } from "../../../rotr-sistemas-casa/scripts/calendario/regras.js";
import { dados, gravar } from "./dados.js";
import { normalizarImportada, missaoNova, muralNovo, ordenadas, FUNDOS, FOLHAS } from "./regras.js";

const h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

async function acharItem(it) {
  if (it.uuid) { const d = await fromUuid(it.uuid).catch(() => null); if (d?.documentName === "Item") return d; }
  const alvo = norm(it.nome);
  if (!alvo) return null;
  const doMundo = game.items.find(i => norm(i.name) === alvo);
  if (doMundo) return doMundo;
  const packs = [game.packs.get("pf2e.equipment-srd"), ...game.packs.filter(p => p.documentName === "Item" && p.collection !== "pf2e.equipment-srd")].filter(Boolean);
  for (const p of packs) {
    const idx = await p.getIndex();
    const e = idx.find(x => norm(x.name) === alvo || norm(x.originalName) === alvo);
    if (e) return { uuid: e.uuid ?? `Compendium.${p.collection}.Item.${e._id}`, name: e.name, img: e.img };
  }
  return null;
}

async function acharQuem(nome) {
  if (!nome) return { nome: "", img: "", npcId: "" };
  try {
    const { todosNPCs, mesmoNome, acharAtorPorNome } = await import("../conhecidos/dados.js");
    const cartoes = Object.values(todosNPCs());
    const c = cartoes.find(n => mesmoNome(n.nome, nome) === 2) ?? (() => { const p = cartoes.filter(n => mesmoNome(n.nome, nome) === 1); return p.length === 1 ? p[0] : null; })();
    if (c) return { nome: c.nome, img: c.img ?? "", npcId: c.id };
    const a = acharAtorPorNome(nome);
    if (a) return { nome, img: a.img ?? "", npcId: a.id };
  } catch { /* parte desligada */ }
  return { nome, img: "", npcId: "" };
}

function acharGuia(nome) {
  if (!nome) return null;
  const [dn, pn] = nome.split(/\s*[›>]\s*/);
  const j = game.journal.find(x => norm(x.name) === norm(dn));
  if (!j) return null;
  const pg = pn ? j.pages.find(p => norm(p.name) === norm(pn)) : null;
  return pg ? { uuid: pg.uuid, nome: `${j.name} › ${pg.name}` } : { uuid: j.uuid, nome: j.name };
}

const CHAVES = { oculta: ["escondida"], recompensas: ["recompensas", "recompensa"], prazoDia: ["prazoDias"] };
const veio = (bruto, k) => (CHAVES[k] ?? [k]).some(c => bruto?.[c] !== undefined);

/** Lê o JSON e devolve [{ muralNome, opcoesMural, missoes:[...] }]. */
function grupos(json, muralAtualNome) {
  if (Array.isArray(json)) return [{ muralNome: muralAtualNome, missoes: json }];
  if (Array.isArray(json?.murais)) return json.murais.map(m => ({ muralNome: m.nome ?? m.mural, opcoes: m, missoes: m.missoes ?? [] }));
  if (Array.isArray(json?.missoes)) return [{ muralNome: json.mural ?? muralAtualNome, opcoes: json, missoes: json.missoes }];
  throw new Error("formato não reconhecido (esperava \"missoes\", \"murais\" ou uma lista)");
}

/** Tira comentários // (fora das aspas) e vírgulas sobrando antes de } ou ]. */
export function semComentarios(t) {
  let out = "", aspas = false, esc = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) { out += c; if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') aspas = false; continue; }
    if (c === '"') { aspas = true; out += c; continue; }
    if (c === "/" && t[i + 1] === "/") { while (i < t.length && t[i] !== "\n") i++; out += "\n"; continue; }
    out += c;
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

export async function importarMissoes(texto, muralAtualId = null) {
  if (!game.user.isGM) return null;
  let json;
  // tolera a cerca ```json e comentários // no fim da linha (sem aspas depois)
  const limpo = semComentarios(String(texto).replace(/^\s*```(?:json)?|```\s*$/g, ""));
  try { json = JSON.parse(limpo); }
  catch (e) { ui.notifications.error(`JSON inválido: ${e.message}`); return null; }
  const muralAtualNome = dados().murais[muralAtualId]?.nome ?? null;
  let gs;
  try { gs = grupos(json, muralAtualNome); } catch (e) { ui.notifications.error(`Importar missões: ${e.message}`); return null; }

  // Resolve nomes no Foundry antes de gravar (itens, quem pediu, diário guia)
  const avisos = [];
  const preparadas = [];
  for (const g of gs) for (const bruto of g.missoes) {
    const n = normalizarImportada(bruto);
    for (const r of n.recompensas) {
      const sobra = [];
      const itens = [];
      for (const it of r.itens) {
        const d = await acharItem(it);
        if (d) itens.push({ uuid: d.uuid, nome: d.name, img: d.img, qtd: it.qtd });
        else { sobra.push(it.qtd > 1 ? `${it.qtd}× ${it.nome}` : it.nome); avisos.push(`item não achado: ${it.nome}`); }
      }
      r.itens = itens;
      if (sobra.length) r.texto = [r.texto, ...sobra].filter(Boolean).join(", ");
    }
    const hoje = game.modules.get(MODULO).api?.calendario?.hoje?.();
    n.prazoDia = hoje && n.prazoDias !== null ? mais(hoje, n.prazoDias) : null; delete n.prazoDias;
    const quem = await acharQuem(n.quemNome);
    const guia = acharGuia(n.guiaNome);
    if (n.guiaNome && !guia) avisos.push(`diário guia não achado: ${n.guiaNome}`);
    preparadas.push({ g, n, quem, guia, bruto });
  }

  const resumo = { novas: 0, atualizadas: 0, murais: 0 };
  await gravar((d) => {
    const muralPorNome = (nome, op = {}) => {
      let mu = Object.values(d.murais).find(m => norm(m.nome) === norm(nome));
      if (!mu) {
        mu = muralNovo(foundry.utils.randomID(10), nome || "Mural", Object.keys(d.murais).length);
        if (FUNDOS[op.fundo]) mu.fundoTipo = op.fundo;
        if (FOLHAS[op.folha]) mu.folha = op.folha;
        d.murais[mu.id] = mu;
        resumo.murais++;
      }
      return mu;
    };
    for (const { g, n, quem, guia, bruto } of preparadas) {
      const mu = muralPorNome(n.mural || g.muralNome || "Mural", g.opcoes ?? {});
      const antes = (n.id && d.missoes[n.id]) || Object.values(d.missoes).find(m => m.mural === mu.id && norm(m.titulo) === norm(n.titulo));
      const { quemNome, guiaNome, ...todos } = n;
      // atualização: só muda o que veio no JSON
      const campos = antes ? Object.fromEntries(Object.entries({ ...todos, quem, guia }).filter(([k]) => veio(bruto, k))) : { ...todos, quem, guia };
      const base = antes ?? missaoNova(n.id || foundry.utils.randomID(12), mu.id, ordenadas(d.missoes, mu.id).length);
      d.missoes[base.id] = {
        ...base, ...campos, id: base.id, mural: mu.id,
        estado: base.estado, aceitaPor: base.aceitaPor ?? [], entregas: base.entregas ?? 0,
        criado: base.criado || Date.now(), atualizado: Date.now()
      };
      if (antes) resumo.atualizadas++; else resumo.novas++;
    }
  });
  const partes = [`${resumo.novas} nova(s)`, `${resumo.atualizadas} atualizada(s)`];
  if (resumo.murais) partes.push(`${resumo.murais} mural(is) novo(s), fechado(s)`);
  ui.notifications.info(`Missões importadas: ${partes.join(", ")}.`);
  if (avisos.length) ui.notifications.warn(`Importar missões: ${avisos.join("; ")}.`, { permanent: true });
  return resumo;
}

/** Janela do Mestre: colar o JSON ou carregar um arquivo .json. */
export async function abrirImportar(muralAtualId) {
  const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const D = foundry.applications.api.DialogV2;
  const r = await D.wait({
    window: { title: "Importar missões", icon: "fa-solid fa-file-import" },
    classes: ["rotr-dlg", "rotr-ms-dlg"], position: { width: 620 },
    content: `<p>Cole o JSON das missões (por exemplo, o que o Claude da campanha gerou) ou carregue um arquivo <code>.json</code>.
      Missões com o mesmo título no mesmo mural são atualizadas; as novas entram <b>escondidas</b> (a menos que venham com <code>"escondida": false</code>).</p><p><a class="rotr-guia-link" data-guia-ia="missoes"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p>
      <textarea name="json" rows="14" style="width:100%;font-family:monospace;font-size:12px" placeholder='{ "mural": "O Dragão Enferrujado", "missoes": [ { "titulo": "…" } ] }'></textarea>
      <p><button type="button" data-carregar><i class="fa-solid fa-folder-open"></i> Carregar arquivo…</button></p>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? dlg;
      el.querySelector("[data-carregar]")?.addEventListener("click", () => {
        new FP({ type: "any", current: campanha.pasta ?? "", callback: async (p) => {
          try { el.querySelector("[name=json]").value = await (await fetch(p)).text(); }
          catch (e) { ui.notifications.error(`Não deu para ler ${h(p)}`); }
        } }).render(true);
      });
    },
    buttons: [
      { action: "ok", label: "Importar", icon: "fa-solid fa-file-import", default: true, callback: (ev, b) => b.form.elements.json.value },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (typeof r !== "string" || r === "cancelar" || !r.trim()) return null;
  return importarMissoes(r, muralAtualId);
}
