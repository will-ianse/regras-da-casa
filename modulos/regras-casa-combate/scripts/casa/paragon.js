// =============================================================================
// Variante: Ancestralidade Paragon (Gamemastery Guide, p. 194)
// 2 talentos de ancestralidade no 1º nível e mais um em cada nível ímpar depois
// (3, 5, 7 … 19): 11 no total no 19º.
// Os espaços extras entram na PRÓPRIA seção "Talentos de Ancestralidade" da ficha
// (a lista de níveis vem de ClassPF2e#grantedFeatSlots), então o filtro pela
// ancestralidade do personagem e a busca funcionam como nos espaços normais.
// (Até a v0.56 era uma seção separada, "rotr-paragon", no fim da aba.)
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

const ANTIGA = "rotr-paragon";
const EXTRAS = [3, 7, 11, 15, 19];
const ESPACO_1 = { id: "ancestry-paragon-1", level: 1, label: "1" };

const ligado = () => { try { return !!game.settings.get(MODULO, "ancestralidadeParagon"); } catch { return false; } };

/** Junta os espaços do Paragon aos normais, em ordem de nível, sem repetir. */
export function espacosParagon(normais = []) {
  const nivel = (s) => (typeof s === "object" ? s.level : Number(s));
  const tem = new Set(normais.map(nivel));
  return [...normais, ESPACO_1, ...EXTRAS.filter(n => !tem.has(n))].sort((a, b) => nivel(a) - nivel(b));
}

function remendarClasse() {
  const proto = CONFIG.PF2E?.Item?.documentClasses?.class?.prototype;
  const desc = proto && Object.getOwnPropertyDescriptor(proto, "grantedFeatSlots");
  if (!desc?.get) return console.warn(`${MODULO} | Paragon: não achei ClassPF2e#grantedFeatSlots`);
  Object.defineProperty(proto, "grantedFeatSlots", {
    ...desc,
    get() {
      const s = desc.get.call(this);
      return ligado() ? { ...s, ancestry: espacosParagon(s.ancestry) } : s;
    }
  });
}

function refazerFichas() {
  for (const a of game.actors.filter(a => a.type === "character")) { a.reset(); if (a.sheet?.rendered) a.sheet.render(); }
}

export function registrarParagonInit() {
  game.settings.register(MODULO, "ancestralidadeParagon", {
    name: "Variante: Ancestralidade Paragon",
    hint: "Cada personagem tem 2 talentos de ancestralidade no 1º nível e mais um em cada nível ímpar (11 no total no 19º; Gamemastery Guide). Os espaços aparecem na seção de talentos de ancestralidade da ficha. Desligar não apaga os talentos escolhidos: eles vão para a seção Bônus.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: refazerFichas
  });
  // Antes de os atores do mundo serem preparados
  Hooks.once("setup", remendarClasse);
}

/** Mestre: tira a seção separada das versões antigas e leva os talentos dela para os espaços novos. */
export async function sincronizarParagon() {
  if (!game.user.isGM || !(game.users.activeGM?.isSelf ?? true)) return;
  for (const a of game.actors.filter(a => a.type === "character")) {
    const mudar = a.items.filter(i => String(i.system?.location ?? "").startsWith(`${ANTIGA}-`)).map(i => {
      const n = Number(i.system.location.split("-").pop());
      return { _id: i.id, "system.location": n === 1 ? ESPACO_1.id : `ancestry-${n}` };
    });
    if (mudar.length) await a.updateEmbeddedDocuments("Item", mudar);
  }
  const atuais = game.settings.get("pf2e", "campaignFeatSections") ?? [];
  if (atuais.some(s => s.id === ANTIGA)) await game.settings.set("pf2e", "campaignFeatSections", atuais.filter(s => s.id !== ANTIGA));
}
