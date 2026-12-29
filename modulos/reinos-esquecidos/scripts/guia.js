// =============================================================================
// Reinos Esquecidos — a janela do guia: divindades, línguas e (Mestre) ajustes
// =============================================================================
import { ID, emblemaDe, CASA, PANTEOES, TENDENCIAS, santificacao, fonteDivina, combina, guiaDasLinguas, GRUPOS_POVOS, combinaPovo, magiasDe, periciasDe, armasDe, RARIDADES } from "./regras.js";
import { D, ajuste, guardar, nove, carregado, casa, linguasFora, emPortugues, nomeDominio, nomePericia, nomeAtributo, nomeArma } from "./dados.js";
import { pack, docDa, darDivindade, sincronizarDivindades } from "./divindades.js";
import { aplicarLinguas, desfazerLinguas, linguasAplicadas, porLinguasFora } from "./linguas.js";
import { sincronizarDiarios, packLivros } from "./livros.js";
import { packPovos, docDoPovo, darPovo, sincronizarPovos } from "./povos.js";
import { sincronizarExtras, extrasDa } from "./extras.js";
import { montarEditor, rascunhoDeus, novaDivindade, guardarDeus, desfazerDeus, guardarPovo, desfazerPovo } from "./editor.js";
import { escolherRacas } from "./racas.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
let aberta = null;

export class Guia extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ aba = "divindades", ator = null, escolha = "" } = {}) { super(); this.aba = aba; this.ator = ator; this.sel = escolha; this.edita = null; this.povo = ""; this.textoPovo = ""; this.filtro = { texto: "", panteao: "", dominio: "", lado: "" }; }
  static DEFAULT_OPTIONS = {
    id: "reinos-guia", classes: ["reinos"], window: { title: "Guia dos Reinos", icon: "fa-solid fa-compass", resizable: true },
    position: { width: Math.min(window.innerWidth - 40, 1080), height: Math.min(window.innerHeight - 60, 740) },
    actions: { aba: Guia.#aba, ver: Guia.#ver, dar: Guia.#dar, ficha: Guia.#ficha, magia: Guia.#magia, linguas: Guia.#linguas, desfazer: Guia.#desfazer, deuses: Guia.#deuses, livros: Guia.#livros, verPovo: Guia.#verPovo, darPovo: Guia.#darPovo, fichaPovo: Guia.#fichaPovo, povos: Guia.#povos, biblioteca: Guia.#biblioteca, ajustes: Guia.#ajustes, editar: Guia.#editar, nova: Guia.#nova, guardar: Guia.#guardar, cancelar: Guia.#cancelar, original: Guia.#original, racas: Guia.#racas, linguasPadrao: Guia.#linguasPadrao }
  };
  static PARTS = { main: { template: `modules/${ID}/templates/guia.hbs`, scrollable: [".re-grade", ".re-detalhe", ".re-folha"] } };

  personagens() { const l = game.actors.filter(a => a.type === "character" && a.isOwner); return game.user.isGM ? l.filter(a => a.hasPlayerOwner || a === this.ator) : l; }
  async _prepareContext() {
    await carregado; const gm = game.user.isGM, ctx = { gm, aba: this.aba, abas: [["divindades", "Divindades", "fa-sun"], ["povos", "Povos", "fa-people-group"], ["linguas", "Línguas", "fa-language"], ...(gm ? [["ajustes", "Ajustes", "fa-gear"]] : [])].map(([id, nome, icone]) => ({ id, nome, icone, ativa: id === this.aba })) };
    ctx[`na_${this.aba}`] = true; if (!gm) this.edita = null; const ed = this.edita; ctx.edita = ed && (ed.tipo === "deus") === (this.aba === "divindades") ? { titulo: ed.d.nova && !D.divindades.some(x => x.id === ed.d.id) ? "Nova divindade" : ed.d.nome, meu: !!ed.d.meu, nova: !!ed.d.nova } : null;
    if (this.aba === "divindades") {
      const idx = new Map([...(await pack()?.getIndex({ fields: ["img", `flags.${ID}.deus`] }) ?? [])].map(i => [i.flags?.[ID]?.deus, i]));
      ctx.pronto = !!idx.size; const img = (d) => idx.get(d.id)?.img ?? d.img ?? emblemaDe(d.id);
      ctx.grupos = Object.entries(PANTEOES).map(([id, nome]) => ({ id, nome, deuses: D.divindades.filter(d => d.panteao === id && (gm || !d.fora)).map(d => ({ id: d.id, nome: d.nome, escondida: !!d.fora, meu: !!d.meu, titulo: d.titulo, img: img(d), sel: d.id === this.sel, fora: !combina(d, this.filtro) })) }));
      ctx.panteoes = Object.entries(PANTEOES).map(([id, nome]) => ({ id, nome, sel: id === this.filtro.panteao })); ctx.texto = this.filtro.texto;
      ctx.dominios = [...new Set(D.divindades.flatMap(d => [...d.dominios, ...d.alternativos]))].map(id => ({ id, nome: nomeDominio(id), sel: id === this.filtro.dominio })).sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
      ctx.lados = [["", "Sagrado e profano"], ["sagrado", "Aceita sagrado"], ["profano", "Aceita profano"]].map(([id, nome]) => ({ id, nome, sel: id === this.filtro.lado }));
      const d = D.divindades.find(x => x.id === this.sel && (gm || !x.fora));
      ctx.grupos = ctx.grupos.filter(g => g.deuses.length); ctx.panteoes = ctx.panteoes.filter(p => ctx.grupos.some(g => g.id === p.id));
      if (d) {
        const magias = await Promise.all(Object.entries(magiasDe(d, nove())).map(async ([grau, uuid]) => ({ grau, uuid, nome: (await fromUuid(uuid))?.name ?? "?" })));
        const gente = this.personagens(), quem = this.ator && gente.includes(this.ator) ? this.ator : gente.find(a => a === game.user.character) ?? gente[0];
        ctx.d = { ...d, img: img(d), panteaoNome: PANTEOES[d.panteao], tendencia: TENDENCIAS[d.tend], santificacao: santificacao(d.san), fonteTxt: fonteDivina(d.fonte), atributosTxt: d.atributos.map(nomeAtributo).join(" ou "), periciaTxt: periciasDe(d).map(nomePericia).join(", "), armaTxt: armasDe(d).map(nomeArma).join(", "), mais: d.extra ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(d.extra) : "", magiasL: magias, extras: await extrasDa(d.id),
          dominiosL: d.dominios.map(k => ({ nome: nomeDominio(k), dica: game.i18n.localize(CONFIG.PF2E.deityDomains?.[k]?.description ?? "") })), alternativosL: d.alternativos.map(k => ({ nome: nomeDominio(k), dica: game.i18n.localize(CONFIG.PF2E.deityDomains?.[k]?.description ?? "") })) };
        ctx.gente = gente.map(a => ({ id: a.id, nome: a.name, sel: a === quem })); ctx.umSo = gente.length === 1; ctx.quem = quem?.name; ctx.tem = quem?.deity?.name ?? "";
      }
    } else if (this.aba === "povos") {
      ctx.grupos = Object.entries(GRUPOS_POVOS).map(([id, nome]) => ({ nome, povos: D.povos.filter(p => p.grupo === id).map(p => ({ id: p.id, nome: p.nome, onde: p.onde, sel: p.id === this.povo })) })); ctx.texto = this.textoPovo;
      const p = D.povos.find(x => x.id === this.povo);
      if (p) {
        const doc = await docDoPovo(p.id), gente = this.personagens(), quem = this.ator && gente.includes(this.ator) ? this.ator : gente.find(a => a === game.user.character) ?? gente[0];
        const nomes = { h: "Herança", a: "Ancestralidade", n: "Ancestralidade" }, original = p.tipo === "n" ? doc?.name : (await fromUuid(doc?._stats?.duplicateSource ?? doc?._stats?.compendiumSource ?? "").catch(() => null))?.name;
        ctx.p = { ...p, mais: p.extra ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(p.extra) : "", grupoNome: GRUPOS_POVOS[p.grupo], tem: !!doc, regra: p.regra ? p.regra : p.tipo === "n" ? `${nomes.n} ${original ?? p.slug}, com a herança que quiser` : `${nomes[p.tipo]} própria, com as regras de ${original ?? p.slug} do PF2e` };
        ctx.gente = gente.map(a => ({ id: a.id, nome: a.name, sel: a === quem })); ctx.umSo = gente.length === 1; ctx.quem = quem?.name;
      }
    } else if (this.aba === "linguas") { const l = guiaDasLinguas(D.linguas, emPortugues() ? "pt" : "en", linguasFora()); ctx.linguas = l.map(g => ({ ...g, linguas: g.linguas.filter(x => gm || !x.fora).map(x => ({ ...x, rar: RARIDADES[x.raridade], travada: x.id === "common" })) })).filter(g => g.linguas.length); ctx.aplicadas = linguasAplicadas(); }
    else Object.assign(ctx, { aplicadas: linguasAplicadas(), registradas: "chondathan" in CONFIG.PF2E.languages, nDeuses: pack()?.index.size ?? 0, nPovos: packPovos()?.index.size ?? 0, total: D.divindades.length, esconder: ajuste("esconder"), racas: ajuste("esconderRacas"), pasta: ajuste("pasta"), nove: ajuste("magias") === "nove", casa: !!casa(), nLivros: packLivros()?.index.size ?? 0 });
    return ctx;
  }
  /** Outra pessoa ou outra janela pode redesenhar o guia no meio da edição: o que está digitado fica. */
  async render(o, x) { if (this.edita?.ler) { this.edita.d = this.edita.ler(); this.edita.ler = null; } return super.render(o, x); }
  _onRender(c, o) {
    super._onRender?.(c, o); const el = this.element, ed = el.querySelector(".re-editor"); if (ed && this.edita) this.edita.ler = montarEditor(ed, this.edita.d, this.edita.tipo);
    el.querySelectorAll("[data-lingua]").forEach(i => i.addEventListener("change", async () => { const f = new Set(linguasFora()); if (i.checked) f.delete(i.dataset.lingua); else f.add(i.dataset.lingua); await porLinguasFora([...f]); }));
    el.querySelectorAll("[data-filtro]").forEach(i => i.addEventListener(i.tagName === "INPUT" ? "input" : "change", () => { this.filtro[i.dataset.filtro] = i.value; this.#filtrar(); }));
    el.querySelector("[name=quem]")?.addEventListener("change", (ev) => { this.ator = game.actors.get(ev.target.value); this.render(); });
    if (this.aba === "divindades") this.#filtrar();
    el.querySelectorAll("[name=magias]").forEach(i => i.addEventListener("change", async () => { await guardar("magias", i.value); this.render(); }));
    const busca = el.querySelector("[data-busca-povo]"); if (busca) { busca.addEventListener("input", () => { this.textoPovo = busca.value; this.#filtrarPovos(); }); this.#filtrarPovos(); }
  }
  #filtrar() {
    let n = 0; for (const g of this.element.querySelectorAll(".re-grupo")) {
      let algum = false; for (const a of g.querySelectorAll(".re-deus")) { const ok = combina(D.divindades.find(d => d.id === a.dataset.id), this.filtro); a.hidden = !ok; if (ok) { algum = true; n++; } } g.hidden = !algum;
    }
    const vazio = this.element.querySelector(".re-vazio"); if (vazio) vazio.hidden = n > 0;
  }
  #filtrarPovos() {
    let n = 0; for (const g of this.element.querySelectorAll(".re-grupo")) { let algum = false; for (const a of g.querySelectorAll(".re-povo")) { const ok = combinaPovo(D.povos.find(p => p.id === a.dataset.id), this.textoPovo); a.hidden = !ok; if (ok) { algum = true; n++; } } g.hidden = !algum; }
    this.element.querySelector(".re-vazio").hidden = n > 0;
  }
  async close(o) { if (!o?.force && !await this.largar()) return this; return super.close(o); }
  _onClose(o) { super._onClose?.(o); if (aberta === this) aberta = null; }
  static async #aba(ev, a) { if (!await this.largar()) return; this.aba = a.dataset.id; this.render(); }
  /** Sair da edição: pergunta só se algo mudou. */
  async largar() {
    if (!this.edita) return true; const agora = this.edita.ler?.() ?? this.edita.d, limpa = (d) => { const { _fichas, ...r } = d; return JSON.stringify(Object.entries(r).filter(([, v]) => v || v === 0).sort(([x], [y]) => x.localeCompare(y))); };
    if (limpa(agora) !== this.edita.antes && !await DialogV2.confirm({ window: { title: "Sair sem guardar" }, content: "<p>As mudanças desta página ainda não foram guardadas. Sair mesmo assim?</p>", rejectClose: false })) return false; this.edita = null; return true;
  }
  async abrirEditor(tipo, id) {
    if (!game.user.isGM || !await this.largar()) return; await carregado; const deus = tipo === "deus", base = id ? (deus ? D.divindades : D.povos).find(x => x.id === id) : novaDivindade(); if (!base) return;
    this.aba = deus ? "divindades" : "povos"; if (id) this[deus ? "sel" : "povo"] = id; this.edita = { tipo, d: deus && id ? rascunhoDeus(base, (await docDa(id))?.img) : foundry.utils.deepClone(base), ler: null }; await this.render({ force: true });
    const { _fichas, ...r } = this.edita.ler?.() ?? this.edita.d; this.edita.antes = JSON.stringify(Object.entries(r).filter(([, v]) => v || v === 0).sort(([x], [y]) => x.localeCompare(y))); const p = this.element?.querySelector(".re-detalhe"); if (p) p.scrollTop = 0; this.bringToFront();
  }
  static #editar() { const deus = this.aba === "divindades"; return this.abrirEditor(deus ? "deus" : "povo", deus ? this.sel : this.povo); }
  static #nova() { return this.abrirEditor("deus", null); }
  static async #cancelar() { if (await this.largar()) this.render(); }
  static async #guardar(ev, a) {
    const ed = this.edita, n = ed?.ler?.(); if (!n) return; a.disabled = true; try { if (!await (ed.tipo === "deus" ? guardarDeus(n) : guardarPovo(n))) return void (a.disabled = false); } catch (e) { a.disabled = false; throw e; }
    this.edita = null; if (ed.tipo === "deus") this.sel = n.id; ui.notifications.info(`${n.nome}: mudanças guardadas.`); this.render();
  }
  static async #original() {
    const ed = this.edita, deus = ed.tipo === "deus", nova = ed.d.nova; if (!await DialogV2.confirm({ window: { title: nova ? "Apagar a divindade" : "Voltar ao original" }, content: nova ? `<p>Apagar ${foundry.utils.escapeHTML(ed.d.nome)} do compêndio? Quem já segue continua com ela na ficha.</p>` : `<p>${foundry.utils.escapeHTML(ed.d.nome)} volta a ser como vem no módulo. As suas mudanças se perdem.</p>`, rejectClose: false })) return;
    this.edita = null; await (deus ? desfazerDeus : desfazerPovo)(ed.d.id); if (nova) this.sel = ""; this.render();
  }
  static async #racas() { await escolherRacas(); }
  static async #linguasPadrao() { await porLinguasFora(D.linguas.fora); this.render(); }
  static async #ver(ev, a) { if (!await this.largar()) return; this.sel = a.dataset.id; await this.render(); const p = this.element?.querySelector(".re-detalhe"); if (p) p.scrollTop = 0; }
  static async #dar() {
    const id = this.element.querySelector("[name=quem]")?.value, ator = id ? game.actors.get(id) : this.personagens()[0]; if (!ator) return;
    const d = D.divindades.find(x => x.id === this.sel); if (ator.deity && ator.deity.name !== d.nome && !await DialogV2.confirm({ window: { title: "Trocar de divindade" }, content: `<p>${foundry.utils.escapeHTML(ator.name)} segue ${foundry.utils.escapeHTML(ator.deity.name)}. Trocar por ${foundry.utils.escapeHTML(d.nome)}?</p>`, rejectClose: false })) return;
    await darDivindade(ator, this.sel); this.render();
  }
  static async #verPovo(ev, a) { if (!await this.largar()) return; this.povo = a.dataset.id; await this.render(); const p = this.element?.querySelector(".re-detalhe"); if (p) p.scrollTop = 0; }
  static async #darPovo() { const id = this.element.querySelector("[name=quem]")?.value, ator = id ? game.actors.get(id) : this.personagens()[0]; if (ator) { await darPovo(ator, this.povo); this.render(); } }
  static async #fichaPovo() { (await docDoPovo(this.povo))?.sheet.render(true); }
  static async #povos(ev, a) { a.disabled = true; await sincronizarPovos({ forcar: true }); this.render(); }
  static async #ficha() { (await docDa(this.sel))?.sheet.render(true); }
  static async #magia(ev, a) { (await fromUuid(a.dataset.uuid))?.sheet.render(true); }
  static async #linguas(ev, a) { a.disabled = true; await aplicarLinguas(); this.render(); ui.notifications.info("Línguas de Faerûn ligadas. As que não existem nos Reinos saíram da lista de escolha."); }
  static async #desfazer(ev, a) { a.disabled = true; await desfazerLinguas(); this.render(); ui.notifications.info("O ajuste de línguas voltou ao que era."); }
  static async #deuses(ev, a) { a.disabled = true; await sincronizarDivindades({ forcar: true }); await sincronizarExtras({ forcar: true }); this.render(); }
  static async #livros(ev, a) { a.disabled = true; await sincronizarDiarios({ forcar: true }); this.render(); }
  static #biblioteca() { if (casa()) casa().api?.livros?.biblioteca?.(); else packLivros()?.render(true); }
  static #ajustes() { game.settings.sheet.render(true); }
}
export function abrirGuia(op = {}) {
  if (aberta?.rendered) { if (aberta.edita) { aberta.bringToFront(); return aberta; } if (op.aba) aberta.aba = op.aba; if (op.ator) aberta.ator = op.ator; if (op.escolha) aberta.sel = op.escolha; aberta.render(); aberta.bringToFront(); return aberta; }
  aberta = new Guia(op); aberta.render({ force: true }); return aberta;
}
/** Abre a página da divindade ou do povo já em modo de edição. */
export const editarNoGuia = (tipo, id) => { if (!aberta?.rendered) aberta = new Guia({ aba: tipo === "deus" ? "divindades" : "povos" }); return aberta.abrirEditor(tipo, id); };
export const redesenharGuia = () => { if (aberta?.rendered) aberta.render(); };
/** Para o menu de ajustes do Foundry. */
export class AbreAjustes extends ApplicationV2 { render() { abrirGuia({ aba: "ajustes" }); return Promise.resolve(this); } }
