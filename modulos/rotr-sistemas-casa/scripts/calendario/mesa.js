// =============================================================================
// Calendário — data do jogo, eventos e avisos. A data vem do relógio do PF2e, o mesmo
// que as lojas, a comida e a viagem usam. Evento só do Mestre mora num diário
// sem permissão para jogadores (some da tela deles; como todo diário do Foundry, os
// dados ainda chegam ao navegador); o público, numa configuração do mundo.
// =============================================================================
import { MODULO } from "../essencia/config.js";
import { ler, mais, numero, entre, acontece, MUNDOS } from "./regras.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k);
const relogio = () => game.pf2e?.worldClock?.worldTime ?? null;
/** Dia do jogo para um worldTime (padrão: agora). */
export function diaDe(t = game.time.worldTime) { const r = relogio(); return r ? r.plus({ seconds: t - game.time.worldTime }).toISODate() : null; }
export const mundo = () => cfg("calendarioMundo");
/** Diferença entre o ano do mundo e o do relógio por baixo. */
export const diferenca = () => mundo() === "faerun" ? cfg("calendarioAnoFR") : (game.pf2e.worldClock.year ?? 0) - relogio().year;
export const lerDia = (iso) => ler(iso, mundo(), diferenca());

const diario = () => game.journal.find(j => j.getFlag(MODULO, "calendario")) ?? null;
const doMestre = () => game.user.isGM ? diario()?.getFlag(MODULO, "calendario")?.eventos ?? [] : [];
export const eventos = () => [...(cfg("calendarioEventos") ?? []).map(e => ({ ...e, publico: true })), ...doMestre().map(e => ({ ...e, publico: false }))];
export async function gravarEvento(e, apagar = false) {
  if (!game.user.isGM) return; const pub = (cfg("calendarioEventos") ?? []).filter(x => x.id !== e.id), priv = doMestre().filter(x => x.id !== e.id), { publico, ...d } = e; if (!apagar) (publico ? pub : priv).push(d);
  await game.settings.set(MODULO, "calendarioEventos", pub); const j = diario();
  if (j) await j.setFlag(MODULO, "calendario", { eventos: priv }); else if (priv.length) await JournalEntry.create({ name: "Calendário (Mestre)", ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: { [MODULO]: { calendario: { eventos: priv } } } }, { renderSheet: false });
}
/** Encomendas das lojas que ficam prontas, por dia. O jogador vê as dele. */
export function encomendas() { let t = {}; try { t = game.settings.get(MODULO, "encomendas") ?? {}; } catch { /* sem o módulo da Cidade */ } return Object.values(t).filter(x => x.prontaEm && (game.user.isGM || x.usuario === game.user.id || x.uid === game.user.id)).map(x => ({ dia: diaDe(x.prontaEm), nome: x.nome ?? x.item?.name ?? x.itens?.map?.(i => i.nome).join(", ") ?? "Encomenda", quem: x.ator?.nome ?? x.atorNome ?? "" })); }
export const doDia = (iso) => eventos().filter(e => acontece(e, iso));

/** O que vem no caminho até "ate". */
export function noCaminho(ate) { const de = diaDe(), a = numero(de), b = numero(ate); return { eventos: entre(eventos(), de, ate), encomendas: encomendas().filter(x => numero(x.dia) > a && numero(x.dia) <= b) }; }
export async function passar(dias) { if (game.user.isGM && dias) await game.time.advance(dias * 86400); }
/** Muda a data sem passar o tempo: o relógio do PF2e começa a contar de outro dia. */
export async function acertar(iso) { const d = numero(iso) - numero(diaDe()), s = foundry.utils.deepClone(game.settings.get("pf2e", "worldClock")); if (!d || !game.user.isGM) return; const t = new Date(s.worldCreatedOn); t.setUTCDate(t.getUTCDate() + d); s.worldCreatedOn = t.toISOString(); await game.settings.set("pf2e", "worldClock", s); }

/** Quando o dia chega: aviso no chat (o que é só do Mestre, só para ele). */
async function avisar(agora, delta) {
  if (!game.users.activeGM?.isSelf || !(delta > 0)) return; const de = diaDe(agora - delta), ate = diaDe(agora); if (de === ate) return; const l = entre(eventos(), de, ate); if (!l.length) return;
  const msg = (x, whisper) => x.length && ChatMessage.create({ whisper, speaker: { alias: "Calendário" }, content: `<div class="rotr-cal-chat"><p><i class="fa-solid fa-calendar-day"></i> <b>${h(lerDia(ate).texto)}</b></p><ul>${x.map(({ dia, e }) => `<li>${e.prazo ? "<b>Prazo:</b> " : ""}${e.uuid ? `@UUID[${e.uuid}]{${h(e.nome)}}` : h(e.nome)}${dia !== ate ? ` <small>(${h(lerDia(dia).texto)})</small>` : ""}${e.nota ? `<br><small>${h(e.nota)}</small>` : ""}</li>`).join("")}</ul></div>` });
  await msg(l.filter(x => x.e.publico), []); await msg(l.filter(x => !x.e.publico), game.users.filter(u => u.isGM).map(u => u.id));
}
export function ouvir(mudou) {
  Hooks.on("updateWorldTime", (t, d) => { avisar(t, d).catch(e => console.warn("rotr | calendário", e)); mudou(); });
  Hooks.on("updateJournalEntry", (j) => { if (j.getFlag(MODULO, "calendario")) mudou(); }); Hooks.on("updateSetting", (s) => { if (s.key === "pf2e.worldClock") setTimeout(mudou, 50); });
}
export { mais, MUNDOS };
