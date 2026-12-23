// =============================================================================
// Fichas arquivadas: guarda personagens (e NPCs) de quem saiu da mesa sem apagar.
// Vai para a pasta "Arquivadas", some para os jogadores e sai do grupo; restaurar
// devolve donos, pasta, grupo e o personagem do usuário.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNPC, salvarNPC, CATEGORIA_GRUPO } from "../conhecidos/dados.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? "")), CATEGORIA_ANTIGOS = "Antigos companheiros";
export const estaArquivada = (a) => !!a?.getFlag?.(MODULO, "arquivada");
const substituir = (v) => foundry.data.operators.ForcedReplacement.create(v);

async function pastaArquivo() {
  return game.folders.find(f => f.type === "Actor" && f.getFlag(MODULO, "arquivo"))
    ?? Folder.implementation.create({ name: "Arquivadas", type: "Actor", color: "#4b5563", sorting: "a", sort: 1e9, flags: { [MODULO]: { arquivo: true } } });
}
const cenasCom = (a) => game.scenes.map(s => ({ s, t: s.tokens.filter(t => t.actorId === a.id) })).filter(x => x.t.length);

export async function arquivar(a, { tirarTokens = false } = {}) {
  if (!game.user.isGM || a.pack || estaArquivada(a) || a.type === "party") return;
  const donos = { ...a._source.ownership }, grupos = game.actors.filter(p => p.type === "party" && p.members?.some(m => m.id === a.id)), usuarios = game.users.filter(u => !u.isGM && u._source.character === a.id);
  const cartao = lerNPC(a.id), pasta = await pastaArquivo();
  const antes = { em: Date.now(), donos, pasta: a.folder?.id ?? null, grupos: grupos.map(p => p.id), usuarios: usuarios.map(u => u.id), cartao: cartao ? { pc: !!cartao.pc, categoria: cartao.categoria ?? "" } : null };
  for (const p of grupos) await p.removeMembers(a.uuid);
  for (const c of game.combats) { const ids = c.combatants.filter(x => x.actorId === a.id).map(x => x.id); if (ids.length) await c.deleteEmbeddedDocuments("Combatant", ids); }
  for (const u of usuarios) await u.update({ character: null });
  if (tirarTokens) for (const { s, t } of cenasCom(a)) await s.deleteEmbeddedDocuments("Token", t.map(x => x.id));
  const novos = Object.fromEntries(Object.entries(donos).filter(([id]) => game.users.get(id)?.isGM)); novos.default = 0;
  await a.update({ folder: pasta.id, ownership: substituir(novos), [`flags.${MODULO}.arquivada`]: antes });
  if (cartao?.pc) await salvarNPC({ ...foundry.utils.deepClone(cartao), pc: false, categoria: cartao.categoria === CATEGORIA_GRUPO ? CATEGORIA_ANTIGOS : cartao.categoria });
  ui.notifications.info(`${a.name} foi para a pasta Arquivadas.`);
}
export async function restaurar(a) {
  const f = a?.getFlag(MODULO, "arquivada"); if (!game.user.isGM || !f) return;
  const donos = Object.fromEntries(Object.entries(f.donos ?? {}).filter(([id]) => id === "default" || game.users.get(id)));
  await a.update({ folder: game.folders.get(f.pasta)?.id ?? null, ownership: substituir(donos), [`flags.${MODULO}.arquivada`]: new foundry.data.operators.ForcedDeletion() });
  for (const id of f.usuarios ?? []) { const u = game.users.get(id); if (u && !u.character) await u.update({ character: a.id }); }
  for (const id of f.grupos ?? []) { const p = game.actors.get(id); if (p && !p.members.some(m => m.id === a.id)) await p.addMembers(a); }
  const c = lerNPC(a.id); if (c && f.cartao?.pc) await salvarNPC({ ...foundry.utils.deepClone(c), ...f.cartao });
  ui.notifications.info(`${a.name} voltou${(f.grupos ?? []).length ? " para o grupo" : ""}.`);
}
async function perguntar(a) {
  const cs = cenasCom(a), donos = Object.entries(a._source.ownership).filter(([id, n]) => n >= 3 && game.users.get(id) && !game.users.get(id).isGM).map(([id]) => game.users.get(id).name);
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Arquivar ficha", icon: "fa-solid fa-box-archive" }, classes: ["rotr-dlg"], position: { width: 430 }, rejectClose: false,
    content: `<p><b>${esc(a.name)}</b> vai para a pasta <b>Arquivadas</b>. Nada é apagado.</p><ul><li>Os jogadores deixam de ver a ficha${donos.length ? ` (hoje é de ${esc(donos.join(", "))})` : ""}.</li><li>Sai do grupo, dos combates e das ações automáticas da casa.</li><li>Botão direito › Restaurar ficha desfaz.</li></ul>${cs.length ? `<label><input type="checkbox" name="tokens"> Tirar também os tokens de: ${esc(cs.map(x => x.s.name).join(", "))} <small>(estes não voltam ao restaurar)</small></label>` : ""}`,
    buttons: [{ action: "ok", label: "Arquivar", icon: "fa-solid fa-box-archive", callback: (ev, b) => ({ tirarTokens: !!b.form.elements.tokens?.checked }) }, { action: "nao", label: "Cancelar", icon: "fa-solid fa-xmark", default: true }]
  });
  if (r && typeof r === "object") await arquivar(a, r);
}
export function registrarArquivo() {
  Hooks.on("getActorContextOptions", (app, menu) => {
    if (!game.user.isGM || (app.collection ?? game.actors) !== game.actors) return; const de = (li) => game.actors.get((li.dataset ?? li[0]?.dataset)?.entryId);
    menu.push({ label: "Arquivar ficha", icon: "fa-solid fa-box-archive", visible: (li) => { const a = de(li); return !!a && a.type !== "party" && !estaArquivada(a); }, onClick: (ev, li) => perguntar(de(li)) },
      { label: "Restaurar ficha", icon: "fa-solid fa-box-open", visible: (li) => estaArquivada(de(li)), onClick: (ev, li) => restaurar(de(li)) });
  });
  return { arquivar, restaurar };
}
