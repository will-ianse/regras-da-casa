// Crítico de magia de ataque: o dano já sai dobrado, na regra da mesa (o dobro dos dados ou o dobro do total).
// O PF2e só faz isso com armas; na magia ele espera que alguém clique em "Dobro". Magia com salvamento fica como está.
// mensagem de dano.flags["rotr-sistemas-casa"].magiaCritica = true (e o contexto do PF2e passa a dizer "crítico", para cartas e imunidades saberem)
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { multiplicarDados, valeCriticoDaMagia, ataqueDaMagia } from "./regras.js";
import { ehDano, dadosDobram, dado, porFator, eraDobrado } from "./dano.js";
import { espera } from "./index.js";

const ctx = (m) => m.flags?.pf2e?.context ?? {}, num = (n) => ({ class: "NumericTerm", number: n, evaluated: true });
function dobrar(i) {
  const T = CONFIG.Dice.termTypes, j = i.head.toJSON(), k = dadosDobram() ? multiplicarDados(j, 2, dado) : { class: "ArithmeticExpression", operator: "*", operands: [num(2), { class: "Grouping", term: j, evaluated: true }], options: { crit: 2 }, evaluated: true };
  return i.constructor.fromTerms([(T[k.class ?? "Die"] ?? i.head.constructor).fromData(k)], foundry.utils.deepClone(i.options));
}
const resumo = (m) => ({ id: m.id, tipo: ctx(m).type, grau: ctx(m).outcome, magia: m.flags?.pf2e?.origin?.uuid, quem: m.actor?.uuid ?? m.speaker?.actor, alvo: m.target?.actor?.uuid ?? null });
function aoRolar(m) {
  if (espera.juntos || !ehDano(m) || m.flags?.[MODULO]?.juntos || m.flags?.[MODULO]?.fator) return; const magia = m.item; if (!magia?.isOfType?.("spell")) return;
  if (!valeCriticoDaMagia({ tracos: magia.system.traits?.value, salva: !!magia.system.defense?.save, grau: ctx(m).outcome })) return;
  const a = ataqueDaMagia(game.messages.contents.slice(-60).map(resumo), resumo(m)); if (a?.grau !== "criticalSuccess") return;
  const semPersistente = /not the persistent/i.test(magia.system.description?.value ?? ""), r = m.rolls[0], inst = r.instances.map(i => i.persistent && semPersistente ? i : dobrar(i));
  const n = r.constructor.fromTerms([r.terms[0].constructor.fromRolls(inst)], foundry.utils.deepClone(r.options));
  m.updateSource({ rolls: [JSON.stringify(n.toJSON()), ...m._source.rolls.slice(1)], content: String(n.total), "flags.pf2e.context.outcome": "criticalSuccess", [`flags.${MODULO}.magiaCritica`]: true });
}
function marcar(m, el) {
  const f = m.flags?.[MODULO]; if (!f?.magiaCritica || f.fator || m.isContentVisible === false) return; el = el instanceof HTMLElement ? el : el?.[0]; if (!el) return;
  const p = document.createElement("p"); p.className = "rotr-fator"; p.innerHTML = `<b>Crítico da magia.</b> ${dadosDobram() ? "Os dados já saíram em dobro" : "O dobro já está no total"}: aplique com o botão Dano.${game.user.isGM ? ` <a data-normal style="text-decoration:underline">Voltar ao dano normal</a>` : ""}`;
  p.querySelector("[data-normal]")?.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); if (eraDobrado(m)) porFator(m, 1, "").catch(e => ui.notifications.error(e.message)); });
  (el.querySelector(".message-content") ?? el).prepend(p); el.classList.add("rotr-so-dano");
}
export function registrarMagiaCritica() {
  Hooks.on("preCreateChatMessage", (m) => { try { aoRolar(m); } catch (e) { console.error("rotr | crítico da magia", e); } });
  Hooks.on("renderChatMessageHTML", (m, el) => { try { marcar(m, el); } catch (e) { console.error("rotr | crítico da magia", e); } });
}
