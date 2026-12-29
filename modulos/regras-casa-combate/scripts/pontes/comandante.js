// Regras da Casa — ponte com o PF2e Commanderer (módulo de outro autor, instalado à parte).
// Ele só põe o botão em fichas novas do Foundry; a ficha de personagem do PF2e é do tipo antigo. Aqui entra o botão que falta.
import { acaoRapida } from "../../../rotr-sistemas-casa/scripts/acao-rapida.js";
const outro = () => game.modules.get("pf2e-commanderer"), ehComandante = (a) => a?.type === "character" && (a.class?.slug === "commander" || a.items.some(i => i.slug === "commander-dedication"));

acaoRapida({ id: "comandante", nome: "Comandante", img: "icons/sundry/flags/banner-flag-white.webp", dica: "Estandarte, esquadrão e táticas.", vale: (a) => !!outro()?.active && !!outro().api?.open && ehComandante(a), abrir: (a) => outro().api.open(a) });
Hooks.on("getActorSheetHeaderButtons", (ficha, botoes) => {
  if (!outro()?.active || !outro().api?.open || !ficha.actor?.isOwner || !ehComandante(ficha.actor)) return;
  botoes.unshift({ label: "Comandante", class: "rotr-comandante", icon: "fa-solid fa-flag", onclick: () => outro().api.open(ficha.actor) });
});
