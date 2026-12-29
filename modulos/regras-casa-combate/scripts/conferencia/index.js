// Conferência de fichas — nada trava: o que o jogador pega de raro, ou sem ter o pré-requisito, entra marcado.
// Ele recebe o aviso de falar com o Mestre; o Mestre vê a lista e responde "está bem" ou "não".
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { itemCabecalho } from "../../../rotr-sistemas-casa/scripts/cabecalho.js";
import { analisar, norma } from "./regras.js";
import { registrarNavegador } from "./navegador.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), CAMPO = "conferir", cfg = (k) => game.settings.get(MODULO, k);
const FICHA = ["feat", "ancestry", "heritage", "background", "class", "spell"], FISICO = ["weapon", "armor", "shield", "equipment", "consumable", "ammo", "treasure", "backpack", "book"], PACOTES = ["feats-srd", "classfeatures", "heritages", "ancestries", "backgrounds", "classes", "ancestryfeatures"];
const origem = (i) => i?._stats?.compendiumSource ?? i?._source?._stats?.compendiumSource ?? null, marca = (i) => i.flags?.[MODULO]?.[CAMPO] ?? null;

// ---- O personagem em números ---------------------------------------------------------------
let conhecidos = null;
export async function carregarNomes() { if (conhecidos) return conhecidos; const s = new Set(); for (const p of PACOTES) { const pk = game.packs.get(`pf2e.${p}`); if (pk) for (const e of await pk.getIndex()) s.add(norma(e.name)); } return (conhecidos = s); }
export function dadosDe(a) {
  const pericias = {}, tem = new Set(), classes = new Set(); for (const [k, s] of Object.entries(a.skills ?? {})) { pericias[norma(k)] = s.rank ?? 0; if (s.label) pericias[norma(s.label)] = s.rank ?? 0; }
  for (const i of a.items) if ([...FICHA, "deity", "action", "campaignFeature"].includes(i.type)) { tem.add(norma(i._source.name)); if (i.slug) tem.add(norma(i.slug)); if (i.type === "class" && i.slug) classes.add(i.slug); }
  const outros = { perception: a.perception?.rank ?? 0 }; for (const [k, s] of Object.entries(a.saves ?? {})) outros[k] = s.rank ?? 0;
  return { nome: game.modules.get(MODULO)?.api?.traducao?.nome ?? null, nivel: a.level, pericias, outros, atributos: Object.fromEntries(Object.entries(a.abilities ?? {}).map(([k, v]) => [k, v.mod])), tem, conhecidos, classes, ancestral: new Set(a.system.traits?.value ?? []), tracosAncestrais: new Set(Object.keys(CONFIG.PF2E.ancestryTraits ?? {})), conjura: a.itemTypes.spellcastingEntry.some(e => !e.isFocusPool), foco: (a.system.resources?.focus?.max ?? 0) > 0 };
}
/** O que as contas pedem de um item, na ficha ou no índice do compêndio. */
export function paraConta(i, uuid = origem(i)) {
  const s = i.system ?? {}, l = cfg("conferenciaLiberados"), foco = i.type === "spell" && (i.isFocusSpell || i.spellcasting?.isFocusPool || (s.traits?.value ?? []).some(t => ["focus", "composition", "hex"].includes(t))); // magia de foco é sempre "incomum" e vem da classe
  return { raridade: foco ? "common" : i._source?.system?.traits?.rarity ?? s.traits?.rarity ?? "common", livre: !!(uuid && l[uuid]), nivel: i.type === "feat" ? Number(s.level?.value ?? 0) : undefined, categoria: i.type === "feat" ? s.category : null, tracos: s.traits?.value ?? [], prereqs: (s.prerequisites?.value ?? []).map(p => p?.value).filter(Boolean) };
}
function interessa(i) {
  if (i.actor?.type !== "character" || i.flags?.pf2e?.grantedBy?.id) return false; if (i.type === "feat") return !["classfeature", "ancestryfeature"].includes(i._source.system.category);
  return FICHA.includes(i.type) || (FISICO.includes(i.type) && !!marca(i));
}
/** Como está um item: null (nada a conferir) ou { s: "ok" | "nao" | "pendente" | "novo", motivos, nota }. */
export function situacao(i, d = null) {
  if (!interessa(i)) return null; const m = marca(i); if (m?.s === "ok" || m?.s === "nao") return { s: m.s, motivos: m.m ?? [], nota: m.nota ?? "" };
  const { motivos } = analisar(paraConta(i), d ?? dadosDe(i.actor)); return motivos.length ? { s: m ? "pendente" : "novo", motivos, nota: "" } : null;
}
export function pendencias(a) { const d = dadosDe(a); return a.items.map(i => ({ i, c: situacao(i, d) })).filter(x => x.c); }
const abertas = (a) => pendencias(a).filter(x => ["pendente", "novo"].includes(x.c.s)), fichas = () => game.actors.filter(a => a.type === "character" && a.hasPlayerOwner);

// ---- O jogador pegou alguma coisa ----------------------------------------------------------
let lote = []; const fechar = foundry.utils.debounce(() => avisar().catch(e => console.error("rotr | conferência", e)), 700);
async function avisar() {
  const itens = lote.filter(i => i.actor?.items.has(i.id)); lote = []; if (!itens.length) return; await carregarNomes();
  for (const a of new Set(itens.map(i => i.actor))) {
    const d = dadosDe(a), l = itens.filter(i => i.actor === a).map(i => ({ i, c: situacao(i, d) })).filter(x => x.c?.s === "pendente"), sobra = itens.filter(i => i.actor === a && !l.some(x => x.i === i));
    if (sobra.length) await a.updateEmbeddedDocuments("Item", sobra.map(i => ({ _id: i.id, [`flags.${MODULO}.${CAMPO}`]: foundry.data.operators.ForcedDeletion.create() })), { render: false }); if (!l.length) continue;
    const mestres = game.users.filter(u => u.isGM).map(u => u.id); await ChatMessage.create({ whisper: mestres, speaker: ChatMessage.getSpeaker({ actor: a }), content: `<div class="rotr-conf-cartao"><b>${h(a.name)}</b> pegou algo que precisa do ok do Mestre.</div>`, flags: { [MODULO]: { conferencia: { ator: a.uuid, ids: l.map(x => x.i.id) } } } });
    if (!cfg("conferenciaAviso")) continue; const r = await DialogV2.wait({ window: { title: "Confirme com o Mestre", icon: "fa-solid fa-scale-balanced" }, classes: ["rotr-dlg", "rotr-conf-dlg"], rejectClose: false, content: `<p>${l.length > 1 ? "Estes entraram" : "Este entrou"} na ficha, mas só ${l.length > 1 ? "valem" : "vale"} com o ok do Mestre. Ele já recebeu o aviso.</p><ul>${l.map(x => `<li><b>${h(nomeT(x.i))}</b>: ${h(x.c.motivos.map(m => m.x).join("; "))}</li>`).join("")}</ul>`, buttons: [{ action: "ok", label: "Entendi", icon: "fa-solid fa-check", default: true }, { action: "tirar", label: "Tirar da ficha", icon: "fa-solid fa-rotate-left" }] });
    if (r === "tirar") await a.deleteEmbeddedDocuments("Item", l.map(x => x.i.id).filter(id => a.items.has(id)));
  }
}

// ---- O Mestre responde -----------------------------------------------------------------------
async function decidir(a, itens, s, nota = "") {
  if (!game.user.isGM || !itens.length) return; const d = dadosDe(a), nomes = itens.map(nomeT);
  await a.updateEmbeddedDocuments("Item", itens.map(i => ({ _id: i.id, [`flags.${MODULO}.${CAMPO}`]: { s, m: situacao(i, d)?.motivos ?? [], nota, por: game.user.id } })));
  const donos = game.users.filter(u => !u.isGM && a.testUserPermission(u, "OWNER")).map(u => u.id); if (donos.length) await ChatMessage.create({ whisper: donos, speaker: { alias: "Mestre" }, content: `<div class="rotr-conf-cartao">${s === "ok" ? "O Mestre aprovou" : "O Mestre <b>não</b> aprovou"}: <b>${h(nomes.join(", "))}</b>.${nota ? `<br>${h(nota)}` : ""}</div>` });
}
async function recusar(a, i) {
  const v = await DialogV2.wait({ window: { title: `Não aprovar: ${i.name}`, icon: "fa-solid fa-xmark" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Motivo (opcional)</label><input type="text" name="t" maxlength="200" placeholder="Ex.: não existe nesta região" autofocus></div><p class="hint">O item continua na ficha, marcado. Quem tira é o jogador, ou você.</p>`, buttons: [{ action: "ok", label: "Não aprovar", icon: "fa-solid fa-xmark", default: true, callback: (e, b) => ({ t: b.form.elements.t.value.trim() }) }, { action: "x", label: "Voltar", callback: () => null }] });
  if (v && typeof v === "object") await decidir(a, [i], "nao", v.t);
}
const liberar = async (i) => { const u = origem(i); if (!u) return ui.notifications.warn("Este item não veio de um compêndio: aprove só nesta ficha."); await game.settings.set(MODULO, "conferenciaLiberados", { ...cfg("conferenciaLiberados"), [u]: i._source.name }); await decidir(i.actor, [i], "ok"); };
const nomeT = (i) => game.modules.get(MODULO)?.api?.traducao?.nome?.(i.name) ?? i.name;
const linha = ({ i, c }, gm) => `<li class="cf-${c.s}" data-id="${i.id}"><img src="${h(i.img)}" alt=""><div><a data-cf="abrir" role="button" tabindex="0"><span>${h(nomeT(i))}</span></a> <small>${h(game.i18n.localize(`TYPES.Item.${i.type}`))}</small><p>${c.motivos.map(m => `<span class="cf-m cf-${m.t}">${h(m.x)}</span>`).join(" ")}${c.nota ? ` <em>${h(c.nota)}</em>` : ""}</p></div>${gm ? `<span class="cf-botoes">${c.s !== "ok" ? `<button type="button" data-cf="ok" data-tooltip="Está tudo bem ter isto" aria-label="Aprovar"><i class="fa-solid fa-check"></i></button>` : ""}${c.s !== "nao" ? `<button type="button" data-cf="nao" data-tooltip="Não aprovar" aria-label="Não aprovar"><i class="fa-solid fa-xmark"></i></button>` : ""}${c.motivos.some(m => m.t === "raro") && c.s !== "ok" ? `<button type="button" data-cf="todos" data-tooltip="Liberar para todos os personagens desta mesa" aria-label="Liberar para todos"><i class="fa-solid fa-users"></i></button>` : ""}</span>` : `<span class="cf-sit">${{ ok: "aprovado", nao: "não aprovado" }[c.s] ?? "aguardando"}</span>`}</li>`;
async function clique(ev, a) {
  const b = ev.target.closest("[data-cf]"), i = a?.items.get(ev.target.closest("[data-id]")?.dataset.id); if (!b || !i) return; ev.preventDefault(); ev.stopPropagation();
  try { if (b.dataset.cf === "abrir") i.sheet.render(true); else if (!game.user.isGM) return; else if (b.dataset.cf === "ok") await decidir(a, [i], "ok"); else if (b.dataset.cf === "nao") await recusar(a, i); else if (b.dataset.cf === "todos") await liberar(i); } catch (e) { console.error("rotr | conferência", e); ui.notifications.error("Não deu certo. O erro está no console (F12)."); }
}

class Conferencia extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-conferencia", classes: ["rotr-conferencia"], window: { title: "Conferência de fichas", icon: "fa-solid fa-scale-balanced", resizable: true }, position: { width: 620, height: 640 } };
  so = null; tudo = false;
  async _renderHTML() {
    await carregarNomes(); const l = fichas().filter(a => !this.so || a.id === this.so).map(a => ({ a, p: pendencias(a).filter(x => this.tudo || x.c.s !== "ok") })), lib = Object.entries(cfg("conferenciaLiberados"));
    return `<header><select name="so" aria-label="Personagem"><option value="">Todos os personagens</option>${fichas().map(a => `<option value="${a.id}" ${a.id === this.so ? "selected" : ""}>${h(a.name)}</option>`).join("")}</select><label><input type="checkbox" name="tudo" ${this.tudo ? "checked" : ""}> Mostrar os já aprovados</label></header>
      <div class="cf-corpo">${l.filter(x => x.p.length).map(({ a, p }) => { const n = p.filter(x => ["pendente", "novo"].includes(x.c.s)).length; return `<section data-ator="${a.id}"><h3><span>${h(a.name)}</span> <small>nível ${a.level} · ${n ? `${n} para conferir` : "tudo respondido"}</small>${n > 1 ? `<button type="button" data-cf-tudo><i class="fa-solid fa-check-double"></i> Aprovar todos</button>` : ""}</h3><ul>${p.map(x => linha(x, true)).join("")}</ul></section>`; }).join("") || `<p class="cf-vazio">Nada para conferir. Nenhum talento, magia ou origem incomum, nem pré-requisito faltando.</p>`}
      ${lib.length ? `<details><summary>Liberados para a mesa toda (${lib.length})</summary><ul class="cf-lib">${lib.map(([u, n]) => `<li><span>${h(n)}</span><button type="button" data-cf-prender="${h(u)}" aria-label="Tirar da lista" data-tooltip="Voltar a pedir o ok"><i class="fa-solid fa-xmark"></i></button></li>`).join("")}</ul></details>` : ""}</div>`;
  }
  _replaceHTML(r, c) { const y = c.querySelector(".cf-corpo")?.scrollTop ?? 0; c.innerHTML = r; c.querySelector(".cf-corpo").scrollTop = y; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); this.element.addEventListener("change", (e) => { if (e.target.name === "so") this.so = e.target.value || null; else if (e.target.name === "tudo") this.tudo = e.target.checked; else return; this.render(); });
    this.element.addEventListener("click", async (e) => {
      const a = game.actors.get(e.target.closest("[data-ator]")?.dataset.ator); if (e.target.closest("[data-cf-tudo]")) return decidir(a, abertas(a).map(x => x.i), "ok");
      const p = e.target.closest("[data-cf-prender]"); if (p) { const x = { ...cfg("conferenciaLiberados") }; delete x[p.dataset.cfPrender]; await game.settings.set(MODULO, "conferenciaLiberados", x); return; } clique(e, a);
    });
  }
}
let janela = null; export function abrirConferencia(a = null) { if (!game.user.isGM) return; janela ??= new Conferencia(); janela.so = a?.id ?? null; janela.render({ force: true }).then(() => janela.bringToFront()); return janela; }
const refaz = foundry.utils.debounce(() => { if (janela?.rendered) janela.render(); for (const el of document.querySelectorAll(".rotr-conf-lista")) { const m = game.messages.get(el.closest("[data-message-id]")?.dataset.messageId); if (m) encher(m, el); } }, 150);

function encher(m, el) {
  const f = m.flags[MODULO].conferencia, a = fromUuidSync(f.ator); if (!a?.items) { el.innerHTML = ""; return; } const d = dadosDe(a), l = f.ids.map(id => a.items.get(id)).filter(Boolean).map(i => ({ i, c: situacao(i, d) ?? { s: "ok", motivos: [], nota: "" } }));
  el.innerHTML = l.length ? `<ul>${l.map(x => linha(x, game.user.isGM)).join("")}</ul>` : `<p>Já saiu da ficha.</p>`;
}
function noChat(m, el) {
  const f = m.flags?.[MODULO]?.conferencia, c = f && el.querySelector(".rotr-conf-cartao"); if (!c || c.querySelector(".rotr-conf-lista")) return; const d = document.createElement("div"); d.className = "rotr-conf-lista"; c.append(d); encher(m, d); d.addEventListener("click", (e) => clique(e, fromUuidSync(f.ator)));
}
function naFicha(app, el) {
  const a = app.actor; if (a?.type !== "character" || !el) return; for (const i of a.items) {
    const m = marca(i); if (!m || m.s === "ok") continue; const c = situacao(i); if (!c) continue; for (const li of el.querySelectorAll(`[data-item-id="${i.id}"]`)) {
      const n = li.querySelector("h4, .name, .item-name"); if (!n || li.querySelector(".rotr-conf-selo")) continue; const s = document.createElement("i"), nao = c.s === "nao"; s.className = `rotr-conf-selo fa-solid ${nao ? "fa-circle-xmark nao" : "fa-hourglass-half"}`; s.dataset.tooltip = h(nao ? `O Mestre não aprovou.${c.nota ? ` ${c.nota}` : ""}` : `Aguardando o ok do Mestre: ${c.motivos.map(x => x.x).join("; ")}`); n.append(s);
    }
  }
}

export function registrarConferenciaInit() {
  const R = (k, o) => game.settings.register(MODULO, k, o); R("conferenciaLiberados", { scope: "world", config: false, type: Object, default: {}, onChange: refaz });
  R("conferenciaAviso", { name: "Conferência: avisar o jogador", hint: "Quando ele pega algo incomum, raro ou sem o pré-requisito, abre um aviso para confirmar com o Mestre. O Mestre é avisado de qualquer jeito.", scope: "world", config: true, type: Boolean, default: true });
  R("conferenciaItens", { name: "Conferência: incluir equipamento", hint: "Vale para itens incomuns ou mais raros que o próprio jogador põe na ficha. O que vem do Mestre, das lojas e do saque não entra.", scope: "world", config: true, type: Boolean, default: true });
  Hooks.on("preCreateItem", (i, dados, op, uid) => {
    if (uid !== game.user.id || i.actor?.type !== "character" || i.flags?.pf2e?.grantedBy?.id || dados.flags?.pf2e?.grantedBy?.id) return; const fis = FISICO.includes(i.type); if (!fis && !FICHA.includes(i.type)) return;
    if (marca(i)) i.updateSource({ [`flags.${MODULO}.${CAMPO}`]: foundry.data.operators.ForcedDeletion.create() }); if (game.user.isGM) { if (!fis) i.updateSource({ [`flags.${MODULO}.${CAMPO}`]: { s: "ok", por: uid } }); return; }
    if (fis && (!cfg("conferenciaItens") || !["uncommon", "rare", "unique"].includes(i._source.system.traits?.rarity))) return; i.updateSource({ [`flags.${MODULO}.${CAMPO}`]: { s: "pendente", por: uid } });
  });
  Hooks.on("createItem", (i, op, uid) => { if (uid === game.user.id && !game.user.isGM && marca(i)?.s === "pendente") { lote.push(i); fechar(); } });
  for (const n of ["createItem", "updateItem", "deleteItem"]) Hooks.on(n, (i) => { if (i.actor?.type === "character") refaz(); }); Hooks.on("updateActor", (a) => { if (a.type === "character") refaz(); });
  Hooks.on("renderChatMessageHTML", noChat); Hooks.on("renderCharacterSheetPF2e", (app, html) => { try { naFicha(app, html instanceof HTMLElement ? html : html?.[0]); } catch (e) { console.warn("rotr | conferência na ficha", e); } });
  itemCabecalho({ label: "Conferir ficha", icon: "fa-solid fa-scale-balanced", pode: (a) => a.type === "character", acao: (s) => abrirConferencia(s.actor) }); registrarNavegador();
}
export function registrarConferenciaReady() { carregarNomes().catch(e => console.warn("rotr | nomes dos talentos", e)); }
