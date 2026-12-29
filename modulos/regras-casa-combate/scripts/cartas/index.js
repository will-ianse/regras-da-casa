// =============================================================================
// Cartas de crítico e de falha crítica do PF2e, com botões que aplicam o efeito.
// O texto é lido do compêndio do sistema (pf2e.criticaldeck); nada dele mora aqui.
//  mensagem.flags["rotr-sistemas-casa"].carta = { lado, n, parte, html, titulo, cd, atacante, alvo, tipos, feitos: { [i]: [desfazer] } }
// Quem sorteia, aplica e desfaz é sempre o Mestre ativo.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { PARTES_H, PARTES_F, NOMES_PARTES, parteDe, partesDaCarta, ler, comCD, descrever, prazoTexto, tirar, duracao, condicaoDoTriplo, fatorDaCarta } from "./regras.js";
import { cartaDoAtaque, grupoComEspec, nomeGrupo, escolhaDe, ligarEspec, acertarEspec } from "./espec.js";
import { ehDano, ataqueDe, danosDe, porFator, marcar, ligarTriplo, anteciparFator } from "./dano.js";

const SOCKET = `module.${MODULO}`, TOTAL = 53, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k), ATAQUES = new Set(["attack-roll", "spell-attack-roll"]);
const mestre = () => !!game.users.activeGM?.isSelf;
const enviar = (p) => { if (mestre()) return executar(p, game.user).catch(erro); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, p); };
const erro = (e) => { console.error("rotr | cartas de crítico", e); ui.notifications.error(`Cartas de crítico: ${e.message}`); };
const nomeCond = (s) => game.pf2e.ConditionManager.getCondition(s)?.name ?? s;
const ladoDe = (m) => { const c = m.flags?.pf2e?.context; return ATAQUES.has(c?.type) ? { criticalSuccess: "H", criticalFailure: "F" }[c.outcome] ?? null : null; };

// ---- sortear -------------------------------------------------------------------------------
async function naColecao(lado, n) {
  const p = game.packs.get("pf2e.criticaldeck"); if (!p) throw new Error("não achei as cartas no compêndio do PF2e."); const re = new RegExp(`${lado === "H" ? "Hit" : "Fumble"} Deck #${n}$`, "i"), i = (await p.getIndex()).find(x => re.test(x.originalName ?? x.name)); if (!i) throw new Error(`não achei a carta ${n}.`);
  return { p, id: i._id };
}
async function carta(lado, n) { const { p, id } = await naColecao(lado, n); return partesDaCarta((await p.getDocument(id)).pages.contents[0]?._source.text.content ?? ""); }
/** Abre a carta inteira, com as quatro partes, como está no compêndio do PF2e. */
async function abrirInteira(c) { const { p, id } = await naColecao(c.lado, c.n); (await p.getDocument(id)).sheet.render(true); }
function doAtaque(m) {
  const c = m.flags?.pf2e?.context ?? {}, item = m.item, tipos = [item?.system?.damage?.damageType, ...Object.values(item?.system?.damageRolls ?? {}).map(d => d.damageType), ...(item?.type === "spell" ? Object.values(item.system.damage ?? {}).map(d => d?.type) : [])].filter(Boolean), traits = item?.system?.traits?.value ?? [];
  const at = m.actor, alvo = m.target?.actor ?? null, magia = c.type === "spell-attack-roll" || item?.type === "spell";
  const cd = magia ? item?.spellcasting?.statistic?.dc?.value ?? at?.system?.attributes?.spellDC?.value : at?.classDC?.dc?.value ?? at?.system?.attributes?.classDC?.value;
  return { atacante: at?.uuid ?? null, alvo: alvo?.uuid ?? null, tipos, cd: Number(cd) || porNivel(at?.level ?? 0), distancia: (c.options ?? []).some(o => ["item:ranged", "item:thrown", "ranged", "thrown"].includes(o)) || (item?.type === "melee" && !!item.isRanged), escolha: { opcoes: [...(c.options ?? [])], tipos, tipo: c.type, magia, distancia: item?.type === "melee" ? !!item.isRanged : null, desarmado: traits.includes("unarmed") } };
}
/** CD por nível (GM Core), para criatura sem CD de classe. */
const porNivel = (n) => [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50][Math.max(0, Math.min(25, n))];
async function sortear(m, lado) {
  const u = foundry.utils.deepClone(cfg("cartasUsadas") ?? {}), t = tirar(TOTAL, u[lado] ?? []); u[lado] = t.usadas; await game.settings.set(MODULO, "cartasUsadas", u);
  const a = doAtaque(m), parte = parteDe(lado, a.escolha), x = (await carta(lado, t.carta))[parte]; if (!x) throw new Error("não entendi o texto desta carta.");
  return { lado, n: t.carta, parte, html: x.html, titulo: x.titulo, cd: a.cd, atacante: a.atacante, alvo: a.alvo, tipos: a.tipos, distancia: a.distancia, grupoEspec: lado === "H" ? grupoComEspec(m) : null, de: m.id, feitos: {} };
}
const texto = (c) => `<p><b>${c.lado === "H" ? "Carta de crítico" : "Carta de falha crítica"}:</b> ${h(c.titulo)}</p>`;

// ---- aplicar e desfazer --------------------------------------------------------------------------
function linhas(c) {
  const r = ler(c.html, c.lado); if (c.lado !== "H") return r; const cond = condicaoDoTriplo(c.html), alvo = cond?.tracos ? fromUuidSync(c.alvo ?? "") : null;
  const f = fatorDaCarta(r.mult, cond, { tracos: alvo?.system?.traits?.value ?? null, distancia: c.distancia, tipos: c.tipos }, c.fator ?? null); if (cond && f.cumpre) for (const a of r.acoes) a.se = false; if (f.fator === 1 && !c.fator && cfg("cartasMinimo")) f.fator = 2; return { ...r, ...f, espec: r.opcional ? escolhaDe(c) : "ambos" };
}
/** Passa o dano já rolado para o fator da carta (ou de volta ao dobro). */
async function acertarDano(c, fator = linhas(c).fator) { if (c?.lado === "H" && c.de) for (const d of danosDe(c.de)) await porFator(d, fator, c.titulo); }
async function porCondicao(ator, a) {
  const tem = ator.itemTypes.condition.find(x => x.slug === a.slug && !x.isLocked), antes = tem?.value ?? null;
  if (tem && a.slug !== "wounded" && (antes == null || antes >= (a.valor ?? 1))) return []; // já está igual ou pior
  if (tem) { await game.pf2e.ConditionManager.updateConditionValue(tem.id, ator, a.slug === "wounded" ? antes + (a.valor ?? 1) : a.valor); return [{ t: "valor", ator: ator.uuid, id: tem.id, v: antes }]; }
  const src = game.pf2e.ConditionManager.getCondition(a.slug).toObject(); if (a.valor) src.system.value.value = a.valor; const [n] = await ator.createEmbeddedDocuments("Item", [src]); return n ? [{ t: "item", u: n.uuid }] : [];
}
const iniciativa = (a) => a?.combatant?.initiative ?? null;
function efeito(c, ator, lista) {
  const p = lista[0].prazo, d = duracao(p, { vez: game.combat?.combatant?.initiative ?? null, alvo: iniciativa(ator) }), quem = p?.fim === "eu" ? c.atacante : ator.uuid;
  return { type: "effect", name: `${c.titulo}: ${lista.map(a => descrever({ ...a, prazo: null }, nomeCond)).join(", ")}`, img: c.lado === "H" ? "icons/skills/wounds/injury-triple-slash-bleed.webp" : "icons/skills/wounds/injury-face-impact-orange.webp",
    system: { description: { value: `<p>${h(prazoTexto(p) || "")}${p?.curado ? ". Tire o efeito quando a criatura for curada." : "."}</p>` }, duration: d, level: { value: 1 }, tokenIcon: { show: true }, context: quem && quem !== ator.uuid ? { origin: { actor: quem, token: null, item: null, spellcasting: null, rollOptions: [] }, target: null, roll: null } : null,
      rules: lista.map(a => ({ key: "GrantItem", uuid: a.uuid, allowDuplicate: true, onDeleteActions: { grantee: "restrict" }, ...(a.valor ? { alterations: [{ mode: "override", property: "badge-value", value: a.valor }] } : {}) })) }, flags: { [MODULO]: { carta: true } } };
}
async function aplicar(m, quais) {
  const c = m.flags[MODULO]?.carta; if (!c) return; const { acoes } = linhas(c), feitos = foundry.utils.deepClone(c.feitos ?? {}), l = quais.filter(i => acoes[i] && !feitos[i]); if (!l.length) return;
  const achar = async (q) => { const a = await fromUuid(q === "eu" ? c.atacante : c.alvo ?? ""); return a ?? (q === "alvo" ? game.user.targets.first()?.actor ?? null : null); }, falta = new Set(), grupos = new Map();
  for (const i of l) {
    const a = acoes[i], ator = await achar(a.quem); if (!ator) { falta.add(a.quem); continue; }
    if (a.k === "cond" && a.prazo) { const k = `${a.quem}|${JSON.stringify(a.prazo)}`; grupos.set(k, [...(grupos.get(k) ?? []), i]); continue; }
    if (a.k === "cond") feitos[i] = await porCondicao(ator, a);
    else if (a.k === "efeito") { const src = (await fromUuid(a.uuid))?.toObject(); if (!src) continue; delete src._id; if (a.prazo?.fim) src.system.duration = duracao(a.prazo, { vez: game.combat?.combatant?.initiative ?? null, alvo: iniciativa(ator) }); if (a.quem === "alvo" && a.prazo?.fim === "eu") src.system.context = { origin: { actor: c.atacante, token: null, item: null, spellcasting: null, rollOptions: [] }, target: null, roll: null }; const [n] = await ator.createEmbeddedDocuments("Item", [src]); if (n) feitos[i] = [{ t: "item", u: n.uuid }]; } // sem item: o Mestre fechou a escolha da arma
    else if (a.k === "persist") { const src = game.pf2e.ConditionManager.getCondition("persistent-damage").toObject(); src.system.persistent = { formula: a.f, damageType: a.tipo ?? c.tipos?.[0] ?? "untyped", dc: 15 }; const [n] = await ator.createEmbeddedDocuments("Item", [src]); feitos[i] = [{ t: "item", u: n.uuid }]; }
    else if (a.k === "dano") { const D = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), r = await new D(`(${a.f})[${a.tipo ?? c.tipos?.[0] ?? "untyped"}]`).evaluate(); const x = await r.toMessage({ flavor: `<b>${h(c.titulo)}</b>: dano em ${h(ator.name)}`, speaker: ChatMessage.getSpeaker({ actor: await fromUuid(c.atacante ?? "") }) }); feitos[i] = [{ t: "msg", u: x.id }]; }
  }
  for (const g of grupos.values()) { const ator = await achar(acoes[g[0]].quem), [n] = await ator.createEmbeddedDocuments("Item", [efeito(c, ator, g.map(i => acoes[i]))]); if (n) for (const i of g) feitos[i] = [{ t: "item", u: n.uuid }]; }
  if (falta.size) ui.notifications.warn(falta.has("alvo") ? "Não sei quem é o alvo. Marque um token como alvo e tente de novo." : "Não achei a ficha de quem atacou.");
  await m.update({ [`flags.${MODULO}.carta.feitos`]: foundry.data.operators.ForcedReplacement.create(feitos) });
}
async function desfazer(m, i) {
  const c = m.flags[MODULO]?.carta, l = c?.feitos?.[i]; if (!l) return; const feitos = foundry.utils.deepClone(c.feitos), junto = l.find(x => x.t === "item")?.u;
  for (const x of l) { if (x.t === "item") await (await fromUuid(x.u))?.delete(); else if (x.t === "valor") { const a = await fromUuid(x.ator); if (a?.items.has(x.id)) await game.pf2e.ConditionManager.updateConditionValue(x.id, a, x.v); } }
  for (const k of Object.keys(feitos)) if (k === String(i) || junto && feitos[k].some(x => x.u === junto)) delete feitos[k]; // um efeito pode juntar várias linhas
  await m.update({ [`flags.${MODULO}.carta.feitos`]: foundry.data.operators.ForcedReplacement.create(feitos) });
}
/** Antes de a mensagem de dano nascer. O Spellstrike chama depois de juntar a magia (esperar). */
export const espera = { juntos: false };
export function anteciparCarta(m) { if (!ehDano(m)) return; const c = cartaDoAtaque(ataqueDe(m)?.id); if (c?.lado === "H") anteciparFator(m, linhas(c).fator, c.titulo); }
/** Depois de sair ou mudar uma carta: o dano rolado e o efeito da arma no alvo. */
async function acertarTudo(c) { await acertarDano(c); if (linhas(c).opcional) await acertarEspec(c); }
/** O que o botão Aplicar põe agora: sem o que depende do texto, sem o que já entrou e sem o efeito que perdeu para o da arma. */
function certosDe(c) { const r = linhas(c); return r.acoes.map((a, i) => i).filter(i => !r.acoes[i].se && !c.feitos?.[i] && !(r.acoes[i].esp && (r.espec === "arma" || r.espec == null))); }
async function executar(p, quem) {
  const m = game.messages.get(p.msg); if (!m) return;
  if (p.tipo === "carta-tirar") { if (!(quem?.isGM || quem && m.author?.id === quem.id) || !["H", "F"].includes(p.lado)) return; const c = await sortear(m, p.lado); return ChatMessage.create({ speaker: m.speaker, whisper: [...m.whisper], blind: m.blind, content: texto(c), flags: { [MODULO]: { carta: c } } }); }
  const c = m.flags[MODULO]?.carta; if (!c) return;
  if (p.tipo === "carta-espec") { // quem escolhe é o atacante; o Mestre também pode
    if (!(quem?.isGM || quem && game.messages.get(c.de)?.author?.id === quem.id) || !["carta", "arma"].includes(p.v)) return;
    if (p.v === "arma") for (const [i, a] of linhas(c).acoes.entries()) if (a.esp && m.flags[MODULO].carta.feitos?.[i]) await desfazer(m, i); // o da carta sai para entrar o da arma
    await m.update({ [`flags.${MODULO}.carta.espec`]: p.v }); if (quem?.isGM) await aplicar(m, certosDe(m.flags[MODULO].carta)); return;
  }
  if (!quem?.isGM) return;
  if (p.tipo === "carta-fator") return [1, 2, 3].includes(p.f) ? m.update({ [`flags.${MODULO}.carta.fator`]: p.f }) : null;
  if (p.tipo === "carta-aplicar") return aplicar(m, p.quais); if (p.tipo === "carta-desfazer") return desfazer(m, p.i);
  if (Object.keys(c.feitos ?? {}).length) return ui.notifications.warn("Desfaça o que já foi aplicado antes de trocar a carta.");
  if (p.tipo === "carta-parte") { const x = (await carta(c.lado, c.n))[p.parte]; if (x) return m.update({ content: texto({ ...c, ...x }), [`flags.${MODULO}.carta`]: { parte: p.parte, html: x.html, titulo: x.titulo, fator: null, espec: null } }); }
  if (p.tipo === "carta-outra") { const o = game.messages.get(c.de); if (!o) return ui.notifications.warn("A rolagem do ataque foi apagada."); const n = await sortear(o, c.lado); return m.update({ content: texto(n), [`flags.${MODULO}.carta`]: { ...n, fator: null, espec: null } }); }
}

// ---- cartão no chat ------------------------------------------------------------------------------------
const DANO = { 1: "Dano normal, sem dobrar", 2: "Dano dobrado", 3: "Dano triplo" };
async function desenhar(m, el) {
  const c = m.flags?.[MODULO]?.carta; if (!c || m.isContentVisible === false) return; const alvo = el.querySelector(".message-content"); if (!alvo) return; const r = linhas(c), gm = game.user.isGM, feitos = c.feitos ?? {}, H = c.lado === "H", inteira = !!game.packs.get("pf2e.criticaldeck")?.visible;
  const d = document.createElement("section"); d.className = `rotr-carta ${H ? "critico" : "falha"}`; const nome = (q) => q === "alvo" ? "Alvo" : "Atacante";
  const fora = (a) => a.esp && r.espec === "arma", dono = gm || game.messages.get(c.de)?.isAuthor, linha = (a, i) => `<li class="${feitos[i] ? "feito" : fora(a) ? "fora" : ""}"><span><b>${nome(a.quem)}:</b> ${h(descrever(a, nomeCond))}${a.se ? ` <em>só se o texto mandar</em>` : ""}</span>${gm && !fora(a) ? feitos[i] ? `<a data-rc="desfazer" data-i="${i}" data-tooltip="Desfazer" aria-label="Desfazer"><i class="fa-solid fa-rotate-left"></i></a>` : `<a data-rc="um" data-i="${i}" data-tooltip="Aplicar só isto" aria-label="Aplicar só isto"><i class="fa-solid fa-check"></i></a>` : ""}</li>`;
  const certos = certosDe(c), dois = r.opcional && c.grupoEspec, partes = H ? PARTES_H : PARTES_F, TE = foundry.applications.ux.TextEditor.implementation;
  d.innerHTML = `<header><i class="fa-solid ${H ? "fa-thumbs-up" : "fa-thumbs-down"}"></i><div><h4>${h(c.titulo)}</h4><small>${H ? "Carta de crítico" : "Carta de falha crítica"} ${c.n} · ${NOMES_PARTES[c.parte]}</small></div>${inteira ? `<a data-rc="inteira" data-tooltip="Abrir a carta inteira" aria-label="Abrir a carta inteira"><i class="fa-solid fa-up-right-from-square"></i></a>` : ""}</header>
    ${!H ? "" : gm ? `<div class="rc-dano" role="group" aria-label="Dano da carta">${[1, 2, 3].map(f => `<button type="button" data-rc="fator" data-f="${f}" class="${f === r.fator ? "on" : ""}" aria-pressed="${f === r.fator}">${{ 1: "Normal ×1", 2: "Dobro ×2", 3: "Triplo ×3" }[f]}</button>`).join("")}</div><p class="rc-nota">${r.sabe ? r.fator === 2 ? "Dano crítico de sempre." : "O dano crítico deste ataque já sai com a conta certa. Aplique com o botão Dano." : "Não sei se a condição da carta vale aqui. Leia e escolha."}</p>` : `<p class="rc-dano"><b>${DANO[r.fator]}</b></p>`}${r.acoes.length ? `<ul>${r.acoes.map(linha).join("")}</ul>` : ""}<blockquote></blockquote>${dois ? `<p class="rc-nota"><b>Efeito de crítico:</b> ${r.espec == null ? gm ? "escolha qual aplicar." : "o atacante escolhe um." : r.espec === "carta" ? "vale o da carta." : r.espec === "arma" ? "vale a especialização da arma." : "valem os dois."}</p>${dono ? `<div class="rc-dano" role="group" aria-label="Efeito de crítico">${[["carta", `<i class="fa-solid fa-cards"></i> ${gm ? "Aplicar da carta" : "Da carta"}`], ["arma", `<i class="fa-solid fa-sword"></i> ${gm ? "Aplicar da arma" : "Da arma"}: ${h(nomeGrupo(c.grupoEspec))}`]].map(([v, t]) => `<button type="button" data-rc="espec" data-v="${v}" class="${v === r.espec ? "on" : ""}" aria-pressed="${v === r.espec}">${t}</button>`).join("")}</div>` : ""}` : ""}${r.resto && gm ? `<p class="rc-nota"><i class="fa-solid fa-hand-point-up"></i> Parte do texto fica por conta do Mestre.</p>` : ""}
    ${gm ? `<footer>${certos.length && !(dois && r.espec == null) ? `<button type="button" data-rc="tudo"><i class="fa-solid fa-check-double"></i> Aplicar</button>` : ""}<select aria-label="Parte da carta" data-tooltip="Trocar a parte da carta">${partes.map(p => `<option value="${p}" ${p === c.parte ? "selected" : ""}>${NOMES_PARTES[p]}</option>`).join("")}</select><button type="button" data-rc="outra" data-tooltip="Tirar outra carta" aria-label="Tirar outra carta"><i class="fa-solid fa-shuffle"></i></button></footer>` : ""}`;
  alvo.replaceChildren(d); d.querySelector("blockquote").innerHTML = await TE.enrichHTML(comCD(c.html, c.cd), { rollData: {} });
  d.querySelector("[data-rc=inteira]")?.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); abrirInteira(c).catch(erro); });
  for (const b of d.querySelectorAll("[data-rc=espec]")) b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); enviar({ tipo: "carta-espec", msg: m.id, v: b.dataset.v }); });
  if (!gm) return; d.addEventListener("click", (e) => { const b = e.target.closest("[data-rc]"); if (!b) return; e.preventDefault(); e.stopPropagation(); const i = Number(b.dataset.i), t = b.dataset.rc; if (t === "inteira" || t === "espec") return; enviar({ msg: m.id, ...(t === "tudo" ? { tipo: "carta-aplicar", quais: certos } : t === "um" ? { tipo: "carta-aplicar", quais: [i] } : t === "fator" ? { tipo: "carta-fator", f: Number(b.dataset.f) } : t === "desfazer" ? { tipo: "carta-desfazer", i } : { tipo: "carta-outra" }) }); });
  d.querySelector("select").addEventListener("change", (e) => enviar({ tipo: "carta-parte", msg: m.id, parte: e.target.value }));
}
/** No ataque crítico: o botão de tirar a carta. */
function botao(m, el) {
  const lado = ladoDe(m); if (!lado || !(game.user.isGM || m.isAuthor) || m.isContentVisible === false || !vale(m) || cfg("cartasQuando") === "sempre") return;
  const b = document.createElement("button"); b.type = "button"; b.className = "rotr-carta-tirar"; b.innerHTML = `<i class="fa-solid ${lado === "H" ? "fa-thumbs-up" : "fa-thumbs-down"}"></i> ${lado === "H" ? "Tirar carta de crítico" : "Tirar carta de falha crítica"}`; b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); b.disabled = true; enviar({ tipo: "carta-tirar", msg: m.id, lado }); setTimeout(() => { b.disabled = false; }, 2500); });
  (el.querySelector(".message-content") ?? el).append(b);
}
const natural = (m) => m.rolls?.[0]?.dice?.[0]?.total;
const vale = (m) => { const l = ladoDe(m); return !!l && (cfg("cartasSo") !== "natural" || natural(m) === (l === "H" ? 20 : 1)); };

export function registrarCartasInit() {
  const r = (k, o) => game.settings.register(MODULO, k, { scope: "world", config: true, ...o });
  r("cartasQuando", { name: "Cartas de crítico: quando tirar", hint: "Num ataque com acerto crítico ou falha crítica. Usa as cartas que já vêm no PF2e. Deixe desligada a opção do PF2e que saca a carta sozinha, para não saírem duas.", type: String, choices: { botao: "Com um botão no cartão do ataque", sempre: "Sozinha, em todo crítico" }, default: "botao" });
  r("cartasSo", { name: "Cartas de crítico: em quais", hint: "Vale para o botão e para as que saem sozinhas. Em \"só natural\", o crítico por passar 10 da CD (ou a falha por errar por 10) não tem carta.", type: String, choices: { todos: "Todo crítico e toda falha crítica", natural: "Só com 20 ou 1 natural no dado" }, default: "todos", onChange: () => ui.chat?.render?.() });
  r("cartasMinimo", { name: "Cartas de crítico: nunca menos que o dobro", hint: "As cartas de \"Normal damage\" passam a dar o dobro, como todo crítico, além do efeito delas. Pela regra, elas não dobram.", type: Boolean, default: false });
  r("cartasEspecializacao", { name: "Cartas de crítico e a especialização da arma", hint: "Quando a carta traz um \"Crit Effect\" e o atacante tem a especialização em crítico da arma (o desprevenido da espada, por exemplo). Pela regra, vale um dos dois, à escolha dele. Com o PF2e Automations ligado, o efeito da arma é impedido ou retirado quando vale o da carta.", type: String, choices: { escolher: "O atacante escolhe no cartão", carta: "Vale sempre o da carta", arma: "Vale sempre o da arma", ambos: "Valem os dois" }, default: "escolher" });
  r("cartasUsadas", { config: false, type: Object, default: {} });
  Hooks.on("renderChatMessageHTML", (m, el) => { try { desenhar(m, el).catch(e => console.error("rotr | carta", e)); botao(m, el); marcar(m, el); } catch (e) { console.error("rotr | carta", e); } });
  Hooks.on("preCreateChatMessage", (m) => { if (!espera.juntos) try { anteciparCarta(m); } catch (e) { console.error("rotr | carta", e); } });
  ligarEspec((c) => linhas(c).opcional);
  // a carta e o dano podem sair em qualquer ordem
  Hooks.on("createChatMessage", (m) => { if (!mestre()) return; const c = m.flags?.[MODULO]?.carta; if (c) return acertarTudo(c).catch(erro); if (!ehDano(m)) return; const a = ataqueDe(m), k = a && game.messages.contents.findLast(x => x.flags?.[MODULO]?.carta?.de === a.id)?.flags[MODULO].carta; if (k) acertarDano(k).catch(erro); });
  Hooks.on("updateChatMessage", (m, d) => { const c = m.flags?.[MODULO]?.carta; if (mestre() && c && foundry.utils.hasProperty(d, `flags.${MODULO}.carta`) && !d.flags[MODULO].carta.feitos) acertarTudo(c).catch(erro); });
  Hooks.on("deleteChatMessage", (m) => { const c = m.flags?.[MODULO]?.carta; if (mestre() && c) acertarDano(c, 2).catch(erro); });
  Hooks.on("createChatMessage", (m) => { if (mestre() && cfg("cartasQuando") === "sempre" && vale(m) && !m.flags?.pf2e?.context?.isReroll) executar({ tipo: "carta-tirar", msg: m.id, lado: ladoDe(m) }, game.user).catch(erro); });
}
export function registrarCartasReady() {
  game.socket.on(SOCKET, (p, id) => { if (mestre() && String(p?.tipo).startsWith("carta-")) executar(p, game.users.get(id)).catch(erro); });
  ligarTriplo();
  // os dedos do próprio PF2e (opção "botões de cartas") passam a tirar a nossa carta
  document.addEventListener("click", (e) => { const b = e.target.closest?.(".dmgBtn-container button"), i = b?.querySelector(".fa-thumbs-up, .fa-thumbs-down"), id = b?.closest("[data-message-id]")?.dataset.messageId; if (!i || !id) return; e.preventDefault(); e.stopImmediatePropagation(); enviar({ tipo: "carta-tirar", msg: id, lado: i.classList.contains("fa-thumbs-up") ? "H" : "F" }); }, true);
  return { tirar: (id, lado) => enviar({ tipo: "carta-tirar", msg: id, lado }) };
}
