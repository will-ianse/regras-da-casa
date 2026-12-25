// =============================================================================
// Quadro de missões — regras puras (sem Foundry): moedas, estados, ordem,
// o que os jogadores podem ver.
// =============================================================================

import { numero } from "../../../rotr-sistemas-casa/scripts/calendario/regras.js";

export const FOLHAS = {
  pergaminho: "Pergaminho", papel: "Papel", couro: "Couro", papiro: "Papiro", tabua: "Tábua de madeira"
};
export const FUNDOS = { cortica: "Cortiça", madeira: "Madeira", pedra: "Pedra" };
export const ESTADOS = {
  aberta: { nome: "Disponível", icone: "fa-scroll" },
  aceita: { nome: "Aceita", icone: "fa-handshake" },
  concluida: { nome: "Concluída", icone: "fa-circle-check" },
  falhou: { nome: "Falhou", icone: "fa-circle-xmark" }
};
export const ENCERRADAS = ["concluida", "falhou"];
/** Campos que os jogadores nunca recebem. */
export const SO_MESTRE = ["notas", "guia", "dificuldade", "oculta"];

// ---- Moedas (tudo em pc) ------------------------------------------------------
const VALOR = { pl: 1000, po: 100, pp: 10, pc: 1 };
/** "2 po 5 pp" → 250. Número solto vale po. */
export function lerMoedas(texto) {
  const t = String(texto ?? "").toLowerCase().replace(/,/g, ".");
  let total = 0, achou = false;
  for (const [, n, u] of t.matchAll(/(\d+(?:\.\d+)?)\s*(pl|po|pp|pc)\b/g)) { total += Number(n) * VALOR[u]; achou = true; }
  if (!achou) { const n = t.match(/^\s*(\d+(?:\.\d+)?)\s*$/); if (n) total = Number(n[1]) * 100; }
  return Math.round(total);
}
export function textoMoedas(cp) {
  cp = Math.max(0, Math.round(Number(cp) || 0));
  const po = Math.floor(cp / 100), pp = Math.floor((cp % 100) / 10), pc = cp % 10;
  return [po && `${po} po`, pp && `${pp} pp`, pc && `${pc} pc`].filter(Boolean).join(" ");
}
export function dividir(cp, n) {
  if (!n || n < 1) return { parte: 0, sobra: cp };
  const parte = Math.floor(cp / n);
  return { parte, sobra: cp - parte * n };
}

// ---- Recompensas ----------------------------------------------------------------
export const recompensaVazia = (id = "r1") => ({ id, moedas: 0, itens: [], texto: "" });
export function escalar(r, vezes = 1) {
  const v = Math.max(1, Math.floor(vezes) || 1);
  return { ...r, moedas: (r.moedas ?? 0) * v, itens: (r.itens ?? []).map(i => ({ ...i, qtd: (i.qtd ?? 1) * v })) };
}
export function textoRecompensa(r) {
  if (!r) return "";
  return [textoMoedas(r.moedas), ...(r.itens ?? []).map(i => (i.qtd ?? 1) > 1 ? `${i.qtd}× ${i.nome}` : (i.nome ?? "")), r.texto?.trim()]
    .filter(Boolean).join(", ");
}

// ---- Novos ------------------------------------------------------------------------
export const muralNovo = (id, nome, ordem = 0) => ({ id, nome: nome || "Mural", fundo: "", fundoTipo: "cortica", folha: "pergaminho", aberto: false, estado: "oculto", ordem });
/** Estados do mural para os jogadores. */
export const ESTADOS_MURAL = {
  aberto: "Aberto — os jogadores veem tudo o que está visível",
  fechado: "Fechado — os jogadores só veem as missões que aceitaram",
  oculto: "Escondido — os jogadores não veem o mural (em preparo)"
};
export const estadoMural = (mu) => (mu?.estado && ESTADOS_MURAL[mu.estado]) ? mu.estado : (mu?.aberto ? "aberto" : "oculto");
export const ehAviso = (m) => m?.tipo === "aviso";
export const missaoNova = (id, mural, ordem = 0, tipo = "missao") => ({
  id, mural, ordem, tipo: tipo === "aviso" ? "aviso" : "missao", titulo: tipo === "aviso" ? "Novo aviso" : "Nova missão", resumo: "", texto: "", img: "", folha: "",
  quem: { nome: "", img: "", npcId: "" }, local: "", nivel: "", prazo: "", prazoDia: null, prazoDiaOculto: false,
  livre: false, recompensas: tipo === "aviso" ? [] : [recompensaVazia()], estado: "aberta", aceitaPor: [], entregas: 0,
  oculta: true, guia: null, notas: "", dificuldade: "", criado: 0, atualizado: 0
});

// ---- Ver e ordenar ----------------------------------------------------------------
export const folhaDe = (m, mural) => (m?.folha && FOLHAS[m.folha]) ? m.folha : (mural?.folha && FOLHAS[mural.folha] ? mural.folha : "pergaminho");

export function ordenadas(missoes, muralId) {
  return Object.values(missoes ?? {}).filter(m => m.mural === muralId)
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || String(a.titulo).localeCompare(String(b.titulo)));
}
export const muraisOrdenados = (murais) => Object.values(murais ?? {}).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));

/** Põe `movido` antes de `alvo` (alvo nulo: no fim). */
export function reordenar(ids, movido, alvo) {
  const lista = ids.filter(i => i !== movido);
  const pos = alvo ? lista.indexOf(alvo) : -1;
  lista.splice(pos < 0 ? lista.length : pos, 0, movido);
  return lista;
}

/** Filtros da grade: encerradas e "minhas missões" (ids dos personagens do jogador). */
export function visivel(m, { encerradas = false, minhas = false, meus = [], tipo = "tudo", fechado = false } = {}) {
  if (fechado) minhas = true;
  if (tipo === "missoes" && ehAviso(m)) return false;
  if (tipo === "avisos" && !ehAviso(m)) return false;
  if (!encerradas && ENCERRADAS.includes(m.estado)) return false;
  if (minhas && !(m.aceitaPor ?? []).some(q => q.tipo === "grupo" || meus.includes(q.id))) return false;
  return true;
}

/** Inclinação do pergaminho no mural (fixa por missão), entre -2,5° e 2,5°. */
export function inclinacao(id) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 51) - 25) / 10;
}

/** O que vai para os jogadores: murais abertos, missões não ocultas, sem campos do Mestre. */
export function projecaoPublica(d) {
  const murais = {}, missoes = {};
  for (const mu of Object.values(d?.murais ?? {})) {
    const estado = estadoMural(mu);
    if (estado === "oculto") continue;
    murais[mu.id] = { ...mu, estado };
    delete murais[mu.id].nivelOculto;
  }
  for (const m of Object.values(d?.missoes ?? {})) {
    if (m.oculta || !murais[m.mural]) continue;
    // mural fechado: só o que alguém aceitou (cada jogador filtra o que é dele)
    if (murais[m.mural].estado === "fechado" && (m.tipo === "aviso" || !(m.aceitaPor ?? []).length)) continue;
    const c = { ...m };
    if (m.nivelOculto || d.murais[m.mural]?.nivelOculto) delete c.nivel;
    delete c.nivelOculto;
    if (m.prazoDiaOculto) delete c.prazoDia;
    delete c.prazoDiaOculto;
    for (const k of SO_MESTRE) delete c[k];
    missoes[m.id] = c;
  }
  return { murais, missoes };
}

// ---- Estados ----------------------------------------------------------------------
const mesmo = (a, b) => a.tipo === b.tipo && a.id === b.id;
export function aceitar(m, quem) {
  const aceitaPor = [...(m.aceitaPor ?? [])];
  if (!aceitaPor.some(q => mesmo(q, quem))) aceitaPor.push({ tipo: quem.tipo, id: quem.id, nome: quem.nome });
  return { ...m, aceitaPor, estado: m.livre ? (m.estado === "falhou" ? "aberta" : m.estado) : "aceita" };
}
export const largar = (m, quem) => {
  const aceitaPor = (m.aceitaPor ?? []).filter(q => !mesmo(q, quem));
  return { ...m, aceitaPor, estado: m.estado === "aceita" && !aceitaPor.length ? "aberta" : m.estado };
};
export function concluir(m, vezes = 1) {
  if (m.livre) return { ...m, estado: "aberta", entregas: (m.entregas ?? 0) + Math.max(1, Math.floor(vezes) || 1) };
  return { ...m, estado: "concluida" };
}
export function mudarEstado(m, estado) {
  if (!ESTADOS[estado]) throw new Error(`estado inválido: ${estado}`);
  return { ...m, estado };
}

// ---- Prazo com data (o dia do prazo ainda vale; vence quando ele termina) ------------
const correndo = (m) => !!m?.prazoDia && !ENCERRADAS.includes(m.estado);
/** Quanto falta: { faltam, texto, classe }. Encerrada ou sem data: null. */
export function prazoDe(m, hoje) {
  if (!correndo(m) || !hoje) return null; const n = numero(m.prazoDia) - numero(hoje);
  return { faltam: n, texto: n > 1 ? `faltam ${n} dias` : n === 1 ? "vence amanhã" : n === 0 ? "vence hoje" : n === -1 ? "venceu ontem" : `venceu há ${-n} dias`, classe: n < 0 ? "venceu" : n <= 3 ? "perto" : "" };
}
/** Missões cujo dia de prazo terminou ao passar de "de" para "ate". */
export const venceram = (missoes, de, ate) => Object.values(missoes ?? {}).filter(m => correndo(m) && numero(m.prazoDia) >= numero(de) && numero(m.prazoDia) < numero(ate));

// ---- Posição livre no mural -------------------------------------------------------
export const TAM = { w: 220, h: 200 };
/** Lugar padrão (missão que o Mestre ainda não moveu): grade pela ordem. */
export function posicaoAuto(i, colunas = 4) {
  const c = Math.max(1, colunas);
  return { x: 24 + (i % c) * (TAM.w + 24), y: 28 + Math.floor(i / c) * (TAM.h + 28), w: TAM.w, h: TAM.h };
}
export function limitarCaixa({ x, y, w, h }) {
  const lim = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v) || 0)));
  return { x: lim(x, 0, 20000), y: lim(y, 0, 20000), w: lim(w, 140, 900), h: lim(h, 110, 900) };
}

// ---- Importar (JSON escrito à mão ou por outro Claude) -------------------------------
const txt = (v, max = 20000) => String(v ?? "").trim().slice(0, max);
/** Converte uma missão do JSON de importação nos campos do quadro (sem resolver nomes no Foundry). */
export function normalizarImportada(o = {}) {
  const lista = Array.isArray(o.recompensas) ? o.recompensas : (o.recompensa ? [o.recompensa] : []);
  const recompensas = lista.map((r, i) => ({
    id: `r${i + 1}`,
    moedas: typeof r?.moedas === "number" ? Math.round(r.moedas * 100) : lerMoedas(r?.moedas),
    itens: (r?.itens ?? []).map(it => typeof it === "string" ? { nome: it, qtd: 1 } : { nome: txt(it?.nome, 200), uuid: txt(it?.uuid, 300), qtd: Math.max(1, Math.floor(Number(it?.qtd) || 1)) })
      .filter(it => it.nome || it.uuid),
    texto: txt(r?.texto, 300)
  }));
  const quem = typeof o.quem === "object" && o.quem ? o.quem.nome : o.quem;
  const guia = typeof o.guia === "object" && o.guia ? o.guia.nome : o.guia;
  return {
    id: txt(o.id, 40), tipo: o.tipo === "aviso" ? "aviso" : "missao", mural: txt(o.mural, 200), titulo: txt(o.titulo, 200) || "Sem título", resumo: txt(o.resumo, 200), texto: txt(o.texto),
    local: txt(o.local, 200), nivel: txt(o.nivel, 20), prazo: txt(o.prazo, 200), prazoDias: Number.isFinite(o.prazoDias) ? Math.max(0, Math.round(o.prazoDias)) : null, img: txt(o.img, 500),
    folha: FOLHAS[o.folha] ? o.folha : "", livre: !!o.livre, nivelOculto: !!o.nivelOculto, oculta: o.escondida !== false,
    quemNome: txt(quem, 200), guiaNome: txt(guia, 300), notas: txt(o.notas), dificuldade: txt(o.dificuldade, 300),
    recompensas: recompensas.length || o.tipo === "aviso" ? recompensas : [recompensaVazia()]
  };
}

/** Quanto o conteúdo do quadro cresce com a janela (largura padrão 1040 px). */
export const LARGURA_PADRAO = 1040;
export function escalaJanela(largura) {
  const f = (Number(largura) || LARGURA_PADRAO) / LARGURA_PADRAO;
  return Math.round(Math.min(2.5, Math.max(0.6, f)) * 1000) / 1000;
}
