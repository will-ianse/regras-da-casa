// =============================================================================
// Estoque do grupo — limite de Volume na ficha do grupo (PF2e PartySheet)
// - Barra "Estoque do grupo: usado / limite" no topo do inventário do grupo.
// - Cada bolsa extradimensional ganha "com: <personagem>" (quem carrega).
// - Aviso ao passar do limite quando entra coisa no estoque.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { calcularEstoque, textoVolume, decimos } from "./estoque-regras.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

export function registrarEstoqueInit() {
  game.settings.register(MODULO, "estoqueBase", {
    name: "Estoque do grupo: Volume base",
    hint: "Quanto o grupo carrega no estoque comum sem bolsas (o limite é esta base + a capacidade das bolsas extradimensionais na ficha do grupo). 0 desliga o limite.",
    scope: "world", config: true, type: Number, default: 10
  });
}

/** Volume de um item do estoque, em décimos, sem o conteúdo (conteúdo é item próprio na lista). */
function decimosDoItem(it) {
  const q = Math.max(0, Number(it.quantity ?? it.system?.quantity ?? 1));
  if (it.type === "backpack") return decimos(it.system?.bulk?.value) * q;
  const b = it.bulk;
  if (b?.toLightBulk) return b.toLightBulk();
  if (b && ("normal" in b)) return Number(b.normal) * 10 + Number(b.light ?? 0);
  return decimos(it.system?.bulk?.value) * q;
}

export function estoqueDoGrupo(party = game.actors.party) {
  if (!party) return null;
  const itens = party.items.filter(i => i.isOfType?.("physical") ?? ("quantity" in (i.system ?? {}))).map(i => ({
    id: i.id, type: i.type, nome: i.name, decimos: decimosDoItem(i),
    capacidade: i.system?.bulk?.capacity, ignorado: i.system?.bulk?.ignored, traits: i.system?.traits?.value ?? [],
    comQuem: i.getFlag?.(MODULO, "comQuem") ?? null
  }));
  return calcularEstoque(itens, Number(game.settings.get(MODULO, "estoqueBase")) || 0);
}

function membros(party) { return (party.members ?? []).filter(a => a.type === "character"); }

/** Desenha a barra e os seletores na ficha do grupo. */
function aoRenderizar(app, html) {
  const party = app.actor ?? app.document;
  if (party?.type !== "party") return;
  const raiz = html?.[0] ?? html;
  const inv = raiz?.querySelector?.('.tab[data-tab="inventory"] section.inventory');
  if (!inv || !(Number(game.settings.get(MODULO, "estoqueBase")) > 0 || party.items.some(i => i.system?.traits?.value?.includes?.("extradimensional")))) return;
  const e = estoqueDoGrupo(party);
  const pct = e.limite ? Math.min(100, Math.round(e.usado / e.limite * 100)) : 100;
  const nomeDe = (id) => game.actors.get(id)?.name;
  const dica = [`Base do grupo: ${textoVolume(e.base)}`, ...e.bolsas.map(b => `${b.nome}: +${textoVolume(decimos(b.capacidade))}${b.comQuem && nomeDe(b.comQuem) ? ` (com ${nomeDe(b.comQuem)})` : ""}`)].join("<br>");
  inv.querySelector(".rotr-estoque")?.remove();
  const barra = document.createElement("div");
  barra.className = `rotr-estoque ${e.excede ? "excede" : ""}`;
  barra.innerHTML = `<i class="fa-solid fa-sack"></i> <span>Estoque do grupo</span>
    <span class="re-barra"><span style="width:${pct}%"></span></span>
    <strong>${textoVolume(e.usado)} / ${textoVolume(e.limite)}</strong>${e.excede ? ` <em>passou ${textoVolume(e.usado - e.limite)}</em>` : ""}`;
  barra.dataset.tooltip = `${dica}<br><em>Tudo o que está no estoque conta, dentro ou fora das bolsas; as bolsas em si estão com alguém.</em>`;
  inv.querySelector(".coinage")?.after(barra) ?? inv.prepend(barra);

  // "com: fulano" nas bolsas extradimensionais
  for (const b of e.bolsas) {
    const linha = inv.querySelector(`li[data-item-id="${b.id}"] .item-name`);
    if (!linha || linha.querySelector(".rotr-com")) continue;
    const opcoes = [`<option value="">— ninguém —</option>`, ...membros(party).map(a => `<option value="${a.id}" ${a.id === b.comQuem ? "selected" : ""}>${esc(a.name)}</option>`)].join("");
    const span = document.createElement("span");
    span.className = "rotr-com";
    span.innerHTML = game.user.isGM || party.isOwner
      ? `com <select data-rotr-com="${b.id}">${opcoes}</select>`
      : `com ${esc(nomeDe(b.comQuem) ?? "ninguém")}`;
    linha.appendChild(span);
    span.querySelector("select")?.addEventListener("change", async (ev) => {
      ev.stopPropagation();
      const it = party.items.get(b.id);
      if (ev.target.value) await it.setFlag(MODULO, "comQuem", ev.target.value); else await it.unsetFlag(MODULO, "comQuem");
    });
    span.addEventListener("click", (ev) => ev.stopPropagation());
  }
}

/** Avisa quem pôs coisa no estoque se passou do limite. */
function avisar(item, _o, userId) {
  if (userId !== game.user.id || item.parent?.type !== "party") return;
  if (!(Number(game.settings.get(MODULO, "estoqueBase")) > 0)) return;
  const e = estoqueDoGrupo(item.parent);
  if (e?.excede) ui.notifications.warn(`Estoque do grupo: ${textoVolume(e.usado)} de ${textoVolume(e.limite)} — passou ${textoVolume(e.usado - e.limite)}. Alguém vai ter que carregar no próprio inventário.`);
}

// ---- Recipiente dentro de recipiente: pede confirmação ----------------------------
const ehRecipiente = (it) => it?.type === "backpack";
async function confirmarDentro(item, destino) {
  return foundry.applications.api.DialogV2.confirm({
    window: { title: "Guardar recipiente dentro de outro?", icon: "fa-solid fa-box-open" },
    content: `<p>Pôr <b>${esc(item.name)}</b> dentro de <b>${esc(destino?.name ?? "outro recipiente")}</b>?</p>
      <p class="rlc-dica">${item.system?.traits?.value?.includes?.("extradimensional") && destino?.system?.traits?.value?.includes?.("extradimensional") ? "Atenção: bolsa extradimensional dentro de outra rasga as duas pelas regras do PF2e. " : ""}Se você só queria reorganizar a lista, escolha Não.</p>`,
    yes: { label: "Sim, guardar dentro" }, no: { label: "Não", default: true }
  });
}

function bloquearRecipientes() {
  Hooks.on("preUpdateItem", (item, mud, opcoes, userId) => {
    if (opcoes.rotrDentroOk || userId !== game.user.id || !ehRecipiente(item)) return;
    const novo = foundry.utils.getProperty(mud, "system.containerId");
    if (!novo || novo === item.system?.containerId) return;
    const destino = item.actor?.items.get(novo);
    if (!ehRecipiente(destino)) return;
    const copia = foundry.utils.deepClone(mud);
    confirmarDentro(item, destino).then(ok => { if (ok) item.update(copia, { ...opcoes, rotrDentroOk: true }); });
    return false;
  });
  Hooks.on("preCreateItem", (item, dados, opcoes, userId) => {
    if (opcoes.rotrDentroOk || userId !== game.user.id || !ehRecipiente(item) || !item.parent) return;
    const novo = dados.system?.containerId;
    const destino = novo ? item.parent.items.get(novo) : null;
    if (!ehRecipiente(destino)) return;
    const copia = foundry.utils.deepClone(dados), pai = item.parent;
    confirmarDentro(item, destino).then(ok => {
      if (!ok) foundry.utils.setProperty(copia, "system.containerId", null);
      pai.createEmbeddedDocuments("Item", [copia], { ...opcoes, rotrDentroOk: true });
    });
    return false;
  });
}

export function registrarEstoqueReady() {
  bloquearRecipientes();
  Hooks.on("renderPartySheetPF2e", aoRenderizar);
  Hooks.on("createItem", avisar);
  Hooks.on("updateItem", (item, mud, o, uid) => { if (foundry.utils.hasProperty(mud, "system.quantity") || foundry.utils.hasProperty(mud, "system.containerId")) avisar(item, o, uid); });
  return { estoque: estoqueDoGrupo };
}
