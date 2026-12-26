// =============================================================================
// Ligar e desligar partes: agrupadas pelo módulo de que fazem parte, com os
// ajustes de cada uma ali mesmo e o que sai junto quando ela é desligada.
// =============================================================================
import { MODULO } from "./essencia/config.js";
import { PARTES, FAMILIA, estadoPartes, lerSalvo, ativo, desteMundo, recarregarTodos } from "./partes.js";

const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const REINOS = "reinos-esquecidos";
/** O que cada módulo é, numa frase. */
const SOBRE = {
  [MODULO]: "O que os outros módulos usam em comum. Não dá para desligar inteiro.",
  "regras-casa-cidade": "Lojas, pessoas, cidades, missões, diários e anotações.",
  "regras-casa-grupo": "Ficha do grupo, estoque, viagem, saque e cozinha.",
  "regras-casa-bestiario": "O que o grupo sabe das criaturas e os livros que ensinam.",
  "regras-casa-combate": "Movimento, ações, obstáculos, HUD e Harrow.",
  "regras-casa-oficina": "Ferramentas de preparo: tokens, mapas, encontros e pedidos.",
  "regras-casa-traducao": "Fichas, magias, itens e diários em português.",
  "regras-casa-companhia": "Estadias, bênçãos e o Editor da Casa.",
  "rotr-durabilidade": "PV e Dureza dos itens, materiais especiais, forja e Pedras de Essência.",
  [REINOS]: "Divindades, línguas, povos e livros de Faerûn. Escolhas dele no guia (Shift + G)."
};
const NOMES = { [MODULO]: "Base", ...FAMILIA, [REINOS]: "Reinos Esquecidos" };
/** Módulos com ajustes no próprio nome (os outros guardam tudo na Base). */
const PROPRIOS = new Set(["rotr-durabilidade", REINOS]);

/** Ajustes que não são de nenhuma parte e pertencem a outro módulo que não a Base. */
const SOLTOS = { ancestralidadeParagon: "regras-casa-combate", mouseLateral: "regras-casa-cidade" };

const tipoDe = (s) => { const t = s.type, F = foundry.data.fields; if (s.choices) return "lista"; if (t === Boolean || t instanceof F.BooleanField) return "sim"; if (t === Number || t instanceof F.NumberField) return "numero"; if (t === String || t instanceof F.StringField) return s.filePicker ? null : "texto"; return null; };
const ajuste = (ns, k) => { const s = game.settings.settings.get(`${ns}.${k}`); return s?.config && tipoDe(s) ? s : null; };
const daParte = (p) => p.configs.map(k => ajuste(MODULO, k)).filter(Boolean);
function doModulo(id) {
  if (PROPRIOS.has(id)) return [...game.settings.settings.values()].filter(s => s.namespace === id && s.config && tipoDe(s));
  const donos = new Set(PARTES.flatMap(p => p.configs)); return [...game.settings.settings.values()].filter(s => s.namespace === MODULO && s.config && tipoDe(s) && !donos.has(s.key) && (SOLTOS[s.key] ?? MODULO) === id);
}

export class JanelaPartes extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-partes", classes: ["rotr-partes2"], window: { title: "Ligar e desligar partes", icon: "fa-solid fa-toggle-on", resizable: true }, position: { width: Math.min(860, innerWidth - 40), height: Math.min(760, innerHeight - 60) } };
  mod = ""; busca = ""; abertos = new Set(); partes = {}; modulos = {}; ajustes = {};
  get mudancas() { return [this.partes, this.modulos, this.ajustes].reduce((n, o) => n + Object.keys(o).length, 0); }
  estado() { return estadoPartes({ ...lerSalvo(), ...this.partes }); }
  lista() { return Object.keys(NOMES).filter(id => game.modules.has(id) && desteMundo(id)); }
  moduloLigado(id) { return this.modulos[id] ?? ativo(id); }
  valor(s) { const id = `${s.namespace}.${s.key}`; return id in this.ajustes ? this.ajustes[id] : game.settings.get(s.namespace, s.key); }

  campo(s) {
    const id = `${s.namespace}.${s.key}`, v = this.valor(s), t = tipoDe(s), n = h(game.i18n.localize(s.name ?? s.key)), eu = s.scope === "world" ? "" : ` <em>só na sua tela</em>`, loc = (x) => h(game.i18n.localize(x));
    const c = t === "sim" ? `<input type="checkbox" data-aj="${id}" ${v ? "checked" : ""}>` : t === "lista" ? `<select data-aj="${id}">${Object.entries(typeof s.choices === "function" ? s.choices() : s.choices).map(([k, r]) => `<option value="${h(k)}" ${String(v) === k ? "selected" : ""}>${loc(r)}</option>`).join("")}</select>`
      : t === "numero" ? `<input type="number" data-aj="${id}" value="${h(v)}" ${s.range ? `min="${s.range.min}" max="${s.range.max}" step="${s.range.step ?? 1}"` : `step="any"`}>` : `<input type="text" data-aj="${id}" value="${h(v)}">`;
    return `<label class="pt-aj ${t}"><span><b>${n}</b>${eu}${s.hint ? `<small>${loc(s.hint)}</small>` : ""}</span>${c}</label>`;
  }
  gaveta(chave, l) { if (!l.length) return ""; const a = this.abertos.has(chave); return `<a class="pt-abre" data-abre="${chave}" role="button" aria-expanded="${a}"><i class="fa-solid ${a ? "fa-chevron-down" : "fa-chevron-right"}"></i> Ajustes (${l.length})</a>${a ? `<div class="pt-ajs">${l.map(s => this.campo(s)).join("")}</div>` : ""}`; }
  parte(p, e, vivo) {
    const pai = !p.dentro || e[p.dentro], falta = p.precisa && !this.moduloLigado(p.precisa), on = e[p.id] && !falta;
    return `<div class="pt-parte ${p.dentro ? "dentro" : ""} ${on ? "" : "off"}"><label class="pt-linha"><input type="checkbox" data-parte="${p.id}" ${on ? "checked" : ""} ${vivo && pai && !falta ? "" : "disabled"}><i class="fa-solid ${p.icone}"></i><span><b>${h(p.nome)}</b><small>${h(p.dica)}</small>${falta ? `<small class="pt-falta">Precisa do módulo ${h(NOMES[p.precisa])}, que está desligado.</small>` : p.sai ? `<small class="pt-sai"><b>Se desligar, sai:</b> ${h(p.sai)}</small>` : ""}</span></label>${on && vivo ? this.gaveta(p.id, daParte(p)) : ""}</div>`;
  }
  secao(id, e, q) {
    const vivo = this.moduloLigado(id), casa = (p) => !q || `${p.nome} ${p.dica} ${daParte(p).map(s => game.i18n.localize(s.name ?? "")).join(" ")}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(q), ps = PARTES.filter(p => p.modulo === id && casa(p)); if (q && !ps.length) return "";
    const gerais = q || !vivo ? [] : doModulo(id), titulo = game.modules.get(id)?.title ?? id;
    return `<section class="pt-mod ${vivo ? "" : "fora"}"><header><div><h3>${h(NOMES[id])}</h3><small data-tooltip="Nome na lista de módulos do Foundry">${h(titulo)}</small><p>${h(SOBRE[id] ?? "")}</p></div>${id === MODULO ? "" : `<label class="pt-inteiro"><input type="checkbox" data-modulo="${id}" ${vivo ? "checked" : ""}> Módulo ligado</label>`}</header>${vivo ? "" : `<p class="pt-aviso">Desligado neste mundo. Os dados continuam guardados.</p>`}${ps.map(p => this.parte(p, e, vivo)).join("")}${gerais.length ? `<div class="pt-parte">${this.gaveta(`mod:${id}`, gerais).replace("Ajustes (", ps.length ? "Outros ajustes deste módulo (" : "Ajustes deste módulo (")}</div>` : ""}</section>`;
  }
  async _renderHTML() {
    const e = this.estado(), ids = this.lista(), q = this.busca.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), mostra = q || !this.mod ? ids : [this.mod];
    const conta = (id) => { const l = PARTES.filter(p => p.modulo === id); return !this.moduloLigado(id) ? "desligado" : l.length ? `${l.filter(p => e[p.id]).length} de ${l.length}` : ""; }, n = this.mudancas;
    return `<div class="pt"><nav class="pt-lado"><input type="search" name="busca" value="${h(this.busca)}" placeholder="Procurar" aria-label="Procurar parte">${["", ...ids].map(id => `<a data-mod="${id}" class="${!q && this.mod === id ? "on" : ""}"><span>${id ? h(NOMES[id]) : "Todos os módulos"}</span><small>${id ? conta(id) : ""}</small></a>`).join("")}</nav>
      <div class="pt-corpo">${mostra.map(id => this.secao(id, e, q)).join("") || `<p class="pt-aviso">Nada com esse nome.</p>`}</div>
      <footer class="pt-pe"><small>Desligar só esconde: o que já foi guardado volta quando você ligar de novo. Mudar uma parte recarrega a página de todos.</small><button type="button" data-faz="fechar">Cancelar</button><button type="button" class="forte" data-faz="salvar" ${n ? "" : "disabled"}><i class="fa-solid fa-floppy-disk"></i> Salvar${n ? ` (${n})` : ""}</button></footer></div>`;
  }
  _replaceHTML(r, c) { const y = [".pt-corpo", ".pt-lado"].map(s => c.querySelector(s)?.scrollTop ?? 0), foco = document.activeElement?.name === "busca" && c.contains(document.activeElement); c.innerHTML = r; [".pt-corpo", ".pt-lado"].forEach((s, i) => { c.querySelector(s).scrollTop = y[i]; }); if (foco) { const i = c.querySelector("[name=busca]"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  /** Guarda a escolha; voltar ao valor de antes tira da conta. */
  anotar(onde, k, v, antes) { if (v === antes) delete onde[k]; else onde[k] = v; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element, buscar = foundry.utils.debounce(() => this.render(), 200);
    el.addEventListener("input", (ev) => { if (ev.target.name === "busca") { this.busca = ev.target.value; buscar(); } });
    el.addEventListener("change", (ev) => {
      const t = ev.target, d = t.dataset;
      if (d.parte) this.anotar(this.partes, d.parte, t.checked, estadoPartes(lerSalvo())[d.parte]);
      else if (d.modulo) this.anotar(this.modulos, d.modulo, t.checked, ativo(d.modulo));
      else if (d.aj) { const s = game.settings.settings.get(d.aj), n = Number(t.value), v = t.type === "checkbox" ? t.checked : t.type === "number" || (s.type === Number && t.tagName === "SELECT") ? (Number.isFinite(n) && t.value !== "" ? n : this.valor(s)) : t.value; this.anotar(this.ajustes, d.aj, v, game.settings.get(s.namespace, s.key)); }
      else return; this.render();
    });
    el.addEventListener("click", (ev) => {
      const m = ev.target.closest("[data-mod]"), a = ev.target.closest("[data-abre]"), f = ev.target.closest("[data-faz]");
      if (m) { this.mod = m.dataset.mod; this.busca = ""; const c2 = el.querySelector(".pt-corpo"); if (c2) c2.scrollTop = 0; return this.render(); }
      if (a) { const k = a.dataset.abre; this.abertos.has(k) ? this.abertos.delete(k) : this.abertos.add(k); return this.render(); }
      if (f?.dataset.faz === "fechar") return this.close(); if (f?.dataset.faz === "salvar") return this.salvar();
    });
  }
  async salvar() {
    let recarrega = Object.keys(this.partes).length + Object.keys(this.modulos).length > 0;
    for (const [id, v] of Object.entries(this.ajustes)) { const s = game.settings.settings.get(id); await game.settings.set(s.namespace, s.key, v); recarrega ||= !!s.requiresReload; }
    // A que herdava de outra guarda o próprio valor antes que a outra mude
    if (Object.keys(this.partes).length) { const salvo = lerSalvo(), antes = estadoPartes(salvo), herdeiras = Object.fromEntries(PARTES.filter(p => p.herda && salvo?.[p.id] === undefined && p.herda in this.partes).map(p => [p.id, antes[p.id]])); await game.settings.set(MODULO, "partes", { ...salvo, ...herdeiras, ...this.partes }); }
    if (Object.keys(this.modulos).length) await game.settings.set("core", "moduleConfiguration", { ...game.settings.get("core", "moduleConfiguration"), ...this.modulos });
    this.partes = {}; this.modulos = {}; this.ajustes = {}; await this.close();
    if (recarrega) recarregarTodos(); else ui.notifications.info("Ajustes salvos.");
  }
  _onClose(o) { super._onClose?.(o); janela = null; }
}
let janela = null;
export function abrirPartes(modulo = "") { janela ??= new JanelaPartes(); if (modulo) janela.mod = modulo; return janela.render({ force: true }); }
