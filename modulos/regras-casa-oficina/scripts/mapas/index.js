// Oficina de mapas — ligação com o Foundry.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { registrarNevoa } from "./nevoa.js";
import { registrarGrossas, refazer } from "./grossas.js";
import { registrarPesado } from "./pesado.js";
import { abrirMapas, cenaMudou, painelAberto, carimbar, soltar } from "./janela.js";
import { registrarPacote, levarMapa, trazerMapa, receberPacote } from "./pacote-janela.js";
import { registrarEstoque, abrirEstoque } from "./galeria.js";
import { registrarLuzes } from "./pecas.js";
import { TIPOS, tipoDe, porTipo } from "./ambiente.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";

export function registrarMapasInit() {
  registrarNevoa(); registrarPesado(); registrarPacote(); registrarEstoque({ carimbar, soltar }); registrarLuzes();
  Hooks.once("setup", registrarGrossas);
  Hooks.on("getSceneControlButtons", (controles) => {
    if (!game.user.isGM) return;
    const b = () => ({ name: "rotrMapas", title: "Oficina de mapas (névoa, paredes, remendos)", icon: "fa-solid fa-map", button: true, visible: true, onChange: () => abrirMapas() });
    const g = controles.walls; if (g?.tools) g.tools.rotrMapas = { ...b(), order: Object.keys(g.tools).length + 1 };
  });
  Hooks.on("canvasReady", cenaMudou);
  Hooks.on("canvasPan", foundry.utils.throttle(() => painelAberto()?.f.pintar(), 60)); // as linhas mantêm a grossura na tela
  // Remendo travado (cadeado) não é apagado sem querer, nem pela camada de blocos do Foundry
  Hooks.on("preDeleteTile", (t, op) => {
    if (!t.locked || op?.rotrMapas || !t.getFlag(MODULO, "remendo")) return;
    ui.notifications.warn(`${t.getFlag(MODULO, "remendo")} está travado. Destrave no cadeado da Oficina de mapas para apagar.`); return false;
  });
  // Mudança feita com as ferramentas do Foundry: o próximo Ctrl+Z é dele
  for (const d of ["Wall", "Tile"]) for (const h of ["create", "update", "delete"]) Hooks.on(`${h}${d}`, (doc, ...a) => {
    const uid = a.at(-1), op = a.at(-2), p = painelAberto(); if (!p || doc.parent?.id !== canvas.scene?.id) return;
    if (d === "Wall") p.f.esquecerPontos(); if (uid === game.user.id && !op?.rotrMapas && !(h === "update" && "ds" in a[0])) p.nativo = true;
  });
  for (const h of ["createTile", "deleteTile", "updateTile"]) Hooks.on(h, (t) => { if (t.parent?.id === canvas.scene?.id && t.getFlag?.(MODULO, "remendo") && !painelAberto()?.ocupado) painelAberto()?.render(); });
}
export const registrarMapasReady = () => ({ abrir: abrirMapas, estoque: abrirEstoque, refazerParedes: () => refazer(canvas.scene), levar: levarMapa, trazer: trazerMapa, receber: receberPacote, ...(ligada("luzCena") ? { ambiente: { TIPOS, de: tipoDe, por: porTipo } } : {}) });
