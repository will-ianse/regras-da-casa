// =============================================================================
// Obstáculos com altura no mapa: param o token, abrem as saídas, somam o custo ao
// movimento (régua e contador de ações) e mostram a altura perto do cursor.
// São paredes que não barram nada, com a flag "obst" { id, nome, altura, custo, cd }.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { saidas, saidasVao, vaosNoCaminho, saindoDeVaos, dentroDe, danoQueda, alcanceLeap, passoEscalada, alcanceAlto, agrupar, travessias, custoExtra, custoOcupados, amortecedores, contaQueda } from "../../../rotr-sistemas-casa/scripts/mapas/obst-regras.js";
import { projetar } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
export const OBST = { move: 0, sight: 0, light: 0, sound: 0 };
const modo = () => game.settings.get(MODULO, "obstaculos");
const metros = (p) => (p * 0.3).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const VOA = new Set(["fly", "blink", "displace", "burrow", "deploy"]);

// ---- obstáculos da cena (guardados até uma parede mudar) -----------------------------
const guardados = new WeakMap();
export function obstaculosDe(cena) {
  if (!cena) return []; let l = guardados.get(cena); if (l) return l;
  const g = new Map(); for (const w of cena.walls) { const o = w.flags?.[MODULO]?.obst; if (o) { if (!g.has(o.id)) g.set(o.id, { ...o, segs: [] }); g.get(o.id).segs.push([...w.c]); } }
  l = [...g.values()].map(o => ({ ...o, fechado: o.segs.length > 2 && agrupar(o.segs).every(x => x.fechado) })); guardados.set(cena, l); return l;
}

const centro = (t, p) => { const s = t.parent.grid.size; return [p.x + (p.width ?? t.width) * s / 2, p.y + (p.height ?? t.height) * s / 2]; };
const emLuta = (t) => !!t.combatant?.combat?.started;
const turno = (t) => { const c = t.combatant?.combat; return c ? `${c.id}:${c.round}:${c.turn}` : ""; };
const pulados = (t) => { const p = t.getFlag(MODULO, "pulos"); return p && p.t === turno(t) ? p.g : []; };
/** Pés a mais no caminho deste token (o contador de ações soma isto à distância). */
export function extra(t, pontos) {
  if (!(pontos?.length > 1)) return 0; const pts = pontos.filter(p => p).map(p => centro(t, p)), o = ["nao", "mostrar"].includes(modo()) ? [] : obstaculosDe(t.parent);
  return (o.length ? custoExtra(pts, o.filter(x => x.vao || !alto(t, x)), pulados(t), (a, b) => medir(t, a, b)) : 0) + custoOcupados(pts, ocupados(t));
}
/** Diferença entre a régua (que soma obstáculos e quadrados ocupados) e o que o Stride gasta: o que foi saltado sai. */
export function ajusteSaltos(t, pontos) {
  if (!(pontos?.length > 1) || ["nao", "mostrar"].includes(modo()) || VOA.has(pontos.at(-1)?.action)) return 0; const pts = pontos.map(p => centro(t, p)), o = obstaculosDe(t.parent); if (!o.length) return 0;
  return custoExtra(pts, o.filter(x => x.vao || !alto(t, x)), pulados(t), (a, b) => medir(t, a, b)) - custoExtra(pts, o.filter(x => !x.vao && x.custo && t.elevation < x.altura));
}
const medir = (t, a, b) => t.parent.grid.measurePath([{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }]).distance;
/** Regra da casa: quadrados de aliados (e de inimigos, no Tumble Through) como terreno difícil, em combate. */
const TAM = ["tiny", "sm", "med", "lg", "huge", "grg"];
/** Morto, derrotado no combate ou NPC com 0 PV: não atrapalha a passagem. */
export const foraDeCombate = (o) => !!(o.actor?.isDead || o.combatant?.isDefeated || (o.actor?.type === "npc" && o.actor.hitPoints?.value === 0));
export const quadradosOcupados = (t) => ocupados(t);
function ocupados(t) {
  const m = game.settings.get(MODULO, "criaturasDificeis"); if (m === "nao" || !t.actor || !emLuta(t)) return [];
  const s = t.parent.grid.size, tam = (a) => TAM.indexOf(a.size), r = [];
  for (const o of t.parent.tokens) {
    if (o === t || o.id === t.id || o.hidden || !o.actor || ["loot", "hazard", "party", "vehicle"].includes(o.actor.type) || foraDeCombate(o) || o.actor.size === "tiny") continue;
    if (Math.abs(tam(o.actor) - tam(t.actor)) >= 3 || Math.abs((o.elevation ?? 0) - (t.elevation ?? 0)) >= 5 || (m === "aliados" && !t.actor.isAllyOf(o.actor))) continue;
    r.push({ x: o._source.x, y: o._source.y, w: o.width * s, h: o.height * s });
  }
  return r;
}
const alto = (t, o) => t.elevation >= o.altura || VOA.has(t.movementAction);

function quemE(t) {
  const a = t.actor, v = a?.movement?.speeds ?? {}, f = a?.itemTypes?.feat ?? [];
  return { velocidade: v.land?.value ?? a?.system?.movement?.speeds?.land?.value ?? 25, escalada: v.climb?.value ?? 0, pulo: f.some(x => ["powerful-leap", "flamboyant-athlete"].includes(x.slug)) ? 5 : 3, mestre: game.user.isGM };
}

// ---- parar e perguntar ------------------------------------------------------------------
const abertos = new Set();
function aoMover(t, mov, op) {
  const m = modo(); if (m === "nao" || m === "mostrar" || op.rotrObst === true || op.isUndo || !["dragging", "keyboard", "hud"].includes(mov.method)) return;
  if (m === "combate" && !emLuta(t)) return; if (!t.actor || ["loot", "hazard", "party"].includes(t.actor.type)) return;
  if (mov.constrainOptions?.ignoreWalls || mov.constrained === false && game.user.isGM && canvas.controls?.unconstrained) return;
  if (abertos.has(t.uuid)) return false; // já há uma janela aberta para este token
  const ws = [...mov.passed.waypoints, ...(mov.pending?.waypoints ?? [])], pts = [mov.origin, ...ws].map(p => centro(t, p)), livres = op.rotrObst ?? [];
  const todos = obstaculosDe(t.parent), v = vaosNoCaminho(pts, todos.filter(o => o.vao)).find(c => !livres.includes(c.o.id) && !VOA.has(ws[c.passo - 1].action) && !(ws[c.passo - 1].elevation > 0 && t.movementAction === "fly"));
  const x = travessias(pts, todos.filter(o => !o.vao)).find(c => !c.sai && !livres.includes(c.o.id) && !VOA.has(ws[c.passo - 1].action) && ws[c.passo - 1].elevation < c.o.altura);
  const voando = (c) => VOA.has(ws[c.passo - 1].action) || (ws[c.passo - 1].elevation > 0 && t.movementAction === "fly");
  const sai = saindoDeVaos(pts, todos.filter(o => o.vao && dentroDe(pts[0], o.segs))).find(c => !livres.includes(`${c.o.id}s`) && !voando(c));
  if (!x && !v && !sai) return; abertos.add(t.uuid);
  (sai && (!x || sai.passo <= x.passo) && (!v || sai.passo <= v.passo) ? resolverSaida(t, sai, ws, mov, livres) : v && (!x || v.passo <= x.passo) ? resolverVao(t, v, pts, ws, mov, livres) : resolver(t, x.o, ws, x.passo - 1, mov, livres)).catch(e => { console.error("rotr | obstáculos", e); ui.notifications.error(`Obstáculo: ${e.message}`); }).finally(() => abertos.delete(t.uuid));
  return false;
}
const limpo = ({ x, y, elevation, width, height, depth, shape, level, action, snapped }) => ({ x, y, elevation, width, height, depth, shape, level, action, snapped, explicit: true });
export async function andar(t, ws, mov, livres) {
  if (!ws.length) return; await t.move(ws.map(limpo), { rotrObst: livres, method: mov.method, autoRotate: mov.autoRotate, showRuler: mov.showRuler, constrainOptions: mov.constrainOptions });
  await t.object?.movementAnimationPromise;
}
async function resolver(t, o, ws, i, mov, livres) {
  await new Promise(r => setTimeout(r, 0)); // deixa o Foundry terminar de cancelar o passo
  await andar(t, ws.slice(0, i), mov, true);
  const r = await perguntar(t, o); if (!r) return;
  if (!["passar", "subir", "livre"].includes(r)) await marcarPulo(t, o); // esta travessia não paga o custo de passar
  abertos.delete(t.uuid); // pode haver outro obstáculo adiante
  await andar(t, ws.slice(i), mov, [...livres, o.id]);
}

/** O salto no chat, no nome do personagem (a mensagem do PF2e sai no nome do usuário, e o contador de ações não a reconhece). */
const publicarSalto = (t, o, dist = null) => ChatMessage.implementation.create({
  speaker: { ...ChatMessage.implementation.getSpeaker({ actor: t.actor, token: t }), alias: t.name },
  flavor: `<h4 class="action"><strong>Leap</strong> <span class="action-glyph">1</span></h4><div class="tags" data-tooltip-class="pf2e"><span class="tag" data-slug="move">Move</span></div>`,
  content: `<p>Salta por cima: <b>${esc(o.nome)}</b> (${dist === null ? o.altura : dist} pés).</p>`
});
/** Marca a próxima travessia deste obstáculo como saltada (o contador tira o trecho e o custo). */
async function marcarPulo(t, o, saida = false) {
  if (!emLuta(t)) return; const h = (t.movementHistory ?? []).map(p => centro(t, p)), n = h.length < 2 ? 0 : saida ? saindoDeVaos(h, [o]).length : o.vao ? vaosNoCaminho(h, [o]).length : travessias(h, [o]).filter(c => !c.sai).length;
  await t.setFlag(MODULO, "pulos", { t: turno(t), g: [...pulados(t), `${o.id}${saida ? "s" : ""}#${n}`] });
}
/** Sair de um vão: escalar, saltar se for raso, ou pedir ao Mestre. */
async function resolverSaida(t, c, ws, mov, livres) {
  await new Promise(r => setTimeout(r, 0)); await andar(t, ws.slice(0, c.passo - 1), mov, true);
  const r = await perguntar(t, { ...c.o, custo: null, cd: c.o.cd || 15 }, true); if (!r) return;
  if (!["subir", "livre", "pedir"].includes(r)) await marcarPulo(t, c.o, true);
  abertos.delete(t.uuid); await andar(t, ws.slice(c.passo - 1), mov, [...livres, `${c.o.id}s`]);
}

// ---- pedir ao Mestre ------------------------------------------------------------------------------
const PEDIDO = `${MODULO}.obstaculo`, janelas = new Map();
const PEDIDOS = {
  descer: { texto: "quer <b>descer sem cair</b>", botoes: [["sim", "Permitir"], ["cai", "Cai"], ["nao", "Não, fica onde está"]] },
  sair: { texto: "quer <b>sair de outro jeito</b>, sem escalar", botoes: [["sim", "Permitir"], ["nao", "Não"]] },
  passar: { texto: "quer <b>passar pelo inimigo sem teste</b>", botoes: [["sim", "Permitir"], ["nao", "Não"]] },
  borda: { texto: "quer <b>ficar na beirada</b> em vez de cair", botoes: [["sim", "Deixar na beirada"], ["nao", "Não, cai"]] }
};
/** No Mestre: abre a janela, ou fecha a que outro Mestre já respondeu. */
async function responder({ id, tipo, token, nome, altura, fechar }) {
  if (fechar) { janelas.get(id)?.close(); janelas.delete(id); return null; } const p = PEDIDOS[tipo]; if (!p || !game.user.isGM) return null;
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "Pedido de jogador", icon: "fa-solid fa-hand" }, classes: ["rotr-obst"], position: { width: 380 }, rejectClose: false,
    content: `<div class="ro-topo"><b>${esc(token)}</b> ${p.texto}<div>${esc(nome)}${Number(altura) ? ` · ${Number(altura)} pés` : ""}</div></div>`,
    buttons: p.botoes.map(([action, label]) => ({ action, label, class: "ro-b" })), render: (ev, dlg) => { if (dlg?.element) janelas.set(id, dlg); }
  }); janelas.delete(id); return p.botoes.some(b => b[0] === r) ? r : "nao";
}
/** No jogador: pergunta a todos os Mestres conectados e fica com a primeira resposta. */
export async function pedirMestre(tipo, t, o) {
  const gms = game.users.filter(u => u.isGM && u.active); if (!gms.length) { ui.notifications.warn("Precisa de um Mestre conectado para permitir."); return "nao"; }
  const id = foundry.utils.randomID(), aviso = ui.notifications.info("Esperando o Mestre responder…", { permanent: true }), d = { id, tipo, token: t.name, nome: o.nome, altura: o.altura };
  try { return await Promise.any(gms.map(async u => { const r = await u.query(PEDIDO, d, { timeout: 120000 }); if (!r) throw new Error("sem resposta"); return r; })); }
  catch { ui.notifications.warn("O Mestre não respondeu."); return "nao"; }
  finally { ui.notifications.remove(aviso); for (const u of gms) u.query(PEDIDO, { id, fechar: true }, { timeout: 5000 }).catch(() => {}); }
}

async function resolverVao(t, v, pts, ws, mov, livres) {
  await new Promise(r => setTimeout(r, 0)); await andar(t, ws.slice(0, v.de), mov, true); // pts[k] = ws[k - 1]
  const o = v.o, dist = v.ate === null ? null : medir(t, pts[v.de], pts[v.ate]), quem = quemE(t), cd = game.user.isGM || game.settings.get(MODULO, "obstaculosCD");
  const l = saidasVao(o, dist, quem); let id = await janelaObst(t, o, l, { cd, linha: dist === null ? "" : `Distância do salto: <b>${dist} pés</b> <small>(${metros(dist)} m)</small>` });
  if (!id) return;
  if (id === "entrar" && !game.user.isGM) { const r = await pedirMestre("descer", t, o); if (r === "nao") return void ui.notifications.info("Não dá para descer por aqui sem cair."); if (r === "cai") id = "cair"; }
  if (id === "cair") return janelaQueda(t, o, o.altura, { borda: true, aoCair: async () => { abertos.delete(t.uuid); await andar(t, ws.slice(v.de), mov, [...livres, o.id]); } });
  if (id === "saltar") { await marcarPulo(t, o); await publicarSalto(t, o, dist); }
  if (id === "longo") {
    const correu = emLuta(t) && (t.movementHistory?.length ?? 0) > 1; if (correu) corridaContada(t); // a corrida já entrou no contador: o salto vale 1 ação
    const r = (await game.pf2e.actions.get("long-jump").use({ actors: [t.actor], difficultyClass: { value: 15 } }))?.[0]; if (!r) return;
    const g = GRAU[r.outcome] ?? 0, foi = g >= 2 ? Math.min(quem.velocidade, Math.floor((r.roll?.total ?? 0) / 5) * 5) : alcanceLeap(quem);
    if (foi < dist) {
      await janelaQueda(t, o, o.altura, { borda: true, aviso: `Alcançou ${foi} pés, e precisava de ${dist}.`, aoCair: async () => { await marcarPulo(t, o); abertos.delete(t.uuid); await andar(t, ws.slice(v.de, Math.min(v.fundo, v.de + Math.max(1, Math.floor(foi / 5)))), mov, [...livres, o.id]); } }); return;
    }
    await marcarPulo(t, o);
  }
  abertos.delete(t.uuid); await andar(t, ws.slice(v.de), mov, [...livres, o.id]);
}
/** O que o ator tem que amortece queda: talentos, herança e itens em uso (vestidos e, se for o caso, investidos). */
function temContraQueda(a) {
  const r = []; for (const i of a.items) { if (!i.slug) continue; if (["feat", "heritage", "effect"].includes(i.type)) r.push(i.slug); else if (i.isOfType?.("physical") && i.quantity > 0 && i.isInvested !== false && (i.isEquipped || i.type === "consumable")) r.push(i.slug, ...(i.system.runes?.property ?? []).map(x => x === "softLanding" ? "soft-landing" : "")); }
  return r.filter(x => x);
}
/** Segundos até a queda concluir sozinha depois de um teste. */
const ESPERA = 15;
/** Janela da queda: o que amortece, testes, e aplica dano e caído. borda: ainda dá para se agarrar. */
async function janelaQueda(t, o, altura, { borda = false, aviso = "", aoCair = null } = {}) {
  const a = t.actor, cdB = o.vao ? o.cd || 15 : 15, l = amortecedores(temContraQueda(a), a.skills?.acrobatics?.rank ?? 0), marc = new Set(l.filter(x => x.auto).map(x => x.id)), casa = game.settings.get(MODULO, "quedaAcrobacia"), mostraCD = game.user.isGM || game.settings.get(MODULO, "obstaculosCD");
  const voa = (a.movement?.speeds?.fly?.value ?? 0) > 0; let outro = 0, aplicar = true, acro = null, agarrou = false, segurou = null; const diz = (x) => x.zero ? "sem dano" : x.metade ? "metade do dano" : `−${x.menos} pés`;
  const lista = () => [...l.filter(x => marc.has(x.id)), ...(acro ? [{ id: "acro", nome: "Acrobacia", menos: acro }] : []), ...(segurou ? [{ id: "voo", nome: "Arrest a Fall", zero: true }] : []), ...(outro > 0 ? [{ id: "outro", nome: "Outro", menos: outro }] : [])];
  const total = () => { const q = contaQueda(altura, lista()); return `<b>${q.dano ? `${q.dano} de dano` : "Sem dano"}</b> <small>${q.dano ? "contundente, e fica caído" : "cai em pé"}${q.pes !== altura && q.pes ? ` (conta como ${q.pes} pés)` : ""}</small>`; };
  let rolou = false;
  for (;;) {
    const ler = (f) => { marc.clear(); for (const c of f.querySelectorAll('[name="am"]:checked')) marc.add(c.value); outro = Math.max(0, Number(f.querySelector('[name="outro"]').value) || 0); aplicar = f.querySelector('[name="aplicar"]').checked; };
    const bot = (action, label) => ({ action, label, class: "ro-b", callback: (ev, b, dlg) => { ler(dlg.element); return action; } });
    let id = await foundry.applications.api.DialogV2.wait({
      window: { title: "Queda", icon: "fa-solid fa-person-falling" }, classes: ["rotr-obst"], position: { width: 400 }, rejectClose: false,
      content: `<div class="ro-topo"><b>${esc(t.name)}</b> · ${esc(o.nome)}<span class="ro-alt"><i class="fa-solid fa-arrow-down"></i> ${altura} pés <small>(${metros(altura)} m)</small></span></div>${aviso ? `<p class="ro-aviso">${aviso}</p>` : ""}
        <div class="ro-am">${l.map(x => `<label><input type="checkbox" name="am" value="${x.id}" ${marc.has(x.id) ? "checked" : ""}> <span>${esc(x.nome)}</span><i>${diz(x)}</i></label>`).join("")}${acro !== null ? `<div>Acrobacia<i>${acro ? `−${acro} pés` : "não ajudou"}</i></div>` : ""}${segurou !== null ? `<div>Arrest a Fall<i>${segurou ? "sem dano" : "falhou"}</i></div>` : ""}
        <label><span>Outro motivo: pés a menos</span><input type="number" name="outro" min="0" step="5" value="${outro}"></label></div>
        <div class="ro-total">${total()}</div><label class="ro-aplica"><input type="checkbox" name="aplicar" ${aplicar ? "checked" : ""}> Aplicar o dano e o caído na ficha</label>`,
      buttons: [
        ...(borda && !agarrou ? [bot("agarrar", `Agarrar a borda${mostraCD ? ` · CD ${cdB}` : ""}`)] : []), ...(voa && segurou === null ? [bot("voo", `Segurar a queda voando${mostraCD ? " · CD 15" : ""}`)] : []),
        ...(casa && acro === null ? [bot("acro", `Amortecer com Acrobacia${mostraCD ? " · CD 15" : ""}`)] : []), bot("cair", "Cair"), ...(borda ? [bot("borda", game.user.isGM ? "Ficou na beirada" : "Pedir para ficar na beirada")] : [])],
      render: (ev, dlg) => {
        const el = dlg.element ?? ev.target?.element, nota = (x, s) => el?.querySelector(`[data-action="${x}"]`)?.insertAdjacentHTML("beforeend", `<small>${s}</small>`);
        nota("agarrar", "reação: Reflexos ou Acrobacia, o que for maior"); nota("voo", "reação: Acrobacia ou Reflexos"); nota("acro", "regra da casa: 10 pés a menos; crítico, 20"); nota("borda", game.user.isGM ? "sem teste, o Mestre deixou" : "sem teste, se o Mestre deixar");
        const cai = el?.querySelector('[data-action="cair"]'); if (rolou && cai) { // depois de um teste: destaca o Cair e conclui sozinho
          let s = ESPERA; cai.classList.add("ro-agora"); cai.insertAdjacentHTML("beforeend", `<small class="ro-seg"></small>`); const diz = () => { cai.querySelector(".ro-seg").textContent = `conclui sozinho em ${s} s`; }; diz();
          const rel = setInterval(() => { if (!el.isConnected) return clearInterval(rel); if (--s <= 0) { clearInterval(rel); cai.click(); } else diz(); }, 1000); el.addEventListener("input", () => { s = ESPERA; diz(); });
        }
        for (const c of el?.querySelectorAll("input") ?? []) c.addEventListener("input", () => { ler(el); el.querySelector(".ro-total").innerHTML = total(); });
      }
    });
    if (!id && rolou) id = "cair"; // fechou depois de testar: a queda conclui
    if (id === "borda") { if (game.user.isGM || await pedirMestre("borda", t, o) === "sim") return false; borda = false; rolou = true; aviso = "O Mestre não deixou ficar na beirada."; continue; }
    if (id === "agarrar" || id === "voo") {
      const m = (s) => a.getStatistic(s)?.mod ?? -99, r = (await game.pf2e.actions.get(id === "voo" ? "arrest-a-fall" : "grab-an-edge").use({ actors: [a], statistic: m("reflex") > m("acrobatics") ? "reflex" : "acrobatics", difficultyClass: { value: id === "voo" ? 15 : cdB } }))?.[0], g = GRAU[r?.outcome]; if (g === undefined) continue; rolou = true;
      if (id === "voo") { segurou = g >= 2; aviso = segurou ? "Segurou a queda." : "Não conseguiu segurar a queda."; continue; }
      agarrou = true; if (g >= 2) { ui.notifications.info(`${t.name} agarrou a borda.`); return false; } aviso = "Não conseguiu agarrar a borda."; continue;
    }
    if (id === "acro") { const r = await a.getStatistic("acrobatics")?.roll({ dc: { value: 15 }, label: "Amortecer a queda (Acrobacia)" }); if (!r) continue; rolou = true; const g = r.degreeOfSuccess ?? 0; acro = g === 3 ? 20 : g === 2 ? 10 : 0; continue; }
    if (id !== "cair") return false; // fechou a janela
    if (aoCair) await aoCair(); await aplicarQueda(t, o, altura, lista(), diz, aplicar); return true;
  }
}
async function aplicarQueda(t, o, altura, l, diz, aplicar) {
  const a = t.actor, q = contaQueda(altura, l), speaker = { ...ChatMessage.implementation.getSpeaker({ actor: a, token: t }), alias: t.name };
  await ChatMessage.implementation.create({ speaker, content: `<p><b>Queda</b> de ${altura} pés (${metros(altura)} m): ${esc(o.nome)}.</p>${l.length ? `<p>${l.map(x => `${esc(x.nome)}: ${diz(x)}`).join("<br>")}</p>` : ""}<p>${q.dano ? `<b>${q.dano} de dano contundente.</b>` : "<b>Sem dano</b>, cai em pé."}</p>` });
  if (!q.dano || !aplicar) return; const R = CONFIG.Dice.rolls.find(x => x.name === "DamageRoll"), dano = await new R(`${q.dano}[bludgeoning]`).evaluate(), vida = () => (a.hitPoints?.value ?? 0) + (a.hitPoints?.temp ?? 0), antes = vida();
  await a.applyDamage({ damage: dano, token: t, rollOptions: new Set(["fall-damage"]) }); // resistências e imunidades a queda entram aqui
  if (vida() < antes && !a.hasCondition("prone")) await a.increaseCondition("prone");
}
/** Troca o "2 ações" da próxima mensagem de Long Jump por 1: a corrida já foi contada como Stride. */
function corridaContada(t) {
  const h = Hooks.on("preCreateChatMessage", (m) => { if (!m.flags?.pf2e?.context?.options?.includes("action:long-jump")) return; Hooks.off("preCreateChatMessage", h); m.updateSource({ flavor: m.flavor.replace(/(<span class="action-glyph[^"]*">\s*)2(\s*<\/span>)/, "$11$2") }); });
  setTimeout(() => Hooks.off("preCreateChatMessage", h), 60000);
}
/** Janela simples de escolhas; devolve o id ou null (ficou). */
async function janelaObst(t, o, l, { cd = true, linha = "" } = {}) {
  const luta = emLuta(t), id = await foundry.applications.api.DialogV2.wait({
    window: { title: o.nome, icon: "fa-solid fa-person-falling" }, classes: ["rotr-obst"], position: { width: 380 }, rejectClose: false,
    content: `<div class="ro-topo"><b>${esc(t.name)}</b> · ${esc(o.nome)}<span class="ro-alt"><i class="fa-solid fa-arrow-down"></i> ${o.altura} pés <small>(${metros(o.altura)} m) de queda</small></span>${linha}</div>`,
    buttons: [...l.map(s => ({ action: s.id, label: `${s.nome}${s.cd && cd ? ` · ${s.rotulo ?? `CD ${s.cd}`}` : ""}`, class: "ro-b", disabled: !!s.impossivel })), { action: "nao", label: "Ficar aqui", class: "ro-b ro-nao" }],
    render: (ev, dlg) => { const el = dlg.element ?? ev.target?.element; for (const s of l) el?.querySelector(`[data-action="${s.id}"]`)?.insertAdjacentHTML("beforeend", `${luta && s.acoes ? ` <span class="ro-ac">${"◆".repeat(s.acoes)} ${s.acoes} ${s.acoes > 1 ? "ações" : "ação"}</span>` : ""}${s.texto ? `<small>${esc(s.texto)}</small>` : ""}`); }
  });
  return l.some(x => x.id === id) ? id : null;
}

const GRAU = { criticalSuccess: 3, success: 2, failure: 1, criticalFailure: 0 };
async function rolar(acao, a, cd, ev) { const r = await game.pf2e.actions.get(acao).use({ actors: [a], difficultyClass: { value: cd }, event: ev }); return GRAU[r?.[0]?.outcome] ?? null; }

/** Janela com as saídas; fica aberta entre os testes de escalada. Devolve o id da saída que deu certo, ou null. */
async function perguntar(t, o, saindo = false) {
  const quem = quemE(t), mostraCD = game.user.isGM || game.settings.get(MODULO, "obstaculosCD"), luta = emLuta(t); let subiu = 0, aviso = "";
  for (;;) {
    const l = saidas(o, quem); if (saindo) { for (const s of l) if (s.id === "livre") s.nome = "Sair direto (Mestre)"; if (!quem.mestre) l.push({ id: "pedir", nome: "Sair de outro jeito", acoes: 0, texto: "corda, escada, ajuda… o Mestre precisa permitir" }); }
    const falta = Math.max(0, o.altura - subiu), ac = (n) => luta && n ? ` <span class="ro-ac">${"◆".repeat(n)} ${n} ${n > 1 ? "ações" : "ação"}</span>` : "";
    const id = await foundry.applications.api.DialogV2.wait({
      window: { title: o.nome, icon: "fa-solid fa-person-hiking" }, classes: ["rotr-obst"], position: { width: 380 }, rejectClose: false,
      content: `<div class="ro-topo"><b>${esc(t.name)}</b> ${saindo ? "quer sair de" : "chegou em"} <b>${esc(o.nome)}</b><span class="ro-alt"><i class="fa-solid fa-arrows-up-down"></i> ${o.altura} pés <small>(${metros(o.altura)} m)</small></span></div>${subiu ? `<div class="ro-barra"><i style="width:${Math.min(100, subiu / o.altura * 100)}%"></i><span>Subiu ${subiu} de ${o.altura} pés</span></div>` : ""}${aviso ? `<p class="ro-aviso">${aviso}</p>` : ""}`,
      buttons: [...l.filter(s => !subiu || ["escalar", "livre", "pedir"].includes(s.id)).map(s => ({ action: s.id, label: `${s.nome}${s.cd && mostraCD ? ` · CD ${s.cd}` : ""}`, class: "ro-b" })), { action: "nao", label: subiu ? "Descer" : "Ficar aqui", class: "ro-b ro-nao" }],
      render: (ev, dlg) => { const el = dlg.element ?? ev.target?.element; for (const s of l) { const b = el?.querySelector(`[data-action="${s.id}"]`); if (b) b.insertAdjacentHTML("beforeend", `${ac(s.acoes)}${s.texto ? `<small>${esc(s.texto)}</small>` : ""}`); } }
    });
    const s = l.find(x => x.id === id); if (!s) return null;
    if (["passar", "subir", "livre"].includes(id)) return id;
    if (id === "pedir") { if (await pedirMestre("sair", t, o) === "sim") return id; aviso = "O Mestre não permitiu."; continue; }
    if (id === "saltar") { await publicarSalto(t, o); return id; }
    if (id === "alto") {
      const g = await rolar("high-jump", t.actor, 30); if (g === null) { aviso = ""; continue; }
      if (alcanceAlto(g, quem.pulo) >= o.altura) return id;
      if (g === 0) { await t.actor.increaseCondition?.("prone"); ui.notifications.warn(`${t.name} caiu no chão.`); return null; }
      aviso = g === 2 ? `Subiu 5 pés, mas precisava de ${o.altura}: só com sucesso crítico.` : "Não alcançou."; continue;
    }
    const g = await rolar("climb", t.actor, o.cd); if (g === null) continue;
    const p = passoEscalada(quem.velocidade); if (g >= 2) subiu += g === 3 ? p.critico : p.sucesso;
    if (subiu >= o.altura) return id;
    if (g === 0) { if (subiu > 5) await janelaQueda(t, o, subiu, { aviso: "Falha crítica ao escalar." }); aviso = subiu ? `Falha crítica: caiu de ${subiu} pés.` : "Falha crítica."; subiu = 0; }
    else aviso = g === 1 ? "Não conseguiu subir mais." : `Faltam ${o.altura - subiu} pés.`;
  }
}

// ---- altura perto do cursor -------------------------------------------------------------------
let dica = null, risco = null, ultimo = null;
function esconder() { if (dica) dica.hidden = true; if (risco && !risco.destroyed) risco.clear(); ultimo = null; }
function mostrar(ev) {
  if (!canvas?.ready || modo() === "nao" || ev.target !== canvas.app.view) return esconder();
  const os = obstaculosDe(canvas.scene); if (!os.length) return esconder();
  const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }), q = [p.x, p.y], lim = canvas.grid.size * 0.6; let m = null;
  for (const o of os) { const d = o.fechado && projetarDentro(q, o) ? 0 : Math.min(...o.segs.map(c => projetar(q, c).d)); if (d < lim && (!m || d < m.d)) m = { d, o }; }
  if (!m || (!game.user.isGM && canvas.scene.tokenVision && !canvas.visibility.testVisibility({ x: p.x, y: p.y, elevation: 0 }, { tolerance: 4 }))) return esconder();
  dica ??= document.body.appendChild(Object.assign(document.createElement("div"), { id: "rotr-obst-dica" })); dica.hidden = false; dica.style.left = `${Math.min(innerWidth - 270, ev.clientX + 18)}px`; dica.style.top = `${Math.min(innerHeight - 130, ev.clientY + 18)}px`;
  if (ultimo !== m.o) {
    ultimo = m.o; const o = m.o, t = canvas.tokens.controlled[0]?.document, cd = game.user.isGM || game.settings.get(MODULO, "obstaculosCD"), l = o.vao ? [] : saidas(o, { ...(t?.actor ? quemE(t) : { velocidade: 25, escalada: 0, pulo: 3 }), mestre: false });
    dica.innerHTML = `<b>${esc(o.nome)}</b> · ${o.altura} pés <small>(${metros(o.altura)} m)</small>${o.vao ? ` de queda${danoQueda(o.altura) ? `<div>${danoQueda(o.altura)} de dano se cair</div>` : ""}<div>${t?.actor ? `${esc(t.name)} salta ${alcanceLeap(quemE(t))} pés sem teste` : "Saltar: 10 pés (15 com deslocamento 30+)"}</div>` : ""}${l.map(s => `<div>${esc(s.nome)}${s.cd && cd ? ` <b>CD ${s.cd}</b>` : ""}${s.acoes ? ` <span class="ro-ac">${"◆".repeat(s.acoes)}</span>` : ""}${s.custo ? ` +${s.custo} pés` : ""}</div>`).join("")}`;
  }
  if (!risco || risco.destroyed) { risco = canvas.interface.addChild(new PIXI.Graphics()); risco.eventMode = "none"; }
  risco.clear().lineStyle(3 / canvas.stage.scale.x, 0xff9a3c, 0.8); for (const c of m.o.segs) risco.moveTo(c[0], c[1]).lineTo(c[2], c[3]);
}
const projetarDentro = (q, o) => { let r = false; for (const [x0, y0, x1, y1] of o.segs) if ((y0 > q[1]) !== (y1 > q[1]) && q[0] < (x1 - x0) * (q[1] - y0) / (y1 - y0) + x0) r = !r; return r; };

export function registrarObstaculosInit() {
  CONFIG.queries[PEDIDO] = responder;
  game.settings.register(MODULO, "obstaculos", { name: "Obstáculos com altura", hint: "Muretas, cercas e mesas marcadas na Oficina de mapas: ao tentar atravessar, o token para e escolhe como passar (movimento, salto, escalada). As ações só são contadas em combate.", scope: "world", config: true, type: String, default: "sempre", choices: { sempre: "Param o token sempre", combate: "Param só em combate; fora dele, só mostram a altura", mostrar: "Só mostram a altura", nao: "Desligados" } });
  game.settings.register(MODULO, "obstaculosCD", { name: "Obstáculos: jogadores veem a CD", hint: "Mostra aos jogadores a CD de escalar e saltar antes do teste.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "criaturasDificeis", { name: "Quadrados ocupados são terreno difícil", hint: "Regra da casa, só em combate: entrar no quadrado de um aliado custa +5 pés, na régua e no contador de ações. A segunda opção soma também o de inimigos (que nas regras já é assim no Tumble Through).", scope: "world", config: true, type: String, default: "nao", choices: { nao: "Não (regra normal)", aliados: "Só os aliados", todos: "Aliados e inimigos" } });
  game.settings.register(MODULO, "quedaAcrobacia", { name: "Amortecer queda com Acrobacia", hint: "Regra da casa (vem do Pathfinder 1): ao cair, um teste de Acrobacia CD 15 faz a queda contar como 10 pés menor; sucesso crítico, 20.", scope: "world", config: true, type: Boolean, default: true });
  for (const h of ["createWall", "updateWall", "deleteWall"]) Hooks.on(h, (w) => { guardados.delete(w.parent); esconder(); });
  Hooks.on("preMoveToken", aoMover); Hooks.on("canvasTearDown", () => { esconder(); risco = null; });
  window.addEventListener("pointermove", foundry.utils.throttle(mostrar, 70));
  Hooks.once("setup", () => { // a régua e o histórico do Foundry contam o custo extra
    const C = CONFIG.Token.objectClass.prototype, antes = C._getMovementCostFunction;
    C._getMovementCostFunction = function (op) {
      const f = antes.call(this, op), m = modo(), os = m === "nao" || m === "mostrar" ? [] : obstaculosDe(this.document.parent).filter(o => !o.vao && o.custo && this.document.elevation < o.altura), oc = ocupados(this.document); if (!os.length && !oc.length) return f;
      const g = this.document.parent.grid, meio = (o) => centro(this.document, g.getTopLeftPoint(o));
      return (de, para, dist, seg) => { const c = f(de, para, dist, seg); if (VOA.has(seg?.action)) return c; const p = [meio(de), meio(para)]; return c + custoExtra(p, os) + custoOcupados(p, oc); };
    };
  });
}
