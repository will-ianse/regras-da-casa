// =============================================================================
// Ficha do personagem (PF2e):
//   • aba Artesanato: botão da calculadora de forja
//   • inventário: martelo de reparo em armas e armaduras danificadas
//     (o PF2e já mostra o martelo nos escudos)
// =============================================================================

import { elemento } from "./constantes.js";
import { ler, gerenciado } from "./calculo.js";
import { repararComPericia } from "./atividades.js";
import { CalculadoraForja } from "./forja.js";

export function aoRenderizarFichaAtor(app, html) {
  const ator = app.actor ?? app.document;
  if (ator?.type !== "character") return;
  const raiz = elemento(html);
  if (!raiz) return;

  // ---- Aba Artesanato ----
  const aba = raiz.querySelector('.tab[data-tab="crafting"]');
  if (aba && !aba.querySelector(".rdur-forja-aba")) {
    const barra = document.createElement("div");
    barra.className = "rdur-forja-aba";
    barra.innerHTML = `<button type="button"><i class="fa-solid fa-fire-burner"></i> Calculadora de forja</button>
      <span>Prazo, CD, insumos e abatimento por etapa (chassi e cada runa). Arraste um item para dentro dela.</span>`;
    barra.querySelector("button").addEventListener("click", (ev) => {
      ev.preventDefault();
      CalculadoraForja.deAtor(ator).render(true);
    });
    aba.prepend(barra);
  }

  // ---- Martelo de reparo no inventário ----
  if (!ator.isOwner) return;
  for (const li of raiz.querySelectorAll(".tab[data-tab='inventory'] li[data-item-id]")) {
    const item = ator.items.get(li.dataset.itemId);
    if (!item || !["weapon", "armor"].includes(item.type) || !gerenciado(item)) continue;
    const d = ler(item);
    if (!d || d.pv <= 0 || d.pv >= d.max || li.querySelector("[data-rdur-reparar]")) continue;
    const controles = li.querySelector(".item-controls");
    if (!controles) continue;
    const a = document.createElement("a");
    a.dataset.rdurReparar = "";
    a.dataset.tooltip = `Reparar (Artesanato, 10 min) — ${d.pv}/${d.max} PV${d.estado === "quebrado" ? ", quebrado" : ""}`;
    a.innerHTML = `<i class="fa-solid fa-hammer fa-fw"></i>`;
    if (d.estado === "quebrado") a.classList.add("rdur-martelo-quebrado");
    a.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); repararComPericia(item); });
    controles.prepend(a);
  }
}
