// Luz por tipo de cena — contas puras. Escuridão do Foundry: 0 é dia claro, 1 é noite fechada.
// No PF2e: até 0,25 é luz plena; até 0,75, penumbra; daí para cima, escuridão.
export const TIPOS = {
  nada: { nome: "Não mexer na luz" },
  mapa: { nome: "Mapa (sempre claro)", nivel: 0, global: true },
  ar: { nome: "Ao ar livre (segue a hora)", segue: true, global: true },
  janelas: { nome: "Construção com janelas (de dia, penumbra)", segue: true, global: true, cobre: true, dentro: true },
  fechada: { nome: "Construção fechada (sempre escura)", nivel: 1, global: false, dentro: true },
  sub: { nome: "Subterrâneo (sempre escuro)", nivel: 1, global: false, dentro: true }
};
/** Modos do efeito de região do Foundry. */
const TROCA = 0, ESCURECE = 2;
export const LUZES = { escuro: { nome: "Escuro (tudo fechado)", mode: TROCA, modifier: 1 }, janelas: { nome: "Janelas (de dia, penumbra)", mode: ESCURECE, modifier: .4 }, aceso: { nome: "Aceso (luz de dentro)", mode: TROCA, modifier: .2 } };
/** A escuridão num interior, dada a de fora. */
export const nivelDentro = (luz, fora) => { const l = LUZES[luz]; return l.mode === TROCA ? l.modifier : 1 - (1 - fora) * (1 - l.modifier); };
/** O que muda na cena para ela virar deste tipo. */
export function mudancas(tipo) { const t = TIPOS[tipo]; if (!t || tipo === "nada") return null; return { "flags.pf2e.syncDarkness": t.segue ? "enabled" : "disabled", "environment.darknessLock": false, "environment.globalLight.enabled": t.global, ...(t.segue ? {} : { "environment.darknessLevel": t.nivel }), ...(t.dentro ? { weather: "" } : {}) }; }
