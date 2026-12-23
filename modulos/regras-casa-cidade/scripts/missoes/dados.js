// =============================================================================
// Quadro de missões — onde fica guardado
// Mestre: tudo num diário escondido "Quadro de missões (Mestre)" (flag em JSON).
// Jogadores: a configuração "missoesPublico", só com murais abertos, missões
// visíveis e campos públicos, refeita a cada gravação do Mestre.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { projecaoPublica, muralNovo } from "./regras.js";

export const SOCKET = `module.${MODULO}`;
const VAZIO = () => ({ murais: {}, missoes: {} });

export function registrarDadosMissoes(aoMudar) {
  game.settings.register(MODULO, "missoesPublico", {
    scope: "world", config: false, type: Object, default: VAZIO(), onChange: () => aoMudar?.()
  });
  Hooks.on("updateJournalEntry", (j) => { if (game.user.isGM && j.getFlag(MODULO, "quadroMissoes")) aoMudar?.(); });
}

export const souGMAtivo = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);
export const diarioMestre = () => game.journal?.find(j => j.getFlag(MODULO, "quadroMissoes")) ?? null;

function lerDiario(j) {
  try { const d = JSON.parse(j?.getFlag(MODULO, "dadosMissoes") ?? "null"); if (d?.murais) return d; } catch { /* vazio */ }
  return VAZIO();
}

/** Mestre: tudo. Jogador: só a cópia pública. */
export function dados() {
  if (game.user.isGM) return lerDiario(diarioMestre());
  return foundry.utils.deepClone(game.settings.get(MODULO, "missoesPublico") ?? VAZIO());
}

async function garantirDiario() {
  let j = diarioMestre();
  if (j) return j;
  j = await JournalEntry.create({
    name: "Quadro de missões (Mestre)",
    ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
    flags: { [MODULO]: { quadroMissoes: true, dadosMissoes: JSON.stringify(VAZIO()) } },
    pages: [{ name: "Leia-me", type: "text", text: { content: "<p>Este diário guarda o quadro de missões do módulo <b>Sistemas da Casa</b>. Não apague; os jogadores não o veem.</p>" } }]
  });
  return j;
}

// Gravações em fila (Mestre): duas mudanças seguidas não se atropelam
let fila = Promise.resolve();
export function gravar(fn) {
  if (!game.user.isGM) return Promise.resolve(null);
  const r = fila.then(async () => {
    const j = await garantirDiario();
    const d = lerDiario(j);
    const res = await fn(d);
    if (!Object.keys(d.murais).length) { const m = muralNovo(foundry.utils.randomID(10), "Mural", 0); d.murais[m.id] = m; }
    await j.setFlag(MODULO, "dadosMissoes", JSON.stringify(d));
    await publicar(d);
    return res;
  });
  fila = r.catch(e => { console.error(`${MODULO} | missões`, e); ui.notifications.error("Quadro de missões: não deu para gravar (veja o console)."); });
  return r.catch(() => null);
}

export async function publicar(d = lerDiario(diarioMestre())) {
  if (!game.user.isGM) return;
  const nova = projecaoPublica(d);
  const atual = game.settings.get(MODULO, "missoesPublico");
  if (JSON.stringify(atual) !== JSON.stringify(nova)) await game.settings.set(MODULO, "missoesPublico", nova);
}

export const missao = (id) => dados().missoes[id] ?? null;
export const mural = (id) => dados().murais[id] ?? null;
