// =============================================================================
// Registro de mudanças (parte "registro") — no lugar do Nik's Tiny Change Logs.
// - Quem faz a mudança manda junto o valor de antes (nas opções da gravação);
//   o Mestre ativo junta o que aconteceu ao mesmo tempo e guarda numa linha.
// - NÃO cria mensagens de chat: as linhas ficam num diário escondido (uma página
//   por dia) e são desenhadas entre as mensagens, na hora certa.
// - Botão no chat mostra/esconde; botão direito nele escolhe o que aparece.
// =============================================================================

import { MODULO } from "../essencia/config.js";
import { TIPOS, juntar, enxugar, descrever, partesVisiveis, diasVelhos } from "./regras.js";

const CH = "rotrReg";
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const tem = foundry.utils.hasProperty, ler = foundry.utils.getProperty;
const souAtivo = () => !!game.users.activeGM?.isSelf;
const cfg = (k) => game.settings.get(MODULO, k);
const POR_PAGINA = 300, NO_CHAT = 300;

// ---- 1. Antes da mudança (na máquina de quem muda) -----------------------------
const NIVEL = "system.details.level.value";
const PV = "system.attributes.hp.value", TEMP = "system.attributes.hp.temp";
const usosDe = (i) => Number(i.system?.uses?.value ?? NaN);
const valorEf = (i) => Number(i.type === "condition" ? i.system?.value?.value : i.system?.badge?.value) || 0;
const ehEfeito = (i) => ["effect", "condition", "affliction"].includes(i.type);
const ehFisico = (i) => !!i.isOfType?.("physical");
const pular = (i) => !!(i.flags?.pf2e?.aura || i.getFlag?.(MODULO, "pesoDe") || (ehEfeito(i) && i.flags?.pf2e?.grantedBy?.id));

function antesDoAtor(a, mud, op) {
  const v = {};
  if (tem(mud, PV)) v.pv = Number(ler(a, PV)) || 0;
  if (tem(mud, TEMP)) v.temp = Number(ler(a, TEMP)) || 0;
  if (a.type === "character" && tem(mud, NIVEL)) v.nivel = Number(ler(a, NIVEL)) || 0;
  if (Object.keys(v).length) (op[CH] ??= {})[a.id] = v;
}
function antesDoItem(i, mud, op) {
  if (!(i.parent instanceof Actor) || pular(i)) return;
  const v = {};
  if (ehFisico(i)) {
    if (tem(mud, "system.quantity")) v.q = Number(i.quantity ?? i.system.quantity) || 0;
    if (tem(mud, "system.uses.value")) v.usos = usosDe(i);
  } else if (ehEfeito(i) && (tem(mud, "system.value.value") || tem(mud, "system.badge.value"))) v.ef = valorEf(i);
  if (Object.keys(v).length) (op[CH] ??= {})[i.id] = v;
}

// ---- 2. Depois da mudança (Mestre ativo) ------------------------------------------
const pendentes = new Map();
let relogio = null, primeiro = 0;

function anotar(ator, uid, parte) {
  if (!ator || !parte) return;
  const pessoal = ["character", "party", "familiar"].includes(ator.type);
  if (!pessoal) {
    const n = cfg("registroNpcs");
    if (n === "nada" || (n === "pv" && !["pv", "temp", "ef"].includes(parte.k))) return;
  }
  por(`${ator.uuid}|${uid}`, { a: ator.uuid, n: ator.token?.name ?? ator.name, tp: ator.type, u: uid }, parte);
}
function por(chave, base, parte) {
  let l = pendentes.get(chave);
  if (!l) pendentes.set(chave, l = { t: Date.now(), ...base, p: [] });
  juntar(l.p, parte);
  primeiro ||= Date.now();
  clearTimeout(relogio);
  relogio = setTimeout(descarregar, Date.now() - primeiro > 3000 ? 0 : 900);
}

function depoisDoAtor(a, _m, op, uid) {
  const v = op?.[CH]?.[a.id];
  if (!v || !souAtivo()) return;
  for (const [k, cam] of [["pv", PV], ["temp", TEMP], ["nivel", NIVEL]]) {
    if (!(k in v)) continue;
    const para = Number(ler(a, cam)) || 0;
    if (para !== v[k]) anotar(a, uid, { k, de: v[k], para });
  }
}
const moedas = (i, q) => {
  const d = {};
  for (const m of ["pp", "gp", "sp", "cp"]) { const v = Number(i.system?.price?.value?.[m]) || 0; if (v && q) d[m] = v * q; }
  return Object.keys(d).length ? { k: "moeda", d } : null;
};
const parteItem = (i, q) => (!q ? null : i.isCoinage ? moedas(i, q) : { k: "item", n: i.name, q });
// O que entra na ficha do personagem (o que veio de carona de outro talento não repete)
const DE_FICHA = { ancestry: "ancestralidade", heritage: "herança", background: "antecedente", class: "classe", deity: "divindade", lore: "saber", action: "ação" };
const DE_TALENTO = { ancestry: "talento de ancestralidade", class: "talento de classe", skill: "talento de perícia", general: "talento geral", bonus: "talento bônus",
  classfeature: "característica de classe", ancestryfeature: "característica de ancestralidade", calling: "chamado mítico", deityboon: "dádiva", curse: "maldição", pfsboon: "dádiva" };
function parteFicha(i, q) {
  if (i.parent.type !== "character" || i.flags?.pf2e?.grantedBy?.id) return null;
  if (i.type !== "feat") return DE_FICHA[i.type] ? { k: "fic", n: i.name, q, c: DE_FICHA[i.type] } : null;
  const nivel = Number(i.system.level?.taken) || 0;
  return { k: "fic", n: i.name, q, c: `${DE_TALENTO[i.system.category] ?? "talento"}${nivel ? `, nível ${nivel}` : ""}` };
}
const nomeEf = (i) => String(i.type === "condition" ? i.name.replace(/\s+\d+$/, "") : i.name);

function depoisDoItem(i, _m, op, uid) {
  const v = op?.[CH]?.[i.id];
  if (!v || !souAtivo() || !(i.parent instanceof Actor)) return;
  if ("q" in v) anotar(i.parent, uid, parteItem(i, (Number(i.quantity ?? i.system.quantity) || 0) - v.q));
  if ("usos" in v && Number.isFinite(v.usos) && usosDe(i) !== v.usos) anotar(i.parent, uid, { k: "usos", id: i.id, n: i.name, de: v.usos, para: usosDe(i), max: Number(i.system.uses?.max) || 0 });
  if ("ef" in v && valorEf(i) !== v.ef) anotar(i.parent, uid, { k: "ef", n: nomeEf(i), s: "~", de: v.ef, para: valorEf(i), ...(i.system.unidentified ? { oc: 1 } : {}) });
}
function itemNovoOuFora(i, uid, s) {
  if (!souAtivo() || !(i.parent instanceof Actor) || pular(i)) return;
  if (ehFisico(i)) return anotar(i.parent, uid, parteItem(i, s * (Number(i.quantity ?? i.system.quantity) || 0)));
  if (!ehEfeito(i)) return anotar(i.parent, uid, parteFicha(i, s));
  const v = valorEf(i);
  anotar(i.parent, uid, { k: "ef", n: nomeEf(i), s: s > 0 ? "+" : "-", ...(s > 0 ? { para: v } : { de: v }), ...(i.system.unidentified ? { oc: 1 } : {}) });
}

// Mensagens apagadas: poucas guardam o texto; muitas de uma vez viram uma linha só
let apagadas = [], relogioMsg = null;
/** O chat foi limpo: as linhas do registro vão junto. */
async function limparRegistro() {
  clearTimeout(relogio); primeiro = 0; pendentes.clear();
  await (fila = fila.catch(() => {}).then(async () => { const ids = paginas().map(p => p.id); if (ids.length) await diario().deleteEmbeddedDocuments("JournalEntryPage", ids); }).catch(e => console.error(`${MODULO} | registro`, e)));
}
/** Apaga só algumas linhas (escolhidas no chat pelo Mestre). */
async function apagarLinhas(ids) {
  const quais = new Set(ids);
  await (fila = fila.catch(() => {}).then(async () => {
    const ups = paginas().map(p => [p.id, Object.keys(linhasDa(p)).filter(id => quais.has(id))]).filter(([, l]) => l.length)
      .map(([_id, l]) => ({ _id, ...Object.fromEntries(l.map(id => [`flags.${MODULO}.reg.${id}`, new foundry.data.operators.ForcedDeletion()])) }));
    if (ups.length) await diario().updateEmbeddedDocuments("JournalEntryPage", ups, { render: false, rotrLinhas: true });
  }).catch(e => console.error(`${MODULO} | registro`, e)));
}
function mensagemApagada(m, op, uid) {
  if (!souAtivo() || (op?.rotrEscolhidas && game.messages.size) || m.flags?.["niks-tiny-changelogs"]) return;
  apagadas.push({ m, uid });
  clearTimeout(relogioMsg);
  relogioMsg = setTimeout(() => {
    const l = apagadas; apagadas = [];
    if (l.length > 1 && !game.messages.size) return limparRegistro();
    for (const uid of new Set(l.map(x => x.uid))) {
      const meus = l.filter(x => x.uid === uid), base = { a: null, n: game.users.get(uid)?.name ?? "?", tp: "usuario", u: uid };
      if (meus.length > 5) { por(`msgs|${uid}`, base, { k: "msgs", q: meus.length, ...(game.messages.size ? {} : { z: 1 }) }); continue; }
      for (const { m } of meus) {
        const rol = (m.rolls ?? []).map(r => `${r.formula} = ${r.total}`).join("; ");
        const html = `${m.flavor ?? ""}${rol ? `<p><b>${esc(rol)}</b></p>` : ""}${rol && /^\s*[\d.]+\s*$/.test(m.content) ? "" : m.content ?? ""}`;
        por(`msg|${m.id}`, { ...base, t: Date.now() }, { k: "msg", autor: m.speaker?.alias || m.author?.name || "?", quando: m.timestamp, html: html.length > 4000 ? `${esc(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 2000))}…` : html });
      }
    }
  }, 700);
}

// ---- 3. Guardar (diário escondido, uma página por dia) -------------------------------
const diario = () => game.journal?.find(j => j.getFlag(MODULO, "registro")) ?? null;
const paginas = () => [...(diario()?.pages ?? [])].filter(p => p.getFlag(MODULO, "dia"));
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const linhasDa = (p) => p.flags?.[MODULO]?.reg ?? {};

let fila = Promise.resolve();
function descarregar() {
  clearTimeout(relogio); primeiro = 0;
  const novas = [...pendentes.values()].map(l => ({ ...l, p: enxugar(l.p) })).filter(l => l.p.length);
  pendentes.clear();
  if (novas.length) fila = fila.then(() => gravar(novas)).catch(e => console.error(`${MODULO} | registro`, e));
  return fila;
}
async function gravar(novas) {
  let j = diario();
  j ??= await JournalEntry.create({
    name: "Registro de mudanças (Mestre)", ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: { [MODULO]: { registro: true } }
  }, { renderSheet: false });
  const dia = hoje();
  let p = paginas().filter(x => x.getFlag(MODULO, "dia") === dia).sort((a, b) => a.sort - b.sort).at(-1);
  if (!p || Object.keys(linhasDa(p)).length >= POR_PAGINA) {
    const n = paginas().filter(x => x.getFlag(MODULO, "dia") === dia).length;
    const [a, m, d] = dia.split("-");
    [p] = await j.createEmbeddedDocuments("JournalEntryPage", [{
      name: `${d}/${m}/${a}${n ? ` (${n + 1})` : ""}`, type: "text", sort: Date.now(),
      text: { content: "<p>O registro deste dia aparece no chat, entre as mensagens. Não apague este diário.</p>" }, flags: { [MODULO]: { dia, reg: {} } }
    }], { renderSheet: false });
    const velhas = diasVelhos(paginas().map(x => ({ id: x.id, dia: x.getFlag(MODULO, "dia") })), cfg("registroDias"));
    if (velhas.length) await j.deleteEmbeddedDocuments("JournalEntryPage", velhas);
  }
  const mud = {};
  for (const l of novas) mud[foundry.utils.randomID(10)] = l;
  await p.update({ [`flags.${MODULO}.reg`]: mud }, { render: false });
}

// ---- 4. Desenhar entre as mensagens -----------------------------------------------------
const podeVer = () => game.user.isGM || cfg("registroJogadores") === "proprios";
const grupos = () => cfg("registroTipos") ?? {};
let cache = null;
function todas() {
  cache ??= paginas().flatMap(p => Object.entries(linhasDa(p)).map(([id, l]) => ({ id, ...l }))).sort((a, b) => a.t - b.t);
  return cache;
}
/** Limpar o chat também tira da tela as linhas de antes (continuam guardadas no diário). */
function desdeALimpeza() {
  const l = todas(), i = l.findLastIndex(x => x.p?.some(p => p.k === "msgs" && p.z));
  return i < 0 ? l : l.slice(i);
}
function ehDono(l) {
  if (!l.a) return false;
  if (l.tp === "party") return true;
  try { return !!fromUuidSync(l.a)?.testUserPermission?.(game.user, "OWNER"); } catch { return false; }
}

function criarLinha(l) {
  const vis = partesVisiveis(l, { gm: game.user.isGM, dono: game.user.isGM || ehDono(l), grupos: grupos() });
  if (!vis.length) return null;
  const li = document.createElement("li");
  li.className = "rotr-reg"; li.dataset.reg = l.id; li.dataset.t = l.t;
  const quando = new Date(l.t), hora = quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  li.innerHTML = `<time>${hora}</time><span class="rr-corpo">${l.a ? `<a class="rr-ator">${esc(l.n)}</a>` : `<b class="rr-ator">${esc(l.n)}</b>`} ${vis.map((p, i) => {
    const d = descrever(p);
    return `<span class="rr-p rr-${d.tom}${p.k === "msg" ? " rr-abre" : ""}" data-i="${i}">${d.icone ? `<i class="fa-solid ${d.icone}"></i> ` : ""}${esc(d.txt)}${d.det ? ` <small>${esc(d.det)}</small>` : ""}</span>`;
  }).join(`<span class="rr-sep">·</span>`)}</span>`;
  li.dataset.tooltip = esc(`${quando.toLocaleDateString("pt-BR")} ${hora}${l.a ? ` — por ${game.users.get(l.u)?.name ?? "?"}` : ""}`);
  li.dataset.tooltipDirection = "LEFT";
  li.querySelector("a.rr-ator")?.addEventListener("click", async () => {
    const a = await fromUuid(l.a).catch(() => null);
    a ? a.sheet?.render(true) : ui.notifications.info(`${l.n} não existe mais.`);
  });
  li.querySelectorAll(".rr-abre").forEach(e => e.addEventListener("click", () => verMensagem(vis[Number(e.dataset.i)], l)));
  return li;
}

function verMensagem(p, l) {
  const limpo = foundry.utils.cleanHTML?.(p.html) ?? esc(p.html.replace(/<[^>]+>/g, " "));
  foundry.applications.api.DialogV2.prompt({
    window: { title: "Mensagem apagada", icon: "fa-solid fa-trash" }, position: { width: 420 }, rejectClose: false,
    content: `<p class="rr-meta"><b>${esc(p.autor)}</b>, ${new Date(p.quando).toLocaleString("pt-BR")}<br>apagada por ${esc(l.n)} às ${new Date(l.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p><div class="rotr-reg-msg">${limpo}</div>`,
    ok: { label: "Fechar" }
  });
}

const observados = new WeakMap();
const listas = () => [...document.querySelectorAll(".chat-scroll > ol.chat-log")];
const tempoDa = (li) => Number(li.dataset.t ?? game.messages.get(li.dataset.messageId)?.timestamp ?? NaN);

function completar(ol) {
  const obs = observados.get(ol);
  const rolo = ol.closest(".chat-scroll");
  const noFim = rolo ? rolo.scrollHeight - rolo.scrollTop - rolo.clientHeight < 60 : false;
  const msgs = [...ol.querySelectorAll(":scope > [data-message-id]")].filter(e => game.messages.has(e.dataset.messageId));   // as apagadas ainda somem da tela aos poucos
  const t0 = msgs.length ? tempoDa(msgs[0]) : NaN;
  const visiveis = game.messages.contents.find(m => m.visible);
  const inteiro = !msgs.length || msgs[0].dataset.messageId === visiveis?.id;
  const quero = (inteiro ? desdeALimpeza() : desdeALimpeza().filter(l => l.t >= t0)).slice(inteiro && !msgs.length ? -50 : -NO_CHAT);
  const ja = new Set([...ol.querySelectorAll(":scope > .rotr-reg")].map(e => e.dataset.reg));
  const novas = quero.filter(l => !ja.has(l.id));
  if (!novas.length) return;
  obs?.disconnect();
  const filhos = [...ol.children].map(e => ({ e, t: tempoDa(e) })).filter(x => Number.isFinite(x.t));
  let i = filhos.length - 1;
  for (const l of novas.reverse()) {
    const li = criarLinha(l);
    if (!li) continue;
    while (i >= 0 && filhos[i].t > l.t) i--;
    // depois do último filho mais antigo; as novas vêm da mais nova para a mais velha
    if (i >= 0) filhos[i].e.after(li); else ol.prepend(li);
  }
  if (noFim && rolo) rolo.scrollTop = rolo.scrollHeight;
  obs?.observe(ol, { childList: true });
}
function vigiar() {
  if (!podeVer()) return;
  for (const ol of listas()) {
    if (!observados.has(ol)) {
      let r = null;
      const obs = new MutationObserver((ms) => {
        if (ms.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.classList?.contains("rotr-reg")))) return;
        clearTimeout(r); r = setTimeout(() => completar(ol), 60);
      });
      observados.set(ol, obs);
      obs.observe(ol, { childList: true });
    }
    completar(ol);
  }
}
function redesenhar() {
  cache = null;
  document.querySelectorAll("li.rotr-reg").forEach(e => e.remove());
  if (podeVer()) vigiar();
  garantirBotao();
}

// ---- 5. Botão no chat ----------------------------------------------------------------------
function garantirBotao() {
  const on = podeVer() && cfg("registroMostrar");
  document.body.classList.toggle("rotr-reg-oculto", !on);
  for (const grupo of document.querySelectorAll("#chat-controls .control-buttons, .chat-controls .control-buttons")) {
    let b = grupo.querySelector("[data-rotr-reg]");
    if (!podeVer()) { b?.remove(); continue; }
    if (!b) {
      b = document.createElement("button");
      b.type = "button"; b.dataset.rotrReg = ""; b.className = "ui-control icon fa-solid fa-clock-rotate-left";
      b.setAttribute("aria-label", "Registro de mudanças"); 
      b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); game.settings.set(MODULO, "registroMostrar", !cfg("registroMostrar")); });
      b.addEventListener("contextmenu", (ev) => { ev.preventDefault(); ev.stopPropagation(); escolherTipos(); });
      grupo.prepend(b);
    }
    b.setAttribute("aria-pressed", String(on));
    b.dataset.tooltip = `Registro de mudanças: ${on ? "aparecendo (clique para esconder)" : "escondido (clique para mostrar)"}<br>Botão direito: escolher o que aparece`;
  }
}
async function escolherTipos() {
  const g = grupos();
  const lista = Object.entries(TIPOS).filter(([k]) => game.user.isGM || k !== "mensagens");
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: "O que aparece no registro", icon: "fa-solid fa-clock-rotate-left" }, rejectClose: false,
    content: `<div class="rotr-reg-tipos">${lista.map(([k, [nome]]) => `<label><input type="checkbox" name="${k}" ${g[k] === false ? "" : "checked"}> ${nome}</label>`).join("")}</div><p class="hint">Vale só para a sua tela. Tudo continua sendo guardado.</p>`,
    buttons: [{ action: "ok", label: "Salvar", icon: "fa-solid fa-check", default: true, callback: (ev, b) => Object.fromEntries(lista.map(([k]) => [k, b.form.elements[k].checked])) }, { action: "x", label: "Cancelar" }]
  });
  if (r && typeof r === "object") await game.settings.set(MODULO, "registroTipos", r);
}

// ---- 6. Registro ------------------------------------------------------------------------------
export function registrarRegistroInit() {
  const mudou = () => { if (game.ready) redesenhar(); };
  game.settings.register(MODULO, "registroMostrar", { name: "Registro de mudanças: mostrar no chat", hint: "O mesmo que o botão do relógio no chat.", scope: "client", config: true, type: Boolean, default: true, onChange: () => { if (game.ready) garantirBotao(); } });
  game.settings.register(MODULO, "registroTipos", { scope: "client", config: false, type: Object, default: {}, onChange: mudou });
  game.settings.register(MODULO, "registroJogadores", {
    name: "Registro de mudanças: quem vê", scope: "world", config: true, type: String, default: "mestre", onChange: mudou,
    choices: { mestre: "Só o Mestre", proprios: "Mestre, e cada jogador vê o dos personagens dele e o do estoque do grupo" }
  });
  game.settings.register(MODULO, "registroNpcs", {
    name: "Registro de mudanças: monstros e NPCs", hint: "Só o Mestre vê essas linhas.", scope: "world", config: true, type: String, default: "pv",
    choices: { pv: "PV, condições e efeitos", tudo: "Tudo, com itens e moedas", nada: "Nada" }
  });
  game.settings.register(MODULO, "registroDias", { name: "Registro de mudanças: quantos dias guardar", hint: "Conta só dias em que houve jogo. Os mais velhos são apagados sozinhos.", scope: "world", config: true, type: Number, default: 15, range: { min: 1, max: 60, step: 1 } });

  Hooks.on("preUpdateActor", antesDoAtor);
  Hooks.on("preUpdateItem", antesDoItem);
  Hooks.on("updateActor", depoisDoAtor);
  Hooks.on("updateItem", depoisDoItem);
  Hooks.on("createItem", (i, _o, uid) => itemNovoOuFora(i, uid, 1));
  Hooks.on("deleteItem", (i, _o, uid) => itemNovoOuFora(i, uid, -1));
  Hooks.on("deleteChatMessage", mensagemApagada);
  Hooks.on("updateJournalEntryPage", (p, mud, op) => { if (op?.rotrLinhas && p.getFlag(MODULO, "dia")) { cache = null; const ha = new Set(todas().map(l => l.id)); document.querySelectorAll("li.rotr-reg").forEach(li => { if (!ha.has(li.dataset.reg)) li.remove(); }); return; } if (tem(mud, `flags.${MODULO}.reg`)) { cache = null; JSON.stringify(mud).includes('"z":1') ? redesenhar() : vigiar(); } });
  Hooks.on("deleteJournalEntryPage", (p) => { if (p.getFlag(MODULO, "dia")) redesenhar(); });
  Hooks.on("deleteJournalEntry", (j) => { if (j.getFlag(MODULO, "registro")) redesenhar(); });
  for (const h of ["renderChatLog", "renderChatInput", "collapseSidebar", "changeSidebarTab"]) Hooks.on(h, () => { if (game.ready) setTimeout(() => { vigiar(); garantirBotao(); }, 50); });
}

export function registrarRegistroReady() {
  if (game.modules.get("niks-tiny-changelogs")?.active && souAtivo()) ui.notifications.info("O Registro de mudanças das Regras da Casa está ligado junto com o Nik's Tiny Change Logs: as mudanças aparecem duas vezes. Dá para desligar o Nik's.");
  setTimeout(redesenhar, 300);
  return { redesenhar, escolherTipos, linhas: todas, linhasNaTela: desdeALimpeza, apagarLinhas };
}
