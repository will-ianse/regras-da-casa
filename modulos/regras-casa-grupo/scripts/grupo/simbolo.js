// O símbolo do grupo no mapa: quatro cores prontas (desenho nosso) ou qualquer imagem.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
const PASTA = "modules/regras-casa-grupo/imagens", CORES = { azul: "Azul", vermelho: "Vermelho", verde: "Verde", roxo: "Roxo" };
export const PADRAO = `${PASTA}/grupo-azul.webp`, DO_PF2E = /default-icons\/party\.svg$|mystery-man\.svg$/;
export const simbolos = (party) => { const atual = party.prototypeToken?.texture?.src ?? ""; const l = Object.entries(CORES).map(([k, nome]) => ({ src: `${PASTA}/grupo-${k}.webp`, nome, usa: atual === `${PASTA}/grupo-${k}.webp` })); return { lista: l, atual, outro: !l.some(x => x.usa) }; };
/** Troca no token padrão do grupo e nos que já estão nas cenas. */
export async function usarSimbolo(party, src) {
  if (!game.user.isGM || !src) return; const t = { texture: { src }, ring: { enabled: false } }; await party.update({ prototypeToken: t }); let n = 0;
  for (const s of game.scenes) { const l = s.tokens.filter(x => x.actorId === party.id).map(x => ({ _id: x.id, ...t })); if (l.length) { await s.updateEmbeddedDocuments("Token", l); n += l.length; } }
  ui.notifications.info(n ? `Símbolo trocado, também ${n === 1 ? "no token que já estava" : `nos ${n} tokens que já estavam`} no mapa.` : "Símbolo trocado: vale para o próximo token do grupo.");
}
export function escolherImagem(party) { const F = foundry.applications.apps.FilePicker?.implementation ?? globalThis.FilePicker; return new F({ type: "image", current: party.prototypeToken?.texture?.src ?? "", callback: (p) => usarSimbolo(party, p) }).browse(); }
/** Grupo novo, sem imagem escolhida: já nasce com o nosso símbolo. */
export function registrarSimbolo() { Hooks.on("preCreateActor", (a, d, op, uid) => { if (uid !== game.user.id || a.type !== "party") return; const x = a.prototypeToken?.texture?.src; if (!x || DO_PF2E.test(x)) a.updateSource({ prototypeToken: { texture: { src: PADRAO } } }); }); }
