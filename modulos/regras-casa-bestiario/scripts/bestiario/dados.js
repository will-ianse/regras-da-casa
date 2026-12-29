// =============================================================================
// Bestiário — dados no mundo, encontros e revelação
// Configuração "bestiario" (lida por todos): só o que o grupo já sabe.
// O Mestre lê o resto direto da ficha; notas do Mestre ficam numa flag da ficha.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerEssencia } from "../pontes/essencia-dados.js";
import { ENSINA_PADRAO, chavesQueEnsina } from "./regras.js";
import { fichaDoAtor, chaveDoAtor, atorBase, itemPedra } from "./ficha.js";
import { estimar, ensinaDoLivro, chavesDoEstudo, familiaDoNome, maisVelhos, pistasDoVelho, herdar } from "./estimativas.js";

export const SOCKET = `module.${MODULO}`;
export const OPCOES_PADRAO = { ensina: ENSINA_PADRAO, combate: true, fimCombate: "off", aoAcaso: false };

export function registrarDadosBestiario(aoMudar) {
  game.settings.register(MODULO, "bestiario", {
    scope: "world", config: false, type: Object, default: { criaturas: {} }, onChange: () => aoMudar?.()
  });
  game.settings.register(MODULO, "bestiarioOpcoes", {
    scope: "world", config: false, type: Object, default: OPCOES_PADRAO, onChange: () => aoMudar?.()
  });
}

export const todas = () => game.settings.get(MODULO, "bestiario")?.criaturas ?? {};
export const entrada = (id) => todas()[id] ?? null;
export function opcoes() {
  const o = game.settings.get(MODULO, "bestiarioOpcoes") ?? {};
  return { ...OPCOES_PADRAO, ...o, ensina: { ...ENSINA_PADRAO, ...(o.ensina ?? {}) } };
}
export const souGMAtivo = () => (game.users.activeGM ? game.users.activeGM.isSelf : game.user.isGM);

// Gravações em fila: duas mudanças seguidas não se atropelam
let fila = Promise.resolve();
export function gravar(fn) {
  fila = fila.then(async () => {
    const d = foundry.utils.deepClone(game.settings.get(MODULO, "bestiario") ?? {});
    d.criaturas ??= {};
    const r = await fn(d.criaturas);
    await game.settings.set(MODULO, "bestiario", d);
    return r;
  }).catch(e => { console.error(`${MODULO} | bestiário`, e); });
  return fila;
}

const eDaChave = (e, chave) => e.chave === chave || !!e.tambem?.includes(chave);
export const acharPorChave = (chave) => Object.values(todas()).find(e => eDaChave(e, chave)) ?? null;

/** Ficha atual da criatura (Mestre): a do mundo; se apagada, a do compêndio de origem. */
export async function atorDaEntrada(e) {
  if (!e) return null;
  const noMundo = e.atorUuid && !e.atorUuid.startsWith("Compendium."); // do compêndio, fromUuidSync só traz o índice
  return (noMundo ? fromUuidSync(e.atorUuid) : null) ?? (e.atorUuid ? await fromUuid(e.atorUuid) : null)
    ?? (e.chave?.startsWith?.("Compendium.") ? await fromUuid(e.chave) : null);
}

/**
 * Registra um encontro (Mestre). Cria a entrada se for a primeira vez e revela
 * sozinho o que essa forma de encontro ensina (tabela das opções).
 */
export async function registrarEncontro(actor, forma, { tokenDoc = null, qualidade = null } = {}) {
  if (!game.user.isGM || !actor) return null;
  const chave = chaveDoAtor(actor);
  if (!chave) return null;
  const ficha = fichaDoAtor(actor);
  const ensina = opcoes().ensina;
  const chaves = chavesQueEnsina(forma, ficha, ensina);
  let pedra = null;
  if (forma === "extraida" && (ensina.extraida ?? []).includes("pedra")) {
    try { pedra = itemPedra(lerEssencia(tokenDoc ?? actor), qualidade); } catch (e) { console.warn(`${MODULO} | pedra`, e); }
  }
  return gravar((cs) => {
    let e = Object.values(cs).find(x => eDaChave(x, chave));
    if (!e) {
      e = novaEntrada(cs, chave, actor);
      const pistas = herdar(actor.name, ficha.itens, Object.values(cs)); // conhecem o mais novo da família?
      if (pistas.length) e.estimado = Object.fromEntries(pistas.map(i => [i.k, i]));
    }
    // Só estava no bestiário por um livro: agora a ficha é a do mundo
    const base = atorBase(actor)?.uuid ?? "";
    if (e.atorUuid?.startsWith("Compendium.") && base.startsWith("Actor.")) e.atorUuid = base;
    e.formas[forma] = (e.formas[forma] ?? 0) + 1;
    if (forma === "derrotada") e.derrotas = (e.derrotas ?? 0) + 1;
    for (const k of chaves) e.revelado[k] = ficha.itens.find(i => i.k === k);
    if (pedra) e.revelado.pedra = pedra;
    e.atualizado = Date.now();
    return e;
  });
}

function novaEntrada(cs, chave, actor) {
  const id = foundry.utils.randomID(12);
  return cs[id] = { id, chave, atorUuid: atorBase(actor)?.uuid ?? "", formas: {}, derrotas: 0, revelado: {}, nomeGrupo: "", notasGrupo: "", criado: Date.now() };
}

const nomeIgual = (a, b) => !!a && String(a).trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/**
 * Leitura (Mestre): cada criatura entra como "Lida em livro", com o que essa forma ensina e o resto por alto.
 * `uuids`: fichas do compêndio ou do mundo. Quem já foi lida nesse capítulo não conta de novo.
 */
export async function registrarLeitura(uuids, { origem = "", marca = "" } = {}) {
  if (!game.user.isGM) return [];
  const ensina = opcoes().ensina, prontos = [];
  const doMundo = await Promise.all(Object.values(todas()).map(async e => ({ id: e.id, nome: (await atorDaEntrada(e))?.name })));
  for (const uuid of uuids) {
    const actor = await fromUuid(uuid);
    if (actor?.documentName !== "Actor") continue;
    const chave = chaveDoAtor(actor), ficha = fichaDoAtor(actor);
    const estimado = estimar(ficha.itens, { quem: chave, origem });
    if (actor.pack && familiaDoNome(actor.name)) {
      const pack = game.packs.get(actor.pack), velhos = maisVelhos(actor.name, [...await pack.getIndex()].map(i => ({ nome: i.name, id: i._id })));
      const linhas = [];
      for (const v of velhos) linhas.push(pistasDoVelho(v.idade, fichaDoAtor(await pack.getDocument(v.id)).itens, v.id));
      linhas.forEach((txt, ordem) => estimado.push({ k: `familia:${ordem}`, bloco: "familia", txt, origem, ordem }));
    }
    prontos.push({ uuid, actor, chave, ficha, estimado });
  }
  return gravar((cs) => prontos.map(({ uuid, actor, chave, ficha, estimado }) => {
    const mesmoNome = doMundo.find(x => cs[x.id] && nomeIgual(x.nome, actor.name))?.id; // a mesma criatura vinda de outro livro do PF2e
    const e = Object.values(cs).find(x => eDaChave(x, chave)) ?? cs[mesmoNome] ?? novaEntrada(cs, chave, actor);
    if (e.chave !== chave && !e.tambem?.includes(chave)) e.tambem = [...(e.tambem ?? []), chave];
    if (uuid !== chave && !e.tambem?.includes(uuid) && e.chave !== uuid) e.tambem = [...(e.tambem ?? []), uuid];
    const nova = !e.lidoEm?.includes(marca);
    if (nova) { e.lidoEm = [...(e.lidoEm ?? []), marca]; e.formas.lida = (e.formas.lida ?? 0) + 1; }
    for (const k of ensinaDoLivro(chavesQueEnsina("lida", ficha, ensina), ficha.itens, Object.keys(CONFIG.PF2E?.creatureTypes ?? {}), chave)) if (k !== "img" || !/default-icons|mystery-man/.test(actor.img)) e.revelado[k] ??= ficha.itens.find(i => i.k === k);
    e.estimado = { ...(e.estimado ?? {}), ...Object.fromEntries(estimado.map(i => [i.k, i])) };
    e.atualizado = Date.now();
    return { id: e.id, uuid, nome: actor.name, nova };
  }));
}

/** Mestre: dá (ou tira) as estimativas de uma criatura à mão — um NPC contou, por exemplo. */
export async function estimarEntrada(id, por = true) {
  const actor = por ? await atorDaEntrada(entrada(id)) : null, ficha = actor && fichaDoAtor(actor);
  return gravar((cs) => {
    const e = cs[id]; if (!e) return;
    if (!por) delete e.estimado;
    else if (ficha) e.estimado = { ...Object.fromEntries(estimar(ficha.itens, { quem: e.chave }).map(i => [i.k, i])), ...(e.estimado ?? {}) };
    e.atualizado = Date.now();
  });
}

/** Mestre: o teste de estudo deu certo com estas criaturas → o que era por alto vira certeza. `lista` = [{ id, grau }]. */
export async function confirmarEstudo(lista, { saber = false } = {}) {
  const fichas = new Map();
  for (const { id } of lista) { const a = await atorDaEntrada(entrada(id)); if (a) fichas.set(id, fichaDoAtor(a)); }
  return gravar((cs) => {
    for (const { id, grau } of lista) {
      const e = cs[id], ficha = fichas.get(id);
      if (!e || !ficha) continue;
      for (const k of [...chavesDoEstudo(ficha.itens, e.estimado ?? {}, grau), ...(saber && ficha.itens.some(i => i.k === "saber") ? ["saber"] : [])]) e.revelado[k] ??= ficha.itens.find(i => i.k === k);
      e.estudado = Math.max(e.estudado ?? 0, grau);
      e.atualizado = Date.now();
    }
  });
}

/** Mestre: revela (copia da ficha) ou esconde as chaves. */
export async function revelar(id, chaves, mostrar = true) {
  const e = entrada(id);
  const actor = mostrar ? await atorDaEntrada(e) : null;
  const ficha = actor ? fichaDoAtor(actor) : null;
  return gravar((cs) => {
    const x = cs[id];
    if (!x) return [];
    const feitos = [];
    for (const k of chaves) {
      if (mostrar) {
        const item = ficha?.itens.find(i => i.k === k);
        if (item && !(k in x.revelado)) { x.revelado[k] = item; feitos.push(item); }
      } else if (k in x.revelado) { delete x.revelado[k]; feitos.push(k); }
    }
    x.atualizado = Date.now();
    return feitos;
  });
}

/** Mestre: grava itens já lidos da ficha da cena (o token pode ter fraqueza que a ficha original não tem). Devolve só os novos. */
export const revelarItens = (id, itens) => gravar((cs) => {
  const x = cs[id]; if (!x) return []; const novos = itens.filter(i => x.revelado[i.k]?.txt !== i.txt);
  for (const i of novos) { if (!i.k.endsWith(":_nenhuma")) delete x.revelado[`${i.bloco}:_nenhuma`]; x.revelado[i.k] = i; } if (novos.length) x.atualizado = Date.now(); return novos;
});

export const removerEntrada = (id) => gravar((cs) => { delete cs[id]; });

/** Nome e notas do grupo: o Mestre grava direto; o jogador pede pelo socket. */
export async function salvarDoGrupo(id, campo, texto) {
  if (!["nomeGrupo", "notasGrupo"].includes(campo)) return;
  const valor = String(texto ?? "").slice(0, campo === "nomeGrupo" ? 80 : 6000);
  if (game.user.isGM) return gravar((cs) => { if (cs[id]) { cs[id][campo] = valor; cs[id].atualizado = Date.now(); } });
  game.socket.emit(SOCKET, { tipo: "bestiario-grupo", id, campo, texto: valor, uid: game.user.id });
}

export function registrarSocketBestiario(extras = {}) {
  game.socket.on(SOCKET, (p) => {
    if (!p?.tipo?.startsWith?.("bestiario-") || !souGMAtivo()) return;
    if (p.tipo === "bestiario-grupo") salvarDoGrupo(p.id, p.campo, p.texto);
    else extras[p.tipo]?.(p);
  });
}

// Notas do Mestre: na ficha (os jogadores não leem)
export const notasMestre = (actor) => actor?.getFlag?.(MODULO, "bestiarioNotas") ?? "";
export const salvarNotasMestre = (actor, texto) => actor?.setFlag(MODULO, "bestiarioNotas", String(texto ?? ""));
