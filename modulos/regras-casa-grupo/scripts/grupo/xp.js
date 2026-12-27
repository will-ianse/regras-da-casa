// =============================================================================
// XP do grupo (só o Mestre vê): barra na ficha do grupo, sugestão ao encerrar
// combate ou missão, aviso ao chegar a 1000 e opção de esconder o XP das fichas.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { barra, somar, subirNivel, desfazer, quemSobe, quemVolta, tirarSubida } from "./xp-regras.js";
import { personagensDe } from "./dados.js";
const { DialogV2 } = foundry.applications.api;
const h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const ler = () => game.settings.get(MODULO, "xpGrupo") ?? {};
const dados = (p) => ler()[p?.id] ?? { xp: 0, hist: [] };
const gravar = (p, d) => game.settings.set(MODULO, "xpGrupo", { ...ler(), [p.id]: d });
const mestres = () => game.users.filter(u => u.isGM).map(u => u.id);
const quando = (t) => t ? new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "";

export function registrarXpInit(redesenhar) {
  game.settings.register(MODULO, "xpGrupo", { scope: "world", config: false, type: Object, default: {}, onChange: () => { if (game.ready) redesenhar(); } });
  game.settings.register(MODULO, "xpSugerir", { name: "XP do grupo: sugerir ao encerrar", hint: "Ao encerrar um combate ou concluir uma missão, o Mestre vê quanto XP somar na barra do grupo e confirma.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, "xpEsconder", { name: "Esconder o XP nas fichas dos personagens", hint: "Os jogadores deixam de ver a barra de XP da ficha. O Mestre continua vendo.", scope: "world", config: true, type: Boolean, default: false, onChange: pintar });
}
const pintar = () => document.body.classList.toggle("rotr-sem-xp", !game.user.isGM && !!game.settings.get(MODULO, "xpEsconder"));
export function registrarXpReady() {
  pintar(); if (!ligada("grupo")) return;
  Hooks.on("deleteCombat", (c, _op, uid) => { if (uid === game.user.id && game.user.isGM && game.settings.get(MODULO, "xpSugerir")) sugerirCombate(c).catch(e => console.warn("rotr | xp", e)); });
  Hooks.on("rotrMissaoConcluida", (m) => { if (game.user.isGM && game.settings.get(MODULO, "xpSugerir")) sugerirMissao(m); });
  Hooks.on("renderChatMessageHTML", (m, el) => {
    const b = el.querySelector("[data-rotr-xp-nivel]"), v = el.querySelector("[data-rotr-xp-voltar]"); if (!game.user.isGM) return v?.remove(); const uma = (bt, fn) => bt?.addEventListener("click", async () => { if (bt.disabled) return; bt.disabled = true; try { await fn(); } catch (e) { console.error("rotr | nível do grupo", e); ui.notifications.error(e.message); } finally { bt.disabled = false; } });
    uma(b, async () => { const p = game.actors.get(b.dataset.rotrXpNivel); if (p) await subir(p); }); uma(v, async () => { const p = game.actors.get(v.dataset.rotrXpVoltar); if (p) await voltarNivel(p, Number(v.dataset.t), m); });
  });
}

/** O que a ficha do grupo mostra. */
export function xpDaFicha(party) { const d = dados(party), b = barra(d); return { ...b, hist: d.hist.length, ultimo: d.hist.length ? `${d.hist.at(-1).q > 0 ? "+" : ""}${d.hist.at(-1).q} · ${d.hist.at(-1).m || "à mão"}` : "" }; }

export async function dar(party, q, motivo) {
  if (!game.user.isGM || !party || !Number(q)) return; const { d, passou } = somar(dados(party), q, motivo, Date.now()); await gravar(party, d);
  if (passou) await ChatMessage.implementation.create({ whisper: mestres(), speaker: { alias: party.name }, content: `<div class="rotr-xp-aviso"><p><b>${h(party.name)}</b> chegou a <b>${d.xp} XP</b>: já dá para subir de nível.</p><button type="button" data-rotr-xp-nivel="${party.id}"><i class="fa-solid fa-star"></i> Subir todos de nível</button><p class="hint">Sobe um nível em cada ficha, tira 1000 XP da barra (sobram ${d.xp - 1000}) e avisa o grupo. Dá para voltar.</p></div>` });
}
const estado = (a) => ({ id: a.id, nome: a.name, nivel: Number(a.level) || 1, pv: a.system?.attributes?.hp?.value });
/** Um nível a mais em cada ficha do grupo, com o aviso no chat (e o botão de voltar, só para o Mestre). */
export async function subir(party) {
  if (!game.user.isGM) return; const d = dados(party); if (!barra(d).pronto) return ui.notifications.info("O grupo ainda não tem 1000 XP."); const pcs = personagensDe(party), l = quemSobe(pcs.map(estado)); if (!l.length) return ui.notifications.info("Ninguém do grupo pode subir: ou não há personagens, ou todos já estão no nível 20.");
  const t = Date.now(); await Actor.implementation.updateDocuments(l.map(x => ({ _id: x.id, "system.details.level.value": x.para }))); for (const x of l) x.pvDepois = game.actors.get(x.id)?.system?.attributes?.hp?.value;
  await gravar(party, subirNivel(d, t, l)); const n = new Set(l.map(x => x.para)), igual = n.size === 1;
  await ChatMessage.implementation.create({ speaker: { alias: party.name }, content: `<div class="rotr-xp-aviso subiu"><p><i class="fa-solid fa-star"></i> <b>${igual ? `O grupo chegou ao nível ${[...n][0]}!` : "O grupo subiu de nível!"}</b></p><p>${l.map(x => `${h(x.nome)}: ${x.de} → <b>${x.para}</b>`).join("<br>")}</p><button type="button" data-rotr-xp-voltar="${party.id}" data-t="${t}"><i class="fa-solid fa-rotate-left"></i> Voltar o nível</button></div>` });
}
async function devolverFichas(fichas) { const l = quemVolta(fichas, (fichas ?? []).map(f => game.actors.get(f.id)).filter(Boolean).map(estado)); if (l.length) await Actor.implementation.updateDocuments(l.map(x => ({ _id: x.id, "system.details.level.value": x.nivel, ...(x.pv !== undefined ? { "system.attributes.hp.value": x.pv } : {}) }))); return l; }
/** Clicou sem querer: as fichas e o XP voltam. O que já foi escolhido na ficha (talentos, magias) não é apagado. */
async function voltarNivel(party, t, msg) {
  const r = tirarSubida(dados(party), t); if (!r) return ui.notifications.info("Essa subida de nível já foi desfeita."); const l = await devolverFichas(r.fichas); await gravar(party, r.d); const fora = r.fichas.length - l.length;
  await msg?.update({ content: `<div class="rotr-xp-aviso"><p><i class="fa-solid fa-rotate-left"></i> Subida de nível desfeita. ${l.length ? `Voltaram: ${l.map(x => `${h(x.nome)} (nível ${x.nivel})`).join(", ")}.` : ""}</p></div>` });
  if (fora) ui.notifications.warn(`${fora} ${fora === 1 ? "ficha já estava em outro nível e não foi mexida" : "fichas já estavam em outro nível e não foram mexidas"}.`);
}
export async function voltar(party) { const d = dados(party), u = d.hist.at(-1); if (!u) return; if (u.fichas) await devolverFichas(u.fichas); await gravar(party, desfazer(d)); ui.notifications.info(`Desfeito: ${u.q > 0 ? "+" : ""}${u.q} XP (${u.m || "à mão"}).`); }

/** Pergunta quanto somar. "atalhos": [[valor, rótulo]]. */
async function perguntar(party, { titulo, texto = "", valor = "", motivo = "", atalhos = [] }) {
  const b = barra(dados(party));
  return DialogV2.wait({
    window: { title: titulo, icon: "fa-solid fa-star" }, classes: ["rotr-dlg", "rotr-xp-dlg"], position: { width: 460 }, rejectClose: false,
    content: `${texto}<div class="form-group"><label>XP para o grupo</label><input type="number" name="q" value="${valor}" step="1" autofocus></div>${atalhos.length ? `<div class="rotr-xp-atalhos">${atalhos.map(([v, n]) => `<button type="button" data-v="${v}">${h(n)} <b>${v}</b></button>`).join("")}</div>` : ""}<div class="form-group"><label>Motivo</label><input type="text" name="m" value="${h(motivo)}" maxlength="120"></div><p class="hint">${h(party.name)} tem ${b.xp} XP. Número negativo tira.</p>`,
    buttons: [{ action: "ok", label: "Somar", icon: "fa-solid fa-check", default: true, callback: (ev, bt) => ({ q: Number(bt.form.elements.q.value) || 0, m: bt.form.elements.m.value.trim() }) }, { action: "nao", label: "Agora não", callback: () => null }],
    render: (ev, dlg) => (dlg.element ?? ev?.target?.element)?.querySelectorAll("[data-v]").forEach(x => x.addEventListener("click", () => { x.closest("form").elements.q.value = x.dataset.v; }))
  });
}
export async function aMao(party) { const r = await perguntar(party, { titulo: "Somar XP", atalhos: CONQUISTAS }); if (r?.q) await dar(party, r.q, r.m || "à mão"); }
const CONQUISTAS = [[10, "Feito menor"], [30, "Feito moderado"], [80, "Feito maior"]];
async function sugerirMissao(m) { const p = game.actors.party; if (!p) return; const r = await perguntar(p, { titulo: "XP da missão", texto: `<p>Missão concluída: <b>${h(m?.titulo)}</b>.</p>`, valor: 30, motivo: `Missão: ${m?.titulo ?? ""}`, atalhos: CONQUISTAS }); if (r?.q) await dar(p, r.q, r.m); }

/** Conta do PF2e para o encontro: já ajustada pelo tamanho do grupo. */
export function contaDoCombate(combate, party) {
  const pcs = personagensDe(party), dentro = [...combate.combatants].map(c => c.actor).filter(Boolean), inimigos = dentro.filter(a => a.type === "hazard" || (a.type === "npc" && !a.hasPlayerOwner && a.system?.details?.alliance !== "party"));
  if (!pcs.length || !inimigos.length || !game.pf2e?.gm?.calculateXP) return null;
  const nivel = Math.round(pcs.reduce((s, a) => s + (Number(a.level) || 0), 0) / pcs.length), r = game.pf2e.gm.calculateXP(nivel, pcs.length, inimigos.filter(a => a.type === "npc").map(a => a.level), inimigos.filter(a => a.type === "hazard"), { proficiencyWithoutLevel: false });
  return { xp: r.xpPerPlayer, nivel, n: pcs.length, inimigos, perigo: r.rating };
}
const PERIGO = { trivial: "trivial", low: "baixo", moderate: "moderado", severe: "severo", extreme: "extremo" };
async function sugerirCombate(combate) {
  if (!(combate.round > 0)) return; const p = game.actors.party, c = p && contaDoCombate(combate, p); if (!c) return;
  const nomes = Object.entries(Object.groupBy(c.inimigos, a => a.name)).map(([n, l]) => `${l.length > 1 ? `${l.length}× ` : ""}${h(n)} (nv ${l[0].level})`).join(", ");
  const r = await perguntar(p, { titulo: "XP do combate", texto: `<p>${nomes}.</p><p>Encontro <b>${PERIGO[c.perigo] ?? c.perigo}</b> para ${c.n} ${c.n > 1 ? "personagens" : "personagem"} de nível ${c.nivel}. Mude o valor se alguém fugiu ou foi convencido.</p>`, valor: c.xp, motivo: `Combate: ${[...new Set(c.inimigos.map(a => a.name))].slice(0, 3).join(", ")}` });
  if (r?.q) await dar(p, r.q, r.m);
}
export const historico = (party) => dados(party).hist.toReversed().slice(0, 12).map(x => `${quando(x.t)} ${x.q > 0 ? "+" : ""}${x.q} ${h(x.m)}`).join("<br>");
