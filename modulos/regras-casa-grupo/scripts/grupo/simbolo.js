// O símbolo do grupo no mapa: cinco modelos em quatro cores (desenhos nossos) ou qualquer imagem.
// Os pinos ficam com a ponta no centro do token, que é o ponto por onde a rota passa.
import { achar, caminho, ajuste, MODELOS, CORES, TAMANHOS } from "./simbolo-regras.js";
export const PADRAO = { modelo: "bussola", cor: "azul", tamanho: "medio" }, DO_PF2E = /default-icons\/party\.svg$|mystery-man\.svg$/;
const dados = (src, tamanho) => ({ texture: ajuste(src, tamanho), lockRotation: true, ring: { enabled: false }, flags: { pf2e: { autoscale: false } } });

export function simbolos(party) {
  const t = party.prototypeToken?.texture ?? {}, a = achar(t.src, t.scaleX), cor = a?.cor ?? "azul", modelo = a?.modelo ?? "bussola";
  return { atual: t.src ?? "", outro: !a, pino: !a?.redondo, modelos: Object.entries(MODELOS).map(([k, nome]) => ({ src: caminho(k, cor), nome, usa: a?.modelo === k })), cores: Object.entries(CORES).map(([k, [nome, hex]]) => ({ src: caminho(modelo, k), nome, hex, usa: a?.cor === k })),
    tamanhos: a && !a.redondo ? Object.entries(TAMANHOS).map(([k, [nome]]) => ({ k, nome, usa: a.tamanho === k })) : null };
}
/** Troca no token padrão do grupo e nos que já estão nas cenas. */
export async function usarSimbolo(party, src, tamanho = null) {
  if (!game.user.isGM || !src) return; const x = party.prototypeToken?.texture, t = dados(src, tamanho ?? achar(x?.src, x?.scaleX)?.tamanho ?? "medio"); await party.update({ prototypeToken: t }); let n = 0;
  for (const s of game.scenes) { const l = s.tokens.filter(x => x.actorId === party.id).map(x => ({ _id: x.id, ...t })); if (l.length) { await s.updateEmbeddedDocuments("Token", l); n += l.length; } }
  ui.notifications.info(n ? `Símbolo trocado, também ${n === 1 ? "no token que já estava" : `nos ${n} tokens que já estavam`} no mapa.` : "Símbolo trocado: vale para o próximo token do grupo.");
}
export const tamanhoDoSimbolo = (party, tamanho) => usarSimbolo(party, party.prototypeToken?.texture?.src, tamanho);
export function escolherImagem(party) { const F = foundry.applications.apps.FilePicker?.implementation ?? globalThis.FilePicker; return new F({ type: "image", current: party.prototypeToken?.texture?.src ?? "", callback: (p) => usarSimbolo(party, p) }).browse(); }
/** Grupo novo, sem imagem escolhida: já nasce com o nosso símbolo. */
export function registrarSimbolo() { Hooks.on("preCreateActor", (a, d, op, uid) => { if (uid !== game.user.id || a.type !== "party") return; const x = a.prototypeToken?.texture?.src; if (!x || DO_PF2E.test(x)) a.updateSource({ prototypeToken: dados(caminho(PADRAO.modelo, PADRAO.cor), PADRAO.tamanho) }); }); }
