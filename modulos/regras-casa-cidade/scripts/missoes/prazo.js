// =============================================================================
// Quadro de missões — prazos com data: aparecem no calendário e, quando vencem, o
// Mestre decide no chat. Nada falha sozinho.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { mais } from "../../../rotr-sistemas-casa/scripts/calendario/regras.js";
import { dados, missao, gravar } from "./dados.js";
import { prazoDe, venceram, projecaoPublica, estadoMural, ENCERRADAS } from "./regras.js";
import { redesenharMissoes } from "./janela.js";
import { definirEstado } from "./fluxo.js";
const CAL = () => game.modules.get(MODULO).api?.calendario, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));

/** Usuários que veem uma missão de mural fechado: os que a aceitaram. */
function deQuemAceitou(m) { if ((m.aceitaPor ?? []).some(q => q.tipo === "grupo")) return null; return game.users.filter(u => !u.isGM && (m.aceitaPor ?? []).some(q => game.actors.get(q.id)?.testUserPermission(u, "OWNER"))).map(u => u.id); }
/** Os prazos, do jeito que o calendário lê. */
function noCalendario() {
  const d = dados(), gm = game.user.isGM, pub = gm ? projecaoPublica(d) : d;
  return Object.values(d.missoes).filter(m => m.prazoDia && !ENCERRADAS.includes(m.estado)).map(m => {
    const fechado = estadoMural(d.murais[m.mural]) === "fechado", para = fechado ? deQuemAceitou(m) : null; if (!gm && para && !para.includes(game.user.id)) return null;
    return { id: `missao-${m.id}`, nome: `${m.tipo === "aviso" ? "Aviso" : "Missão"}: ${m.titulo}`, ini: m.prazoDia, dias: 1, repete: "", cor: "laranja", prazo: true, publico: !!pub.missoes[m.id]?.prazoDia, para, missao: m.id, fonte: true, nota: "" };
  }).filter(Boolean);
}

const botoes = (m) => `<div class="rotr-prazo-bts"><button type="button" data-rotr-prazo="falhou"><i class="fa-solid ${m.tipo === "aviso" ? "fa-box-archive" : "fa-circle-xmark"}"></i> ${m.tipo === "aviso" ? "Arquivar" : "Falhou"}</button><button type="button" data-rotr-prazo="mais"><i class="fa-solid fa-calendar-plus"></i> Dar mais tempo</button><button type="button" data-rotr-prazo="deixar">Deixar como está</button></div>`;
const linha = (m) => `<a class="rotr-ms-link" data-ms-abrir="${m.id}"><i class="fa-solid fa-scroll"></i> ${h(m.titulo)}</a>`;
async function passouTempo(agora, delta) {
  redesenharMissoes(); if (!(delta > 0) || !game.users.activeGM?.isSelf) return; const c = CAL(); if (!c) return; const de = c.hoje(agora - delta), ate = c.hoje(agora); if (!de || de === ate) return;
  for (const m of venceram(dados().missoes, de, ate)) await ChatMessage.create({ whisper: game.users.filter(u => u.isGM).map(u => u.id), speaker: { alias: "Quadro de missões" }, flags: { [MODULO]: { prazoVencido: m.id } },
    content: `<div class="rotr-prazo-chat"><p><i class="fa-solid fa-hourglass-end"></i> <b>O prazo terminou:</b> ${linha(m)} <small>(${h(c.ler(m.prazoDia))})</small></p>${(m.aceitaPor ?? []).length ? `<p><small>Com ${h(m.aceitaPor.map(q => q.nome).join(", "))}</small></p>` : ""}${botoes(m)}</div>` });
}
async function decidir(msg, acao) {
  const id = msg.getFlag(MODULO, "prazoVencido"), m = missao(id), c = CAL(); let feito = ""; if (!m) { ui.notifications.warn("Essa missão foi apagada."); feito = "A missão foi apagada."; }
  else if (acao === "falhou") { await definirEstado(id, m.tipo === "aviso" ? "concluida" : "falhou"); feito = m.tipo === "aviso" ? "Arquivado." : "Marcada como falha."; }
  else if (acao === "mais") {
    const n = await foundry.applications.api.DialogV2.prompt({ window: { title: "Dar mais tempo", icon: "fa-solid fa-calendar-plus" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Dias a partir de hoje</label><input type="number" name="n" value="7" min="0" max="400" autofocus></div>`, ok: { label: "Mudar o prazo", callback: (e, b) => Number(b.form.elements.n.value) } });
    if (!Number.isFinite(n) || n === null) return; const dia = mais(c.hoje(), Math.max(0, Math.round(n))); await gravar(d => { if (d.missoes[id]) Object.assign(d.missoes[id], { prazoDia: dia, atualizado: Date.now() }); }); feito = `Novo prazo: ${c.ler(dia)}.`;
  } else feito = "Deixada como estava.";
  const el = document.createElement("div"); el.innerHTML = msg.content; const b = el.querySelector(".rotr-prazo-bts"); if (b) b.outerHTML = `<p><i class="fa-solid fa-check"></i> ${h(feito)}</p>`; await msg.update({ content: el.innerHTML });
}
export function registrarPrazos() {
  CAL()?.fonte?.(noCalendario); Hooks.on("updateWorldTime", (t, d) => { passouTempo(t, d).catch(e => console.warn("rotr | prazos", e)); });
  Hooks.on("updateSetting", (s) => { if (s.key === "pf2e.worldClock") setTimeout(redesenharMissoes, 60); });
}
Hooks.on("renderChatMessageHTML", (msg, el) => { if (!msg.getFlag?.(MODULO, "prazoVencido")) return; let ocupado = false; for (const b of el.querySelectorAll("[data-rotr-prazo]")) { if (!game.user.isGM) { b.remove(); continue; } b.addEventListener("click", async () => { if (ocupado) return; ocupado = true; try { await decidir(msg, b.dataset.rotrPrazo); } finally { ocupado = false; } }); } });
