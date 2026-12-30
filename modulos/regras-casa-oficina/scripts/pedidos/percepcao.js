// Percepção secreta do grupo: todos de uma vez, sem janela e sem dados na tela. Um cartão só, para os Mestres.
// A ordem é a da ficha do grupo, nunca a do resultado, para achar cada um sempre no mesmo lugar.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { cartao } from "./percepcao-regras.js";
const TIPO = "RotrPercepcao", NOME = "Percepção do grupo", IMG = "modules/regras-casa-oficina/imagens/percepcao.svg", COMANDO = `game.modules.get("${MODULO}").api.pedidos.percepcao();`;
export async function percepcaoDoGrupo() {
  if (!game.user.isGM) return ui.notifications.warn("Só o Mestre pode rolar a Percepção do grupo."); const quem = (game.actors.party?.members ?? []).filter(a => a.type === "character"), l = []; if (!quem.length) return ui.notifications.warn("Não achei personagens na ficha do grupo.");
  for (const a of quem) { const r = await a.perception.roll({ skipDialog: true, createMessage: false, extraRollOptions: ["secret"] }); l.push({ nome: a.name, dado: r?.dice[0]?.total ?? null, total: r?.total }); }
  return ChatMessage.create({ speaker: { alias: NOME }, whisper: game.users.filter(u => u.isGM).map(u => u.id), content: cartao(l) });
}
export const botaoPercepcao = `<button type="button" class="pd-olho" draggable="true" data-faz="percepcao" data-tooltip="Rola a Percepção de todos na hora, em segredo. Arraste para a barra de macros."><i class="fa-solid fa-eye"></i> ${NOME}</button>`;
/** O botão da janela, arrastado para a barra de macros. */
export const arrastar = (e) => { if (!e.target.closest?.(".pd-olho")) return; e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify({ type: TIPO })); };
async function criarMacro(vaga) { const m = game.macros.find(x => x.command === COMANDO && x.isOwner) ?? await getDocumentClass("Macro").create({ name: NOME, type: "script", img: IMG, command: COMANDO }); await game.user.assignHotbarMacro(m, vaga); }
export function registrarPercepcao() { Hooks.on("hotbarDrop", (_b, d, vaga) => { if (d?.type !== TIPO) return; criarMacro(vaga).catch(e => ui.notifications.error(e.message)); return false; }); }
