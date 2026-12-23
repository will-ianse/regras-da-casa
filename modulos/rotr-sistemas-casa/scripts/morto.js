// =============================================================================
// "Morto" sempre grande sobre o token
// O Monk's Combat Details (marcar derrotado com 0 PV) põe a condição sem o ícone
// grande; aqui toda condição "morto" criada ganha o ícone grande, venha de onde vier.
// =============================================================================

import { MODULO } from "./essencia/config.js";
import { ligada } from "./partes.js";
import { deveSobreporMorto } from "./conhecidos/nome.js";

export function registrarMorto() {
  game.settings.register(MODULO, "mortoGrande", {
    name: "\"Morto\" aparece grande sobre o token",
    hint: "Quando a condição Morto entra (inclusive automática, como a do Monk's Combat Details com 0 PV), ela cobre o token inteiro, igual a quando você marca à mão.",
    scope: "world", config: true, type: Boolean, default: true
  });
  Hooks.on("preCreateActiveEffect", (effect, dados, opcoes, userId) => {
    if (userId !== game.user.id || !ligada("morto")) return;
    const ligado = game.settings.get(MODULO, "mortoGrande");
    if (deveSobreporMorto({
      statuses: effect.statuses, overlay: !!effect.getFlag?.("core", "overlay"),
      idMorto: CONFIG.specialStatusEffects.DEFEATED, ligado
    })) effect.updateSource({ "flags.core.overlay": true });
  });
}
