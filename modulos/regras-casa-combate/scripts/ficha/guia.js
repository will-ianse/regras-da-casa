// Guia das perícias — passar o mouse no nome mostra o resumo; clicar abre a janela com tudo o que a perícia faz.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ACOES, PERICIAS, TRACOS, resumo } from "./guia-textos.js";
const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const GRAUS = ["Não treinado", "Treinado", "Especialista", "Mestre", "Lendário"], uuid = (k) => `Compendium.pf2e.actionspf2e.Item.${ACOES[k][0]}`;
const slugDe = (k) => ACOES[k][1].toLowerCase().replaceAll(" ", "-"), central = () => game.modules.get(MODULO)?.api?.pedidos ?? null;
const CUSTO = { 1: ["1", "1 ação"], 2: ["2", "2 ações"], E: ["", "Exploração"], D: ["", "Tempo livre"], "": ["", ""] };
const nomeDe = (k) => k === "lore" ? "Saber" : game.i18n.localize(CONFIG.PF2E.skills[k]?.label ?? k), lista = () => Object.keys(PERICIAS).filter(k => k === "lore" || CONFIG.PF2E.skills[k]).sort((a, b) => (a === "lore") - (b === "lore") || nomeDe(a).localeCompare(nomeDe(b)));

class Guia extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-guia-pericias", classes: ["rotr-guia-pericias"], window: { title: "Guia das perícias", icon: "fa-solid fa-book-open", resizable: true }, position: { width: 720, height: 620 } };
  mostrar(k, ator, saber) { this.k = PERICIAS[k] ? k : "arcana"; this.ator = ator ?? null; this.saber = saber ?? null; this.acao = null; return this.render({ force: true }).then(() => { this.bringToFront(); return this; }); }
  get stat() { return this.k === "lore" ? this.saber : this.k; }
  /** Página de uma ação: a regra inteira, e daqui dá para rolar, mandar no chat ou pedir ao Mestre. */
  async pagina(c) {
    const doc = await fromUuid(uuid(c)), a = this.ator, s = a?.skills?.[this.stat], pd = central(), pode = a?.isOwner && s && pd?.rolar, l = pode ? pd.acoesDe(this.stat, slugDe(c), doc?.name) : [], leigo = pode && !s.rank && PERICIAS[this.k].com.includes(c);
    const regra = doc ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(doc.system.description.value, { rollData: a?.getRollData?.() ?? {} }) : "";
    return `<a class="gp-volta" data-volta role="button" tabindex="0"><i class="fa-solid fa-arrow-left"></i> ${h(this.k === "lore" ? s?.label ?? "Saber" : nomeDe(this.k))}</a><header><h2><span>${h(doc?.name ?? ACOES[c][1])}</span></h2><p>${h(ACOES[c][3])}</p></header>
      ${l.length > 1 ? `<label class="gp-forma">Como <select name="forma">${l.map((x, i) => `<option value="${i}">${h(x.nome)}</option>`).join("")}</select></label>` : ""}
      ${leigo ? `<p class="gp-nota">Só quem é treinado pode fazer isto.</p>` : ""}<div class="gp-faz">${pode ? `<button type="button" data-faz="rolar" ${leigo ? "disabled" : ""}><i class="fa-solid fa-dice-d20"></i> Rolar ${s.mod >= 0 ? "+" : ""}${s.mod}</button>` : ""}<button type="button" data-faz="chat"><i class="fa-solid fa-comment"></i> Mandar no chat</button>${pode && !leigo && pd.podePedir() ? `<button type="button" data-faz="pedir"><i class="fa-solid fa-hand"></i> Pedir ao Mestre</button>` : ""}</div>
      ${l.some(x => x.defesa) ? `<p class="gp-nota">Marque o alvo antes (tecla T) para a CD ser a dele.</p>` : ""}<div class="gp-regra">${regra}</div>`;
  }
  async fazer(q) {
    const c = this.acao, a = this.ator, pd = central(), acao = pd?.acoesDe?.(this.stat, slugDe(c), (await fromUuid(uuid(c)))?.name)[Number(this.element.querySelector("[name=forma]")?.value ?? 0)], pode = a?.isOwner && a.skills?.[this.stat] && pd?.mandar;
    if (q === "rolar") return pd.rolar(a, { stat: this.stat, acao }); if (q === "pedir") return pd.pedir(a, `${this.stat}:${acao.slug}${acao.variante ? `:${acao.variante}` : ""}`);
    if (pode) return pd.mandar(a, { stat: this.stat, acao }); const doc = await fromUuid(uuid(c)); // sem a Central ligada: o cartão do próprio PF2e
    return ChatMessage.create({ speaker: ChatMessage.getSpeaker(a ? { actor: a } : {}), content: `<h3>${h(doc.name)}</h3>${doc.system.description.value}` });
  }
  async _renderHTML() {
    const k = this.k, p = PERICIAS[k], a = this.ator, e = k === "lore" ? this.saber ? a?.skills?.[this.saber] : null : a?.skills?.[k], leigo = e && !e.rank;
    const acao = (c, treino) => { const [, en, custo, frase] = ACOES[c], [g, t] = CUSTO[custo], nome = fromUuidSync(uuid(c))?.name ?? en, falta = treino && leigo; return `<li class="${falta ? "falta" : ""}"><a data-acao="${c}" role="button" tabindex="0" data-tooltip="Ler a regra, rolar ou mandar no chat"><span>${h(nome)}</span></a>${g ? `<span class="action-glyph" data-tooltip="${t}">${g}</span>` : t ? `<small>${t}</small>` : ""}<p>${h(frase)}</p></li>`; };
    const bloco = (titulo, l, treino) => l.length ? `<h3>${titulo}${treino && leigo ? ` <small>você ainda não é treinado</small>` : ""}</h3><ul class="gp-acoes">${l.map(c => acao(c, treino)).join("")}</ul>` : "";
    return `<nav aria-label="Perícias">${lista().map(x => { const s = a?.skills?.[x]; return `<button type="button" data-ir="${x}" class="${x === k ? "on" : ""}" aria-pressed="${x === k}"><span>${h(nomeDe(x))}</span>${s ? `<b>${s.mod >= 0 ? "+" : ""}${s.mod}</b>` : ""}</button>`; }).join("")}</nav>
      <article>${this.acao ? await this.pagina(this.acao) : `<header><h2>${h(e && k === "lore" ? e.label : nomeDe(k))}</h2><p>${p.atributo}${e ? ` · ${h(a.name)}: <b>${GRAUS[e.rank] ?? ""}</b>, ${e.mod >= 0 ? "+" : ""}${e.mod}` : ""}</p></header>
      <p class="gp-oque">${h(p.oque)}</p><h3>Quando usar</h3><ul class="gp-quando">${p.quando.map(t => `<li>${h(t)}</li>`).join("")}</ul>
      ${p.assuntos ? `<h3>O que dá para lembrar</h3><p>Assuntos: ${h(p.assuntos)}.</p>${p.criaturas.length ? `<p>Criaturas: ${p.criaturas.map(t => `<span class="gp-traco">${h(TRACOS[t] ?? t)}</span>`).join(" ")}</p>` : ""}` : ""}
      ${bloco("O que qualquer um pode fazer", p.sem)}${bloco("Só quem é treinado", p.com, true)}${p.nota ? `<p class="gp-nota">${h(p.nota)}</p>` : ""}<p class="gp-nota">São os usos mais comuns. Tem outra ideia? Proponha ao Mestre.</p>`}</article>`;
  }
  _replaceHTML(r, c) { c.innerHTML = r; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); this.element.addEventListener("click", async (ev) => {
      const ir = ev.target.closest("[data-ir]"), ac = ev.target.closest("[data-acao]"); faz = ev.target.closest("[data-faz]"); if (faz) { if (this.fazendo) return; this.fazendo = true; try { await this.fazer(faz.dataset.faz); } catch (e) { console.error("rotr | guia das perícias", e); ui.notifications.error("Não deu certo. O erro está no console (F12)."); } finally { this.fazendo = false; } return; }
      if (ev.target.closest("[data-volta]")) { const c = this.acao; this.acao = null; await this.render(); this.element.querySelector(`[data-acao="${c}"]`)?.focus(); return; }
      if (ir) { this.saber = null; this.acao = null; this.k = ir.dataset.ir; await this.render(); this.element.querySelector(`[data-ir="${this.k}"]`)?.focus(); this.element.querySelector("article").scrollTop = 0; }
      else if (ac) { this.acao = ac.dataset.acao; await this.render(); this.element.querySelector("article").scrollTop = 0; }
    });
    this.element.addEventListener("keydown", (ev) => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches("a[role=button]")) { ev.preventDefault(); ev.target.click(); } });
  }
}
let janela = null;
export const abrirGuia = (k, ator, saber) => (janela ??= new Guia()).mostrar(k, ator, saber);

function por(app, el) {
  const a = app.actor, aba = a?.type === "character" && el?.querySelector('.tab[data-tab="proficiencies"]'); if (!aba) return; const saberes = [...aba.querySelectorAll(".lores-list li[data-statistic]")];
  for (const li of aba.querySelectorAll(".proficiencies-list li[data-statistic]")) {
    const s = li.dataset.statistic, k = saberes.includes(li) ? "lore" : s, nome = li.querySelector(".name"); if (!PERICIAS[k] || !nome || li.querySelector(".rotr-guia-abre, .rotr-guia-nome")) continue;
    let b = nome; if (nome.tagName === "INPUT") { b = document.createElement("a"); b.className = "rotr-guia-abre"; b.setAttribute("aria-label", "Para que serve"); b.innerHTML = `<i class="fa-solid fa-book-open"></i>`; nome.after(b); } else nome.classList.add("rotr-guia-nome"); // o nome do Saber é um campo de texto: ganha um livrinho ao lado
    b.setAttribute("role", "button"); b.tabIndex = 0; b.dataset.tooltip = `${h(resumo(k))}<br><em>Clique para ver tudo.</em>`; const abre = (e) => { e.preventDefault(); e.stopPropagation(); abrirGuia(k, a, k === "lore" ? s : null); };
    b.addEventListener("click", abre); b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") abre(e); });
  }
}
export function registrarGuia() { Hooks.on("renderCharacterSheetPF2e", (app, html) => { try { por(app, html instanceof HTMLElement ? html : html?.[0]); } catch (e) { console.warn("rotr | guia das perícias", e); } }); }
