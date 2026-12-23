// =============================================================================
// Livros — registro: abrir pela ficha, descrição ou chat; botão na aba Itens
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { itemDoBotao } from "../pontes/lojas-levar.js";
import { registrarDadosLivros, sincronizarLivros, lerLivro } from "./dados.js";
import { registrarEstudo } from "./estudo.js";
import { carregarTextos, saberDosLivros } from "./lore.js";
import { fontesDeSaber } from "../bestiario/janela.js";
import { abrirLivroCasa, redesenharLivros } from "./janela.js";
import { abrirBiblioteca, abrirEditorLivro } from "./editor.js";

const raiz = (html) => (html instanceof HTMLElement ? html : html?.[0]);

/** Na ficha: um livrinho ao lado do nome, para abrir sem procurar a descrição. */
function botoesNaFicha(app, html) {
  const a = app.actor ?? app.document, el = raiz(html) ?? app.element; if (!a?.items || !el?.querySelectorAll) return;
  for (const item of a.items) {
    if (!lerLivro(item)) continue;
    el.querySelectorAll(`[data-item-id="${item.id}"]`).forEach(linha => {
      const nome = linha.querySelector(".item-name, .name, h4"); if (!nome || linha.querySelector(".rotr-livro-abrir")) return;
      const b = document.createElement("a"); b.className = "rotr-livro-abrir rotr-livro-icone"; b.dataset.livro = item.uuid; b.dataset.tooltip = "Abrir o livro"; b.innerHTML = `<i class="fa-solid fa-book-open"></i>`; nome.append(b);
    });
  }
}

export function registrarLivrosInit() {
  registrarDadosLivros(() => redesenharLivros());
  for (const g of ["renderActorSheetPF2e", "renderActorSheet", "renderActorSheetV2"]) Hooks.on(g, (app, html) => { try { botoesNaFicha(app, html); } catch (e) { console.warn("rotr | livros", e); } });
  Hooks.on("renderItemDirectory", (app, html) => {
    if (!game.user.isGM) return; const alvo = raiz(html)?.querySelector(".header-actions"); if (!alvo || alvo.querySelector(".rotr-biblioteca")) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "rotr-biblioteca"; b.innerHTML = `<i class="fa-solid fa-book"></i> Livros da casa`; b.addEventListener("click", (ev) => { ev.preventDefault(); abrirBiblioteca(); }); alvo.append(b);
  });
}
export function registrarLivrosReady() {
  registrarEstudo(); fontesDeSaber.push(saberDosLivros);
  carregarTextos().then(redesenharLivros);
  document.body.addEventListener("click", async (ev) => {
    const a = ev.target.closest?.(".rotr-livro-abrir"); if (!a) return;
    ev.preventDefault(); ev.stopPropagation();
    const achado = a.dataset.livro ? await fromUuid(a.dataset.livro) : itemDoBotao(a), item = achado?.documentName ? achado : achado?.uuid ? await fromUuid(achado.uuid) : null;
    lerLivro(item) ? abrirLivroCasa(item) : ui.notifications.warn("Não achei o livro. Abra o item pelo nome dele no inventário e use o botão de lá.");
  }, true);
  Hooks.on("updateSetting", (s) => { if (s.key === `${MODULO}.bestiario`) redesenharLivros(); });
  Hooks.on("updateActor", (a, m) => { if (foundry.utils.hasProperty(m, "system.crafting") || foundry.utils.hasProperty(m, `flags.${MODULO}.estudos`)) redesenharLivros(); });
  sincronizarLivros().catch(e => console.error("rotr | livros", e));
  return { abrir: abrirLivroCasa, biblioteca: abrirBiblioteca, criar: abrirEditorLivro, refazer: () => sincronizarLivros({ forcar: true }) };
}
