// =============================================================================
// Ficha do grupo — registro como ficha trocável do ator de grupo do PF2e
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { FichaGrupo, redesenharFichasGrupo } from "./ficha.js";
import { registrarSocketGrupo } from "./acoes.js";
import { registrarXpInit, registrarXpReady } from "./xp.js";
import { registrarSimbolo } from "./simbolo.js";
import { aoMudarViagem } from "../viagem/ativa.js";
import { registrarPesoBolsas, sincronizarPesos } from "./peso-bolsa.js";

export function registrarGrupoInit() {
  game.settings.register(MODULO, "heroiTroca", {
    name: "Ficha do grupo: jogadores passam pontos de herói",
    hint: "Na ficha do grupo, o jogador pode passar um ponto de herói do personagem dele para outro.",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULO, "imprimirJogadores", {
    name: "Ficha do grupo: jogadores podem imprimir o inventário",
    hint: "Mostra aos jogadores o botão de imprimir o inventário do grupo (sem preços).",
    scope: "world", config: true, type: Boolean, default: false
  });
  registrarXpInit(() => redesenharFichasGrupo());
  if (!ligada("grupo")) return;
  registrarSimbolo();
  const caminho = `modules/regras-casa-grupo/templates/grupo-item.hbs`;
  const carregar = foundry.applications.handlebars?.loadTemplates ?? globalThis.loadTemplates;
  carregar({ rgItem: caminho });
  const Atores = foundry.documents.collections?.Actors ?? globalThis.Actors;
  Atores.registerSheet(MODULO, FichaGrupo, { types: ["party"], makeDefault: false, label: "Ficha do grupo (Regras da Casa)" });
}

export function registrarGrupoReady() {
  registrarSocketGrupo(); registrarXpReady();
  registrarPesoBolsas(); aoMudarViagem(() => redesenharFichasGrupo());
  const mudou = (doc) => redesenharFichasGrupo(doc?.actor ?? doc?.parent ?? doc);
  for (const h of ["updateActor", "createItem", "updateItem", "deleteItem", "createActiveEffect", "deleteActiveEffect"]) Hooks.on(h, mudou);
  return { pesoBolsas: sincronizarPesos };
}
