// =============================================================================
// Desviar sozinho: ao arrastar um token, se a linha reta bate numa parede ou passa
// por inimigo, buraco ou terreno difícil, a régua procura o caminho mais barato.
// Só calcula quando a linha reta tem problema e o quadrado de destino muda.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { obstaculosDe, quadradosOcupados, foraDeCombate } from "../mapas/obstaculos.js";
import { cruza, dentroDe } from "../../../rotr-sistemas-casa/scripts/mapas/obst-regras.js";
import { acharCaminho, dobras, maisProximas, custoBase } from "./caminho-regras.js";

const paredes = new Map(); let versao = 0, ultimo = { k: "", v: null };
const mudou = (tudo) => { versao++; if (tudo) paredes.clear(); };
const INIMIGO = 30, VAO = 60;

/** Contas da grade para este token (célula = canto de cima à esquerda). */
function grade(t, acao = t.movementAction) {
  const cena = t.parent, s = cena.grid.size, tok = t.object, w = t.width, h = t.height, tipo = CONFIG.Token.movement.actions[acao]?.walls, voa = acao === "fly";
  const meio = (c) => ({ x: (c[0] + w / 2) * s, y: (c[1] + h / 2) * s, elevation: t.elevation });
  const cfg = tipo ? tok._getMovementCollisionTestConfiguration({ actionConfig: CONFIG.Token.movement.actions[acao], level: t.level }, {}) : null;
  const colide = (a, b) => !!tipo && CONFIG.Canvas.polygonBackends[tipo].testCollision(a, b, { ...cfg, mode: "any" });
  const bate = (a, b) => { if (!tipo) return false; const k = `${a}|${b}|${w}|${tipo}|${t.elevation}|${t.level}`; let r = paredes.get(k); if (r === undefined) { r = colide(meio(a), meio(b)); paredes.set(k, r); } return r; };
  const sobre = (c, o) => c[0] * s < o.x + o.w - 1 && (c[0] + w) * s > o.x + 1 && c[1] * s < o.y + o.h - 1 && (c[1] + h) * s > o.y + 1;
  const outros = cena.tokens.filter(o => o !== t && o.actor && !o.hidden && (game.user.isGM || o.object?.visible) && !["loot", "hazard", "party"].includes(o.actor.type) && !foraDeCombate(o) && Math.abs((o.elevation ?? 0) - (t.elevation ?? 0)) < 5).map(o => ({ x: o._source.x, y: o._source.y, w: o.width * s, h: o.height * s, inimigo: !!t.actor && !t.actor.isAllyOf(o.actor) && t.actor.isEnemyOf?.(o.actor) !== false }));
  return { cena, s, meio, colide, bate, sobre, outros, voa, celula: (p) => [Math.round(p.x / s), Math.round(p.y / s)] };
}
/** Pés a mais de entrar em b vindo de a. */
function preco(t, g) {
  const dif = quadradosOcupados(t), obst = g.voa ? [] : obstaculosDe(g.cena).filter(o => o.vao || t.elevation < o.altura), jogador = !game.user.isGM && canvas.visibility.tokenVision, d = g.cena.dimensions, cel = new Map();
  const reg = g.voa ? [] : g.cena.regions.contents.map(r => ({ r, p: Math.max(0, ...r.behaviors.filter(b => !b.disabled && b.type === "environmentFeature").map(b => 5 * (b.system?.terrain?.difficult ?? 0))) })).filter(x => x.p > 0);
  const da = (c) => { const k = `${c}`; let r = cel.get(k); if (r !== undefined) return r; const m = g.meio(c), p = [m.x, m.y]; r = 0;
    if (!d.rect.contains(m.x, m.y) || (jogador && !canvas.fog.isPointExplored(m) && !canvas.visibility.testVisibility(m))) r = Infinity; // não entrega o que o jogador ainda não viu
    else { for (const o of g.outros) if (g.sobre(c, o)) r += o.inimigo ? INIMIGO : 0.5; for (const o of dif) if (p[0] > o.x && p[1] > o.y && p[0] < o.x + o.w && p[1] < o.y + o.h) { r += 5; break; } for (const x of reg) if (x.r.testPoint(m)) { r += x.p; break; } }
    cel.set(k, r); return r; };
  const vaos = obst.filter(o => o.vao), baixos = obst.filter(o => !o.vao);
  return (a, b) => {
    let r = da(b); if (r === Infinity) return r; const pa = g.meio(a), pb = g.meio(b), A = [pa.x, pa.y], B = [pb.x, pb.y];
    for (const o of vaos) if (dentroDe(B, o.segs) !== dentroDe(A, o.segs)) r += VAO; for (const o of baixos) if (o.segs.some(c => cruza(A, B, c))) r += o.custo ? Math.max(5, o.custo) : INIMIGO;
    return g.bate(a, b) ? Infinity : r;
  };
}
/** Os pontos do caminho com os desvios, ou null se a linha reta já serve. */
function desviar(t, ws) {
  const g = grade(t, ws.at(-1).action), fim = [ws[0]]; let mexeu = false, custo = null;
  for (let k = 1; k < ws.length; k++) {
    const a = ws[k - 1], b = ws[k], ca = g.celula(a), cb = g.celula(b); if (`${ca}` === `${cb}` || a.elevation !== b.elevation) { fim.push(b); continue; }
    const chave = `${t.uuid}|${ca}|${cb}|${b.action}|${versao}|${t.elevation}`; let v = ultimo.k === chave ? ultimo.v : undefined;
    if (v === undefined) {
      custo ??= preco(t, g); const barrou = g.colide(g.meio(ca), g.meio(cb)), m = (c) => ({ x: (c[0] + 0.5) * g.s, y: (c[1] + 0.5) * g.s }), reto = canvas.grid.getDirectPath([m(ca), m(cb)]).map(o => [o.j, o.i]);
      let soma = 0, extra = 0; for (let i = 1; i < reto.length; i++) { const e = custo(reto[i - 1], reto[i]); soma += custoBase(reto[i - 1], reto[i]) + e; if (i < reto.length - 1) extra += e; }
      v = null; if (barrou || extra > 0) { const r = acharCaminho(ca, cb, custo); if (r && (barrou || r.custo < soma - 0.01)) v = dobras(r.celulas).slice(0, -1); }
      if (ws.length === 2) ultimo = { k: chave, v };
    }
    if (v?.length) { mexeu = true; for (const c of v) fim.push({ ...b, x: c[0] * g.s, y: c[1] * g.s, snapped: true, explicit: false, checkpoint: false }); } fim.push(b);
  }
  return mexeu ? fim : null;
}
/** Quadrados livres mais próximos do token: [{ x, y }]. */
export function livresPerto(t) {
  if (!t.object || !canvas.grid.isSquare) return []; const g = grade(t), d = g.cena.dimensions.rect;
  return maisProximas(g.celula(t._source), (a, b) => { const m = g.meio(b); return d.contains(m.x, m.y) && !g.bate(a, b); }, (c) => !g.outros.some(o => g.sobre(c, o))).map(c => ({ x: c[0] * g.s, y: c[1] * g.s }));
}
export function registrarCaminhoInit() {
  game.settings.register(MODULO, "desviar", { name: "Token desvia sozinho", hint: "Ao arrastar um token, a régua contorna paredes, inimigos, buracos e terreno difícil pelo caminho mais curto. Segure Alt para ir em linha reta. Vale só para você.", scope: "client", config: true, type: Boolean, default: true });
  for (const h of ["createWall", "updateWall", "deleteWall", "canvasReady"]) Hooks.on(h, () => mudou(true));
  for (const h of ["createToken", "updateToken", "deleteToken", "createRegion", "updateRegion", "deleteRegion", "updateRegionBehavior", "sightRefresh", "updateActor", "updateCombat"]) Hooks.on(h, () => mudou(false));
  Hooks.once("setup", () => {
    const C = CONFIG.Token.objectClass.prototype, antes = C.findMovementPath;
    C.findMovementPath = function (ws, op = {}) {
      const base = antes.call(this, ws, op); if (ws.length < 2 || !this.isDragged || !canvas.grid.isSquare || !game.settings.get(MODULO, "desviar") || op.constrainOptions?.ignoreWalls || game.keyboard.isModifierActive("ALT") || CONFIG.Token.movement.actions[ws.at(-1).action]?.teleport) return base;
      try { const n = desviar(this.document, ws); if (!n) return base; const r = antes.call(this, n, op), u = r.result.at(-1), f = ws.at(-1); return u && Math.abs(u.x - f.x) < 2 && Math.abs(u.y - f.y) < 2 ? r : base; } catch (e) { console.warn("rotr | desviar", e); return base; }
    };
  });
}
