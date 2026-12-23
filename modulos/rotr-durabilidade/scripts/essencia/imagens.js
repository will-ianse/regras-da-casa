// =============================================================================
// Pedras de Essência — Imagens por estágio (Configurações do Módulo)
// Uma imagem para cada nível (-1 a 20). Vazio = imagem padrão da cor.
// =============================================================================

import { MODULO, COR_POR_NIVEL, IMAGEM_POR_COR } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { imagemDaPedra } from "./pedras.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const NIVEIS = Object.keys(COR_POR_NIVEL).map(Number).sort((a, b) => a - b).map(String);

export class JanelaImagens extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-imagens-pedras",
    classes: ["rotr-essencia", "rotr-imagens"],
    tag: "form",
    window: { title: "Imagens das Pedras de Essência", icon: "fa-solid fa-images", resizable: true },
    position: { width: 720, height: 680 },
    form: { handler: JanelaImagens.#aoSalvar, submitOnChange: false, closeOnSubmit: true },
    actions: {
      escolher: JanelaImagens.#escolher,
      limpar: JanelaImagens.#limpar,
      atualizar: JanelaImagens.#salvarEAtualizar
    }
  };

  static PARTS = { main: { template: `modules/rotr-durabilidade/templates/imagens-pedras.hbs`, scrollable: [".ri-lista"] } };

  async _prepareContext() {
    const salvas = game.settings.get(MODULO, "imagensPorNivel") ?? {};
    let corAnterior = null;
    const linhas = NIVEIS.map(n => {
      const info = COR_POR_NIVEL[n];
      const linha = {
        nivel: n, cor: info.cor, intensidade: info.intensidade, rotulo: `Nível ${n}`,
        caminho: salvas[n] ?? "",
        padrao: IMAGEM_POR_COR[info.key],
        previa: salvas[n] || IMAGEM_POR_COR[info.key],
        novaCor: info.cor !== corAnterior
      };
      corAnterior = info.cor;
      return linha;
    });
    linhas.unshift({
      nivel: "estilhacada", cor: "Pedra Estilhaçada", intensidade: "", rotulo: "Falha crítica na extração",
      caminho: salvas.estilhacada ?? "", padrao: "icons/svg/hazard.svg",
      previa: salvas.estilhacada || "icons/svg/hazard.svg", novaCor: true
    });
    return { linhas };
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    // Atualiza a miniatura ao digitar/colar um caminho
    this.element.addEventListener("change", (ev) => {
      const input = ev.target.closest("input[data-nivel]");
      if (!input) return;
      const img = this.element.querySelector(`img[data-previa="${input.dataset.nivel}"]`);
      if (img) img.src = input.value || input.dataset.padrao;
    });
  }

  #lerFormulario() {
    const out = {};
    for (const input of this.element.querySelectorAll("input[data-nivel]")) {
      const v = input.value.trim();
      if (v) out[input.dataset.nivel] = v;
    }
    return out;
  }

  static async #aoSalvar() {
    await game.settings.set(MODULO, "imagensPorNivel", this.#lerFormulario());
    ui.notifications.info("Imagens das pedras salvas.");
  }

  static async #salvarEAtualizar() {
    await game.settings.set(MODULO, "imagensPorNivel", this.#lerFormulario());
    const n = await atualizarImagensExistentes();
    ui.notifications.info(`Imagens salvas. ${n} pedra(s) já existente(s) atualizada(s).`);
    this.close();
  }

  static #escolher(event, target) {
    const nivel = target.dataset.nivel;
    const input = this.element.querySelector(`input[data-nivel="${nivel}"]`);
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({
      type: "image",
      current: input.value || "",
      callback: (caminho) => {
        input.value = caminho;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }).render(true);
  }

  static #limpar(event, target) {
    const input = this.element.querySelector(`input[data-nivel="${target.dataset.nivel}"]`);
    input.value = "";
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

/** Troca a imagem de todas as pedras já criadas (em qualquer ficha do mundo). */
export async function atualizarImagensExistentes() {
  let total = 0;
  for (const actor of game.actors) {
    const mudancas = [];
    for (const item of actor.items) {
      const pedra = item.getFlag(MODULO, "pedra");
      if (!pedra) continue;
      const nivel = pedra.nivelOrigem;
      const corKey = pedra.cor ?? COR_POR_NIVEL[String(nivel)]?.key;
      const img = imagemDaPedra(nivel, corKey);
      if (item.img === img) continue;
      mudancas.push({ _id: item.id, img, "system.identification.unidentified.img": img });
    }
    if (mudancas.length) {
      await actor.updateEmbeddedDocuments("Item", mudancas);
      total += mudancas.length;
    }
  }
  return total;
}
