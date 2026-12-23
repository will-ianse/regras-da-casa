// =============================================================================
// Atividades de manutenção (guia 09)
//   Reparar (10 min, kit): Artesanato contra a CD do nível do item.
//     crítico +10 +10×grau · sucesso +5 +5×grau · falha crítica: dano que IGNORA a Dureza,
//     escalando com o grau (fórmula editável; padrão (grau+1)d6: treinado 2d6 … lendário 5d6).
//     Não devolve PV temporários; item destruído não se repara.
//   Bem cuidado (1 h): Artesanato contra a CD do nível do item.
//     crítico +25% de PV temporários · sucesso +15% · falha nada · falha crítica: dano igual à própria Dureza.
// =============================================================================

import { MOD, CD_NIVEL, esc } from "./constantes.js";
import { ler } from "./calculo.js";
import { reparar, aplicarDano, danificar, bemCuidado } from "./estado.js";

// Encaixe Sublime (crítico na forja): CD −2 para sempre em manutenção e reparo deste item
const cdDoItem = (item) => CD_NIVEL[Math.max(0, Math.min(20, item.level ?? item.system?.level?.value ?? 0))] - (item.getFlag(MOD, "sublime") ? 2 : 0);

function grauDoTeste(roll, cd) {
  let grau = roll.degreeOfSuccess ?? roll.options?.degreeOfSuccess;
  if (grau != null) return grau;
  const t = roll.total, nat = roll.dice?.[0]?.total;
  grau = t >= cd + 10 ? 3 : t >= cd ? 2 : t <= cd - 10 ? 0 : 1;
  if (nat === 20) grau = Math.min(3, grau + 1);
  if (nat === 1) grau = Math.max(0, grau - 1);
  return grau;
}

async function testar(item, rotulo, opcao) {
  const ator = item.actor;
  const pericia = ator?.skills?.crafting;
  if (!pericia) { ui.notifications.warn("Este personagem não tem Artesanato."); return null; }
  const cd = cdDoItem(item);
  const roll = await pericia.roll({ dc: { value: cd }, extraRollOptions: [opcao], label: `${rotulo}: ${item.name}` });
  if (!roll) return null;
  return { ator, pericia, grau: grauDoTeste(roll, cd) };
}

const avisar = (ator, icone, html) => ChatMessage.create({
  content: `<div class="rdur-chat"><i class="fa-solid ${icone}"></i> ${html}</div>`,
  speaker: ChatMessage.getSpeaker({ actor: ator })
});

export async function repararComPericia(item) {
  const d = ler(item);
  if (!d) return;
  if (d.pv <= 0) return ui.notifications.warn("Itens destruídos não se reparam com o kit — só reforjando (fale com um ferreiro).");
  if (d.pv >= d.max) return ui.notifications.info(`${item.name} já está com todos os PV.`);
  const t = await testar(item, "Reparar", "action:repair");
  if (!t) return;
  const rank = t.pericia.rank ?? 1;
  if (t.grau === 3) await reparar(item, 10 + 10 * rank);
  else if (t.grau === 2) await reparar(item, 5 + 5 * rank);
  else if (t.grau === 0) {
    const formula = String(game.settings.get(MOD, "danoFalhaReparo") || "(@rank+1)d6");
    let dano;
    try { dano = await new Roll(formula, { rank }).evaluate(); }
    catch { dano = await new Roll("(@rank+1)d6", { rank }).evaluate(); }
    await dano.toMessage({ speaker: ChatMessage.getSpeaker({ actor: t.ator }), flavor: `Falha crítica ao reparar ${esc(item.name)} — dano ao item (ignora a Dureza)` });
    await danificar(item, dano.total, { ignorarDureza: true });
  }
  const n = ler(item);
  const txt = t.grau >= 2 ? `reparou <strong>${esc(item.name)}</strong>: ${n.pv}/${n.max} PV.`
    : t.grau === 1 ? `não conseguiu reparar <strong>${esc(item.name)}</strong>.`
    : `estragou ainda mais <strong>${esc(item.name)}</strong> ao tentar reparar: ${n.pv}/${n.max} PV.`;
  avisar(t.ator, "fa-screwdriver-wrench", `${esc(t.ator.name)} ${txt}`);
}

export async function atividadeBemCuidado(item) {
  const d = ler(item);
  if (!d) return;
  if (d.pv <= 0) return ui.notifications.warn("Item destruído.");
  const t = await testar(item, "Bem cuidado", "action:maintain-item");
  if (!t) return;
  let txt;
  if (t.grau >= 2) {
    const pct = t.grau === 3 ? 25 : 15;
    const n = await bemCuidado(item, pct);
    txt = `deixou <strong>${esc(item.name)}</strong> bem cuidado: ${n.pvTemp} PV temporários${n.pvTemp > Math.ceil(n.max * pct / 100) ? " (já tinha mais)" : ""}.`;
  } else if (t.grau === 1) {
    txt = `fez a manutenção de <strong>${esc(item.name)}</strong>, sem ganho.`;
  } else {
    const r = await aplicarDano(item, d.dureza);
    txt = `escorregou na manutenção de <strong>${esc(item.name)}</strong>: −${r.perdido + r.absorvido} PV (${r.depois.pv}/${r.depois.max}).`;
  }
  avisar(t.ator, "fa-shield-heart", `${esc(t.ator.name)} ${txt}`);
}
