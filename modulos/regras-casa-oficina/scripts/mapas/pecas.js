// Luz e teto dos remendos: o bloco guarda o que ele traz, e a luz do Foundry anda, some e é apagada com ele.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { LUZES, pontoDaLuz } from "./pecas-regras.js";
const { DialogV2 } = foundry.applications.api, flag = (t, k) => t.getFlag(MODULO, k);

/** Bloco por cima dos tokens, que fica quase transparente quando alguém passa embaixo; ou de volta ao chão. */
export const comoTeto = (sim) => ({ elevation: sim ? 10 : 0, occlusion: { modes: sim ? [CONST.OCCLUSION_MODES.FADE] : [], alpha: sim ? 0.15 : 0 } });
const luzDe = (t) => t.parent.lights.find(l => flag(l, "doRemendo") === t.id);
const dadosDaLuz = (t) => { const L = LUZES[flag(t, "luz")], p = pontoDaLuz({ x: t.x, y: t.y, w: t.width, h: t.height, giro: t.rotation, espelho: t.texture.scaleX < 0 }, flag(t, "luzEm") ?? undefined);
  return { ...p, hidden: t.hidden, levels: [...(t.levels ?? [])], config: { bright: L.bright, dim: L.dim, color: L.color, alpha: L.alpha, luminosity: 0.35, animation: { type: L.anim[0], speed: L.anim[1], intensity: L.anim[2] } }, flags: { [MODULO]: { doRemendo: t.id } } }; };
let fila = Promise.resolve(); const emFila = (fn) => { fila = fila.then(fn).catch(e => console.warn("rotr | luz do remendo", e)); return fila; };
export function registrarLuzes() {
  const meu = (t, uid) => uid === game.user.id && game.user.isGM && t.parent;
  Hooks.on("createTile", (t, op, uid) => { if (meu(t, uid) && flag(t, "luz") in LUZES) emFila(() => luzDe(t) ? null : t.parent.createEmbeddedDocuments("AmbientLight", [dadosDaLuz(t)])); });
  Hooks.on("updateTile", (t, d, op, uid) => {
    if (!meu(t, uid)) return; const f = d.flags?.[MODULO], trocou = f && ("luz" in f || "-=luz" in f), andou = ["x", "y", "width", "height", "rotation", "hidden", "texture"].some(k => k in d); if (!trocou && !(andou && flag(t, "luz") in LUZES)) return;
    emFila(async () => { const l = luzDe(t), tem = flag(t, "luz") in LUZES; if (!tem) return l?.delete(); const n = dadosDaLuz(t); if (l) return l.update(trocou ? n : { x: n.x, y: n.y, hidden: n.hidden }); if (trocou) return t.parent.createEmbeddedDocuments("AmbientLight", [n]); });
  });
  Hooks.on("deleteTile", (t, op, uid) => { if (meu(t, uid)) emFila(() => luzDe(t)?.delete()); });
}
/** Os dois campos, para as janelinhas do estoque e do mapa. */
export const camposDeLuz = (v = {}) => `<div class="form-group"><label>Luz</label><select name="luz"><option value="">Nenhuma</option>${Object.entries(LUZES).map(([k, l]) => `<option value="${k}" ${v.luz === k ? "selected" : ""}>${l.nome} (${l.bright ? `${l.bright} pés, ` : ""}penumbra até ${l.dim})</option>`).join("")}</select></div>
  <div class="form-group"><label>Teto</label><input type="checkbox" name="teto" ${v.teto ? "checked" : ""}></div><p class="hint">Teto fica por cima dos tokens e quase some quando alguém passa embaixo. Bom para copas de árvore e telhados.</p>`;
export const lerLuz = (f) => ({ luz: f.luz.value, teto: f.teto.checked });
export async function perguntarLuz(t) { return DialogV2.prompt({ window: { title: "Luz e teto do remendo", icon: "fa-solid fa-lightbulb" }, classes: ["rotr-dlg"], rejectClose: false, content: camposDeLuz({ luz: flag(t, "luz"), teto: flag(t, "teto") }), ok: { label: "Gravar", callback: (ev, b) => lerLuz(b.form.elements) } }); }
