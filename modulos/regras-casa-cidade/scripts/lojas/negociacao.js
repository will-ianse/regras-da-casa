// =============================================================================
// Lojas — negociação: teste de perícia contra a CD do lojista
// Compra: crítico −2×%, sucesso −%, falha 0, falha crítica +multa% e a loja não negocia
// com esse personagem por 7 dias. Venda: o mesmo, ao contrário (o lojista paga mais/menos).
// O resultado vale para o dia de jogo (não dá para rolar de novo no mesmo dia).
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

export const PERICIAS = [
  { id: "diplomacy", nome: "Diplomacia", icone: "fa-handshake" },
  { id: "deception", nome: "Enganação", icone: "fa-mask" },
  { id: "intimidation", nome: "Intimidação", icone: "fa-fist-raised" }
];
const DIA = 86400;
const diaDe = (t) => Math.floor((Number(t) || 0) / DIA);
const GRAUS = ["Falha crítica", "Falha", "Sucesso", "Sucesso crítico"];

/** Percentuais da loja (editáveis no editor). */
export function regras(cat) {
  const n = (v, p) => (v === "" || v == null || !Number.isFinite(Number(v)) ? p : Math.max(0, Number(v)));
  const pct = n(cat?.negociaPct, 10);
  return { pct, crit: pct * 2, multa: n(cat?.negociaMulta, 10), dias: n(cat?.negociaDias, 7) };
}

/** Ajuste no preço (em %, com sinal) para um grau. Compra: negativo = desconto. Venda: positivo = lojista paga mais. */
export function ajustePorGrau(grau, r, modo = "compra") {
  const s = modo === "venda" ? 1 : -1;
  return [-s * r.multa, 0, s * r.pct, s * r.crit][grau] ?? 0;
}

/** CD da negociação: a da loja; senão a Vontade do lojista vinculado; senão 15. */
export function cdDaLoja(cat) {
  if (Number(cat?.negociaCD) > 0) return Number(cat.negociaCD);
  const l = cat?.lojistaUuid ? fromUuidSync(cat.lojistaUuid) : null;
  const will = l?.saves?.will?.dc?.value ?? (l?.system?.saves?.will?.value != null ? 10 + Number(l.system.saves.will.value) : null);
  return Number.isFinite(will) ? will : 15;
}

const lerFlag = (ator, lojaId) => ator?.getFlag?.(MODULO, `negocia.${lojaId}`) ?? {};

/** Negociação feita hoje (dia de jogo) para compra ou venda, ou null. */
export function negociacaoDeHoje(ator, lojaId, modo) {
  const f = lerFlag(ator, lojaId)[modo];
  return f && diaDe(f.quando) === diaDe(game.time.worldTime) ? f : null;
}

/** Até quando a loja não negocia com o personagem (segundos do mundo), ou null. */
export function bloqueadaAte(ator, lojaId) {
  const ate = lerFlag(ator, lojaId).bloqueadaAte;
  return ate && game.time.worldTime < ate ? ate : null;
}

/** Estado para a janela: pode negociar? resultado de hoje? */
export function estadoNegociacao(cat, ator, modo) {
  if (!cat || cat.naoNegocia || !ator) return null;
  const hoje = negociacaoDeHoje(ator, cat.id, modo);
  const bloq = bloqueadaAte(ator, cat.id);
  const dias = bloq ? Math.ceil((bloq - game.time.worldTime) / DIA) : 0;
  return {
    hoje: hoje ? { ...hoje, grauNome: GRAUS[hoje.grau], txt: hoje.ajuste ? `${hoje.ajuste > 0 ? "+" : "−"}${Math.abs(hoje.ajuste)}%` : "sem mudança" } : null,
    bloqueada: !hoje && bloq ? `${cat.dono ?? "O lojista"} não quer negociar com ${ator.name} (${dias} dia(s))` : null,
    pode: !hoje && !bloq && ator.isOwner
  };
}

/** Rola a negociação (o jogador escolhe a perícia). Grava o resultado no personagem e devolve-o. */
export async function negociar(cat, ator, modo = "compra") {
  if (!cat || !ator) return null;
  if (negociacaoDeHoje(ator, cat.id, modo)) return ui.notifications.info("Já negociaram hoje nesta loja.");
  if (bloqueadaAte(ator, cat.id)) return ui.notifications.warn(`${cat.dono ?? "O lojista"} não quer mais negociar por enquanto.`);
  const r = regras(cat), cd = cdDaLoja(cat);
  const mod = (id) => { const m = ator.skills?.[id]?.mod; return m == null ? "" : ` (${m >= 0 ? "+" : ""}${m})`; };
  const esc = foundry.utils.escapeHTML;
  const fala = modo === "venda" ? "pagar mais pelo que você vende" : "baixar o preço";
  const escolha = await foundry.applications.api.DialogV2.wait({
    window: { title: `Negociar — ${cat.nome}`, icon: "fa-solid fa-comments-dollar" }, classes: ["rotr-dlg"], position: { width: 460 },
    content: `<p>Convencer ${esc(cat.dono ?? "o lojista")} a ${fala}.</p>
      ${game.user.isGM ? `<ul class="rlc-dica"><li>CD ${cd}</li><li>Sucesso crítico: ${modo === "venda" ? "+" : "−"}${r.crit}%</li><li>Sucesso: ${modo === "venda" ? "+" : "−"}${r.pct}%</li><li>Falha: nada muda</li>
      <li>Falha crítica: ${modo === "venda" ? "−" : "+"}${r.multa}% e não negocia de novo por ${r.dias} dia(s)</li></ul>` : `<p class="rlc-dica">Se for mal, ${esc(cat.dono ?? "o lojista")} pode ficar irritado e não querer mais conversa por um tempo.</p>`}
      <p class="rlc-dica">Só dá para tentar uma vez por dia nesta loja.</p>`,
    buttons: PERICIAS.filter(p => ator.skills?.[p.id]).map(p => ({ action: p.id, label: `${p.nome}${mod(p.id)}`, icon: `fa-solid ${p.icone}` })),
    rejectClose: false
  });
  if (!escolha || !ator.skills?.[escolha]) return null;
  const nomeP = PERICIAS.find(p => p.id === escolha)?.nome ?? escolha;
  const rolagem = await ator.skills[escolha].roll({
    dc: { value: cd }, label: `Negociar com ${cat.dono ?? cat.nome}`,
    extraRollOptions: ["action:negociar", `negociar:${modo}`]
  });
  const grau = rolagem?.degreeOfSuccess ?? rolagem?.options?.degreeOfSuccess;
  if (grau == null) return null;
  const ajuste = ajustePorGrau(grau, r, modo);
  const dados = { [modo]: { quando: game.time.worldTime, grau, ajuste, pericia: nomeP } };
  if (grau === 0) dados.bloqueadaAte = game.time.worldTime + r.dias * DIA;
  await ator.setFlag(MODULO, `negocia.${cat.id}`, { ...lerFlag(ator, cat.id), ...dados });
  const txt = ajuste ? `${ajuste > 0 ? "+" : "−"}${Math.abs(ajuste)}%` : "nada muda";
  ChatMessage.create({
    content: `<div class="rotr-loja-chat"><p><i class="fa-solid fa-comments-dollar"></i> <strong>${esc(ator.name)}</strong> negocia com ${esc(cat.dono ?? cat.nome)} (${esc(nomeP)}): <strong>${GRAUS[grau]}</strong> — ${modo === "venda" ? "na venda" : "na compra"}, ${txt} hoje${grau === 0 ? `; não negocia de novo por ${r.dias} dia(s)` : ""}.</p></div>`,
    speaker: ChatMessage.getSpeaker({ actor: ator })
  });
  return dados[modo];
}
