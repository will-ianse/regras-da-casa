// Calendário — sortear o tempo de vários dias: três propostas lado a lado, cada dia pode
// ser rolado de novo ou escrito à mão, e nada vale até confirmar.
import { MODULO } from "../essencia/config.js";
import { CLIMAS, CEUS, VENTOS, PROPOSTAS, propor, contar, gravidade, climaDe, efeitosDe } from "./clima.js";
import { mais, lerDia, mudarClimas, camposDe, lerCampos, climaLigado } from "./mesa.js";
import { pedirTempo } from "./janela.js";
const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k);

class Semana extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-semana", classes: ["rotr-semana"], position: { width: 780, height: "auto" }, window: { title: "Sortear o tempo", icon: "fa-solid fa-dice", resizable: true } };
  constructor(ini) { super(); this.ini = ini; this.n = 7; this.qual = "comum"; this.rolar(); }
  get clima() { return climaLigado() ? cfg("calendarioClima") : "temperado"; }
  rolar() { const dias = Array.from({ length: this.n }, (_, i) => mais(this.ini, i)), vez = Math.random().toString(36).slice(2); this.p = Object.fromEntries(Object.keys(PROPOSTAS).map(k => [k, propor(k, dias, this.clima, game.world.id, vez)])); }
  async _renderHTML() {
    const NOMES = [["normal", "normais"], ["ruim", "ruins"], ["severo", "severos"]], resumo = (l) => contar(l).map((n, i) => n ? `<b class="g${i}">${n} ${NOMES[i][n > 1 ? 1 : 0]}</b>` : "").join("");
    const linha = (k, x, i) => { const c = x.c, g = gravidade(c); return `<li class="g${g}" data-tooltip="${h(c.subterraneo ? "" : [VENTOS[c.vento], c.nota, ...efeitosDe(c)].filter(Boolean).join("<br>"))}"><small>${h(lerDia(x.dia).texto.replace(/,? (de )?-?\d+$/, ""))}</small><span><i class="fa-solid ${CEUS[c.ceu]?.[1] ?? "fa-mountain"}"></i> ${h(CEUS[c.ceu]?.[0] ?? "Subterrâneo")}</span><em>${c.min} a ${c.max} °C</em><a data-faz="dado" data-k="${k}" data-i="${i}" aria-label="Rolar este dia de novo"><i class="fa-solid fa-dice"></i></a><a data-faz="lapis" data-k="${k}" data-i="${i}" aria-label="Escrever este dia"><i class="fa-solid fa-pen"></i></a></li>`; };
    return `<div class="se"><header><label>A partir de <span class="se-data">${camposDe(this.ini)}</span></label><label>Dias <input type="number" name="n" min="1" max="30" value="${this.n}"></label><label>Região <select name="clima">${Object.entries(CLIMAS).map(([k, c]) => `<option value="${k}" ${k === this.clima ? "selected" : ""}>${h(c.nome)}</option>`).join("")}</select></label></header>
      <div class="se-tres">${Object.entries(PROPOSTAS).map(([k, [nome]]) => `<section class="${k === this.qual ? "on" : ""}"><label class="se-qual"><input type="radio" name="qual" value="${k}" ${k === this.qual ? "checked" : ""}> <b>${nome}</b></label><p>${resumo(this.p[k])}</p><ol>${this.p[k].map((x, i) => linha(k, x, i)).join("")}</ol></section>`).join("")}</div>
      <footer><label>Dias que ninguém sorteou <select name="vazio"><option value="auto" ${cfg("calendarioClimaVazio") === "auto" ? "selected" : ""}>têm tempo automático</option><option value="nada" ${cfg("calendarioClimaVazio") === "nada" ? "selected" : ""}>ficam sem clima</option></select></label><span></span><button type="button" data-faz="tudo"><i class="fa-solid fa-dice"></i> Rolar tudo de novo</button><button type="button" class="forte" data-faz="usar"><i class="fa-solid fa-check"></i> Usar a ${PROPOSTAS[this.qual][0].toLowerCase()}</button></footer></div>`;
  }
  _replaceHTML(r, c) { c.innerHTML = r; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const e = this.element;
    e.addEventListener("change", async (ev) => {
      const t = ev.target; if (t.name === "qual") this.qual = t.value; else if (t.name === "n") { this.n = Math.min(30, Math.max(1, Number(t.value) || 7)); this.rolar(); } else if (t.name === "clima") { await game.settings.set(MODULO, "calendarioClima", t.value); this.rolar(); } else if (t.name === "vazio") return game.settings.set(MODULO, "calendarioClimaVazio", t.value);
      else if (["dia", "mes", "ano"].includes(t.name)) { const f = Object.fromEntries(["dia", "mes", "ano"].map(k => [k, e.querySelector(`[name=${k}]`)])), iso = lerCampos(f); if (!iso) return ui.notifications.warn("Esse dia não existe nesse mês."); this.ini = iso; this.rolar(); } else return; this.render();
    });
    e.addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-faz]"); if (!b) return ev.target.closest(".se-tres section") && !ev.target.closest("input, label") ? this.#marca(ev.target.closest("section")) : undefined; ev.preventDefault(); const f = b.dataset.faz, x = this.p[b.dataset.k]?.[b.dataset.i];
      if (f === "tudo") { this.rolar(); return this.render(); } if (f === "usar") return this.usar(); this.qual = b.dataset.k;
      if (f === "dado") { x.r = 1 + Math.floor(Math.random() * 1e6); x.c = climaDe(x.dia, this.clima, game.world.id, x.r); delete x.fixo; } else { const c = await pedirTempo(x.c, null); if (!c || typeof c !== "object") return; x.c = c; x.fixo = c; } this.render();
    });
  }
  #marca(s) { const i = s.querySelector("input[type=radio]"); if (i && i.value !== this.qual) { this.qual = i.value; this.render(); } }
  async usar() { if (!climaLigado()) await game.settings.set(MODULO, "calendarioClima", this.clima); const l = this.p[this.qual]; await mudarClimas(Object.fromEntries(l.map(x => [x.dia, x.fixo ?? { r: x.r }]))); ui.notifications.info(`Tempo de ${l.length} ${l.length > 1 ? "dias" : "dia"} no calendário.`); return this.close(); }
}
let janela = null;
export function abrirSemana(ini) { if (!game.user.isGM) return null; janela?.close(); janela = new Semana(ini); janela.render({ force: true }); return janela; }
