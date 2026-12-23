// =============================================================================
// Reinos Esquecidos — bênçãos e maldições (itens "feat") e avatares dos deuses
// (atores "npc"). Só cria o que falta: o que o Mestre mudou à mão fica como está.
// Para receber de novo a versão do módulo, apague a ficha e refaça o compêndio.
// =============================================================================
import { ID, PANTEOES } from "./regras.js";
import { ajuste, guardar, daMesa } from "./dados.js";

const PACKS = {
  intercessoes: { name: "intercessoes-de-faerun", label: "Bênçãos e Maldições de Faerûn", type: "Item" },
  avatares: { name: "avatares-de-faerun", label: "Avatares de Faerûn", type: "Actor" }
};
const GRAUS = ["menor", "moderada", "maior"];
export const packExtra = (k) => game.packs.get(`world.${PACKS[k].name}`) ?? null;
const ler = async () => (await fetch(`modules/${ID}/dados/extras.json?v=${game.modules.get(ID)?.version ?? Date.now()}`)).json();

export async function sincronizarExtras({ forcar = false } = {}) {
  if (!game.users.activeGM?.isSelf) return 0;
  const dados = await ler(); for (const m of await daMesa()) dados.intercessoes.push(...(m.intercessoes ?? []));
  const prontos = Object.keys(PACKS).every(packExtra);
  if (!forcar && prontos && ajuste("versaoExtras") >= dados.versao) return 0;
  let n = 0;
  for (const [k, meta] of Object.entries(PACKS)) {
    let p = packExtra(k);
    if (!p) {
      p = await foundry.documents.collections.CompendiumCollection.createCompendium({ ...meta });
      // A ficha do avatar é do Mestre: jogador não vê o compêndio
      if (k === "avatares") await p.configure({ ownership: { PLAYER: "NONE", TRUSTED: "NONE", ASSISTANT: "OWNER" } });
    }
    const tem = new Set([...(await p.getIndex())].map(i => i._id)), faltam = dados[k].filter(d => !tem.has(d._id));
    const Doc = foundry.utils.getDocumentClass(meta.type);
    if (k === "intercessoes") {
      // Uma pasta por panteão; o que já existia solto também vai para a sua
      const sem = Object.values(PANTEOES).filter(n => !p.folders.some(f => f.name === n));
      if (sem.length) await foundry.utils.getDocumentClass("Folder").createDocuments(sem.map(name => ({ name, type: "Item", sorting: "a" })), { pack: p.collection });
      const pasta = (d) => p.folders.find(f => f.name === PANTEOES[d.flags[ID].panteao])?.id ?? null;
      for (const d of faltam) d.folder = pasta(d);
      const soltos = p.index.filter(i => !i.folder).map(i => { const d = dados[k].find(x => x._id === i._id); return d && { _id: d._id, folder: pasta(d) }; }).filter(Boolean);
      if (soltos.length) await Doc.updateDocuments(soltos, { pack: p.collection });
    }
    if (faltam.length) await Doc.createDocuments(faltam, { pack: p.collection, keepId: true });
    n += faltam.length;
  }
  await guardar("versaoExtras", dados.versao);
  if (n) ui.notifications.info(`Reinos Esquecidos: ${n} bênçãos, maldições e avatares novos nos compêndios.`);
  return n;
}

/** Para o guia: { bencaos, maldicoes, avatar } da divindade, do menor para o maior. */
export async function extrasDa(id) {
  const campos = ["intercessao", "grau", "deus"].map(c => `flags.${ID}.${c}`), de = (i) => i.flags?.[ID] ?? {};
  const lista = async (k) => [...(await packExtra(k)?.getIndex({ fields: campos }) ?? [])].filter(i => de(i).deus === id);
  const itens = (await lista("intercessoes")).sort((a, b) => GRAUS.indexOf(de(a).grau) - GRAUS.indexOf(de(b).grau));
  const so = (tipo) => itens.filter(i => de(i).intercessao === tipo).map(i => ({ uuid: i.uuid, nome: de(i).grau.charAt(0).toUpperCase() + de(i).grau.slice(1) }));
  return { bencaos: so("bencao"), maldicoes: so("maldicao"), avatar: game.user.isGM ? (await lista("avatares"))[0]?.uuid ?? null : null };
}
