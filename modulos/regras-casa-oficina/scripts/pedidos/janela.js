// Central de pedidos — a janela do Mestre: Ações, Testes, Condições e Placar.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ACOES, PERICIAS, SALVAMENTOS, DEFESAS, CONDICOES, MODOS, AJUSTES, GRAUS, TODAS, chaveDe, conta, emIngles, nomeDaAcao } from "./catalogo.js";
import { previaCD, resolverCD, doGrupo, selecionados, bonus, regraDe, pedir, pedidos, pedidoDe, resultados, rolarPedido, rolarNPCs, lembrar, valorDe, mudarCondicao, tirarCondicao, danoPersistente, aplicarAosQueFalharam } from "./mesa.js";
import { percepcaoDoGrupo, botaoPercepcao, arrastar } from "./percepcao.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), sinal = (n) => `${n >= 0 ? "+" : ""}${n}`, limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const GLIFO = { 1: "A", 2: "D", 3: "T", r: "R" }, glifo = (c) => c ? `<span class="action-glyph">${GLIFO[c]}</span>` : "";
const salvo = () => { try { return JSON.parse(localStorage.getItem("rotr.pedidos") ?? "{}"); } catch { return {}; } };

class Central extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-pedidos", classes: ["rotr-pedidos"], position: { width: 960, height: 700 }, window: { title: "Central de pedidos", icon: "fa-solid fa-hand-point-up", resizable: true } };
  aba = "acoes"; busca = ""; fora = new Set(); fonte = "grupo"; regraAberta = null; rodadas = 0; valor = 1; ocupado = false;
  o = { modo: "regras", regra: true, mostrarCD: false, cd: { modo: "nada", n: 15, nivel: null, ajuste: 0 }, ...salvo() };
  /** Nome da perícia, defesa ou condição, na língua escolhida. */
  n(slug, pt) { return this.o.en ? emIngles(slug) : pt; }
  guardar() { try { localStorage.setItem("rotr.pedidos", JSON.stringify(this.o)); } catch { /* sem armazenamento, vale só agora */ } }
  todos() { return this.fonte === "ficha" && this.ficha ? [this.ficha] : this.fonte === "grupo" ? doGrupo() : selecionados(); }
  quem() { return this.todos().filter(a => !this.fora.has(a.uuid)); }

  async _renderHTML() {
    const ab = [["acoes", "fa-person-running", "Ações"], ["testes", "fa-dice-d20", "Testes e salvamentos"], ["condicoes", "fa-skull-crossbones", "Condições"], ["placar", "fa-list-check", "Placar"]];
    return `<div class="pd ${this.o.en ? "rotr-original" : ""}"><nav class="pd-abas">${ab.map(([id, i, n]) => `<a data-faz="aba" data-id="${id}" class="${this.aba === id ? "ativa" : ""}"><i class="fa-solid ${i}"></i> ${n}</a>`).join("")}${botaoPercepcao}<a data-faz="lingua" class="pd-lingua ${this.o.en ? "on" : ""}" data-tooltip="Mostrar os nomes das ações, perícias e condições ${this.o.en ? "em português" : "em inglês"}"><i class="fa-solid fa-language"></i> ${this.o.en ? "EN" : "PT"}</a></nav>${this.aba === "placar" ? "" : this.topo()}<div class="pd-corpo">${await this[`_${this.aba}`]()}</div></div>`;
  }
  topo() {
    const l = this.todos(), cd = this.o.cd, pede = this.aba !== "condicoes", alvo = [...game.user.targets][0];
    return `<header class="pd-topo"><div class="pd-linha"><b>Para</b><button type="button" data-faz="fonte" data-id="grupo" class="${this.fonte === "grupo" ? "on" : ""}">Grupo</button><button type="button" data-faz="fonte" data-id="tokens" class="${this.fonte === "tokens" ? "on" : ""}" data-tooltip="Os tokens que você selecionou no mapa, inclusive NPCs">Selecionados (${selecionados().length})</button>${this.ficha ? `<button type="button" data-faz="fonte" data-id="ficha" class="${this.fonte === "ficha" ? "on" : ""}">Só ${h(this.ficha.name)}</button>` : ""}
      ${l.map(a => `<a class="pd-quem ${this.fora.has(a.uuid) ? "" : "on"}" data-faz="quem" data-id="${h(a.uuid)}"><img src="${h(a.token?.texture?.src ?? a.img)}" alt=""> ${h(a.token?.name ?? a.name)}</a>`).join("") || `<em>${this.fonte === "grupo" ? "A ficha do grupo está sem personagens." : "Selecione tokens no mapa."}</em>`}</div>
      ${pede ? `<div class="pd-linha"><b>Resultado</b>${Object.entries(MODOS).map(([k, [n, i, d]]) => `<button type="button" data-faz="modo" data-id="${k}" class="${this.o.modo === k ? "on" : ""}" data-tooltip="${d}"><i class="fa-solid ${i}"></i> ${n}</button>`).join("")}</div>
      <div class="pd-linha"><b>CD</b><select name="cdModo">${[["nada", "Sem CD"], ["numero", "Digitar"], ["nivel", "Por nível"], ["alvo", "Defesa do alvo marcado"]].map(([k, n]) => `<option value="${k}" ${cd.modo === k ? "selected" : ""}>${n}</option>`).join("")}</select>
        ${cd.modo === "numero" ? `<input type="number" name="cdN" value="${cd.n}" min="1" max="60">` : cd.modo === "nivel" ? `<input type="number" name="cdNivel" value="${cd.nivel ?? this.nivel()}" min="-1" max="20"><select name="cdAjuste">${AJUSTES.map(([v, n]) => `<option value="${v}" ${v === cd.ajuste ? "selected" : ""}>${n}${v ? ` (${sinal(v)})` : ""}: CD ${resolverCD({ ...cd, nivel: cd.nivel ?? this.nivel(), ajuste: v }).valor}</option>`).join("")}</select>` : cd.modo === "alvo" ? `<em>${alvo ? h(alvo.name) : "Marque um alvo (tecla T sobre o token)"}</em>` : ""}
        ${cd.modo !== "nada" && previaCD({ ...cd, nivel: cd.nivel ?? this.nivel() }) ? `<b class="pd-previa">${h(previaCD({ ...cd, nivel: cd.nivel ?? this.nivel() }))}</b>` : ""}<label><input type="checkbox" name="mostrarCD" ${this.o.mostrarCD ? "checked" : ""}> mostrar a CD</label><label><input type="checkbox" name="regra" ${this.o.regra ? "checked" : ""}> mandar a regra junto</label></div>` : `<div class="pd-linha"><b>Valor</b><input type="number" name="valor" value="${this.valor}" min="1" max="6"><b>Dura</b><input type="number" name="rodadas" value="${this.rodadas}" min="0" max="100"><em>rodadas (0 = até alguém tirar)</em></div>`}</header>`;
  }
  nivel() { const l = doGrupo().map(a => a.level); return l.length ? Math.round(l.reduce((s, n) => s + n, 0) / l.length) : 1; }

  async _acoes() {
    const fav = new Set(game.user.getFlag(MODULO, "pedidosFav") ?? []), lista = game.settings.get(MODULO, "pedidosSalvos") ?? [];
    const linha = (stat, x) => { const k = chaveDe(stat, x), en = this.o.en ? x.nome : x.en !== x.nome ? x.en : ""; return `<div class="pd-acao ${this.regraAberta === k ? "on" : ""}" data-busca="${h(limpo(`${x.nome} ${x.en} ${PERICIAS[stat]} ${stat}`))}"><a class="pd-nome" data-faz="pedir" data-id="${k}" data-tooltip="${h(en)}<br>Clique: pedir. Botão direito: pedir cego">${glifo(x.custo)} ${h(nomeDaAcao(x, this.o.en))}</a>${x.secreto ? `<i class="fa-solid fa-eye-slash" data-tooltip="Secreta pelas regras"></i>` : ""}${x.defesa || x.cd ? `<small>${x.cd ? `CD ${x.cd}` : this.n(x.defesa, DEFESAS[x.defesa])}</small>` : ""}<a data-faz="regra" data-id="${k}" data-tooltip="Ler a regra"><i class="fa-solid fa-book-open"></i></a><a data-faz="fav" data-id="${k}" data-tooltip="Favorita"><i class="${fav.has(k) ? "fa-solid on" : "fa-regular"} fa-star"></i></a></div>`; };
    const favs = [...fav].filter(k => TODAS.has(k)), r = this.regraAberta && TODAS.get(this.regraAberta), texto = r ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(await regraDe(r.slug)) : "";
    return `<div class="pd-ferr"><input type="search" name="busca" value="${h(this.busca)}" placeholder="Procurar ação ou perícia, em português ou inglês…"><button type="button" data-faz="salvarPedido" data-tooltip="Guarda a última ação pedida, com o resultado e a CD de agora"><i class="fa-solid fa-bookmark"></i> Guardar o último pedido</button></div>
      ${lista.length ? `<div class="pd-salvos">${lista.map(s => `<span><a data-faz="usarSalvo" data-id="${s.id}" data-tooltip="${h(`${s.titulo}, ${MODOS[s.modo]?.[0] ?? ""}`)}"><i class="fa-solid fa-bookmark"></i> ${h(s.nome)}</a><a data-faz="tirarSalvo" data-id="${s.id}" aria-label="Apagar"><i class="fa-solid fa-xmark"></i></a></span>`).join("")}</div>` : ""}
      <div class="pd-dois ${r ? "com" : ""}"><div class="pd-colunas">${favs.length ? `<section class="pd-grupo fav"><h3><i class="fa-solid fa-star"></i> Favoritas</h3>${favs.map(k => { const x = TODAS.get(k); return linha(x.stat, x); }).join("")}</section>` : ""}${Object.entries(ACOES).map(([stat, l]) => `<section class="pd-grupo"><h3 data-faz="teste" data-id="${stat}" data-tooltip="Pedir só o teste de ${PERICIAS[stat]}">${this.n(stat, PERICIAS[stat])} <i class="fa-solid fa-dice-d20"></i></h3>${l.map(x => linha(stat, x)).join("")}</section>`).join("")}</div>
      ${r ? `<aside class="pd-regra"><a class="x" data-faz="regra" data-id=""><i class="fa-solid fa-xmark"></i></a><h3>${h(nomeDaAcao(r, this.o.en))}</h3><small data-en="${h(this.o.en ? r.nome : r.en)}"></small>${texto || "<p>Sem texto no compêndio.</p>"}</aside>` : ""}</div>`;
  }
  async _testes() {
    const l = this.quem(), saberes = new Map(); for (const a of l) for (const [k, s] of Object.entries(a.skills ?? {})) if (s.lore) saberes.set(k, s.label);
    const caixa = (slug, nome) => { const ms = l.map(a => [a.token?.name ?? a.name, bonus(a, slug)]).filter(x => x[1] != null).sort((x, y) => y[1] - x[1]); return `<a class="pd-teste" data-faz="teste" data-id="${h(slug)}" data-nome="${h(nome)}" data-tooltip="${h(ms.map(([n, b]) => `${n} ${sinal(b)}`).join("<br>") || "Ninguém tem")}"><b>${h(slug in DEFESAS ? this.n(slug, nome) : nome)}</b><small>${ms.length ? `melhor: ${h(ms[0][0])} ${sinal(ms[0][1])}` : "—"}</small></a>`; };
    return `<h3>Salvamentos e Percepção</h3><div class="pd-testes">${Object.entries({ ...SALVAMENTOS, perception: "Percepção" }).map(([k, n]) => caixa(k, n)).join("")}</div><h3>Perícias</h3><div class="pd-testes">${Object.entries(PERICIAS).slice(1).map(([k, n]) => caixa(k, n)).join("")}</div>${saberes.size ? `<h3>Saberes</h3><div class="pd-testes">${[...saberes].map(([k, n]) => caixa(k, n)).join("")}</div>` : ""}<p class="pd-dica">Clique para pedir. Botão direito pede cego. Com tokens de NPC selecionados, role por eles na aba Placar.</p>`;
  }
  async _condicoes() {
    const l = this.quem(); return `<div class="pd-ferr"><input type="search" name="busca" value="${h(this.busca)}" placeholder="Procurar condição…"></div><div class="pd-conds">${CONDICOES.map(([s, n, v]) => { const c = game.pf2e.ConditionManager.getCondition(s), tem = l.map(a => [a.token?.name ?? a.name, valorDe(a, s)]).filter(x => x[1]); return `<div class="pd-cond ${tem.length ? "tem" : ""}" data-busca="${h(limpo(`${n} ${s}`))}"><img src="${h(c?.img)}" alt=""><span><b>${h(this.n(s, n))}</b><small>${tem.length ? h(tem.map(([q, x]) => v ? `${q} ${x}` : q).join(", ")) : h(this.o.en ? n : emIngles(s))}</small></span><a data-faz="condMenos" data-id="${s}" data-tooltip="${v ? "Diminuir 1" : "Tirar"}"><i class="fa-solid fa-minus"></i></a><a data-faz="condMais" data-id="${s}" data-tooltip="${v ? "Somar o valor escolhido" : "Pôr"}"><i class="fa-solid fa-plus"></i></a>${v ? `<a data-faz="condTirar" data-id="${s}" data-tooltip="Tirar de vez"><i class="fa-solid fa-xmark"></i></a>` : ""}</div>`; }).join("")}</div>`;
  }
  async _placar() {
    const ms = pedidos(); if (!ms.length) return `<p class="pd-vazio">Nenhum pedido no chat ainda.</p>`;
    return ms.map(m => { const p = pedidoDe(m), l = resultados(m), c = conta(l), npc = l.some(x => !x.r && fromUuidSync(x.uuid) && !fromUuidSync(x.uuid).hasPlayerOwner);
      return `<article class="pd-placar" data-msg="${m.id}"><header><b>${h(p.nome)}</b><small>${MODOS[p.modo][0]}${p.cd ? ` · CD ${p.cd.valor}${p.cd.de ? ` (${h(p.cd.de)})` : ""}` : ""} · ${c.faltam ? `${c.faltam === 1 ? "falta 1" : `faltam ${c.faltam}`}` : "todos rolaram"}${p.cd ? ` · ${c.passou} ${c.passou === 1 ? "passou" : "passaram"}, ${c.falhou} ${c.falhou === 1 ? "falhou" : "falharam"}` : ""}</small>${c.faltam ? `<button type="button" data-faz="lembrar"><i class="fa-solid fa-bell"></i> Lembrar</button>` : ""}${npc ? `<button type="button" data-faz="npcs"><i class="fa-solid fa-dice"></i> Rolar pelos NPCs</button>` : ""}</header>
        <div class="pd-res">${l.map(x => { const g = GRAUS[x.r?.grau]; return `<span class="${g ? `g${g[1]}` : ""}">${h(x.nome)} ${x.r ? `<b>${x.r.total}</b>${g ? ` ${g[0]}` : ""}` : `<em>esperando</em> <a data-faz="porEle" data-id="${h(x.uuid)}" data-tooltip="Rolar por ele"><i class="fa-solid fa-dice-d20"></i></a>`}</span>`; }).join("")}</div>
        ${c.falhou ? `<div class="pd-linha"><b>Quem falhou fica</b><select name="cons">${CONDICOES.filter(x => x[0] !== "persistent-damage").map(([s, n]) => `<option value="${s}">${n}</option>`).join("")}</select><label>falha <input type="number" name="v1" value="1" min="1" max="6"></label><label>crítica <input type="number" name="v2" value="2" min="1" max="6"></label><button type="button" data-faz="consequencia">Aplicar</button></div>` : ""}</article>`; }).join("");
  }

  _replaceHTML(r, c) { const y = c.querySelector(".pd-corpo")?.scrollTop ?? 0, mesma = c.dataset.aba === this.aba; c.innerHTML = r; c.dataset.aba = this.aba; const e = c.querySelector(".pd-corpo"); if (e && mesma) e.scrollTop = y; this.filtrar(); }
  filtrar() { const q = limpo(this.busca).split(/\s+/).filter(Boolean); this.element.querySelectorAll("[data-busca]").forEach(e => { e.hidden = !q.every(w => e.dataset.busca.includes(w)); }); this.element.querySelectorAll(".pd-grupo").forEach(g => { g.hidden = !!q.length && !g.querySelector(".pd-acao:not([hidden])"); }); }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element;
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-faz]"); if (b) { e.preventDefault(); this.fazer(b, false); } });
    el.addEventListener("dragstart", arrastar);
    el.addEventListener("contextmenu", (e) => { const b = e.target.closest("[data-faz=pedir], [data-faz=teste]"); if (b) { e.preventDefault(); this.fazer(b, true); } });
    el.addEventListener("input", (e) => { if (e.target.name === "busca") { this.busca = e.target.value; this.filtrar(); } });
    el.addEventListener("change", (e) => {
      const t = e.target, n = Number(t.value); if (t.name === "cdModo") this.o.cd.modo = t.value; else if (t.name === "cdN") this.o.cd.n = n; else if (t.name === "cdNivel") this.o.cd.nivel = n; else if (t.name === "cdAjuste") this.o.cd.ajuste = n; else if (t.name === "mostrarCD") this.o.mostrarCD = t.checked; else if (t.name === "regra") this.o.regra = t.checked; else if (t.name === "valor") { this.valor = Math.max(1, n || 1); return; } else if (t.name === "rodadas") { this.rodadas = Math.max(0, n || 0); return; } else return;
      this.guardar(); if (t.name.startsWith("cd")) this.render();
    });
    this.ganchos = [["controlToken", 60], ["targetToken", 60], ["createItem", 150], ["deleteItem", 150], ["updateItem", 150]].map(([k, ms]) => { const f = foundry.utils.debounce(() => { if (this.rendered && !this.ocupado && !(this.aba === "placar")) this.render(); }, ms); return [k, Hooks.on(k, f)]; });
  }
  _onClose(o) { super._onClose(o); for (const [k, id] of this.ganchos ?? []) Hooks.off(k, id); }

  async mandar(stat, acao, cego, extra = {}) {
    const cd = { ...this.o.cd, nivel: this.o.cd.nivel ?? this.nivel() }, d = { stat, acao, nome: extra.nome, quem: this.quem(), modo: cego ? "cego" : this.o.modo, cd, mostrarCD: this.o.mostrarCD, regra: this.o.regra, ...extra };
    if (d.cd.modo === "alvo" && acao?.defesa && !game.user.targets.size) ui.notifications.warn("Nenhum alvo marcado: o pedido vai sem CD.");
    const m = await pedir(d); if (m) { this.ultimo = { stat, chave: acao ? chaveDe(stat, acao) : null, nome: extra.nome ?? null, titulo: acao?.nome ?? extra.nome ?? DEFESAS[stat], modo: d.modo, cd: d.cd, mostrarCD: d.mostrarCD, regra: d.regra }; ui.notifications.info(`Pedido enviado: ${this.ultimo.titulo}. O resultado aparece na aba Placar.`); }
  }
  async fazer(b, direito) {
    const f = b.dataset.faz, id = b.dataset.id, msg = game.messages.get(b.closest("[data-msg]")?.dataset.msg);
    if (f === "aba") { this.aba = id; this.busca = ""; return this.render(); } if (f === "fonte") { this.fonte = id; this.fora.clear(); return this.render(); } if (f === "quem") { this.fora.has(id) ? this.fora.delete(id) : this.fora.add(id); return this.render(); } if (f === "modo") { this.o.modo = id; this.guardar(); return this.render(); }
    if (f === "lingua") { this.o.en = !this.o.en; this.guardar(); return this.render(); }
    if (f === "regra") { this.regraAberta = !id || this.regraAberta === id ? null : id; return this.render(); }
    if (this.ocupado) return; this.ocupado = true;
    try {
      if (f === "percepcao") await percepcaoDoGrupo();
      else if (f === "pedir") await this.mandar(TODAS.get(id).stat, TODAS.get(id), direito);
      else if (f === "teste") await this.mandar(id, null, direito, b.dataset.nome ? { nome: b.dataset.nome } : {});
      else if (f === "fav") { const l = new Set(game.user.getFlag(MODULO, "pedidosFav") ?? []); l.has(id) ? l.delete(id) : l.add(id); await game.user.setFlag(MODULO, "pedidosFav", [...l]); }
      else if (f === "salvarPedido") await this.salvar(); else if (f === "tirarSalvo") await game.settings.set(MODULO, "pedidosSalvos", game.settings.get(MODULO, "pedidosSalvos").filter(s => s.id !== id));
      else if (f === "usarSalvo") { const s = game.settings.get(MODULO, "pedidosSalvos").find(x => x.id === id); if (s) await this.mandar(s.stat, s.chave ? TODAS.get(s.chave) : null, false, { ...(s.chave ? {} : { nome: s.titulo }), modo: s.modo, cd: s.cd, mostrarCD: s.mostrarCD, regra: s.regra }); }
      else if (f === "condMais" || f === "condMenos" || f === "condTirar") { const q = this.quem(); if (!q.length) ui.notifications.warn("Escolha quem recebe."); else if (f === "condTirar") await tirarCondicao(q, id); else if (f === "condMenos") await mudarCondicao(q, id, -1); else if (id === "persistent-damage") await this.persistente(q); else await mudarCondicao(q, id, this.valor, { rodadas: this.rodadas }); }
      else if (f === "lembrar") await lembrar(msg); else if (f === "npcs") await rolarNPCs(msg); else if (f === "porEle") await rolarPedido(msg, fromUuidSync(id));
      else if (f === "consequencia") { const a = b.closest("article"), v = (n) => Math.max(1, Number(a.querySelector(`[name=${n}]`).value) || 1), nomes = await aplicarAosQueFalharam(msg, a.querySelector("[name=cons]").value, v("v1"), v("v2")); ui.notifications.info(`Aplicado em ${nomes.join(", ")}.`); }
    } catch (e) { console.error("rotr | pedidos", e); ui.notifications.error(e.message); } finally { this.ocupado = false; if (this.rendered) this.render(); }
  }
  async salvar() {
    if (!this.ultimo) return ui.notifications.info("Peça uma ação ou um teste primeiro; depois guarde."); const nome = await DialogV2.prompt({ window: { title: "Guardar pedido" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Nome</label><input type="text" name="n" value="${h(this.ultimo.titulo)}" autofocus></div><p class="hint">Exemplo: "Emboscada", "Armadilha do corredor".</p>`, ok: { label: "Guardar", callback: (e, b) => b.form.elements.n.value.trim() } });
    if (nome) await game.settings.set(MODULO, "pedidosSalvos", [...(game.settings.get(MODULO, "pedidosSalvos") ?? []), { ...this.ultimo, id: foundry.utils.randomID(8), nome }]);
  }
  async persistente(q) {
    const tipos = Object.entries(CONFIG.PF2E.damageTypes).filter(([k]) => k !== "untyped"), r = await DialogV2.prompt({ window: { title: "Dano persistente" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Dano</label><input type="text" name="f" value="1d6" autofocus></div><div class="form-group"><label>Tipo</label><select name="t">${tipos.map(([k, n]) => `<option value="${k}" ${k === "bleed" ? "selected" : ""}>${h(game.i18n.localize(n))}</option>`).join("")}</select></div><div class="form-group"><label>CD para parar</label><input type="number" name="c" value="15"></div>`, ok: { label: "Pôr", callback: (e, b) => ({ f: b.form.elements.f.value.trim(), t: b.form.elements.t.value, c: Number(b.form.elements.c.value) || 15 }) } });
    if (r) await danoPersistente(q, r.f, r.t, r.c);
  }
}
let janela = null;
/** ator: abre já pedindo só para ele (atalho da ficha). */
export function abrirPedidos(aba = null, ator = null) { if (!game.user.isGM) return; if (janela?.rendered && !aba) { janela.close(); return null; } if (!janela?.rendered) janela = new Central(); if (aba) janela.aba = aba; if (ator) { janela.ficha = ator; janela.fonte = "ficha"; janela.fora.clear(); } janela.render({ force: true }); return janela; }
export const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && janela.aba === "placar" && !janela.ocupado && !/INPUT|SELECT/.test(document.activeElement?.tagName)) janela.render(); }, 150);
