// =============================================================================
// Recordar Conhecimento — o Mestre escolhe o que contar: três sorteadas para
// decidir rápido, e tudo o que ainda está escondido, separado por assunto.
// =============================================================================
import { entrada, atorDaEntrada, revelar } from "./dados.js";
import { fichaDoAtor } from "./ficha.js";
import { nomeVisivel, porTema, sortearOpcoes, temaDe, TEMAS } from "./regras.js";
import { anunciar, textoDoItem } from "./recordar.js";
const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const limpo = (t) => String(t ?? "").replace(/<[^>]+>/g, " ").replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g, "$1").replace(/\s+/g, " ").trim();

class Escolher extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-bt-escolher", classes: ["rotr-bt-escolher"], window: { title: "Recordar Conhecimento", icon: "fa-solid fa-dragon", resizable: true }, position: { width: Math.min(620, innerWidth - 40), height: Math.min(700, innerHeight - 60) } };
  id0 = null; n = 1; quem = ""; quantas = 3; sorteadas = []; marcadas = new Set(); contar = true;
  async abrir(id, { n = 1, quem = "" } = {}) { this.id0 = id; this.n = n || 1; this.quem = quem; this.quantas = Math.max(3, this.n + 1); this.marcadas = new Set(); this.sorteadas = []; await this.sortear(); return this.render({ force: true }); }
  async itens() { const a = await atorDaEntrada(entrada(this.id0)); return a ? fichaDoAtor(a).itens : []; }
  async sortear() { this.sorteadas = sortearOpcoes(await this.itens(), entrada(this.id0)?.revelado ?? {}, this.quantas, { fora: this.sorteadas }); }
  opcao(i, sorte = false) { const d = i.desc ? limpo(i.desc) : "", t = TEMAS.find(x => x.id === temaDe(i)); return `<label class="be-op ${this.marcadas.has(i.k) ? "on" : ""}"><input type="checkbox" data-k="${h(i.k)}" ${this.marcadas.has(i.k) ? "checked" : ""}>${sorte ? `<i class="fa-solid ${t.icone}" data-tooltip="${h(t.nome)}"></i>` : ""}<span><b>${h(i.k === "saber" ? "A descrição da ficha" : textoDoItem(i))}</b>${d ? `<small>${h(d.length > 150 ? `${d.slice(0, 150)}…` : d)}</small>` : ""}</span></label>`; }
  async _renderHTML() {
    const e = entrada(this.id0); if (!e) return `<p class="be-vazio">Esta criatura não está mais no bestiário.</p>`; const itens = await this.itens(), rev = e.revelado ?? {}, temas = porTema(itens, rev), sorte = this.sorteadas.map(k => itens.find(i => i.k === k)).filter(i => i && !(i.k in rev)), q = this.marcadas.size, a = await atorDaEntrada(e);
    return `<div class="be"><header><h3>${h(a?.name ?? nomeVisivel(e))}</h3><p>${this.quem ? `<b>${h(this.quem)}</b> pode saber` : "Recomendado:"} <b>${this.n}</b> ${this.n > 1 ? "informações" : "informação"}. Só você vê esta janela.</p></header>
      <div class="be-corpo">${temas.length ? `<section class="be-sorte"><div class="be-t"><b><i class="fa-solid fa-dice"></i> Sorteadas</b><label>Quantas <input type="number" name="quantas" min="1" max="8" value="${this.quantas}"></label><button type="button" data-faz="sortear">Sortear outras</button></div>${sorte.map(i => this.opcao(i, true)).join("") || `<p class="be-vazio">Nada mais para sortear. Escolha abaixo.</p>`}</section>
      ${temas.map(t => `<details ${t.itens.some(i => this.marcadas.has(i.k) && !this.sorteadas.includes(i.k)) ? "open" : ""} data-tema="${t.id}"><summary><i class="fa-solid ${t.icone}"></i> ${t.nome} <small>${t.itens.length}</small></summary>${t.itens.map(i => this.opcao(i)).join("")}</details>`).join("")}` : `<p class="be-vazio">${a ? "O grupo já sabe tudo desta criatura." : "Não achei a ficha desta criatura."}</p>`}</div>
      <footer><label><input type="checkbox" name="contar" ${this.contar ? "checked" : ""}> Contar no chat</label><button type="button" data-faz="pagina">Abrir a página</button><button type="button" class="forte" data-faz="revelar" ${q ? "" : "disabled"}><i class="fa-solid fa-eye"></i> Revelar${q ? ` (${q})` : ""}</button></footer></div>`;
  }
  _replaceHTML(r, c) { const y = c.querySelector(".be-corpo")?.scrollTop ?? 0, ab = [...c.querySelectorAll("details[open]")].map(d => d.dataset.tema); c.innerHTML = r; for (const d of c.querySelectorAll("details")) if (ab.includes(d.dataset.tema)) d.open = true; const e = c.querySelector(".be-corpo"); if (e) e.scrollTop = y; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element;
    el.addEventListener("change", async (ev) => { const t = ev.target; if (t.dataset.k) { t.checked ? this.marcadas.add(t.dataset.k) : this.marcadas.delete(t.dataset.k); } else if (t.name === "contar") { this.contar = t.checked; return; } else if (t.name === "quantas") { this.quantas = Math.min(8, Math.max(1, Number(t.value) || 3)); await this.sortear(); } else return; this.render(); });
    el.addEventListener("click", async (ev) => {
      const f = ev.target.closest("[data-faz]")?.dataset.faz; if (!f) return;
      if (f === "sortear") { for (const k of this.sorteadas) this.marcadas.delete(k); await this.sortear(); return this.render(); }
      if (f === "pagina") { const { abrirBestiario } = await import("./janela.js"); abrirBestiario(this.id0, { revelar: this.n, quem: this.quem }); return this.close(); }
      if (f === "revelar" && this.marcadas.size) { const feitos = await revelar(this.id0, [...this.marcadas], true); if (this.contar && feitos?.length) await anunciar(this.id0, feitos, this.quem); return this.close(); }
    });
  }
}
let janela = null;
/** n: quantas são recomendadas; quem: o nome de quem rolou. */
export function escolherInfos(id, opts = {}) { if (!game.user.isGM) return; janela ??= new Escolher(); return janela.abrir(id, opts); }
