// =============================================================================
// Chamar com @ (parte "chamar"): "@Nome" no chat chama a atenção do jogador com um aviso
// grande, a borda da tela piscando e um som. O mesmo aviso, menor, sai quando o personagem
// dele é atacado, leva dano ou ganha uma condição ou efeito de outra pessoa.
//  mensagem.flags["rotr-sistemas-casa"].chamar = { para: [ids de usuário] } ou { alvos: [uuids de ficha] }
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { alvos, sugerir, digitando, achar, chamados, ehMinha, mudouVida, frase } from "./regras.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? "")), ler = (k) => game.settings.get(MODULO, k), semHTML = (s) => { const d = new DOMParser().parseFromString(String(s ?? "").replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, " $&"), "text/html"); return d.body.textContent.replace(/\s+/g, " ").trim(); };
export function registrarChamarInit() {
  game.settings.register(MODULO, "chamarSom", { name: "Chamar com @: volume do som", hint: "Som de quando alguém chama você, e mais baixo quando seu personagem é atacado ou afetado. Zero desliga.", scope: "client", config: true, type: Number, range: { min: 0, max: 100, step: 5 }, default: 60 });
  game.settings.register(MODULO, "chamarCombate", { name: "Chamar com @: seu personagem foi atacado ou afetado", hint: "Aviso na sua tela quando seu personagem é atacado, leva dano ou ganha uma condição ou efeito de outra pessoa.", scope: "client", config: true, type: String, default: "completo", choices: { completo: "Aviso, borda da tela e som", borda: "Só a borda da tela", nada: "Não avisar" } });
}
const semImagem = (el) => el.querySelectorAll("img").forEach(i => i.addEventListener("error", () => { if (!i.src.endsWith("mystery-man.svg")) i.src = "icons/svg/mystery-man.svg"; })), traduzir = (n) => game.modules.get(MODULO).api?.traducao?.nome?.(n) ?? n;
const usuarios = () => game.users.map(u => ({ id: u.id, nome: u.name, mestre: u.isGM, ativo: u.active, personagem: u.character?.name ?? null, img: (u.isGM ? null : u.character?.img) ?? u.avatar }));
const lista = (eu = null) => alvos(usuarios(), eu);

// ---- lista que abre ao digitar @ -------------------------------------------------------------------
let caixa = null, itens = [], foco = 0, onde = null;
const editor = () => document.getElementById("chat-message");
/** O texto antes do cursor, no editor do Foundry 14 ou numa caixa de texto simples. */
function antesDoCursor() {
  const c = editor(), a = document.activeElement; if (!c) return null;
  if (a?.tagName === "TEXTAREA" && (a === c || c.contains(a))) return a.selectionStart === a.selectionEnd ? { texto: a.value.slice(0, a.selectionStart), area: a } : null;
  const s = document.getSelection(); if (!s?.isCollapsed || !s.anchorNode || !c.contains(s.anchorNode) || s.anchorNode.nodeType !== 3) return null; return { texto: s.anchorNode.data.slice(0, s.anchorOffset), no: s.anchorNode, fim: s.anchorOffset };
}
function fechar() { caixa?.remove(); caixa = null; itens = []; onde = null; }
function olhar() {
  const p = antesDoCursor(), b = p ? digitando(p.texto) : null; if (b === null) return fechar(); const l = sugerir(lista(game.user.id), b); if (!l.length) return fechar(); // depois do nome escrito, segue a frase
  if (l.some(a => a.nomes.some(n => b.toLowerCase().startsWith(`${n.toLowerCase()} `)))) return fechar();
  onde = { ...p, tam: b.length + 1 }; itens = l; foco = Math.min(foco, l.length - 1); if (!caixa) { foco = 0; caixa = Object.assign(document.createElement("div"), { className: "rotr-chamar-lista" }); caixa.setAttribute("role", "listbox"); caixa.addEventListener("mousedown", (ev) => { ev.preventDefault(); const i = ev.target.closest("[data-i]")?.dataset.i; if (i !== undefined) por(itens[i]); }); document.body.append(caixa); }
  caixa.innerHTML = `<small>Chamar a atenção de…</small>${l.map((a, i) => `<div role="option" data-i="${i}" class="${i === foco ? "on" : ""}${a.ativo ? "" : " fora"}" aria-selected="${i === foco}">${a.geral ? `<i class="fa-solid ${a.geral}"></i>` : `<img src="${esc(a.img || "icons/svg/mystery-man.svg")}" alt="">`}<b>${esc(a.nome)}</b><span>${esc([a.sub, a.ativo ? "" : "fora da mesa"].filter(Boolean).join(" · "))}</span></div>`).join("")}`;
  const r = editor().getBoundingClientRect(), larg = Math.max(220, Math.min(r.width, 340)); Object.assign(caixa.style, { width: `${larg}px`, left: `${Math.max(4, Math.min(r.left, innerWidth - larg - 4))}px`, bottom: `${innerHeight - r.top + 4}px`, maxHeight: `${Math.max(120, r.top - 12)}px` });
}
function por(a) {
  const o = onde; fechar(); if (!a || !o) return; const t = `@${a.nome} `;
  if (o.area) { o.area.setRangeText(t, o.area.selectionStart - o.tam, o.area.selectionStart, "end"); o.area.dispatchEvent(new Event("input", { bubbles: true })); return; }
  const s = document.getSelection(), r = document.createRange(); r.setStart(o.no, o.fim - o.tam); r.setEnd(o.no, o.fim); s.removeAllRanges(); s.addRange(r); document.execCommand("insertText", false, t);
}
function teclas(ev) {
  if (!caixa || !editor()?.contains(ev.target)) return; const n = itens.length, k = ev.key;
  if (k === "ArrowDown") foco = (foco + 1) % n; else if (k === "ArrowUp") foco = (foco + n - 1) % n; else if (k !== "Enter" && k !== "Tab" && k !== "Escape") return;
  ev.preventDefault(); ev.stopImmediatePropagation(); if (k === "Escape") return fechar(); if (k === "Enter" || k === "Tab") return por(itens[foco]);
  caixa.querySelectorAll("[data-i]").forEach((e, i) => { e.classList.toggle("on", i === foco); e.setAttribute("aria-selected", i === foco); }); caixa.querySelector(".on")?.scrollIntoView({ block: "nearest" });
}

// ---- som, borda e título da aba ----------------------------------------------------------------------
/** Dois toques de sino, feitos na hora: nenhum arquivo de som. */
function tocar(notas, forca) {
  const v = Number(ler("chamarSom")) / 100 * forca, ac = game.audio?.interface; if (!v || !ac?.createOscillator || ac.state !== "running") return; const geral = Number(game.settings.get("core", "globalInterfaceVolume") ?? 0.5), t0 = ac.currentTime + 0.02;
  for (const [i, f] of notas.entries()) for (const [mult, peso] of [[1, 1], [2.76, 0.25]]) {
    const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.17; o.frequency.value = f * mult; o.type = "sine"; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * peso * Math.min(1, geral * 1.4) * 0.5), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 / mult ** 0.5); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1);
  }
}
let borda = null, tBorda = 0;
function piscar(tipo) { clearTimeout(tBorda); borda?.remove(); borda = Object.assign(document.createElement("div"), { className: `rotr-chamar-borda ${tipo}` }); document.body.append(borda); tBorda = setTimeout(() => { borda?.remove(); borda = null; }, tipo === "chamado" ? 4200 : 1500); }
let titulo = null, tTitulo = 0;
function noTitulo(quem) {
  if (document.hasFocus()) return; titulo ??= document.title; clearInterval(tTitulo); let v = false; tTitulo = setInterval(() => { document.title = (v = !v) ? `● ${quem} chamou você` : titulo; }, 900);
  window.addEventListener("focus", tituloVolta, { once: true });
}
function tituloVolta() { clearInterval(tTitulo); if (titulo !== null) document.title = titulo; titulo = null; }

// ---- os avisos ----------------------------------------------------------------------------------------
let area = null; const naArea = () => { if (!area?.isConnected) { area = Object.assign(document.createElement("div"), { className: "rotr-chamar-area" }); area.setAttribute("aria-live", "assertive"); document.body.append(area); } return area; };
function verNoChat(id) {
  ui.sidebar?.expand?.(); ui.sidebar?.changeTab?.("chat", "primary"); setTimeout(() => { const li = document.querySelector(`#chat [data-message-id="${id}"], .chat-log [data-message-id="${id}"]`); li?.scrollIntoView({ block: "center", behavior: "smooth" }); li?.classList.add("rotr-chamou-aqui"); setTimeout(() => li?.classList.remove("rotr-chamou-aqui"), 2600); }, 250);
}
function responder(nome) {
  ui.sidebar?.expand?.(); ui.sidebar?.changeTab?.("chat", "primary"); setTimeout(() => { const c = editor(), e = c?.querySelector?.(".ProseMirror") ?? c; if (!e) return; e.focus(); document.execCommand("insertText", false, `@${nome} `); fechar(); }, 250);
}
/** Aviso grande: alguém chamou. Fica até a pessoa clicar, ou por meio minuto. */
export function avisarChamado({ quem, img, texto, msg, resposta }) {
  const d = document.createElement("section"); d.className = "rotr-chamar chamado";
  d.innerHTML = `<img src="${esc(img || "icons/svg/mystery-man.svg")}" alt=""><div><h3><i class="fa-solid fa-bell"></i> ${esc(quem)} chamou você</h3>${texto ? `<p>${esc(texto.length > 220 ? `${texto.slice(0, 220)}…` : texto)}</p>` : ""}<footer>${msg ? `<button type="button" data-c="ver">Ver no chat</button>` : ""}${resposta ? `<button type="button" data-c="responder">Responder</button>` : ""}<button type="button" data-c="ok">Já vi</button></footer></div>`;
  semImagem(d); const some = () => { clearTimeout(t); d.classList.add("saindo"); setTimeout(() => d.remove(), 250); }, t = setTimeout(some, 30000);
  d.addEventListener("click", (ev) => { const c = ev.target.closest("[data-c]")?.dataset.c; if (!c) return; tituloVolta(); if (c === "ver") verNoChat(msg); if (c === "responder") responder(resposta); some(); });
  const l = naArea(); [...l.querySelectorAll(".chamado")].slice(0, -2).forEach(x => x.remove()); l.prepend(d); piscar("chamado"); tocar([880, 1318.5], 1); noTitulo(quem);
}
let combate = null, tCombate = 0;
/** Aviso de combate: as linhas seguidas entram no mesmo quadro. */
function avisarCombate(linha, { img, bom = false, msg = null } = {}) {
  const modo = ler("chamarCombate"); if (modo === "nada" || !linha) return; piscar(bom ? "bom" : "ataque"); if (modo === "borda") return; tocar(bom ? [660, 990] : [330, 247], 0.45);
  if (!combate?.isConnected) { combate = Object.assign(document.createElement("section"), { className: "rotr-chamar combate" }); combate.innerHTML = `<img alt=""><ul></ul>`; semImagem(combate); combate.addEventListener("click", () => { const m = combate.dataset.msg; if (m) verNoChat(m); combate.remove(); }); naArea().append(combate); }
  combate.querySelector("img").src = img || "icons/svg/mystery-man.svg"; if (msg) combate.dataset.msg = msg; const ul = combate.querySelector("ul"), u = ul.lastElementChild; if (u?.dataset.l === linha) { u.dataset.n = Number(u.dataset.n) + 1; u.textContent = `${linha} (${u.dataset.n}×)`; } else ul.insertAdjacentHTML("beforeend", `<li class="${bom ? "bom" : ""}" data-n="1" data-l="${esc(linha)}">${esc(linha)}</li>`); while (ul.children.length > 4) ul.firstChild.remove();
  clearTimeout(tCombate); tCombate = setTimeout(() => combate?.remove(), 6000);
}

// ---- de onde vêm ----------------------------------------------------------------------------------------
const minha = (a) => !!a && !game.user.isGM && ehMinha({ meu: game.user.character?.id === a.id, dono: a.isOwner && a.hasPlayerOwner && !["party", "loot"].includes(a.type), deOutro: game.users.some(u => u.id !== game.user.id && u.character?.id === a.id) });
const voce = (a) => game.user.character?.id === a.id ? "você" : a.name;
const nomeDe = (m) => { const t = m.token; return t && game.pf2e?.settings?.tokens?.nameVisibility && t.playersCanSeeName === false && !t.isOwner ? "Alguém" : m.alias || m.author?.name || "Alguém"; };
const entende = (m) => { const l = m.flags?.polyglot?.language; if (!l || !game.modules.get("polyglot")?.active) return true; try { return !!game.polyglot.isLanguageknownOrUnderstood(l); } catch { return false; } };
function aoCriar(m) {
  if (!m.isAuthor) return; const c = m.flags?.pf2e?.context;
  if (!m.isRoll && m.content?.includes("@")) { const para = chamados(semHTML(m.content), lista(m.author.id)).filter(id => !m.whisper.length || m.whisper.includes(id)); if (para.length) { m.updateSource({ [`flags.${MODULO}.chamar`]: { para } }); return; } }
  if (game.user.targets.size && !m.isRoll && (c?.type === "spell-cast" || (!c?.type && m.flags?.pf2e?.origin?.uuid))) m.updateSource({ [`flags.${MODULO}.chamar`]: { alvos: [...game.user.targets].map(t => t.actor?.uuid).filter(Boolean).slice(0, 20) } });
}
function aoChegar(m) {
  if (!m.visible) return; const x = m.flags?.[MODULO]?.chamar, c = m.flags?.pf2e?.context, img = m.token?.texture?.src || m.speakerActor?.img || m.actor?.img || m.author?.avatar;
  if (x?.para?.includes(game.user.id) && !m.isAuthor) { const a = m.author; return avisarChamado({ quem: nomeDe(m), img, texto: entende(m) ? semHTML(m.content) : "Falou numa língua que seu personagem não entende.", msg: m.id, resposta: a?.isGM ? a.name : a?.character?.name ?? a?.name }); }
  if (game.user.isGM) return;
  if (c?.type === "damage-taken") { const d = m.flags.pf2e.appliedDamage, a = d && fromUuidSync(d.uuid); if (!minha(a)) return; const v = mudouVida(d); if (v.vida || v.escudo) avisarCombate(frase({ t: "dano", voce: voce(a), ...v }), { img: a.img, bom: v.cura, msg: m.id }); return; }
  if (m.isAuthor) return;
  if (["attack-roll", "spell-attack-roll"].includes(c?.type)) { const a = m.target?.actor; if (minha(a) && a.uuid !== m.actor?.uuid) avisarCombate(frase({ t: "ataque", quem: nomeDe(m), voce: voce(a) }), { img, msg: m.id }); return; }
  for (const u of x?.alvos ?? []) { const a = fromUuidSync(u); if (minha(a) && a.uuid !== m.actor?.uuid) avisarCombate(frase({ t: "uso", quem: nomeDe(m), nome: m.item?.name ? traduzir(m.item.name) : "algo", voce: voce(a) }), { img, msg: m.id }); }
}
let fila = [];
const soltar = foundry.utils.debounce(() => { const l = fila; fila = []; const vindos = new Set(l.map(i => i.id)); for (const i of l) { if (!i.actor?.items.has(i.id) || (i.type === "condition" && l.some(o => o !== i && o.type === "condition" && vindos.has(i.flags?.pf2e?.grantedBy?.id)))) continue; avisarCombate(frase({ t: "efeito", nome: i.isIdentified === false ? "um efeito desconhecido" : traduzir(i.name), voce: voce(i.actor) }), { img: i.img }); } }, 350);
/** Condição ou efeito posto por outra pessoa. Auras ficam de fora: entrariam a cada passo. */
function aoGanhar(i, _op, quem) {
  if (quem === game.user.id || game.user.isGM || !["condition", "effect", "affliction"].includes(i.type) || i.flags?.pf2e?.aura || i.system?.context?.origin?.actor === i.actor?.uuid || i.system?.tokenIcon?.show === false && i.type === "effect" || !minha(i.actor)) return;
  if (i.type === "condition" && i.system?.references?.parent) return; fila.push(i); soltar();
}
/** O nome chamado aparece destacado no chat, e a mensagem inteira para quem foi chamado. */
function pintar(m, el) {
  const para = m.flags?.[MODULO]?.chamar?.para; el = el instanceof HTMLElement ? el : el?.[0]; if (!para || !el) return; if (para.includes(game.user.id)) el.classList.add("rotr-me-chamou"); const l = lista(), corpo = el.querySelector(".message-content"); if (!corpo) return;
  const w = document.createTreeWalker(corpo, NodeFilter.SHOW_TEXT), nos = []; while (w.nextNode()) if (w.currentNode.data.includes("@") && !w.currentNode.parentElement.closest("a, button, .rotr-chamou")) nos.push(w.currentNode);
  for (const n of nos) for (const x of achar(n.data, l).reverse()) { const fim = n.splitText(x.de); fim.splitText(x.ate - x.de); const s = Object.assign(document.createElement("span"), { className: `rotr-chamou${x.ids.includes(game.user.id) ? " eu" : ""}` }); fim.replaceWith(s); s.append(fim); }
}
export function registrarChamarReady() {
  document.addEventListener("input", (ev) => { if (editor()?.contains(ev.target)) setTimeout(olhar, 0); }, true); document.addEventListener("keydown", teclas, true);
  document.addEventListener("selectionchange", () => { if (caixa) olhar(); }); document.addEventListener("focusout", (ev) => { if (caixa && editor()?.contains(ev.target)) setTimeout(() => { if (!editor()?.contains(document.activeElement)) fechar(); }, 100); });
  Hooks.on("preCreateChatMessage", aoCriar); Hooks.on("createChatMessage", (m) => { try { aoChegar(m); } catch (e) { console.warn("rotr | chamar", e); } }); Hooks.on("createItem", aoGanhar); Hooks.on("renderChatMessageHTML", pintar);
  document.querySelectorAll("[data-message-id]").forEach(el => { const m = game.messages.get(el.dataset.messageId); if (m) pintar(m, el); }); // as que já estavam na tela
  return { avisar: avisarChamado };
}
