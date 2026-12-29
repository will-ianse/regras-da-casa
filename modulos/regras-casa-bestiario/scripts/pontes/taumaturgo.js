// =============================================================================
// Bestiário — ponte com o Taumaturgo. O Explorar Vulnerabilidade ensina a criatura ao grupo.
// Com o módulo PF2e Exploit Vulnerability (de outro autor, instalado à parte), a ficha ganha
// o botão "Explorar", que mostra antes o que já se sabe do alvo. Nada dele é alterado.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { souGMAtivo, acharPorChave, registrarEncontro, revelarItens } from "../bestiario/dados.js";
import { fichaDoAtor, chaveDoAtor } from "../bestiario/ficha.js";
import { oQueExplorarEnsina, nomeVisivel } from "../bestiario/regras.js";
import { acaoRapida } from "../../../rotr-sistemas-casa/scripts/acao-rapida.js";
import { anunciar } from "../bestiario/recordar.js";

const ID = "pf2e-thaum-vuln", SLUG = "exploit-vulnerability", h = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const outro = () => !!game.modules.get(ID)?.active, GRAU = { criticalSuccess: 3, success: 2, failure: 1, criticalFailure: 0 };
const ehExplorar = (m) => { const c = m.flags?.pf2e?.context; return !!c && !/damage|saving/.test(c.type ?? "") && (c.action === SLUG || !!c.options?.includes?.(`action:${SLUG}`)); };

async function aprender(m) {
  const modo = game.settings.get(MODULO, "taumaturgoEnsina"), grau = GRAU[m.flags.pf2e.context.outcome]; if (modo === "nada" || !(grau >= 2)) return;
  const alvo = m.target?.actor ?? await fromUuid(m.flags.pf2e.context.target?.actor ?? ""); if (alvo?.type !== "npc") return;
  const itens = oQueExplorarEnsina(fichaDoAtor(alvo).itens, grau), e = acharPorChave(chaveDoAtor(alvo)) ?? await registrarEncontro(alvo, "combatida"); if (!e || !itens.length) return;
  const quem = m.speaker?.alias ?? m.actor?.name ?? ""; if (modo === "grupo") { const novos = await revelarItens(e.id, itens); if (novos?.length) await anunciar(e.id, novos, quem); return; }
  await ChatMessage.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id), speaker: { alias: "Bestiário" }, content: `<div class="rotr-bt-rk"><p><b>${h(quem)}</b> explorou a vulnerabilidade de <b>${h(alvo.name)}</b>.</p><ul>${itens.map(i => `<li>${h(i.txt)}</li>`).join("")}</ul><button type="button" data-rotr-ensinar><i class="fa-solid fa-eye"></i> Contar ao grupo</button></div>`, flags: { [MODULO]: { explorou: { id: e.id, itens, quem } } } });
}

/** O que o grupo já sabe das defesas do alvo, em linhas. */
function sabido(alvo) {
  const e = acharPorChave(chaveDoAtor(alvo)); if (!e) return { nome: "", linhas: [] }; const r = Object.values(e.revelado ?? {}), est = Object.values(e.estimado ?? {});
  const l = (b, t) => { const a = r.filter(i => i.bloco === b).map(i => h(i.txt)), z = a.length ? [] : est.filter(i => i.bloco === b).map(i => `${h(i.txt)} (por alto)`); return a.length || z.length ? `<li><b>${t}:</b> ${[...a, ...z].join(", ")}</li>` : ""; };
  return { nome: nomeVisivel(e), linhas: [l("fraq", "Fraquezas"), l("res", "Resistências"), l("imu", "Imunidades")].filter(Boolean) };
}
async function explorar(ator, item) {
  const alvos = [...game.user.targets], token = ator.getActiveTokens(true)[0]; if (!token) return ui.notifications.warn(`${ator.name} não tem token nesta cena.`); if (alvos.length !== 1) return ui.notifications.warn("Marque uma criatura como alvo.");
  const s = sabido(alvos[0].actor), vez = item.system.frequency, ja = vez?.value === 0 && !!game.combat?.started; // o PF2e devolve o uso no começo do turno
  const ok = await foundry.applications.api.DialogV2.wait({ window: { title: "Explorar Vulnerabilidade", icon: "fa-solid fa-eye" }, classes: ["rotr-dlg"], position: { width: 420 }, rejectClose: false,
    content: `${ja ? `<p><b>Já explorou nesta rodada.</b> A ação é uma vez por rodada.</p>` : ""}${s.linhas.length ? `<p>O que o grupo já sabe de <b>${h(s.nome)}</b>:</p><ul>${s.linhas.join("")}</ul>` : `<p>O grupo ainda não sabe nada das defesas desta criatura.</p>`}`,
    buttons: [{ action: "ok", label: ja ? "Explorar mesmo assim" : "Explorar", icon: "fa-solid fa-eye", default: true }, { action: "x", label: "Cancelar" }] });
  if (ok !== "ok") return; token.control({ releaseOthers: true }); if (vez?.value > 0) await item.update({ "system.frequency.value": vez.value - 1 }); return game.pf2eThaumVuln.exploitVuln();
}

export function registrarTaumaturgoInit() {
  game.settings.register(MODULO, "taumaturgoEnsina", { name: "Taumaturgo: Explorar Vulnerabilidade ensina ao bestiário", hint: "No sucesso, a maior fraqueza da criatura. No crítico, todas as fraquezas, resistências e imunidades.", scope: "world", config: true, type: String, choices: { grupo: "Conta ao grupo na hora", mestre: "Pergunta ao Mestre antes", nada: "Não" }, default: "grupo" });
}
/** A conversão da versão 2.1 dele para no meio (aviso "Migrating… 0%" preso a cada entrada) quando há um Taumaturgo sem implementos guardados.
 *  Guarda neles a lista vazia, que é o que o próprio módulo faz ao abrir a ficha; na entrada seguinte a conversão termina. */
async function soltarConversao() {
  if (!outro() || !game.user.isGM || !game.settings.settings.has(`${ID}.210-migration`) || game.settings.get(ID, "210-migration")) return;
  const l = game.actors.filter(a => a.type === "character" && (a.class?.slug === "thaumaturge" || a.rollOptions?.all?.["class:thaumaturge"]) && !a.flags?.[ID]?.selectedImplements); if (!l.length) return;
  for (const a of l) await a.update({ [`flags.${ID}.selectedImplements`]: {} }); ui.notifications.info(`Exploit Vulnerability: acertei ${l.map(a => a.name).join(", ")}, sem implementos registrados. O aviso "Migrating" some ao recarregar a página (F5).`);
}
export function registrarTaumaturgoReady() {
  const achar = (a) => a?.itemTypes?.action?.find(i => i.slug === SLUG);
  acaoRapida({ id: "explorar", nome: (a) => achar(a)?.name ?? "Explorar Vulnerabilidade", img: (a) => achar(a)?.img, botao: "Explorar", dica: "Marque a criatura como alvo antes.", vale: (a) => outro() && !!game.pf2eThaumVuln?.exploitVuln && !!achar(a), abrir: (a) => explorar(a, achar(a)) });
  soltarConversao().catch(e => console.warn("rotr | taumaturgo", e));
  Hooks.on("createChatMessage", (m) => { if (!ehExplorar(m)) return; if (souGMAtivo()) aprender(m).catch(e => console.error("rotr | taumaturgo", e)); });
  Hooks.on("renderChatMessageHTML", (m, el) => { el.querySelector("[data-rotr-ensinar]")?.addEventListener("click", async (ev) => { ev.preventDefault(); const x = m.flags[MODULO]?.explorou; if (!x || !game.user.isGM) return; ev.currentTarget.disabled = true; const n = await revelarItens(x.id, x.itens); if (n?.length) await anunciar(x.id, n, x.quem); else ui.notifications.info("O grupo já sabia disso."); }); });
  Hooks.on("renderCharacterSheetPF2e", (ficha, html) => {
    const a = ficha.actor, el = html instanceof HTMLElement ? html : html?.[0]; if (!outro() || !game.pf2eThaumVuln?.exploitVuln || !a?.isOwner || !el) return;
    for (const i of a.itemTypes.action.filter(i => i.slug === SLUG)) for (const li of el.querySelectorAll(`[data-item-id="${i.id}"]`)) {
      if (li.querySelector(".rotr-explorar")) continue; const alvo = li.querySelector("h4, .item-name, .name"); if (!alvo) continue; const b = document.createElement("button"); b.type = "button"; b.className = "rotr-explorar"; b.innerHTML = `<i class="fa-solid fa-eye"></i> Explorar`; b.style.cssText = "width:auto;flex:none;height:22px;line-height:1;padding:0 8px;margin-left:8px"; b.dataset.tooltip = "Mostra o que o grupo já sabe do alvo e rola"; b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); explorar(a, i).catch(e => console.error("rotr | explorar", e)); }); alvo.append(b);
    }
  });
}
// O módulo dele traz uma tradução para o português que não está ligada: em português, usamos o arquivo que já veio instalado.
Hooks.once("i18nInit", async () => {
  if (!outro() || !ligada("bestiario") || !/^pt/i.test(game.i18n.lang)) return;
  try { const r = await fetch(`modules/${ID}/languages/pt.json`); if (!r.ok) return; const cheio = (o) => Object.fromEntries(Object.entries(foundry.utils.flattenObject(o)).filter(([, v]) => typeof v === "string" && v.trim())); for (const [k, v] of Object.entries(cheio(await r.json()))) foundry.utils.setProperty(game.i18n.translations, k, v); } catch (e) { console.warn("rotr | tradução do Taumaturgo", e); }
});
