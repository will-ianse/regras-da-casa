// =============================================================================
// Ações com janela própria (Magus, Explorar Vulnerabilidade, Comandante…): uma linha no
// começo dos ataques da ficha, que abre a janela e pode ser arrastada para a barra de macros.
// =============================================================================
import { MODULO } from "./essencia/config.js";
const defs = new Map(), h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const val = (x, a) => typeof x === "function" ? x(a) : x;
/** def = { id, nome, img, dica, botao, vale(ator), abrir(ator) } ; nome e img podem ser funções do ator. */
export function acaoRapida(def) { defs.set(def.id, def); }

/** O que a macro da barra chama. Sem a ficha gravada, vale o token selecionado ou o personagem de quem clicou. */
export function usarAcaoRapida(id, uuid) {
  const d = defs.get(id); if (!d) return ui.notifications.warn("Esta ação está desligada nesta mesa.");
  const a = [fromUuidSync(uuid ?? ""), canvas.tokens?.controlled[0]?.actor, game.user.character].find(x => x?.isOwner && d.vale(x)); if (!a) return ui.notifications.warn("Selecione o token de quem tem esta ação."); return d.abrir(a);
}
async function criarMacro({ k, ator }, vaga) {
  const d = defs.get(k), a = fromUuidSync(ator ?? ""); if (!d) return; const command = `game.modules.get("${MODULO}").api.acaoRapida("${k}", "${a?.uuid ?? ""}");`;
  const m = game.macros.find(x => x.command === command && x.isOwner) ?? await getDocumentClass("Macro").create({ name: val(d.nome, a), type: "script", img: val(d.img, a) || "icons/svg/house.svg", command }); await game.user.assignHotbarMacro(m, vaga);
}
Hooks.on("hotbarDrop", (_b, d, vaga) => { if (d?.type !== "RotrAcao") return; criarMacro(d, vaga).catch(e => ui.notifications.error(e.message)); return false; });
Hooks.on("renderCharacterSheetPF2e", (ficha, html) => {
  const a = ficha.actor, el = html instanceof HTMLElement ? html : html?.[0]; if (!a?.isOwner || !el) return; const golpes = el.querySelector(".strikes-list"), l = [...defs.values()].filter(d => { try { return d.vale(a); } catch { return false; } });
  if (!golpes || !l.length) return; el.querySelector(".rotr-rapidas")?.remove(); const ol = document.createElement("ol"); ol.className = "actions-list directory-list rotr-rapidas";
  for (const d of l) {
    const li = document.createElement("li"); li.draggable = true; li.dataset.tooltip = `${h(val(d.dica, a) ?? "")} Arraste para a barra de macros.`.trim();
    li.innerHTML = `<img src="${h(val(d.img, a))}" alt="" draggable="false"><h4>${h(val(d.nome, a))}</h4><button type="button"><i class="fa-solid fa-play"></i> ${h(d.botao ?? "Abrir")}</button>`;
    li.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (e.target.closest("button, img, h4")) d.abrir(a); });
    li.addEventListener("dragstart", (e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify({ type: "RotrAcao", k: d.id, ator: a.uuid })); }); ol.append(li);
  }
  golpes.before(ol);
});
