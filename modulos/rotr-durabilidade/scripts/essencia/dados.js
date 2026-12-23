// =============================================================================
// Pedras de Essência — Leitura dos dados efetivos de uma criatura
// Camadas (a de cima vence):
//   1. Personalização "só este token"   (flag no TokenDocument)
//   2. Configuração da ficha base       (flag no Actor do diretório)
//   3. Palavra-chave nas Notas Privadas  ([essencia: tenente | pecado: ira])
//   4. Catálogo dos Livros 1 e 2         (pelo nome da ficha)
//   5. Sugestão automática               (traços, raridade, habilidades)
// =============================================================================

import { MODULO, DENSIDADES, AFINIDADES, PECADOS, PERICIAS, MODOS, calcularPedra } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { extrairResumo, sugerir } from "./sugestao.js";
import { buscarNoCatalogo } from "../pontes/essencia-catalogo.js";

export const CAMPOS = [
  "densidade", "afinidade", "matriz", "pecado", "pecadoTipo",
  "propriedades", "bonusManual", "modo", "pericia", "periciaSecundaria"
];
const FLAG = "essencia";

/** Resolve token e ator-base a partir de um Actor, Token ou TokenDocument. */
export function resolverAlvo(alvo) {
  let tokenDoc = null, actor = null;
  if (alvo?.documentName === "Token") tokenDoc = alvo;
  else if (alvo?.document?.documentName === "Token") tokenDoc = alvo.document;
  else if (alvo?.documentName === "Actor") {
    actor = alvo;
    if (alvo.isToken) tokenDoc = alvo.token;
  }
  const actorEfetivo = tokenDoc?.actor ?? actor;
  const base = (actorEfetivo && game.actors.get(actorEfetivo.id)) ?? actorEfetivo;
  return { tokenDoc, actor: actorEfetivo, base };
}

export function lerFlags(doc) {
  return foundry.utils.deepClone(doc?.getFlag?.(MODULO, FLAG) ?? {});
}

// ---- Palavra-chave nas Notas Privadas --------------------------------------
// Exemplo: [essencia: tenente | pecado: ira | afinidade: alta | pericia: sobrevivencia]
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function lerPalavraChave(actor) {
  const texto = String(actor?.system?.details?.privateNotes ?? "").replace(/<[^>]+>/g, " ");
  const m = texto.match(/\[\s*essencia\s*:([^\]]*)\]/i);
  if (!m) return {};
  const partes = (`densidade:${m[1]}`).split("|").map(p => p.split(":").map(norm));
  const out = {};
  for (const [chave, valor] of partes) {
    if (!chave || !valor) continue;
    if (chave === "densidade") {
      const k = Object.keys(DENSIDADES).find(d => norm(d) === valor.replace(/[^a-z]/g, "")
        || norm(DENSIDADES[d].label).startsWith(valor));
      if (k) out.densidade = k;
    } else if (chave === "afinidade") {
      const k = Object.keys(AFINIDADES).find(a => norm(a) === valor);
      if (k) out.afinidade = k;
    } else if (chave === "pecado") {
      if (["nao", "não", "nenhum"].includes(valor)) out.pecado = false;
      else {
        const p = PECADOS.find(x => norm(x) === valor);
        out.pecado = true;
        if (p) out.pecadoTipo = p;
      }
    } else if (chave === "pericia" || chave === "secundaria") {
      const k = Object.keys(PERICIAS).find(s => s === valor || norm(PERICIAS[s]) === valor);
      if (k) out[chave === "pericia" ? "pericia" : "periciaSecundaria"] = k;
    } else if (chave === "modo") {
      const k = Object.keys(MODOS).find(x => x === valor);
      if (k) out.modo = k;
    }
  }
  return out;
}

/**
 * Junta as camadas. Retorna os valores efetivos, de onde veio cada um,
 * e a pedra calculada.
 */
export function lerEssencia(alvo) {
  const { tokenDoc, actor, base } = resolverAlvo(alvo);
  const resumo = extrairResumo(actor);
  const sugestao = sugerir(resumo);
  const chave = lerPalavraChave(actor);
  const usarCatalogo = game.settings.get(MODULO, "usarCatalogo");
  const achado = usarCatalogo ? buscarNoCatalogo(actor?.name, base?.name, tokenDoc?.name) : null;
  const catalogo = achado ? achado.dados : {};
  const flagsBase = lerFlags(base);
  const flagsToken = tokenDoc ? lerFlags(tokenDoc) : {};

  const efetivo = {}, fonte = {};
  for (const c of CAMPOS) {
    if (flagsToken[c] !== undefined) { efetivo[c] = flagsToken[c]; fonte[c] = "token"; }
    else if (flagsBase[c] !== undefined) { efetivo[c] = flagsBase[c]; fonte[c] = "base"; }
    else if (chave[c] !== undefined) { efetivo[c] = chave[c]; fonte[c] = "notas"; }
    else if (catalogo[c] !== undefined) { efetivo[c] = catalogo[c]; fonte[c] = "catalogo"; }
    else { efetivo[c] = sugestao[c]; fonte[c] = "auto"; }
  }

  const pedra = calcularPedra({
    nivelBase: resumo.nivelBase,
    ajuste: resumo.ajuste,
    densidade: efetivo.densidade,
    afinidade: efetivo.afinidade,
    propriedades: efetivo.propriedades,
    bonusManual: efetivo.bonusManual,
    pecado: efetivo.pecado
  });

  return { tokenDoc, actor, base, resumo, sugestao, chave, catalogo, catalogoNome: achado?.chave ?? null, flagsBase, flagsToken, efetivo, fonte, pedra };
}

/** Grava (substitui) a configuração de uma camada. Campos ausentes = herdar. */
export async function gravarFlags(doc, dados) {
  const limpo = {};
  for (const c of CAMPOS) if (dados[c] !== undefined) limpo[c] = dados[c];
  await doc.unsetFlag(MODULO, FLAG);
  if (Object.keys(limpo).length) await doc.setFlag(MODULO, FLAG, limpo);
}
