// =============================================================================
// Novidades do módulo e itens da casa
// - Diário "As Regras da Casa — Novidades" (jogadores leem), refeito quando a versão muda,
//   com aviso no chat.
// - Itens da casa (ex.: Bolsas da Despensa) criados/atualizados numa pasta do mundo.
// Só o Mestre ativo faz isso, ao abrir o mundo.
// =============================================================================

import { MODULO } from "../essencia/config.js";

const ler = async (arq) => { try { const r = await fetch(`modules/${MODULO}/dados/${arq}?v=${Date.now()}`); return r.ok ? r.json() : null; } catch { return null; } };
const md = (s) => foundry.utils.escapeHTML(String(s ?? "")).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/“(.+?)”/g, "“$1”");

export function registrarNovidades() {
  game.settings.register(MODULO, "novidadesVersao", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(MODULO, "itensCasaVersao", { scope: "world", config: false, type: Number, default: 0 });
}

export async function sincronizarNovidades() {
  if (!(game.users.activeGM?.isSelf)) return;
  await sincronizarItens().catch(e => console.warn(`${MODULO} | itens da casa`, e));
  await sincronizarDiario().catch(e => console.warn(`${MODULO} | novidades`, e));
}

async function sincronizarItens() {
  const dados = await ler("itens-casa.json");
  if (!dados || Number(game.settings.get(MODULO, "itensCasaVersao")) >= Number(dados.versao)) return;
  let pasta = game.folders.find(f => f.type === "Item" && f.getFlag?.(MODULO, "itensCasa"));
  pasta ??= await Folder.create({ name: dados.pasta, type: "Item", flags: { [MODULO]: { itensCasa: true } } });
  const criar = [], mudar = [];
  for (const it of dados.itens) {
    const { casaId, conserva, ...doc } = it;
    const flags = { [MODULO]: { casaId, ...(conserva ? { conserva } : {}) } };
    const ja = game.items.find(i => i.getFlag?.(MODULO, "casaId") === casaId);
    // O PF2e zera a capacidade de recipientes ao atualizar: recria com o mesmo id
    if (ja) { mudar.push(ja.id); criar.push({ ...doc, _id: ja.id, folder: ja.folder?.id ?? pasta.id, flags }); }
    else criar.push({ ...doc, folder: pasta.id, flags });
  }
  if (mudar.length) await Item.deleteDocuments(mudar);
  if (criar.length) await Item.createDocuments(criar, { keepId: true });
  await game.settings.set(MODULO, "itensCasaVersao", Number(dados.versao));
  ui.notifications.info(`Itens da casa: ${criar.length - mudar.length} novo(s), ${mudar.length} atualizado(s) (pasta “${pasta.name}”).`);
  // Lojas que vendem cópias desses itens (ex.: Serpente Emplumada) recebem a versão nova
  const todas = foundry.utils.deepClone(game.settings.get(MODULO, "lojas") ?? {});
  let mexeu = false;
  for (const cat of Object.values(todas)) for (const e of cat.itens ?? []) {
    const cid = e.dados?.flags?.[MODULO]?.casaId;
    const novo = cid && game.items.find(i => i.getFlag?.(MODULO, "casaId") === cid);
    if (!novo) continue;
    const d = novo.toObject(); for (const k of ["_id", "folder", "sort", "ownership", "_stats"]) delete d[k];
    e.dados = d; e.img = d.img; mexeu = true;
  }
  if (mexeu) await game.settings.set(MODULO, "lojas", todas);
}

async function sincronizarDiario() {
  const versao = game.modules.get(MODULO)?.version ?? "";
  const dados = await ler("novidades.json");
  if (!dados) return;
  const ultima = dados.versoes?.[0]?.versao ?? versao;
  if (game.settings.get(MODULO, "novidadesVersao") === ultima) return;
  const html = (dados.versoes ?? []).map(v => `<h2>Versão ${md(v.versao)} <small>(${md(v.data)})</small></h2><ul>${(v.itens ?? []).map(t => `<li>${md(t)}</li>`).join("")}</ul>`).join("");
  let diario = game.journal.find(j => j.getFlag?.(MODULO, "novidades"));
  const pagina = { name: "Novidades", type: "text", text: { content: html }, title: { show: false } };
  if (!diario) {
    diario = await JournalEntry.create({ name: dados.titulo, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER }, flags: { [MODULO]: { novidades: true } }, pages: [pagina] });
  } else {
    const p = diario.pages.find(x => x.name === "Novidades");
    if (p) await p.update({ "text.content": html }); else await diario.createEmbeddedDocuments("JournalEntryPage", [pagina]);
  }
  await game.settings.set(MODULO, "novidadesVersao", ultima);
  const v = dados.versoes[0];
  await ChatMessage.create({
    content: `<div class="rotr-loja-chat"><h3><i class="fa-solid fa-scroll"></i> As Regras da Casa ${md(v.versao)}</h3>
      <ul>${(v.itens ?? []).map(t => `<li>${md(t)}</li>`).join("")}</ul>
      <p>@UUID[${diario.uuid}]{Ver todas as novidades}</p></div>`
  });
}
