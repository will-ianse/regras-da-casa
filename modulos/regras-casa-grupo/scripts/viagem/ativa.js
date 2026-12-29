// A viagem em andamento, fora do mapa: para a ficha do grupo.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { rotaDe } from "./dados.js";
import { abrirViagem, painelAberto, situacaoDa } from "./janela.js";

/** As rotas mostradas à mesa, uma por mapa: a do mapa aberto primeiro, depois as que ainda não chegaram. */
export function viagensAtivas() {
  if (!ligada("viagem")) return [];
  return game.scenes.filter(s => rotaDe(s)?.pts?.length).map(s => { try { return { id: s.id, mapa: s.name, aqui: s.id === canvas.scene?.id, podeVer: s.id === canvas.scene?.id || s.testUserPermission(game.user, "LIMITED"), ...situacaoDa(s) }; } catch (e) { console.warn("rotr | viagem na ficha do grupo", e); return null; } }).filter(Boolean)
    .sort((a, b) => b.aqui - a.aqui || a.chegou - b.chegou);
}
/** Abre o mapa da viagem com o painel e a rota à vista; andar: "dia" também leva o grupo um dia adiante. */
export async function irParaViagem(id, andar = null) {
  const s = game.scenes.get(id); if (!s) return;
  if (canvas.scene?.id !== id) { await s.view(); for (let i = 0; i < 100 && !(canvas.ready && canvas.scene?.id === id); i++) await new Promise(r => setTimeout(r, 100)); }
  const p = painelAberto() ?? abrirViagem(); if (!p) return; for (let i = 0; i < 30 && !p.rendered; i++) await new Promise(r => setTimeout(r, 50));
  await p.verRota(); if (andar && game.user.isGM) return p.andar(andar);
}
export const encerrarViagem = (id) => game.user.isGM ? game.scenes.get(id)?.unsetFlag(MODULO, "rota") : null;
/** Chama fn quando uma rota anda, aparece ou some, e quando o dia muda no meio de uma viagem. */
export function aoMudarViagem(fn) {
  const f = foundry.utils.debounce(fn, 250); Hooks.on("updateScene", (s, d) => { const x = d.flags?.[MODULO]; if (x && Object.keys(x).some(k => /rota/.test(k))) f(); });
  Hooks.on("deleteScene", (s) => { if (rotaDe(s)) f(); }); Hooks.on("canvasReady", () => { if (viagensAtivas().length) f(); }); Hooks.on("updateWorldTime", () => { if (viagensAtivas().length) f(); });
}
