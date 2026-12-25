// =============================================================================
// Ficha do personagem (PF2e):
//   • aba Artesanato: botão da calculadora de forja
//   • inventário: martelo de reparo em armas e armaduras danificadas
//     (o PF2e já mostra o martelo nos escudos)
// =============================================================================

import { elemento, config, esc } from "./constantes.js";
import { ler, gerenciado } from "./calculo.js";
import { repararComPericia } from "./atividades.js";
import { CalculadoraForja, resumoDeForja } from "./forja.js";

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
      <span>Prazo, CD, insumos e abatimento por etapa (chassi e cada runa). Clique em Fabricar numa fórmula para abrir já preenchida, ou arraste um item ou fórmula para dentro dela.</span>`;
    barra.querySelector("button").addEventListener("click", (ev) => {
      ev.preventDefault();
      CalculadoraForja.deAtor(ator).render(true);
    });
    aba.prepend(barra);
  }

  if (aba && config("forjaNaFicha", true)) resumirFormulas(ator, aba);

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

/** Em cada fórmula conhecida: CD, tempo e custo pelas regras da casa. O botão Fabricar abre a calculadora preenchida. */
async function resumirFormulas(ator, aba) {
  for (const li of aba.querySelectorAll("li.formula-item[data-item-uuid]")) {
    if (li.closest("[data-ability]") || !li.querySelector("[data-action='craft-item']") || li.dataset.rdurForja) continue; li.dataset.rdurForja = "1";
    const qtd = () => Math.max(1, Number(li.querySelector("[data-craft-quantity]")?.value) || 1), abrir = async () => { const item = await fromUuid(li.dataset.itemUuid); if (item) CalculadoraForja.deFormula(ator, item, qtd()).render(true); };
    li.addEventListener("click", (ev) => { if (!ev.target.closest("[data-action='craft-item'], .rdur-resumo") || ev.shiftKey && !ev.target.closest(".rdur-resumo")) return; ev.preventDefault(); ev.stopImmediatePropagation(); abrir(); }, true);
    li.querySelector("[data-action='craft-item']").dataset.tooltip = "Abrir na calculadora de forja (Shift: fabricação comum do PF2e)";
    const pintar = async () => {
      const item = await fromUuid(li.dataset.itemUuid).catch(() => null); if (!item || !li.isConnected && !aba.contains(li)) return; let r; try { r = resumoDeForja(ator, item, qtd()); } catch (e) { return console.warn("rotr-durabilidade | resumo da fórmula", e); }
      const n = (v) => (Math.round(v * 100) / 100).toLocaleString("pt-BR"); let a = li.querySelector(".rdur-resumo"); if (!a) { a = document.createElement("a"); a.className = "rdur-resumo"; const fim = li.querySelector(".item-summary"); fim ? fim.before(a) : li.append(a); }
      a.classList.toggle("nao", !r.pode); a.dataset.tooltip = `${esc(r.pode ? "Clique para abrir na calculadora" : r.impedimentos.join("; "))}${r.lote > 1 ? ` · lote de ${r.lote}` : ""}`;
      a.innerHTML = `<span><i class="fa-solid fa-bullseye"></i> CD ${r.cd}</span><span><i class="fa-regular fa-clock"></i> ${r.dias} dia${r.dias > 1 ? "s" : ""}</span><span><i class="fa-solid fa-coins"></i> ${n(r.insumos)} + ${n(r.valor - r.insumos)} po</span>${r.lote > 1 ? `<span>×${r.lote}</span>` : ""}${r.pode ? "" : `<span><i class="fa-solid fa-ban"></i> ainda não</span>`}`;
    };
    pintar(); li.querySelector("[data-craft-quantity]")?.addEventListener("change", pintar);
  }
}
