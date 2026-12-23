// =============================================================================
// Parede grossa. As paredes do Mestre continuam lá (barram movimento e som); a visão e
// a luz passam para bordas de mão única em volta do "tijolo", então cada lado vê a
// parede inteira. As bordas são refeitas sozinhas quando uma parede muda.
//  cena.flags.paredes = { grossas, espessura }
//  parede do Mestre: flag "antes" { sight, light }   borda: flag "borda" { porta }
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { bordasGrossas, sairDoTijolo } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";

/** isUndo: o que a oficina grava não entra no Ctrl+Z do Foundry (ela tem o dela). */
export const OPC = { rotrMapas: true, isUndo: true };
/** Grava na cena; se o servidor disser que o documento "não existe" (falha passageira dele), espera e tenta mais uma vez. */
export async function gravar(cena, acao, tipo, dados, op = OPC) {
  const col = cena.getEmbeddedCollection(tipo), vai = () => { const d = acao === "create" ? dados : dados.filter(x => col.has(x._id ?? x)); return d.length ? cena[`${acao}EmbeddedDocuments`](tipo, d, op) : []; };
  try { return await vai(); }
  catch (e) { if (acao === "create" || !/does not exist/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 300)); return vai(); }
}
export const ehBorda = (w) => !!w.flags?.[MODULO]?.borda;
export const confDe = (cena) => ({ grossas: !cena?.walls.size, espessura: Math.round((cena?.grid?.size ?? 100) * 0.3), ...(cena?.getFlag(MODULO, "paredes") ?? {}) });
export const paredesDoMestre = (cena) => cena.walls.filter(w => !ehBorda(w));

/** O que a parede é de verdade (na parede grossa, a visão dela fica zerada e guardada). */
export function natureza(w) {
  const antes = w.flags?.[MODULO]?.antes, v = antes && !w.sight ? antes : { sight: w.sight, light: w.light };
  const tipo = v.sight !== 20 || w.dir || !w.move ? "outra" : w.door ? "porta" : "solida";
  return { ...v, tipo };
}
const lotes = async (l, f, n = 400) => { for (let i = 0; i < l.length; i += n) await f(l.slice(i, i + n)); };

let fila = Promise.resolve();
/** Refaz as bordas da cena (ou tira, se a cena não está com paredes grossas). */
export const refazer = (cena) => (fila = fila.catch(() => {}).then(() => refazerJa(cena)));
async function refazerJa(cena) {
  const cf = confDe(cena), velhas = cena.walls.filter(ehBorda).map(w => w.id), minhas = paredesDoMestre(cena);
  const ups = [], lista = [];
  for (const w of minhas) {
    const n = natureza(w), antes = w.flags?.[MODULO]?.antes;
    if (!cf.grossas) { if (antes) ups.push({ _id: w.id, sight: n.sight, light: n.light, [`flags.${MODULO}.antes`]: _del() }); continue; }
    if (n.tipo === "outra") { if (w.move > 0 && w.sight === 0 && !antes) lista.push({ id: w.id, c: [...w.c], tipo: "vao" }); continue; }
    lista.push({ id: w.id, c: [...w.c], tipo: n.tipo });
    if (w.sight || w.light || !antes) ups.push({ _id: w.id, sight: 0, light: 0, [`flags.${MODULO}.antes`]: { sight: n.sight, light: n.light } });
  }
  const novas = cf.grossas ? bordasGrossas(lista, cf.espessura, ClipperLib).map(b => {
    const d = b.porta && cena.walls.get(b.porta);
    if (b.tampa) return { c: b.c, dir: 2, move: 0, sound: 0, ...batente(d), flags: { [MODULO]: { borda: { porta: b.porta, tampa: true } } } };
    return { c: b.c, dir: 2, move: 0, sound: 0, sight: 20, light: d ? natureza(d).light : 20, ...(d ? { door: d.door, ds: d.ds, doorSound: "" } : {}), flags: { [MODULO]: { borda: { porta: b.porta } } } };
  }) : [];
  if (novas.length) await lotes(novas, (l) => cena.createEmbeddedDocuments("Wall", l, OPC)); // primeiro as novas: nunca fica um buraco
  if (ups.length) await lotes(ups, (l) => gravar(cena, "update", "Wall", l));
  if (velhas.length) await gravar(cena, "delete", "Wall", velhas);
  return { bordas: novas.length, paredes: minhas.length };
}
/** Batente: só barra a visão com a porta aberta. */
const batente = (porta) => porta.ds === 1 ? { sight: 20, light: 20 } : { sight: 0, light: 0 };
const _del = () => new foundry.data.operators.ForcedDeletion();

/** Bordas de porta que não batem com a porta (várias de uma vez viram uma gravação só). */
const conferir = foundry.utils.debounce((cena) => {
  const l = cena.walls.filter(x => x.flags?.[MODULO]?.borda?.porta).map(x => {
    const b = x.flags[MODULO].borda, d = cena.walls.get(b.porta); if (!d) return null;
    const v = b.tampa ? batente(d) : { ds: d.ds }; return Object.keys(v).some(k => x[k] !== v[k]) ? { _id: x.id, ...v } : null;
  }).filter(Boolean);
  if (l.length) gravar(cena, "update", "Wall", l);
}, 20);

export function registrarGrossas() {
  // Refaz sozinho quando o Mestre mexe nas paredes (uma vez, depois que ele para)
  const adiar = {};
  const mexeu = (w, op, uid) => {
    if (uid !== game.user.id || !game.user.isGM || op?.rotrMapas || !w.parent || !confDe(w.parent).grossas) return;
    clearTimeout(adiar[w.parent.id]); adiar[w.parent.id] = setTimeout(() => refazer(w.parent).catch(e => console.error("rotr | paredes", e)), 700);
  };
  Hooks.on("createWall", (w, o, u) => { limpar(); mexeu(w, o, u); });
  Hooks.on("deleteWall", (w, o, u) => { limpar(); mexeu(w, o, u); });
  Hooks.on("updateWall", (w, d, o, u) => {
    limpar();
    // porta abriu/fechou: as bordas dela acompanham (quem mexeu, se for Mestre; senão o Mestre ativo)
    if ("ds" in d && !ehBorda(w) && (game.users.get(u)?.isGM ? u === game.user.id : game.users.activeGM?.isSelf)) conferir(w.parent);
    // porta dupla: as duas folhas abrem, fecham e trancam juntas
    const par = w.flags?.[MODULO]?.dupla;
    if ("ds" in d && par && !ehBorda(w) && (game.users.get(u)?.isGM ? u === game.user.id : game.users.activeGM?.isSelf)) {
      const l = w.parent.walls.filter(x => x.id !== w.id && x.door && x.flags?.[MODULO]?.dupla === par && x.ds !== w.ds).map(x => ({ _id: x.id, ds: w.ds }));
      if (l.length) gravar(w.parent, "update", "Wall", l);
    }
    if (["c", "door", "sight", "light", "dir", "move"].some(k => k in d)) mexeu(w, o, u);
  });
  // As bordas não aparecem na camada de paredes, nem com ícone de porta
  Hooks.on("refreshWall", (p) => { if (ehBorda(p.document)) { p.renderable = false; p.eventMode = "none"; } });
  const W = CONFIG.Wall.objectClass.prototype, icone = W.createDoorControl;
  W.createDoorControl = function () { return ehBorda(this.document) ? null : icone.call(this); };

  // Token ou luz que caiu em cima do tijolo: a visão e a luz saem do ponto livre mais perto
  let guardadas = null;
  const limpar = () => { guardadas = null; };
  Hooks.on("canvasInit", limpar);
  Hooks.on("canvasReady", () => { if (game.users.activeGM?.isSelf && canvas.scene) conferir(canvas.scene); });
  const bordas = () => guardadas ??= (canvas.scene?.walls ?? []).filter(w => ehBorda(w) && !w.flags[MODULO].borda.tampa).map(w => ({ c: w.c, aberta: w.door > 0 && w.ds === 1 }));
  const puxar = (d) => { const b = d && bordas(); if (b?.length) { const p = sairDoTijolo([d.x, d.y], b); if (p) { d.x = p[0]; d.y = p[1]; } } return d; };
  for (const [C, m] of [[CONFIG.Token.objectClass, "_getVisionSourceData"], [CONFIG.Token.objectClass, "_getLightSourceData"], [CONFIG.AmbientLight.objectClass, "_getLightSourceData"]]) {
    const antes = C.prototype[m]; if (!antes) continue;
    C.prototype[m] = function (...a) { return puxar(antes.apply(this, a)); };
  }
}
