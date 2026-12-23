// =============================================================================
// Conhecidos — os personagens dos jogadores na lista ("O Grupo")
// Cada PC com dono jogador ganha um cartão visível a todos, em "Conhece".
// Nome, retrato, título e os textos vêm da própria ficha (aba Biografia do PF2e),
// então cada jogador mantém o seu. Fatos, laços e anotações funcionam como nos NPCs.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNPC, salvarNPCs, npcNovo, retratoDoAtor, CATEGORIA_GRUPO } from "./dados.js";
import { mudancaDoGrupo } from "./grupo-mudanca.js";

const plano = (html) => {
  if (!html) return "";
  const d = document.createElement("div");
  d.innerHTML = String(html).replace(/<\/(p|li|h\d)>/g, "$&\n");
  return d.textContent.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
};

export const ehPC = (a) => a?.type === "character" && a.hasPlayerOwner;

/** Campos do cartão que vêm da ficha do PC. */
export function camposDoPC(a) {
  const b = a.system?.details?.biography ?? {};
  const partes = [
    ["Atitude", b.attitude], ["Crenças", b.beliefs], ["Gosta de", b.likes],
    ["Não gosta de", b.dislikes], ["Bordões", b.catchphrases]
  ].map(([r, v]) => [r, plano(v)]).filter(([, v]) => v);
  const titulo = [a.ancestry?.name, a.class?.name].filter(Boolean).join(" ");
  return {
    nome: a.name,
    img: retratoDoAtor(a),
    titulo: titulo || "Aventureiro",
    aparencia: plano(b.appearance),
    personalidade: partes.map(([r, v]) => `${r}: ${v}`).join("\n"),
    historia: plano(b.backstory)
  };
}

/** Mestre: cria/atualiza os cartões dos PCs. */
export async function sincronizarGrupo(atores = game.actors.filter(ehPC)) {
  if (!game.user.isGM) return;
  const mapa = {};
  for (const a of atores) {
    if (!ehPC(a)) continue;
    const atual = lerNPC(a.id);
    const n = foundry.utils.deepClone(atual ?? npcNovo(a.id, a));
    const c = camposDoPC(a);
    let mudou = !atual;
    for (const [k, v] of Object.entries(c)) if (n[k] !== v) { n[k] = v; mudou = true; }
    if (!n.pc) { n.pc = true; mudou = true; }
    if (n.categoria !== CATEGORIA_GRUPO) { n.categoria = CATEGORIA_GRUPO; mudou = true; }
    n.revelado ??= { todos: false, nivelTodos: -1, usuarios: {} };
    if (!n.revelado.todos || (n.revelado.nivelTodos ?? -1) < 2) { n.revelado.todos = true; n.revelado.nivelTodos = Math.max(2, n.revelado.nivelTodos ?? -1); mudou = true; }
    if (n.atitude !== "desconhecida") { n.atitude = "desconhecida"; mudou = true; }
    if (mudou) mapa[a.id] = n;
  }
  if (Object.keys(mapa).length) await salvarNPCs(mapa);
}

export function registrarGrupo() {
  const ligar = game.settings.get(MODULO, "conhecidosGrupo");
  if (!ligar) return;
  if (game.user.isGM) sincronizarGrupo().catch(e => console.warn(`${MODULO} | grupo`, e));
  let t = null;
  // Dano, condições e moedas não mexem no cartão: só nome, retrato, biografia e dono.
  const depois = (a, mudancas) => {
    if (!game.user.isGM || a?.type !== "character") return;
    if (mudancas && !mudancaDoGrupo(mudancas)) return;
    clearTimeout(t);
    t = setTimeout(() => sincronizarGrupo().catch(e => console.warn(`${MODULO} | grupo`, e)), 800);
  };
  Hooks.on("updateActor", depois);
  Hooks.on("createActor", (a) => depois(a, null));
}

export function registrarConfigGrupo() {
  game.settings.register(MODULO, "conhecidosGrupo", {
    name: "Pessoas que conhecemos: mostrar o grupo",
    hint: "Os personagens dos jogadores aparecem na lista para todos, com nome, retrato e os textos da aba Biografia da ficha (a história só no nível De confiança).",
    scope: "world", config: true, type: Boolean, default: true, requiresReload: true
  });
}
