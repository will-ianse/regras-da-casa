// Navegador de compêndios, aba de talentos: cada linha diz se o personagem pode pegar, e por quê.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { analisar } from "./regras.js";
import { carregarNomes, dadosDe, paraConta } from "./index.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), MODOS = { marcar: "Mostrar tudo, com marca", pode: "Só o que dá para pegar", comum: "Só o que dá para pegar e é comum", nada: "Desligado" }, FORA = /^é de outra /;
// o resto (características de classe, dádivas, maldições) vem sozinho ou do Mestre: não é escolha do jogador
const ESCOLHA = new Set(["class", "ancestry", "skill", "general", "bonus", "calling"]); let ultimo = null, vigia = null, conta = { a: null, d: null };
const personagem = () => [ultimo && game.actors.get(ultimo), game.user.character].find(a => a?.type === "character" && a.isOwner) ?? null;
const SELO = { falta: ["fa-circle-xmark", "Não dá"], raro: ["fa-hourglass-half", "Precisa do ok do Mestre"], ver: ["fa-circle-question", "Confira"], ok: ["fa-circle-check", "Dá para pegar"] };
function avaliar(uuid, d) {
  const e = fromUuidSync(uuid); if (!e?.system) return null; if (!ESCOLHA.has(e.system.category)) return { naoEscolha: true }; const r = analisar({ ...paraConta({ type: "feat", system: e.system }, uuid) }, d), t = r.motivos.some(m => m.t !== "raro") ? "falta" : r.motivos.length ? "raro" : r.ver.length ? "ver" : "ok";
  return { t, fora: r.ver.some(x => FORA.test(x)), raro: r.motivos.some(m => m.t === "raro"), dica: `<b>${SELO[t][1]}</b>${[...r.motivos.map(m => m.x), ...r.ver.map(x => `Confira: ${x}`)].map(x => `<br>${h(x)}`).join("")}` };
}
function pintar(app) {
  const el = app.element, tab = app.tabs?.feat, ul = el?.querySelector('.browser-tab[data-tab-name="feat"] .result-list'); if (!ul || !tab) return; const caixa = ul.closest(".browser-tab"), a = personagem(), modo = game.settings.get(MODULO, "talentosModo");
  let b = caixa.querySelector(".rotr-filtro"); if (!b) { b = document.createElement("div"); b.className = "rotr-filtro"; (caixa.firstElementChild === ul ? caixa : caixa.firstElementChild).prepend(b); b.addEventListener("change", async (e) => { if (e.target.name === "quem") { ultimo = e.target.value; conta.a = null; } else await game.settings.set(MODULO, "talentosModo", e.target.value); ul.scrollTop = 0; pintar(app); }); }
  const chave = `${a?.id}|${modo}`; if (b.dataset.chave !== chave) { b.dataset.chave = chave; const quem = game.actors.filter(x => x.type === "character" && x.isOwner); b.innerHTML = `<label>Talentos para <select name="quem">${quem.map(x => `<option value="${x.id}" ${x === a ? "selected" : ""}>${h(x.name)}</option>`).join("")}</select></label><select name="modo" aria-label="Como mostrar">${Object.entries(MODOS).map(([k, n]) => `<option value="${k}" ${k === modo ? "selected" : ""}>${n}</option>`).join("")}</select>`; }
  const limpo = !a || modo === "nada"; if (!limpo && conta.a !== a) conta = { a, d: dadosDe(a), m: new Map() }; const l = tab.results ?? []; let vistos = 0;
  [...ul.children].forEach((li, n) => {
    let r = null; if (!limpo && l[n]) { const u = l[n].uuid; if (!conta.m.has(u)) conta.m.set(u, avaliar(u, conta.d)); r = conta.m.get(u); } const some = r && modo !== "marcar" && (r.naoEscolha || r.t === "falta" || r.fora || (modo === "comum" && r.raro)); li.classList.toggle("rotr-some", !!some); if (!some) vistos++;
    let s = li.querySelector(":scope > .rotr-selo"); if (!r || r.naoEscolha) { s?.remove(); return; } if (!s) { s = document.createElement("i"); li.querySelector(".name")?.before(s); } s.className = `rotr-selo fa-solid ${SELO[r.t][0]} ${r.t}`; s.dataset.tooltip = r.dica;
  });
  // com linhas escondidas, a lista não rolaria até carregar mais; por nível, o que vem depois do nível do personagem não interessa
  const o = tab.filterData?.order, acabou = o?.by === "level" && o.direction === "asc" && (l[ul.children.length - 1]?.level ?? 0) > (conta.d?.nivel ?? 0); if (vistos < 30 && !limpo && modo !== "marcar" && !acabou && tab.resultLimit < l.length) { tab.resultLimit += 200; return true; }
}
export function registrarNavegador() {
  game.settings.register(MODULO, "talentosModo", { name: "Lista de talentos: conferir pré-requisitos", hint: "No navegador de compêndios, marca ou esconde os talentos que o personagem ainda não pode pegar. Dá para mudar na própria lista.", scope: "client", config: true, type: String, choices: MODOS, default: "marcar" });
  Hooks.on("renderCharacterSheetPF2e", (app, html) => { const el = html instanceof HTMLElement ? html : html?.[0]; if (!app.actor?.isOwner) return; ultimo = app.actor.id; conta.a = null; el?.addEventListener("pointerdown", () => { if (ultimo !== app.actor.id) { ultimo = app.actor.id; conta.a = null; } }, { passive: true }); });
  for (const n of ["updateActor", "createItem", "updateItem", "deleteItem"]) Hooks.on(n, () => { conta.a = null; });
  Hooks.on("renderCompendiumBrowser", async (app) => {
    await carregarNomes(); vigia?.disconnect(); const alvo = app.element; let marcado = false; const faz = () => { marcado = false; if (!app.rendered || !vigia) return; vigia.disconnect(); let mais = false; try { mais = pintar(app); } catch (e) { console.warn("rotr | lista de talentos", e); } vigia.observe(alvo, { childList: true, subtree: true }); if (mais) { marcado = true; setTimeout(faz, 30); } };
    vigia = new MutationObserver(() => { if (!marcado) { marcado = true; requestAnimationFrame(faz); } }); faz();
  });
  Hooks.on("closeCompendiumBrowser", () => { vigia?.disconnect(); vigia = null; });
}
