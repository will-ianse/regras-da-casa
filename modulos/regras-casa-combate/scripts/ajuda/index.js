// =============================================================================
// Ajudar (Aid) com o botão direito.
//  Antes: no token do aliado. O bônus fica nele e vale para a próxima rolagem.
//  Depois: numa rolagem do chat. O resultado novo aparece no próprio cartão.
//  mensagem.flags["rotr-sistemas-casa"].ajudas = [{ id, ator, nome, com, grau, bonus }]
// Só o Mestre ativo grava na ficha e na mensagem dos outros.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { bonusDe, juntar, mudanca, refazer, sinal, GRAUS, NOMES } from "./regras.js";

const SOCKET = `module.${MODULO}`, EFEITO = "Compendium.pf2e.other-effects.Item.AHMUpMbaVkZ5A1KX", h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k);
const mestre = () => !!game.users.activeGM?.isSelf, enviar = (p) => { if (mestre()) return executar(p, game.user); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, p); };
const TIPOS = new Set(["skill-check", "attack-roll", "perception-check", "check", "saving-throw", "spell-attack-roll"]);

// ---- quem ajuda ----------------------------------------------------------------------------
/** Personagens com que este usuário pode ajudar, fora o próprio ajudado: os tokens selecionados e o dele primeiro. */
function ajudantes(alvo) {
  const sel = canvas.tokens?.controlled.map(t => t.actor) ?? [], grupo = game.actors.party?.members ?? [], l = [...sel, game.user.character, ...grupo, ...(game.user.isGM ? canvas.tokens?.placeables.filter(t => t.document.disposition === 1).map(t => t.actor) ?? [] : game.actors.filter(a => a.isOwner))];
  return [...new Map(l.filter(a => a && ["character", "npc", "familiar"].includes(a.type) && a.isOwner && a.uuid !== alvo?.uuid && !a.isDead).map(a => [a.uuid, a])).values()];
}
/** O que dá para rolar: { k, nome, mod, rank, rolar } */
function testes(a) {
  const est = [...Object.values(a.skills ?? {}), a.perception].filter(Boolean).map(s => ({ k: s.slug, nome: s.label, mod: s.check?.mod ?? s.mod ?? 0, rank: s.rank ?? 0, s }));
  const golpes = (a.system.actions ?? []).filter(s => s.type === "strike" && s.visible !== false).map(s => ({ k: `golpe:${s.slug}`, nome: s.label, mod: s.totalModifier, rank: grauDoGolpe(a, s), golpe: s }));
  return { pericias: est.sort((x, y) => x.nome.localeCompare(y.nome)), golpes };
}
const grauDoGolpe = (a, s) => { const p = s.modifiers?.find(m => m.slug === "proficiency")?.modifier ?? 0; return p > 0 ? Math.min(4, Math.max(0, Math.floor((p - (game.pf2e.settings?.variants?.pwol?.enabled ? 0 : a.level)) / 2))) : 0; };

async function rolar(a, t, cd, alvo) {
  const label = `<strong>Ajudar${alvo ? ` ${h(alvo)}` : ""} (Aid)</strong> <span class="action-glyph">R</span> <span class="subtitle">${h(t.nome)}</span>`, opt = ["action:aid"], traits = [];
  let r;
  if (t.golpe) { const C = game.pf2e.CheckModifier, s = t.golpe, ck = new C(s.label, { modifiers: s.modifiers.map(m => m.clone()) }, []); r = await game.pf2e.Check.roll(ck, { actor: a, token: a.getActiveTokens(false, true)[0] ?? null, type: "check", action: "aid", title: label, domains: s.domains ?? [], options: new Set([...a.getRollOptions(s.domains ?? []), ...opt]), dc: { value: cd }, traits, skipDialog: !game.user.settings.showCheckDialogs }); }
  else r = await t.s.check.roll({ label, action: "aid", dc: { value: cd }, extraRollOptions: opt, traits });
  if (!r) return null; const g = r.degreeOfSuccess ?? r.options?.degreeOfSuccess ?? null; return g == null ? null : { grau: Number(g), total: r.total };
}

/** Janela: quem ajuda, com o quê. Devolve { ator, nome, com, grau, bonus } depois de rolar. */
async function pedir({ alvo, nomeAlvo, sugestao = null, depois = false, feitas = [] }) {
  const quem = ajudantes(alvo).filter(a => !feitas.some(f => f.ator === a.uuid)); if (!quem.length) { ui.notifications.warn(feitas.length ? "Seus personagens já ajudaram nesta rolagem." : "Você não tem um personagem para ajudar."); return null; }
  const lista = (a) => { const t = testes(a), o = (x) => `<option value="${h(x.k)}" ${x.k === sugestao ? "selected" : ""}>${h(x.nome)} (${sinal(x.mod)})</option>`; return `<optgroup label="Perícias e Percepção">${t.pericias.map(o).join("")}</optgroup>${t.golpes.length ? `<optgroup label="Ataques">${t.golpes.map(o).join("")}</optgroup>` : ""}`; };
  const luta = !!game.combat?.started, gm = game.user.isGM;
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: `Ajudar ${nomeAlvo}`, icon: "fa-solid fa-handshake-angle" }, classes: ["rotr-dlg"], position: { width: 440 }, rejectClose: false,
    content: `${quem.length > 1 ? `<label class="rj-l">Quem ajuda <select name="quem">${quem.map((a, i) => `<option value="${i}">${h(a.name)}</option>`).join("")}</select></label>` : `<p><b>${h(quem[0].name)}</b> ajuda <b>${h(nomeAlvo)}</b>.</p>`}<label class="rj-l">Com o quê <select name="com">${lista(quem[0])}</select></label>${gm ? `<label class="rj-l">CD <input type="number" name="cd" value="${cfg("ajudaCD")}" min="0"></label>` : ""}
      <p class="hint">${gm ? "" : `CD ${cfg("ajudaCD")}. `}Sucesso dá +1; sucesso crítico, +2 (+3 com mestre, +4 com lendário); falha crítica, −1. ${depois ? "O resultado da rolagem é refeito." : "Vale para a próxima perícia ou ataque dele."}${luta ? " Em combate, você precisa ter gasto 1 ação para se preparar, e ajudar gasta a sua reação." : ""}</p>`,
    render: (_e, d) => { const f = (d.element ?? d).querySelector("form"), q = f?.elements.quem; q?.addEventListener("change", () => { f.elements.com.innerHTML = lista(quem[Number(q.value)]); }); },
    buttons: [{ action: "ok", label: "Rolar a ajuda", icon: "fa-solid fa-dice-d20", default: true, callback: (_e, b) => ({ i: Number(b.form.elements.quem?.value ?? 0), k: b.form.elements.com.value, cd: Number(b.form.elements.cd?.value ?? cfg("ajudaCD")) || 0 }) }, { action: "nao", label: "Cancelar" }]
  });
  if (!r || typeof r !== "object") return null; const a = quem[r.i], t = testes(a), x = [...t.pericias, ...t.golpes].find(y => y.k === r.k); if (!x) return null; const res = await rolar(a, x, r.cd, nomeAlvo); if (!res) return null;
  return { id: foundry.utils.randomID(8), ator: a.uuid, nome: a.name, com: x.nome, grau: res.grau, bonus: bonusDe(res.grau, x.rank) };
}

// ---- antes: o bônus fica no aliado -----------------------------------------------------------
const nomeDe = (t) => t.name || t.actor?.name || "?";
export async function ajudarAntes(token) { const t = token?.document ?? token; if (!t?.actor) return; const r = await pedir({ alvo: t.actor, nomeAlvo: nomeDe(t) }); if (!r) return; if (!r.bonus) return ui.notifications.info(`${r.nome} falhou: a ajuda não mudou nada.`); return enviar({ tipo: "ajuda-antes", alvo: t.actor.uuid, ajuda: r }); }
async function porEfeito(alvo, ajuda) {
  const velhos = alvo.itemTypes.effect.filter(i => i.getFlag(MODULO, "ajudaAntes")), l = [...velhos.flatMap(i => i.getFlag(MODULO, "ajudaAntes")).filter(x => x.ator !== ajuda.ator), ajuda], { bonus, pena } = juntar(l, cfg("ajudaSoma"));
  if (velhos.length) await alvo.deleteEmbeddedDocuments("Item", velhos.map(i => i.id)); if (!bonus && !pena) return;
  const fonte = (await fromUuid(EFEITO))?.toObject() ?? { type: "effect", img: "icons/svg/upgrade.svg", system: {} }; delete fonte._id; const quem = l.map(x => `${x.nome} ${sinal(x.bonus)}`).join(", ");
  const regra = (v, s) => ({ key: "FlatModifier", selector: ["attack-roll", "skill-check", "perception-check"], type: "circumstance", slug: `ajuda-${s}`, label: "Ajuda (Aid)", value: v, removeAfterRoll: true });
  await alvo.createEmbeddedDocuments("Item", [foundry.utils.mergeObject(fonte, { name: `Ajuda: ${quem}`, system: { description: { value: `<p>Bônus de circunstância na próxima perícia, Percepção ou ataque. Ajudaram: ${h(quem)}.</p>` }, rules: [...(bonus ? [regra(bonus, "bonus")] : []), ...(pena ? [regra(pena, "pena")] : [])], duration: { value: 1, unit: "rounds", expiry: "turn-end", sustained: false }, tokenIcon: { show: true } }, flags: { [MODULO]: { ajudaAntes: l } } }, { inplace: false })]);
}

// ---- depois: refaz o resultado da mensagem ------------------------------------------------------
const lerRolagem = (m) => { const c = m.flags?.pf2e?.context, r = m.rolls?.[0]; return c && TIPOS.has(c.type) && r && !(c.options ?? []).includes("action:aid") ? { c, r, dado: r.dice?.[0]?.total ?? null } : null; };
const vejo = (m) => m.isContentVisible !== false && (game.user.isGM || !m.blind);
export const novoResultado = (m, ajudas = m.flags?.[MODULO]?.ajudas ?? []) => { const x = lerRolagem(m); if (!x) return null; const a0 = m.flags?.[MODULO]?.ajudaDe ?? { o: x.c.outcome ?? null, u: x.c.unadjustedOutcome ?? null }, delta = mudanca(ajudas, m.flags.pf2e.modifiers ?? [], cfg("ajudaSoma")); return { delta, ...refazer({ total: x.r.total, cd: x.c.dc?.value ?? null, dado: x.dado, resultado: a0.o, semAjuste: a0.u }, delta), a0 }; };
export async function ajudarDepois(m) {
  const x = lerRolagem(m); if (!x) return; const alvo = m.actor ?? null, feitas = m.flags?.[MODULO]?.ajudas ?? [], slug = (x.c.domains ?? []).find(d => alvo?.skills?.[d]) ?? (x.c.type === "perception-check" ? "perception" : null);
  const r = await pedir({ alvo, nomeAlvo: m.speaker?.alias || alvo?.name || "a rolagem", sugestao: slug, depois: true, feitas }); if (r) return enviar({ tipo: "ajuda-depois", msg: m.id, ajuda: r });
}
async function gravarNaMensagem(m, ajudas) {
  const n = novoResultado(m, ajudas); if (!n) return; const mud = { [`flags.${MODULO}.ajudas`]: ajudas, [`flags.${MODULO}.ajudaDe`]: n.a0 }; if (n.grau != null && n.a0.o) mud["flags.pf2e.context.outcome"] = GRAUS[n.grau]; await m.update(mud);
}
function desenhar(m, el) {
  const l = m.flags?.[MODULO]?.ajudas; if (!l?.length || !vejo(m)) return; const n = novoResultado(m); if (!n) return; const mostra = game.user.isGM || game.settings.get("pf2e", "metagame_showResults") || m.isAuthor, gm = game.user.isGM;
  const d = document.createElement("div"); d.className = "rotr-ajuda"; d.innerHTML = `<header><i class="fa-solid fa-handshake-angle"></i> Ajuda <b>${n.delta ? sinal(n.delta) : "não muda"}</b></header><ul>${l.map(a => `<li>${h(a.nome)}, com ${h(a.com)}: ${NOMES[a.grau]} (${a.bonus ? sinal(a.bonus) : "0"})${gm ? ` <a data-rj-tira="${a.id}" data-tooltip="Tirar esta ajuda" aria-label="Tirar esta ajuda"><i class="fa-solid fa-xmark"></i></a>` : ""}</li>`).join("")}</ul><p>Total <s>${m.rolls[0].total}</s> <strong>${n.total}</strong>${n.grau != null && mostra ? ` · ${n.grau !== n.antes ? `<s>${NOMES[n.antes]}</s> ` : ""}<strong class="g${n.grau}">${NOMES[n.grau]}</strong>` : ""}</p>`;
  (el.querySelector(".message-content") ?? el).append(d); d.querySelectorAll("[data-rj-tira]").forEach(b => b.addEventListener("click", () => enviar({ tipo: "ajuda-tira", msg: m.id, id: b.dataset.rjTira })));
}

async function executar(p, quem) {
  if (p.tipo === "ajuda-tira") { const m = game.messages.get(p.msg); if (quem?.isGM && m) return gravarNaMensagem(m, (m.flags[MODULO]?.ajudas ?? []).filter(a => a.id !== p.id)); return; }
  const a = p.ajuda, ator = await fromUuid(a?.ator); if (!ator || !(quem?.isGM || ator.testUserPermission(quem, "OWNER"))) return; const limpa = { id: String(a.id), ator: ator.uuid, nome: ator.name, com: String(a.com).slice(0, 60), grau: Math.min(3, Math.max(0, Number(a.grau) || 0)), bonus: Math.min(4, Math.max(-1, Number(a.bonus) || 0)) };
  if (p.tipo === "ajuda-antes") { const alvo = await fromUuid(p.alvo); if (alvo?.createEmbeddedDocuments) return porEfeito(alvo, limpa); return; }
  if (p.tipo === "ajuda-depois") { const m = game.messages.get(p.msg); if (!m || cfg("ajudaQuando") === "antes" && !quem.isGM) return; const l = m.flags[MODULO]?.ajudas ?? []; if (l.some(x => x.ator === limpa.ator)) return; return gravarNaMensagem(m, [...l, limpa]); }
}

// ---- botão direito ---------------------------------------------------------------------------------
const aliado = (t) => t?.actor && ["character", "npc", "familiar"].includes(t.actor.type) && (t.actor.hasPlayerOwner || t.actor.alliance === "party" || t.document.disposition === 1);
let menu = null; const fecharMenu = () => { menu?.remove(); menu = null; };
/** Jogador com o botão direito no token de um companheiro: o Foundry não abre nada ali, então abrimos o nosso. */
function abrirMenu(t, x, y) {
  fecharMenu(); menu = document.createElement("div"); menu.className = "rotr-ajuda-menu"; menu.innerHTML = `<button type="button"><i class="fa-solid fa-handshake-angle"></i> Ajudar ${h(nomeDe(t.document))} (Aid)</button>`; menu.style.left = `${Math.min(x, innerWidth - 240)}px`; menu.style.top = `${Math.min(y, innerHeight - 50)}px`; document.body.append(menu);
  menu.firstChild.addEventListener("click", () => { fecharMenu(); ajudarAntes(t); }); setTimeout(() => document.addEventListener("pointerdown", (e) => { if (!menu?.contains(e.target)) fecharMenu(); }, { once: true, capture: true }));
}
export function registrarAjudaInit() {
  game.settings.register(MODULO, "ajudaQuando", { name: "Ajudar (Aid): quando", hint: "Pela regra, a ajuda vem antes da rolagem. \"Também depois\" deixa clicar com o botão direito numa rolagem visível do chat e somar a ajuda ao resultado. Rolagem secreta só aceita antes. O Mestre pode sempre os dois.", scope: "world", config: true, type: String, default: "depois", choices: { depois: "Antes, e também depois da rolagem", antes: "Só antes da rolagem (regra)" } });
  game.settings.register(MODULO, "ajudaSoma", { name: "Ajudar (Aid): somar várias ajudas", hint: "Pela regra, bônus de circunstância não se somam: com dois ajudando, vale o maior. Ligado, a mesa soma todos.", scope: "world", config: true, type: Boolean, default: false });
  game.settings.register(MODULO, "ajudaCD", { name: "Ajudar (Aid): CD", hint: "A regra usa 15. O Mestre pode mudar na hora, na própria janela.", scope: "world", config: true, type: Number, default: 15, range: { min: 5, max: 40, step: 1 } });
  Hooks.on("getChatMessageContextOptions", (_a, l) => l.push({ label: "Ajudar nesta rolagem (Aid)", icon: "fa-solid fa-handshake-angle", visible: (li) => { const m = game.messages.get(li.dataset.messageId); return !!m && !!lerRolagem(m) && vejo(m) && (game.user.isGM || cfg("ajudaQuando") === "depois") && ajudantes(m.actor).length > 0; }, onClick: (_e, li) => ajudarDepois(game.messages.get(li.dataset.messageId)) }));
  Hooks.on("renderChatMessageHTML", (m, el) => { try { desenhar(m, el); } catch (e) { console.warn("rotr | ajuda", e); } });
  Hooks.on("renderTokenHUD", (app, el) => {
    const t = app.object, raiz = el instanceof HTMLElement ? el : el?.[0]; if (!raiz || !aliado(t) || raiz.querySelector("[data-rotr-ajudar]") || !ajudantes(t.actor).length) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "control-icon"; b.dataset.rotrAjudar = ""; b.dataset.tooltip = "Ajudar (Aid)"; b.setAttribute("aria-label", "Ajudar (Aid)"); b.innerHTML = `<i class="fa-solid fa-handshake-angle"></i>`; b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); app.close(); ajudarAntes(t); }); (raiz.querySelector(".col.left") ?? raiz).append(b);
  });
}
export function registrarAjudaReady() {
  game.socket.on(SOCKET, (p, uid) => { if (typeof p?.tipo === "string" && p.tipo.startsWith("ajuda-") && mestre()) executar(p, game.users.get(uid)).catch?.(e => console.error("rotr | ajuda", e)); });
  let de = null; const tela = document.querySelector("#board"); // o canvas, inclusive quando a cena muda
  tela?.addEventListener("pointerdown", (e) => { de = e.button === 2 ? { x: e.clientX, y: e.clientY, t: canvas.tokens?.hover } : null; });
  document.addEventListener("pointerup", (e) => { const d = de; de = null; if (e.button !== 2 || !d?.t || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return; const t = d.t; if (t.document.isOwner || game.user.isGM || !aliado(t) || !ajudantes(t.actor).length) return; abrirMenu(t, e.clientX, e.clientY); });
  return { antes: ajudarAntes, depois: ajudarDepois };
}
