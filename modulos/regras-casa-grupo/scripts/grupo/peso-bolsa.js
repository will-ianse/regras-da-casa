// =============================================================================
// Ficha do grupo — o Volume de uma bolsa do estoque conta na ficha de quem a carrega.
// Bolsa extradimensional do estoque com "com: fulano" → a ficha de fulano ganha um
// item marcador ("Carregando: <bolsa> (do grupo)") com o mesmo Volume da bolsa.
// Quem cuida disso é o Mestre ativo; o marcador some quando a bolsa muda de mão.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

const ehMarcador = (i) => !!i.getFlag?.(MODULO, "pesoDe");
const souMestreAtivo = () => game.user.isGM && (game.users.activeGM?.isSelf ?? true);

/** O que cada personagem deveria ter: { actorId: [ {bolsaId, nome, img, volume} ] } */
function esperado(party) {
  const out = {};
  for (const b of party.items) {
    if (b.type !== "backpack" || !(b.system?.traits?.value ?? []).includes("extradimensional")) continue;
    const quem = b.getFlag(MODULO, "comQuem");
    if (!quem || !game.actors.get(quem)) continue;
    (out[quem] ??= []).push({ bolsaId: b.id, nome: b.name, img: b.img, volume: Number(b.system?.bulk?.value ?? 0) });
  }
  return out;
}

let fila = Promise.resolve();
export function sincronizarPesos(party = game.actors.party) {
  if (!party || party.type !== "party" || !souMestreAtivo()) return fila;
  fila = fila.then(() => sincronizar(party)).catch(e => console.error(`${MODULO} | peso das bolsas`, e));
  return fila;
}

async function sincronizar(party) {
  const quer = esperado(party);
  const membros = (party.members ?? []).filter(a => a.type === "character");
  for (const a of membros) {
    const atuais = a.items.filter(i => ehMarcador(i) && i.getFlag(MODULO, "pesoDe")?.party === party.id);
    const lista = quer[a.id] ?? [];
    const apagar = atuais.filter(m => !lista.some(b => b.bolsaId === m.getFlag(MODULO, "pesoDe").bolsa)).map(m => m.id);
    if (apagar.length) await a.deleteEmbeddedDocuments("Item", apagar, { rotrPeso: true });
    const criar = [];
    for (const b of lista) {
      const m = atuais.find(x => x.getFlag(MODULO, "pesoDe").bolsa === b.bolsaId);
      const nome = `Carregando: ${b.nome} (do grupo)`;
      if (m) {
        if (m.name !== nome || Number(m.system?.bulk?.value ?? 0) !== b.volume) await m.update({ name: nome, "system.bulk.value": b.volume }, { rotrPeso: true });
        continue;
      }
      criar.push({
        name: nome, type: "equipment", img: b.img,
        system: {
          quantity: 1, bulk: { value: b.volume }, price: { value: {} },
          description: { value: `<p><em>Marcador das Regras da Casa.</em> ${foundry.utils.escapeHTML(b.nome)} fica no estoque do grupo, mas é ${foundry.utils.escapeHTML(a.name)} quem carrega: o Volume dela conta aqui. Para mudar quem carrega, use a ficha do grupo (aba Estoque).</p>` }
        },
        flags: { [MODULO]: { pesoDe: { party: party.id, bolsa: b.bolsaId } } }
      });
    }
    if (criar.length) await a.createEmbeddedDocuments("Item", criar, { rotrPeso: true });
  }
}

/** Marcadores não saem da ficha: jogador não move, vende nem apaga (o Mestre ativo cuida). */
function protegerMarcadores() {
  Hooks.on("preDeleteItem", (item, opcoes) => {
    if (!ehMarcador(item) || opcoes.rotrPeso) return;
    const bolsa = game.actors.get(item.getFlag(MODULO, "pesoDe").party)?.items.get(item.getFlag(MODULO, "pesoDe").bolsa);
    if (!bolsa || bolsa.getFlag(MODULO, "comQuem") !== item.actor?.id) return;
    ui.notifications.info("Esse item só marca o peso da bolsa do grupo. Para mudar quem carrega, use a ficha do grupo (aba Estoque).");
    return false;
  });
}

export function registrarPesoBolsas() {
  protegerMarcadores();
  const doEstoque = (item) => item.parent?.type === "party" && item.type === "backpack";
  Hooks.on("createItem", (item) => { if (doEstoque(item)) sincronizarPesos(item.parent); });
  Hooks.on("deleteItem", (item) => { if (doEstoque(item)) sincronizarPesos(item.parent); });
  Hooks.on("updateItem", (item, mud) => {
    if (!doEstoque(item)) return;
    if (foundry.utils.hasProperty(mud, `flags.${MODULO}`) || foundry.utils.hasProperty(mud, `flags.-=${MODULO}`) || foundry.utils.hasProperty(mud, "name") || foundry.utils.hasProperty(mud, "system.bulk")) sincronizarPesos(item.parent);
  });
  Hooks.on("updateActor", (a, mud) => { if (a.type === "party" && foundry.utils.hasProperty(mud, "system.details.members")) sincronizarPesos(a); });
  for (const p of game.actors.filter(a => a.type === "party")) sincronizarPesos(p);
}
