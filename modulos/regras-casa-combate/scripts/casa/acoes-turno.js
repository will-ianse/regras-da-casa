// =============================================================================
// Ações da casa nas fichas dos jogadores: "Movimento guardado" e "Entrar, atacar e sair".
// Usar a ação na ficha, em combate, faz o mesmo que o botão da barra do turno.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { guardar, usar, guardado } from "./guardar.js";
import { alternarDividir } from "./dividir.js";

const ACOES = [
  { acao: "guardar", ligada: "guardarMovimento", name: "Movimento guardado", img: "icons/magic/time/hourglass-yellow-green.webp", tipo: "action", n: 1, slug: "movimento-guardado",
    texto: "<p><strong>No seu turno</strong>, com uma ação sobrando: guarde-a. Até o começo do seu próximo turno, você pode andar uma parte do seu deslocamento fora da sua vez, entre os turnos dos outros.</p><p><strong>Fora do seu turno</strong>: use esta ação de novo para andar com o movimento guardado. Ele provoca reações, conta terreno difícil e, se não for usado, se perde.</p><p><em>Regra da casa.</em></p>" },
  { acao: "dividir", ligada: "dividirMovimento", name: "Entrar, atacar e sair", img: "icons/skills/movement/arrows-up-trio-red.webp", tipo: "free", n: null, slug: "entrar-atacar-e-sair",
    texto: "<p>Avise <strong>antes de andar</strong>. Você anda até o seu deslocamento, ataca e sai até o <strong>quadrado livre mais próximo</strong>, tudo no mesmo movimento. Uma vez por turno.</p><p>Os quadrados da saída ficam marcados em verde depois do ataque. Ir mais longe gasta outra ação.</p><p><em>Regra da casa.</em></p>" }
];
const dados = (x) => ({ name: x.name, type: "action", img: x.img, system: { slug: x.slug, actionType: { value: x.tipo }, actions: { value: x.n }, category: "offensive", traits: { value: x.acao === "guardar" ? ["move"] : [], rarity: "common" }, description: { value: x.texto } }, flags: { [MODULO]: { acao: x.acao } } });

/** Põe (ou atualiza) as ações nas fichas dos personagens dos jogadores; tira as de regras desligadas. */
export async function garantirAcoesTurno() {
  if (!game.users.activeGM?.isSelf) return; const quer = game.settings.get(MODULO, "acoesTurno");
  for (const a of game.actors.filter(x => x.type === "character" && x.hasPlayerOwner)) {
    const criar = [], mudar = [], tirar = [];
    for (const x of ACOES) {
      const ja = a.items.find(i => i.getFlag(MODULO, "acao") === x.acao), sim = quer && game.settings.get(MODULO, x.ligada);
      if (sim && !ja) criar.push(dados(x)); else if (!sim && ja) tirar.push(ja.id); else if (ja && ja.system.description.value !== x.texto) mudar.push({ _id: ja.id, "system.description.value": x.texto });
    }
    if (tirar.length) await a.deleteEmbeddedDocuments("Item", tirar); if (mudar.length) await a.updateEmbeddedDocuments("Item", mudar); if (criar.length) await a.createEmbeddedDocuments("Item", criar);
  }
}
/** Em combate, usar a ação faz a coisa em vez de mandar o cartão para o chat. */
function aoMandar(m) {
  const u = m.flags?.pf2e?.origin?.uuid, i = u && fromUuidSync(u), q = i?.getFlag?.(MODULO, "acao"); if (q !== "guardar" && q !== "dividir") return;
  const t = game.combat?.started ? game.combat.combatants.find(c => c.actor === i.actor || c.actorId === i.actor?.id)?.token : null; if (!t) return;
  if (q === "dividir") alternarDividir(t); else if (game.combat.combatant?.tokenId === t.id) guardar(t); else if (guardado(t)) usar(t); else ui.notifications.warn("Não há movimento guardado."); return false;
}
export function registrarAcoesTurnoInit() {
  game.settings.register(MODULO, "acoesTurno", { name: "Ações da casa nas fichas", hint: "Põe \"Movimento guardado\" e \"Entrar, atacar e sair\" nas ações dos personagens dos jogadores.", scope: "world", config: true, type: Boolean, default: true, onChange: () => garantirAcoesTurno() });
  Hooks.on("preCreateChatMessage", aoMandar);
}
