// =============================================================================
// Caderno da Cidade — dados (configuração do mundo "cidades"; só o Mestre grava)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNPC, todosNPCs } from "../conhecidos/dados.js";
import { todasLojas } from "../lojas/dados.js";
import {
  atoresNoTexto, lojasNoTexto, permissaoLiberada, fotoPermissao, ninguemConhece,
  localNovo, numeroDoNome, tipoPeloNome, cadernoNovo
} from "./regras.js";

export function registrarDadosCidades(aoMudar) {
  game.settings.register(MODULO, "cidades", {
    scope: "world", config: false, type: Object, default: { cadernos: [] },
    onChange: () => aoMudar?.()
  });
}

export const dados = () => game.settings.get(MODULO, "cidades") ?? { cadernos: [] };
export const cadernos = () => dados().cadernos ?? [];
export const caderno = (id) => cadernos().find(c => c.id === id) ?? null;
export function acharLocal(localId) {
  for (const c of cadernos()) {
    const l = (c.locais ?? []).find(x => x.id === localId);
    if (l) return { caderno: c, local: l };
  }
  return null;
}

/** Muda os dados com uma função sobre uma cópia e grava (só Mestre). */
export async function mudar(fn) {
  if (!game.user.isGM) throw new Error("Só o Mestre altera o caderno da cidade.");
  const d = foundry.utils.deepClone(dados());
  d.cadernos ??= [];
  const r = await fn(d);
  await game.settings.set(MODULO, "cidades", d);
  return r;
}

export async function mudarLocal(localId, fn) {
  return mudar(d => {
    for (const c of d.cadernos) {
      const l = (c.locais ?? []).find(x => x.id === localId);
      if (l) return fn(l, c);
    }
  });
}

export async function criarCaderno(nome, mapa = "") {
  const id = foundry.utils.randomID(10);
  await mudar(d => { d.cadernos.push({ ...cadernoNovo(id, nome), mapa }); });
  return id;
}

// ---- Importar diários como locais ---------------------------------------------
/** Diários de uma pasta (com as subpastas). */
export function diariosDaPasta(pasta) {
  const lista = [...(pasta?.contents ?? [])].filter(d => d.documentName === "JournalEntry");
  for (const f of pasta?.children ?? []) lista.push(...diariosDaPasta(f.folder ?? f));
  return lista;
}

/** Cria locais para os diários (ou páginas) que ainda não estão no caderno. Devolve quantos entraram. */
export async function importarLocais(cadernoId, docs) {
  let novos = 0;
  await mudar(d => {
    const c = d.cadernos.find(x => x.id === cadernoId);
    if (!c) return;
    c.locais ??= [];
    for (const doc of docs) {
      if (c.locais.some(l => l.diarioUuid === doc.uuid)) continue;
      const { numero, nome } = numeroDoNome(doc.name);
      const l = localNovo(foundry.utils.randomID(10), { diarioUuid: doc.uuid, nome, numero, tipo: tipoPeloNome(nome) });
      l.auto = ligacoesAuto(doc);
      c.locais.push(l);
      novos++;
    }
  });
  return novos;
}

/**
 * Importa os alfinetes de diário (Notes) de uma cena: cada um vira um local já no lugar.
 * Local que já existe (mesmo diário) só ganha a posição, se ainda estava fora do mapa.
 * usarFundo: o fundo da cena vira a imagem do mapa. Devolve { novos, posicionados, mapa }.
 */
export async function importarDaCena(cadernoId, scene, usarFundo = true) {
  const d = scene.dimensions ?? scene.getDimensions?.();
  const nivel0 = scene.levels?.contents?.[0] ?? scene.levels?.[0] ?? scene.initialLevel ?? null;
  const fundo = scene.background?.src || nivel0?.background?.src || scene.img || "";
  const res = { novos: 0, posicionados: 0, mapa: false, semDiario: 0 };
  const pontos = [];
  for (const n of scene.notes ?? []) {
    const entry = n.entryId ? game.journal.get(n.entryId) : null;
    const doc = entry && n.pageId ? (entry.pages.get(n.pageId) ?? entry) : entry;
    if (!doc) { res.semDiario++; continue; }
    const x = d?.sceneWidth ? (n.x - d.sceneX) / d.sceneWidth : null;
    const y = d?.sceneHeight ? (n.y - d.sceneY) / d.sceneHeight : null;
    const ok = (v) => v != null && v >= 0 && v <= 1;
    pontos.push({ doc, x: ok(x) ? x : null, y: ok(y) ? y : null, texto: n.text });
  }
  await mudar(dd => {
    const c = dd.cadernos.find(x => x.id === cadernoId);
    if (!c) return;
    c.locais ??= [];
    if (usarFundo && fundo && (!c.mapa || c.mapa !== fundo)) { c.mapa = fundo; res.mapa = true; }
    for (const p of pontos) {
      let l = c.locais.find(x => x.diarioUuid === p.doc.uuid);
      if (!l) {
        const { numero, nome } = numeroDoNome(p.doc.name);
        l = localNovo(foundry.utils.randomID(10), { diarioUuid: p.doc.uuid, nome, numero, tipo: tipoPeloNome(nome) });
        l.auto = ligacoesAuto(p.doc);
        c.locais.push(l);
        res.novos++;
      }
      if (l.x == null && p.x != null) { l.x = p.x; l.y = p.y; res.posicionados++; }
    }
  });
  return res;
}

/** Pastas de diários do mundo, com o caminho ("Sandpoint › Locais"). */
export function pastasDeDiarios() {
  const caminho = (f) => (f.folder ? `${caminho(f.folder)} › ` : "") + f.name;
  return game.folders.filter(f => f.type === "JournalEntry")
    .map(f => ({ id: f.id, nome: caminho(f), qtd: diariosDaPasta(f).length }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

// ---- Ligações automáticas (calculadas no Mestre e guardadas) --------------------
function textoDoDiario(doc) {
  if (!doc) return "";
  const paginas = doc.documentName === "JournalEntryPage" ? [doc] : [...(doc.pages ?? [])];
  return paginas.filter(p => p.type === "text").map(p => p.text?.content ?? "").join("\n");
}

/** Pessoas e lojas ligadas ao diário: links de NPC no texto, cartões cuja loja aponta para o diário, lojas desses NPCs. */
export function ligacoesAuto(doc) {
  if (!doc) return { pessoas: [], lojas: [] };
  const texto = textoDoDiario(doc);
  const raiz = doc.documentName === "JournalEntryPage" ? doc.parent?.uuid : doc.uuid;
  const pessoas = atoresNoTexto(texto).filter(id => lerNPC(id));
  for (const n of Object.values(todosNPCs())) {
    const pag = n.loja?.paginaUuid ?? "";
    if (pag && (pag === doc.uuid || (raiz && pag.startsWith(raiz))) && !pessoas.includes(n.id)) pessoas.push(n.id);
  }
  const lojas = lojasNoTexto(texto), ligada = (doc.documentName === "JournalEntryPage" ? doc.parent : doc)?.getFlag?.(MODULO, "loja");
  if (ligada && !lojas.includes(ligada) && todasLojas().some(c => c.id === ligada)) lojas.push(ligada);
  const idDe = (uuid) => String(uuid ?? "").split(".").pop();
  for (const cat of todasLojas()) {
    if (lojas.includes(cat.id)) continue;
    if (cat.lojistaUuid && pessoas.includes(idDe(cat.lojistaUuid))) lojas.push(cat.id);
  }
  for (const id of pessoas) {
    const c = lerNPC(id)?.loja?.catalogo;
    if (c && !lojas.includes(c)) lojas.push(c);
  }
  return { pessoas, lojas };
}

/** Mestre: recalcula as ligações automáticas de um caderno (grava só se mudou). */
export async function atualizarLigacoes(cadernoId) {
  if (!game.user.isGM) return false;
  const c = caderno(cadernoId);
  if (!c) return false;
  const novas = {};
  for (const l of c.locais ?? []) {
    const doc = l.diarioUuid ? fromUuidSync(l.diarioUuid) : null;
    if (!doc) continue;
    const a = ligacoesAuto(doc);
    if (JSON.stringify(a) !== JSON.stringify(l.auto ?? {})) novas[l.id] = a;
  }
  if (!Object.keys(novas).length) return false;
  await mudar(d => {
    const cc = d.cadernos.find(x => x.id === cadernoId);
    for (const l of cc?.locais ?? []) if (novas[l.id]) l.auto = novas[l.id];
  });
  return true;
}

// ---- Liberar: permissão de leitura no diário do local ---------------------------
const NIVEL = () => CONST.DOCUMENT_OWNERSHIP_LEVELS;

/** Aplica a permissão do diário conforme quem conhece; guarda a "foto" de antes para devolver. */
export async function definirQuemConhece(localId, revelado) {
  const achado = acharLocal(localId);
  if (!achado) return;
  const l = achado.local;
  const doc = l.diarioUuid ? await fromUuid(l.diarioUuid) : null;
  let foto = l.foto ?? null;
  if (doc) {
    if (!foto) foto = { doc: fotoPermissao(doc.ownership), pai: doc.documentName === "JournalEntryPage" ? fotoPermissao(doc.parent.ownership) : null };
    const ver = NIVEL().OBSERVER, limitado = NIVEL().LIMITED;
    if (ninguemConhece(revelado)) {
      await doc.update({ ownership: { default: foto.doc.default, ...foto.doc.usuarios } }, { diff: false, recursive: false });
      if (foto.pai) await doc.parent.update({ ownership: { default: foto.pai.default, ...foto.pai.usuarios } }, { diff: false, recursive: false });
      foto = null;
    } else {
      await doc.update({ ownership: permissaoLiberada(foto.doc, revelado, ver) }, { diff: false, recursive: false });
      // Página liberada precisa do diário pelo menos "limitado" para aparecer
      if (foto.pai) await doc.parent.update({ ownership: permissaoLiberada(foto.pai, revelado, limitado) }, { diff: false, recursive: false });
    }
  }
  await mudarLocal(localId, (x) => { x.revelado = { todos: !!revelado.todos, usuarios: [...new Set(revelado.usuarios ?? [])] }; x.foto = foto; });
}
