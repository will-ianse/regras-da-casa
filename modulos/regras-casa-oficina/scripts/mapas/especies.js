// Oficina de mapas — espécies de parede: cor, nome e o que cada uma barra.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { natureza } from "./grossas.js";

export const ESPECIES = {
  parede:    { nome: "Parede",     cor: "#ffc24a", dica: "Barra o passo e a visão", dados: {} },
  terreno:   { nome: "Terreno",    cor: "#7ddc5a", dica: "Moita, árvore, pedra, mureta: dá para ver o que é e por cima de uma, mas não de duas seguidas. Barra o passo", dados: { sight: 10, light: 10 } },
  cortina:   { nome: "Cortina",    cor: "#eef1f6", dica: "Barra a visão, mas dá para atravessar (cortina, folhagem, ilusão)", dados: { move: 0, sound: 0 } },
  invisivel: { nome: "Invisível",  cor: "#5fc8ff", dica: "Barra o passo, mas não a visão (precipício, grade, vidro)", dados: { sight: 0, light: 0, sound: 0 } },
  obstaculo: { nome: "Obstáculo",  cor: "#ff9a3c", dica: "Mureta, cerca, mesa: não barra a visão; quem tenta atravessar escolhe como (movimento, salto, escalada)", dados: { move: 0, sight: 0, light: 0, sound: 0 } },
  buraco:    { nome: "Vão",        cor: "#2fd6c3", dica: "Buraco, fosso, espaço entre telhados: contorne o vão inteiro. Quem passa por cima escolhe o salto; quem não alcança cai", dados: { move: 0, sight: 0, light: 0, sound: 0 } },
  porta:     { nome: "Porta",      cor: "#b06bff" },
  dupla:     { nome: "Dupla",      cor: "#ff7ae0" },
  secreta:   { nome: "Secreta",    cor: "#ff5a4f" },
  janela:    { nome: "Janela",     cor: "#5fc8ff" },
  outra:     { nome: "Outra",      cor: "#a8a8a8" }
};
export const TIPOS = ["parede", "terreno", "cortina", "invisivel", "obstaculo", "buraco"];
export const corDe = (k) => parseInt(ESPECIES[k].cor.slice(1), 16);
/** O que a parede volta a barrar antes de receber um tipo novo. */
export const PADRAO = { sight: 20, light: 20, move: 20, sound: 20, dir: 0 };

export function especieDe(w) {
  if (w.flags?.[MODULO]?.obst) return w.flags[MODULO].obst.vao ? "buraco" : "obstaculo";
  const n = natureza(w);
  if (w.door === 2) return "secreta"; if (w.door) return w.flags?.[MODULO]?.dupla ? "dupla" : "porta";
  if (n.sight === 10) return "terreno"; if (!w.move) return n.sight ? "cortina" : "outra";
  if (!n.sight) return "invisivel"; return n.sight === 20 && !w.dir ? "parede" : "outra";
}
