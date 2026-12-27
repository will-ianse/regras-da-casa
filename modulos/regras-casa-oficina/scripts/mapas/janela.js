// =============================================================================
// Oficina de mapas (só o Mestre): painel ao lado do mapa, sempre da cena aberta.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { unirFormas, paredesDoChao, semRepetir, cortar, diferenca } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
import { nevoaDe, preverNevoa } from "./nevoa.js";
import { confDe, refazer, paredesDoMestre, natureza, gravar, OPC } from "./grossas.js";
import { bruto, copiar, aplicar, remendosDe, numerosDe, apagarParte } from "./remendo.js";
import { extrasDe } from "./pecas-regras.js";
import { comoTeto, perguntarLuz } from "./pecas.js";
import { alinharCena, desfazerGrade, procurarGrade, gradeAntes, empurrar } from "./grade.js";
import { abrirImagem, endereco } from "./estoque.js";
import { tamanhoNaGrade } from "./estoque-regras.js";
import { abrirAcabamento, acabamentoAberto } from "./acabamento.js";
import { abrirEstoque } from "./galeria.js";
import { novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { levarMapa, trazerMapa } from "./pacote-janela.js";
import { TIPOS as AMBIENTES, LUZES, tipoDe as ambienteDe, porTipo, novoInterior, mudarInterior, tirarInterior, interioresDe } from "./ambiente.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { aliviar, voltarOriginal, dividir, recortarCena, medir, pesadoDe, temOriginal, mb } from "./pesado.js";
import { memoria, tamanhoLeve } from "./pesado-regras.js";
import { MODELOS, sugerir, agrupar } from "../../../rotr-sistemas-casa/scripts/mapas/obst-regras.js";
import { ESPECIES, TIPOS, PADRAO, especieDe } from "./especies.js";
import { Ferramenta, NAS_PAREDES } from "./ferramenta.js";
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;

const AJUDA = {
  seguir: "Acerte a espessura e clique bem no meio de uma parede: ele a segue pelo desenho. Clique em outras para somar; Alt + clique tira uma linha errada.",
  mover: "Arraste um remendo. Alt + arrastar duplica. Com o mouse nele, Shift + roda gira e Ctrl + roda muda o tamanho.",
  borracha: "Passe em cima do remendo para apagar só aquela parte. Alt devolve o que foi apagado. Shift + roda muda o tamanho.",
  grade: "Em rosa, a grade do Foundry. Puxe um retângulo de canto a canto sobre vários quadros do desenho (quanto mais, melhor) e diga quantos são.",
  retangulo: "Puxe um retângulo sobre o chão da sala, sem a parede. Alt tira um pedaço.",
  poligono: "Clique em cada canto do chão; duplo clique ou Enter fecha. Shift deixa reto.",
  livre: "Segure e contorne o chão (cavernas). Solte para fechar.",
  balde: "Clique no chão: ele se espalha pela cor. Melhor em mapa limpo.",
  linha: "Clique ponto a ponto e termine com duplo clique ou Enter; ou arraste de uma ponta à outra. Gruda nas pontas; Shift deixa livre.",
  dupla: "Clique na parede: duas folhas que abrem juntas. Arraste para dar a largura; funciona também onde não há parede.",
  porta: "Clique na parede, ou arraste para dar a largura. Onde não há parede, arraste de uma ponta à outra.", secreta: "Clique na parede: os jogadores só veem parede.",
  janela: "Clique na parede: dá para ver, não para passar.", vao: "Clique na parede para abrir uma passagem.", apagar: "Clique na parede ou porta para apagar.", tipo: "Clique numa parede para ela virar do tipo escolhido acima.",
  ajustar: "Arraste um ponto: tudo que está grudado vai junto. Arraste o meio de uma linha para dobrá-la. Alt + clique tira o ponto. Shift não alinha.",
  copiar: "Puxe um retângulo num pedaço limpo do chão, um pouco maior que o objeto.",
  recLivre: "Segure e contorne o objeto, passando um pouco por fora. Solte para abrir o acabamento.",
  recPontos: "Clique em volta do objeto; duplo clique ou Enter fecha e abre o acabamento.",
  colar: "Clique para pôr. Shift + roda gira, Ctrl + roda muda o tamanho, F espelha. Esc termina.",
  moldura: "Puxe um retângulo no mapa. Depois arraste os cantos, os lados ou o meio até ficar como quer, e confirme (ou Enter). Puxar por fora começa outro.",
  dentro: "Puxe um retângulo sobre a casa. Lá dentro a luz é outra e não chove.", dentroPontos: "Clique nos cantos da casa; duplo clique ou Enter fecha.",
  medir: "Arraste de um lado ao outro da parede desenhada."
};

/** Tira as marcas da parede grossa; a ligação da porta dupla e o obstáculo ficam. */
function semMarcas(o) { const { dupla, obst } = o.flags?.[MODULO] ?? {}; if (o.flags) { delete o.flags[MODULO]; if (dupla || obst) o.flags[MODULO] = { ...(dupla ? { dupla } : {}), ...(obst ? { obst } : {}) }; } return o; }

class Painel extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-mapas", classes: ["rotr-mapas"], position: { width: 340, height: "auto", left: 130, top: 80 },
    window: { title: "Oficina de mapas", icon: "fa-solid fa-map", resizable: false },
    actions: {
      modo(ev, el) { this.modo(this.f.modo === el.dataset.modo ? null : el.dataset.modo); },
      tipo(ev, el) { this.op.tipo = el.dataset.tipo; this.f.pintar(); return this.render(); },
      nevoa(ev, el) { return this.gravarNevoa({ tipo: el.dataset.tipo }); },
      tipoParede(ev, el) { return this.gravarParedes({ grossas: el.dataset.grossas === "1" }); },
      fazer() { return this.fazerParedes(); },
      aliviar() { return this.aliviarMapa(); },
      async comecar() { const p = canvas.stage.pivot, z = canvas.stage.scale.x; await canvas.scene.update({ initial: { x: Math.round(p.x), y: Math.round(p.y), scale: Math.round(z * 1000) / 1000 } }); ui.notifications.info("Pronto: quem abrir esta cena começa nesta vista."); return this.render(); },
      async semComeco() { await canvas.scene.update({ initial: { x: null, y: null, scale: null } }); return this.render(); },
      voltarOriginal() { return this.trabalharPesado("Voltando ao mapa original", () => voltarOriginal(this.cena)); },
      levar() { return levarMapa(this.cena); }, trazer() { return trazerMapa(); },
      dividir() { return this.dividirMapa(); }, recortar() { return this.recortarMapa(); }, async tirarInterior(ev, el) { await tirarInterior(this.cena, el.dataset.id); return this.render(); }, verInterior(ev, el) { const x = interioresDe(this.cena).find(y => y.id === el.dataset.id); if (x?.pts.length) return canvas.animatePan({ x: x.pts.reduce((a, p) => a + p[0], 0) / x.pts.length, y: x.pts.reduce((a, p) => a + p[1], 0) / x.pts.length, duration: 300 }); }, daVista() { return this.molduraDaVista(); }, semMoldura() { this.f.moldura = null; return this.modo(null); },
      limparChao() { const f = this.f, p = { formas: [f.formas, []], linhas: [f.linhas, []] }; f.formas = []; f.linhas = []; f.ultimo = null; f.pintar(); this.guardar(p); return this.render(); },
      duplicar(ev, el) { return this.duplicar(canvas.scene.tiles.get(el.closest("[data-id]").dataset.id)); },
      estoque() { abrirEstoque(); }, acabar() { return this.acabar(); },
      paraEstoque(ev, el) { return this.paraEstoque(canvas.scene.tiles.get(el.closest("[data-id]").dataset.id)); },
      async luzRemendo(ev, el) { const t = canvas.scene.tiles.get(el.closest("[data-id]").dataset.id), r = t && await perguntarLuz(t); if (!r) return; return this.mudar(() => t.update({ [`flags.${MODULO}.luz`]: r.luz, [`flags.${MODULO}.teto`]: r.teto, ...comoTeto(r.teto) }, OPC)); },
      acharGrade() { return this.procurar(); }, voltarGrade() { return this.naGrade(() => desfazerGrade(this.cena)); },
      empurrar(ev, el) { const [x, y] = el.dataset.para.split(",").map(Number); return this.naGrade(() => empurrar(this.cena, x, y)); },
      desfazer() { return this.desfazer(); },
      refazer() { return this.refazer(); },
      trancar(ev, el) { const t = canvas.scene.tiles.get(el.closest("[data-id]").dataset.id); return t?.update({ locked: !t.locked }, OPC).then(() => this.render()); },
      verRemendo(ev, el) { const t = canvas.scene.tiles.get(el.closest("[data-id]").dataset.id); return t?.update({ hidden: !t.hidden }, OPC).then(() => this.render()); },
      acharRemendo(ev, el) { const t = canvas.scene.tiles.get(el.closest("[data-id]").dataset.id); if (t) canvas.animatePan({ x: t.x, y: t.y, duration: 300 }); },
      tirarRemendo(ev, el) { const t = canvas.scene.tiles.get(el.closest("[data-id]").dataset.id); if (t && !t.locked) return this.mudar(() => t.delete(OPC)); }
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-oficina/templates/mapas.hbs`, scrollable: [".rm-remendos"] } };

  obst = { modelo: "mureta", nome: "Mureta", altura: 3, custo: 5, cd: 10 };
  vao = { modelo: "telhado", nome: "Vão entre telhados", altura: 15, cd: 15 };
  /** Os dados que o desenho recebe, pelo tipo escolhido; null se não é obstáculo. */
  #dadosObst() { const { nome, altura, custo, cd } = this.obst; return this.op.tipo === "obstaculo" ? { nome, altura, custo, cd } : this.op.tipo === "buraco" ? { nome: this.vao.nome, altura: this.vao.altura, cd: this.vao.cd, vao: true } : null; }
  op = { tipo: "parede", folga: 16, tolerancia: 28, ima: true, suave: 12, borracha: 0.5 };
  feitos = []; desfeitos = []; nativo = false; ocupado = false;
  f = new Ferramenta({
    op: this.op, chao: (a, b) => { this.guardar({ formas: [a, b] }); this.render(); },
    linhaPronta: (l) => this.novas(l.slice(1).map((p, i) => ({ c: [...l[i], ...p], ...ESPECIES[this.op.tipo].dados })), true), nova: (modo, [a, b]) => this.novas(this.#folhas(modo, [...a, ...b])),
    linhas: (a, b) => { this.guardar({ linhas: [a, b] }); this.render(); }, espessura: () => confDe(canvas.scene).espessura,
    remendos: () => remendosDe(canvas.scene), moverRemendo: (t, p, copia) => this.moverRemendo(t, p, copia), mudarRemendo: (t, d) => this.mudar(() => gravar(this.cena, "update", "Tile", [{ _id: t.id, ...d }])),
    ajustar: (alvo, para) => this.ajustar(alvo, para), tirarPonto: (no) => this.tirarPonto(no), saiu: () => this.modo(null),
    paredes: (modo) => paredesDoMestre(canvas.scene).filter(w => ["apagar", "ajustar", "tipo"].includes(modo) || natureza(w).tipo === "solida"),
    parede: (modo, w, p, q) => this.naParede(modo, w, p, q),
    medir: (d) => { this.modo(null); return this.gravarParedes({ espessura: Math.max(2, Math.round(d)) }); },
    numeros: () => numerosDe(canvas.scene), apagarParte: (t, l, r, volta) => this.mudar(() => apagarParte(t, l, r, volta)), grade: (r) => this.medirGrade(r),
    interior: (pts) => novoInterior(this.cena, pts, this.luzNova).then(() => this.render()), interiores: () => interioresDe(canvas.scene),
    emoldurou: () => this.render(), recortar: () => this.recortarMapa(),
    copiou: (r) => this.copiou(r), contornou: (l) => this.contornou(l), colou: (p) => this.colou(p)
  });

  luzNova = "escuro";
  get cena() { return canvas.scene; }
  modo(m) { this.f.usar(m); return this.render(); }

  async _prepareContext() {
    const s = this.cena; if (!s) return { semCena: true };
    const n = nevoaDe(s), c = confDe(s), m = this.f.modo, bt = (id, nome, icone) => ({ id, nome, icone, ativo: m === id });
    const minhas = paredesDoMestre(s), nums = numerosDe(s);
    const conta = {}; for (const w of minhas) { const k = especieDe(w); conta[k] = (conta[k] ?? 0) + 1; }
    return {
      tipos: TIPOS.map(id => ({ id, ...ESPECIES[id], ativo: this.op.tipo === id })), conta: Object.entries(conta).map(([k, n]) => ({ n, cor: ESPECIES[k].cor, nome: k === "invisivel" ? "Janela ou invisível" : ESPECIES[k].nome })),
      comeco: s.initial?.x != null || s.initial?.scale != null, pesado: await this.#pesado(s), cena: s.name, nevoa: n, nevoas: [["preto", "Preto"], ["textura", "Neutra"], ["mapa", "O mapa"]].map(([tipo, nome]) => ({ tipo, nome, ativo: n.tipo === tipo })), comNevoa: n.tipo !== "preto", doMapa: n.tipo === "mapa",
      obst: this.op.tipo === "obstaculo" && { ...this.obst, custo: this.obst.custo ?? "" }, vao: this.op.tipo === "buraco" && this.vao, modelosVao: Object.fromEntries([...MODELOS.filter(o => o.vao).map(o => [o.id, `${o.nome} (${o.altura} pés)`]), ["", "Outro"]]), modelos: Object.fromEntries([...MODELOS.filter(o => !o.vao).map(o => [o.id, `${o.nome} (${o.altura} pés)`]), ["", "Outro"]]),
      semVisao: !s.tokenVision, grossas: c.grossas, espessura: c.espessura, maxEsp: Math.round(s.grid.size * 1.2), paredes: minhas.filter(w => !w.door).length, portas: minhas.filter(w => w.door).length,
      chao: [bt("seguir", "Seguir parede", "fa-route"), bt("retangulo", "Retângulo", "fa-vector-square"), bt("poligono", "Cantos", "fa-draw-polygon"), bt("livre", "Mão livre", "fa-signature"), bt("balde", "Balde", "fa-fill-drip")],
      cortes: [bt("ajustar", "Ajustar", "fa-bezier-curve"), bt("linha", "Parede", "fa-grip-lines"), bt("porta", "Porta", "fa-door-closed"), bt("dupla", "Dupla", "fa-dungeon"), bt("secreta", "Secreta", "fa-user-secret"), bt("janela", "Janela", "fa-window-maximize"), bt("vao", "Passagem", "fa-archway"), bt("tipo", "Trocar tipo", "fa-paint-roller"), bt("apagar", "Apagar", "fa-eraser")].map(b => ({ ...b, cor: b.id === "linha" || b.id === "tipo" ? ESPECIES[this.op.tipo].cor : ESPECIES[b.id]?.cor })),
      formas: this.f.formas.length + this.f.linhas.length, movendo: m === "mover", op: this.op, ajuda: AJUDA[m] ?? "", modo: m, medindo: m === "medir", copiando: m === "copiar", recLivre: m === "recLivre", recPontos: m === "recPontos", temArea: !!this.#area, colando: m === "colar", temCopia: !!this.f.carimbo, podeDesfazer: this.feitos.length > 0, podeRefazer: this.desfeitos.length > 0, ocupado: this.ocupado,
      luz: ligada("luzCena") ? { tipo: ambienteDe(s), tipos: Object.fromEntries(Object.entries(AMBIENTES).map(([k, x]) => [k, x.nome])), luzes: Object.fromEntries(Object.entries(LUZES).map(([k, x]) => [k, x.nome])), nova: this.luzNova, ret: m === "dentro", pontos: m === "dentroPontos", lista: interioresDe(s) } : null, emoldurando: m === "moldura", moldura: this.f.moldura && m === "moldura" ? { l: Math.round(this.f.moldura.w / s.grid.size), a: Math.round(this.f.moldura.h / s.grid.size) } : null, apagando: m === "borracha", alinhando: m === "grade", grade: s.grid.size, comGrade: !!gradeAntes(s),
      remendos: remendosDe(s).map(t => ({ id: t.id, num: nums.get(t.id), acesa: !!t.getFlag(MODULO, "luz") || !!t.getFlag(MODULO, "teto"), nome: (t.getFlag(MODULO, "remendo") ?? "").replace(/^Remendo \d+$/, "Remendo"), src: t.texture.src, oculto: t.hidden, travado: t.locked })).sort((a, b) => a.num - b.num)
    };
  }
  async _onFirstRender(c, o) { await super._onFirstRender?.(c, o); window.addEventListener("keydown", this.#teclas, { capture: true }); }
  /** Ctrl+Z / Ctrl+Y (ou Ctrl+Shift+Z) da oficina; se a última mudança foi com as ferramentas do Foundry, é o dele que vale. */
  #teclas = (ev) => {
    if (acabamentoAberto()) return;
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || !/^[zy]$/i.test(ev.key)) return;
    if (ev.target?.closest?.("input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable=true], prose-mirror")) return;
    const volta = /z/i.test(ev.key) && !ev.shiftKey;
    if (this.nativo && !this.f.modo) return; if (!(volta ? this.feitos : this.desfeitos).length && !this.f.modo) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat && this.ocupado) return;
    if (volta) { if (!this.f.voltarPonto()) this.desfazer(); } else this.refazer();
  };
  async _preRender(c, o) { this.altura = this.element?.querySelector(".window-content")?.scrollTop ?? 0; await super._preRender?.(c, o); }
  async _onRender(c, o) {
    await super._onRender?.(c, o); const wc = this.element.querySelector(".window-content"); if (wc) wc.scrollTop = this.altura;
    const el = this.element, q = (n) => el.querySelector(`[name=${n}]`);
    q("ambiente")?.addEventListener("change", async (ev) => { await porTipo(this.cena, ev.target.value); this.render(); }); q("luzNova")?.addEventListener("change", (ev) => { this.luzNova = ev.target.value; }); for (const x of el.querySelectorAll("[data-interior]")) x.addEventListener("change", async () => { await mudarInterior(this.cena, x.dataset.interior, x.value); this.render(); });
    this.f.pintar();
    q("modelo")?.addEventListener("change", (ev) => { const o = MODELOS.find(x => x.id === ev.target.value); this.obst = o ? { modelo: o.id, nome: o.nome, altura: o.altura, custo: o.custo, cd: o.cd } : { ...this.obst, modelo: "" }; this.render(); });
    q("modeloVao")?.addEventListener("change", (ev) => { const o = MODELOS.find(x => x.id === ev.target.value); this.vao = o ? { ...this.vao, modelo: o.id, nome: o.nome, altura: o.altura } : { ...this.vao, modelo: "" }; this.render(); });
    q("vaoNome")?.addEventListener("change", (ev) => { this.vao.nome = ev.target.value.trim() || "Vão"; });
    q("vaoAltura")?.addEventListener("change", (ev) => { this.vao = { ...this.vao, modelo: "", altura: Math.max(1, Number(ev.target.value) || 1) }; this.render(); });
    q("vaoCD")?.addEventListener("change", (ev) => { this.vao.cd = Math.max(1, Number(ev.target.value) || 15); });
    q("obstNome")?.addEventListener("change", (ev) => { this.obst.nome = ev.target.value.trim() || "Obstáculo"; });
    q("obstAltura")?.addEventListener("change", (ev) => { const altura = Math.max(1, Number(ev.target.value) || 1); this.obst = { ...this.obst, modelo: "", altura, ...sugerir(altura) }; this.render(); });
    q("obstCusto")?.addEventListener("change", (ev) => { this.obst.custo = ev.target.value === "" ? null : Math.max(0, Math.ceil(Number(ev.target.value) / 5) * 5); this.render(); });
    q("obstCd")?.addEventListener("change", (ev) => { this.obst.cd = Math.max(0, Number(ev.target.value) || 0); });
    for (const n of ["luz", "borrao"]) { q(n)?.addEventListener("input", (ev) => preverNevoa({ ...nevoaDe(this.cena), [n]: Number(ev.target.value) })); q(n)?.addEventListener("change", (ev) => this.gravarNevoa({ [n]: Number(ev.target.value) })); }
    q("espessura")?.addEventListener("input", (ev) => { el.querySelector("[data-esp]").textContent = ev.target.value; });
    q("espessura")?.addEventListener("change", (ev) => this.gravarParedes({ espessura: Number(ev.target.value) }));
    q("folga")?.addEventListener("input", (ev) => { this.op.folga = Number(ev.target.value); });
    q("folga")?.addEventListener("change", () => this.f.reseguir());
    q("tolerancia")?.addEventListener("input", (ev) => { this.op.tolerancia = Number(ev.target.value); });
    q("borracha")?.addEventListener("input", (ev) => { this.op.borracha = Number(ev.target.value); this.f.pintar(); });
    q("suave")?.addEventListener("input", (ev) => { this.op.suave = Number(ev.target.value); });
    q("suave")?.addEventListener("change", () => this.recopiar());
    q("ima")?.addEventListener("change", (ev) => { this.op.ima = ev.target.checked; });
  }
  _onClose(o) { super._onClose(o); window.removeEventListener("keydown", this.#teclas, { capture: true }); this.f.fechar(); }

  async #trabalhar(fn) {
    if (this.ocupado) return; this.ocupado = true; this.element?.classList.add("ocupado");
    try { return await fn(); } catch (e) { console.error("rotr | mapas", e); ui.notifications.error(`Não deu certo: ${e.message}`); }
    finally { this.ocupado = false; this.element?.classList.remove("ocupado"); if (this.rendered) await this.render(); }
  }

  // ---- mapa pesado ------------------------------------------------------------------
  async #pesado(s) {
    const m = await medir(s).catch(() => null); if (!m) return null; const leve = pesadoDe(s), t = tamanhoLeve(m.w, m.h);
    return { tam: `${m.w} × ${m.h} px${m.bytes ? `, ${mb(m.bytes)}` : ""}`, video: memoria(m.w, m.h), leve: !!leve, original: temOriginal(s), vale: t.k < 1, videoLeve: memoria(t.w, t.h) };
  }
  trabalharPesado(titulo, fn) {
    return this.#trabalhar(async () => { const n = ui.notifications.info(`${titulo}…`, { permanent: true, progress: true }); let i = 0; try { return await fn((t) => n.update?.({ message: `${titulo}: ${t}`, pct: Math.min(0.95, ++i / 24) })); } finally { ui.notifications.remove(n); } });
  }
  async aliviarMapa() {
    const s = this.cena, ok = await DialogV2.confirm({ window: { title: "Aliviar o mapa" }, content: "<p>A cena passa a abrir com uma versão leve do desenho. Quem chega perto recebe os pedaços nítidos só daquela parte.</p><p>Paredes, luzes e tokens não mudam, e a imagem original fica guardada: dá para voltar a ela quando quiser.</p>" }); if (!ok) return;
    const r = await this.trabalharPesado("Aliviando o mapa", (av) => aliviar(s, av)); if (r) ui.notifications.info(`Pronto. Para abrir a cena, os jogadores baixam ${mb(r.depois)} em vez de ${mb(r.antes)}.`);
  }
  async dividirMapa() {
    const s = this.cena, r = await DialogV2.prompt({ window: { title: "Dividir em cenas" }, rejectClose: false, content: `<p>Cria cenas novas com o pedaço do mapa, as paredes, luzes, tokens e o resto que está em cada parte. Esta cena continua como está.</p><div class="form-group"><label>Colunas</label><input type="number" name="c" min="1" max="6" value="2"></div><div class="form-group"><label>Linhas</label><input type="number" name="l" min="1" max="6" value="2"></div><div class="form-group"><label>Quadros repetidos na emenda</label><input type="number" name="s" min="0" max="10" value="1"></div>`,
      ok: { label: "Dividir", callback: (ev, b) => ["c", "l", "s"].map(k => Math.max(0, Math.floor(Number(b.form.elements[k].value) || 0))) } });
    if (!r || r[0] * r[1] < 2) return; const l = await this.trabalharPesado("Dividindo o mapa", (av) => dividir(s, Math.min(6, r[0]), Math.min(6, r[1]), Math.min(10, r[2]), av)); if (l) ui.notifications.info(`${l.length} cenas criadas, fora da navegação: ${l.map(x => x.name).join(", ")}.`);
  }

  /** A moldura começa no que está na tela; dali se ajusta. */
  molduraDaVista() { const t = canvas.app.renderer.screen, a = canvas.stage.toLocal({ x: 0, y: 0 }), b = canvas.stage.toLocal({ x: t.width, y: t.height }), fx = (b.x - a.x) * 0.06, fy = (b.y - a.y) * 0.06; this.f.porMoldura({ x: a.x + fx, y: a.y + fy, w: b.x - a.x - 2 * fx, h: b.y - a.y - 2 * fy }); return this.render(); }
  async recortarMapa() {
    const s = this.cena, q = this.f.moldura; if (!q) return ui.notifications.warn("Puxe um retângulo no mapa primeiro.");
    const r = await DialogV2.prompt({ window: { title: "Criar cena com esta parte" }, rejectClose: false, content: `<p>Cria uma cena só com o que está dentro do retângulo. Vão junto paredes, luzes, tokens e, num mapa de viagem, os pinos, estradas e terrenos. Esta cena continua como está.</p><div class="form-group"><label>Nome da cena</label><input name="n" value="${foundry.utils.escapeHTML(s.name)}: recorte" autofocus></div>`, ok: { label: "Criar", callback: (ev, x) => x.form.elements.n.value.trim() || "Recorte" } });
    if (!r) return; const l = await this.trabalharPesado("Recortando o mapa", (av) => recortarCena(s, q, r, av)); if (l) { this.f.moldura = null; this.modo(null); ui.notifications.info(`Cena "${l[0].name}" criada, fora da navegação.`); } return l;
  }
  gravarNevoa(d) { return this.#trabalhar(() => this.cena.setFlag(MODULO, "nevoa", { ...nevoaDe(this.cena), ...d })); }
  gravarParedes(d) {
    return this.mudar(async () => {
      const s = this.cena, antes = confDe(s), novo = { ...antes, ...d };
      await s.setFlag(MODULO, "paredes", novo);
      if (novo.grossas || antes.grossas) await refazer(s);
    });
  }

  // ---- desfazer / refazer: fotos das paredes e remendos antes e depois de cada mudança -----
  #foto() {
    const s = this.cena, limpo = (d, n) => { const o = d.toObject(); delete o._stats; if (n) { o.sight = n.sight; o.light = n.light; semMarcas(o); } return o; };
    return { paredes: Object.fromEntries(paredesDoMestre(s).map(w => [w.id, limpo(w, natureza(w))])), remendos: Object.fromEntries(remendosDe(s).map(t => [t.id, limpo(t)])), conf: foundry.utils.deepClone(s.getFlag(MODULO, "paredes") ?? null), formas: this.f.formas, linhas: this.f.linhas };
  }
  guardar(passo) { this.feitos.push({ cena: this.cena.id, ...passo }); if (this.feitos.length > 100) this.feitos.shift(); this.desfeitos = []; this.nativo = false; }
  mudar(fn) {
    return this.#trabalhar(async () => {
      const a = this.#foto(); let r;
      try { r = await fn(); } finally {
        const b = this.#foto(), passo = { paredes: diferenca(a.paredes, b.paredes), remendos: diferenca(a.remendos, b.remendos) };
        if (JSON.stringify(a.conf) !== JSON.stringify(b.conf)) passo.conf = [a.conf, b.conf];
        for (const k of ["formas", "linhas"]) if (a[k] !== b[k]) passo[k] = [a[k], b[k]];
        if (Object.values(passo).some(Boolean)) this.guardar(passo);
      }
      return r;
    });
  }
  desfazer() { return this.#andar(this.feitos, this.desfeitos, 0); }
  refazer() { return this.#andar(this.desfeitos, this.feitos, 1); }
  #andar(de, para, lado) { // lado 0: volta ao antes; 1: ao depois
    if (this.ocupado || !de.length) return;
    return this.#trabalhar(async () => {
      const p = de.pop(), s = this.cena; if (p.cena !== s.id) return;
      para.push(p); this.nativo = false;
      for (const k of ["formas", "linhas"]) if (p[k]) this.f[k] = p[k][lado]; this.f.ultimo = null;
      for (const [dif, tipo, col] of [[p.paredes, "Wall", s.walls], [p.remendos, "Tile", s.tiles]]) {
        if (!dif) continue;
        const criar = lado ? dif.criou : dif.apagou, apagar = (lado ? dif.apagou : dif.criou).map(o => o._id).filter(id => col.has(id));
        const mudar = Object.entries(dif.mudou).filter(([id]) => col.has(id)).map(([_id, m]) => ({ _id, ...(lado ? m.depois : m.antes) }));
        if (mudar.length) await gravar(s, "update", tipo, mudar);
        if (criar.length) await s.createEmbeddedDocuments(tipo, foundry.utils.deepClone(criar.filter(o => !col.has(o._id))), { ...OPC, keepId: true });
        if (apagar.length) await gravar(s, "delete", tipo, apagar);
      }
      if (p.conf) { if (p.conf[lado]) await s.setFlag(MODULO, "paredes", p.conf[lado]); else await s.unsetFlag(MODULO, "paredes"); }
      if (p.paredes || p.conf) await refazer(s);
      this.f.esquecerPontos(); this.f.pintar();
    });
  }

  // ---- paredes ------------------------------------------------------------------
  fazerParedes() {
    return this.mudar(async () => {
      const s = this.cena, cf = confDe(s), chao = unirFormas(this.f.formas, ClipperLib); if (!chao.length && !this.f.linhas.length) return ui.notifications.warn("Siga uma parede ou pinte o chão primeiro.");
      const ja = paredesDoMestre(s).filter(w => natureza(w).tipo !== "outra" || w.move > 0).map(w => [...w.c]);
      const comum = this.op.tipo === "parede", esp = comum ? cf.espessura : 0.02; // moita, cortina…: bem no contorno pintado
      const novas = semRepetir([...this.f.linhas, ...paredesDoChao(chao, esp, ClipperLib)], ja, comum ? Math.max(4, cf.espessura * 0.75) : 4);
      if (!s.getFlag(MODULO, "paredes")) await s.setFlag(MODULO, "paredes", cf);
      const ws = novas.length ? await s.createEmbeddedDocuments("Wall", this.#marcar(novas.map(c => ({ c, ...ESPECIES[this.op.tipo].dados }))), OPC) : [];
      this.f.formas = []; this.f.linhas = []; this.f.ultimo = null; this.f.pintar(); await refazer(s);
      ui.notifications.info(`${ws.length} parede${ws.length === 1 ? "" : "s"} feita${ws.length === 1 ? "" : "s"}.`);
    });
  }
  /** Cópia da parede como ela é de verdade (sem as marcas da parede grossa). */
  #base(w) { const n = natureza(w), b = semMarcas(w.toObject()); delete b._id; delete b._stats; return { ...b, sight: n.sight, light: n.light }; }
  /** O que entra no lugar: porta, porta dupla (duas folhas ligadas), secreta, janela; passagem não põe nada. */
  #folhas(modo, c) {
    if (modo === "porta") return [{ c, door: 1 }]; if (modo === "secreta") return [{ c, door: 2 }]; if (modo === "janela") return [{ c, sight: 0, light: 0 }];
    if (modo !== "dupla") return [];
    const m = [Math.round((c[0] + c[2]) / 2), Math.round((c[1] + c[3]) / 2)], flags = { [MODULO]: { dupla: foundry.utils.randomID(8) } };
    return [{ c: [c[0], c[1], ...m], door: 1, flags }, { c: [...m, c[2], c[3]], door: 1, flags: foundry.utils.deepClone(flags) }];
  }
  /** Obstáculos: cada desenho ligado vira um só, com nome, altura, custo e CD. */
  #marcar(l) {
    const dados = this.#dadosObst(); if (!dados) return l;
    for (const g of agrupar(l.map(w => w.c))) {
      if (dados.vao && !g.fechado) ui.notifications.warn("O vão precisa ser um contorno fechado: use Retângulo, Cantos ou Mão livre em volta do buraco inteiro.");
      const id = foundry.utils.randomID(8); for (const i of g.segs) if (!l[i].door) l[i] = { ...l[i], flags: { [MODULO]: { obst: { id, ...dados } } } }; }
    return l;
  }
  /** Paredes, portas e janelas avulsas. */
  novas(l, marcar = false) {
    l = l.map(w => ({ ...w, c: w.c.map(Math.round) })).filter(w => Math.hypot(w.c[2] - w.c[0], w.c[3] - w.c[1]) >= 2); if (!l.length) return;
    return this.mudar(async () => {
      const s = this.cena; if (!s.getFlag(MODULO, "paredes")) await s.setFlag(MODULO, "paredes", confDe(s));
      await s.createEmbeddedDocuments("Wall", marcar ? this.#marcar(l) : l, OPC); await refazer(s); this.f.esquecerPontos(); this.f.pintar();
    });
  }
  naParede(modo, w, p, q) {
    return this.mudar(async () => {
      const s = this.cena; if (!s.walls.has(w.id)) return;
      if (modo === "tipo") {
        // obstáculo já feito: muda o desenho inteiro de uma vez
        const velho = w.flags?.[MODULO]?.obst, ws = velho ? paredesDoMestre(s).filter(x => x.flags?.[MODULO]?.obst?.id === velho.id) : [w], Tira = foundry.data.operators.ForcedDeletion, dados = this.#dadosObst();
        const obst = dados ? foundry.data.operators.ForcedReplacement.create({ id: velho?.id ?? foundry.utils.randomID(8), ...dados }) : new Tira();
        await gravar(s, "update", "Wall", ws.map(x => ({ _id: x.id, ...PADRAO, ...ESPECIES[this.op.tipo].dados, [`flags.${MODULO}.antes`]: new Tira(), [`flags.${MODULO}.obst`]: obst }))); await refazer(s); return this.f.pintar();
      }
      const base = this.#base(w), novas = [];
      if (modo !== "apagar") {
        const { antes, meio, depois } = cortar(w.c, p, q, s.grid.size * (modo === "dupla" ? 2 : 1)), com = (c, d = {}) => c && novas.push({ ...foundry.utils.deepClone(base), ...d, c });
        com(antes); com(depois);
        if (meio) for (const f of this.#folhas(modo, meio)) novas.push({ ...foundry.utils.deepClone(base), ...f });
      }
      if (novas.length) await s.createEmbeddedDocuments("Wall", novas, OPC);
      await gravar(s, "delete", "Wall", [w.id]);
      await refazer(s); this.f.esquecerPontos(); this.f.pintar();
    });
  }
  /** Leva pontos para outro lugar: destino(ponto) → [x, y]; parede que some (as duas pontas juntas) é apagada. */
  async #levar(nos, destino) {
    const s = this.cena, ups = new Map();
    for (const n of nos) for (const { id, lado } of n.pontas) { const w = s.walls.get(id); if (!w) continue; const c = ups.get(id) ?? [...w.c]; [c[lado * 2], c[lado * 2 + 1]] = destino(n).map(Math.round); ups.set(id, c); }
    const some = [...ups].filter(([, c]) => Math.hypot(c[2] - c[0], c[3] - c[1]) < 2).map(([id]) => id); some.forEach(id => ups.delete(id));
    if (ups.size) await gravar(s, "update", "Wall", [...ups].map(([_id, c]) => ({ _id, c })));
    if (some.length) await gravar(s, "delete", "Wall", some);
  }
  ajustar({ no, w }, para) {
    return this.mudar(async () => {
      const s = this.cena;
      if (no) await this.#levar([no], () => para);
      else if (!s.walls.has(w.id)) return;
      else if (w.door) await this.#levar(this.f.nos.filter(n => n.pontas.some(p => p.id === w.id)), (n) => [n.x + para[0], n.y + para[1]]);
      else { // dobra a linha: um ponto novo no meio
        const [a, b, c, d] = w.c, m = para.map(Math.round);
        await s.createEmbeddedDocuments("Wall", [{ ...this.#base(w), c: [...m, c, d] }], OPC);
        await gravar(s, "update", "Wall", [{ _id: w.id, c: [a, b, ...m] }]);
      }
      await refazer(s); this.f.esquecerPontos();
    });
  }
  tirarPonto(no) {
    const s = this.cena, ws = no.pontas.map(p => ({ ...p, w: s.walls.get(p.id) }));
    if (ws.length !== 2 || ws.some(x => !x.w || x.w.door) || natureza(ws[0].w).tipo !== natureza(ws[1].w).tipo) return ui.notifications.warn("Só dá para tirar um ponto que une duas paredes iguais.");
    return this.mudar(async () => {
      const ponta = ({ w, lado }) => lado ? [w.c[0], w.c[1]] : [w.c[2], w.c[3]];
      await gravar(s, "update", "Wall", [{ _id: ws[0].id, c: [...ponta(ws[0]), ...ponta(ws[1])] }]);
      await gravar(s, "delete", "Wall", [ws[1].id]);
      await refazer(s); this.f.esquecerPontos();
    });
  }

  // ---- grade -------------------------------------------------------------------------
  /** Mexer na grade redesenha a cena: a ferramenta volta depois, para conferir. */
  naGrade(fn) { return this.#trabalhar(async () => { this.voltarModo = "grade"; try { await fn(); } finally { setTimeout(() => { this.voltarModo = null; }, 6000); } }); }
  async medirGrade(r) {
    const g = this.cena.grid.size, n = await DialogV2.prompt({ window: { title: "Alinhar a grade" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Quantos quadros do desenho cabem no retângulo que você puxou?</p><div class="form-group"><label>Na largura</label><input type="number" name="c" min="1" value="${Math.max(1, Math.round(r.w / g))}" autofocus></div><div class="form-group"><label>Na altura</label><input type="number" name="l" min="1" value="${Math.max(1, Math.round(r.h / g))}"></div>`,
      ok: { label: "Alinhar", callback: (ev, b) => ["c", "l"].map(k => Math.max(1, Math.floor(Number(b.form.elements[k].value) || 1))) } }); if (!n) return;
    return this.naGrade(() => alinharCena(this.cena, { lado: (r.w / n[0] * n[0] + r.h / n[1] * n[1]) / (n[0] + n[1]), x: r.x, y: r.y }));
  }
  async procurar() {
    const a = await procurarGrade().catch(e => { this.#falhou(e); return null; }); if (a === null) return ui.notifications.warn("Não achei uma grade desenhada neste mapa. Puxe um retângulo sobre alguns quadros."); if (!a) return;
    const ok = await DialogV2.confirm({ window: { title: "Alinhar a grade" }, rejectClose: false, content: `<p>Achei no desenho quadros de <b>${a.lado.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} px</b>, uns ${Math.round(this.cena.width / a.lado)} × ${Math.round(this.cena.height / a.lado)}. A grade da cena está com ${this.cena.grid.size} px.</p><p>Alinhar? Paredes, luzes e tokens vão junto, e dá para voltar.</p>`, yes: { label: "Alinhar" }, no: { label: "Cancelar" } });
    if (ok) return this.naGrade(() => alinharCena(this.cena, a));
  }

  // ---- remendo ---------------------------------------------------------------------
  #area = null;
  moverRemendo(t, [x, y], copia) {
    return this.mudar(async () => {
      if (!copia) return gravar(this.cena, "update", "Tile", [{ _id: t.id, x: Math.round(x), y: Math.round(y) }]);
      return aplicar(this.cena, { src: t.texture.src, w: t.width, h: t.height, nome: t.getFlag(MODULO, "remendo"), extras: extrasDe(t.flags?.[MODULO]) }, { x, y, giro: t.rotation, espelho: t.texture.scaleX < 0 });
    });
  }
  /** Põe um remendo que já existe no carimbo, para repetir onde quiser. */
  async duplicar(t) {
    if (!t) return;
    try {
      const i = await foundry.canvas.loadTexture(t.texture.src), img = i.baseTexture.resource.source, c = novoCanvas(img.width, img.height); c.getContext("2d").drawImage(img, 0, 0);
      this.#area = null; this.f.carimbo = { pedaco: { canvas: c, w: t.width, h: t.height, src: t.texture.src, nome: t.getFlag(MODULO, "remendo"), extras: extrasDe(t.flags?.[MODULO]) }, giro: t.rotation, espelho: t.texture.scaleX < 0, tamanho: 1 };
      return this.modo("colar");
    } catch (e) { console.warn("rotr | mapas", e); ui.notifications.error("Não consegui abrir a imagem desse remendo."); }
  }
  #falhou(e) { console.warn("rotr | mapas", e); ui.notifications.error(e.name === "SecurityError" ? "A imagem desta cena vem de um site que não deixa copiar. Baixe o mapa e use o arquivo." : e.message); }
  recopiar() { const a = this.#area; if (a && this.f.carimbo) try { this.f.carimbo.pedaco = copiar(a.canvas, a.r, this.op.suave); this.f.pintar(); } catch {} }
  async copiou(r) {
    const cena = this.cena.id; try { const c = await bruto(r); if (this.cena?.id !== cena) return; const pedaco = copiar(c, r, this.op.suave); this.#area = { r, canvas: c, grade: this.cena.grid.size }; this.f.carimbo = { pedaco, giro: 0, espelho: false, tamanho: 1 }; return this.modo("colar"); } catch (e) { this.#falhou(e); }
  }
  // ---- estoque -----------------------------------------------------------------------
  /** Contorno de um objeto: abre o acabamento com o que está dentro dele. */
  async contornou(l) {
    const xs = l.map(p => p[0]), ys = l.map(p => p[1]), f = 2, x = Math.min(...xs) - f, y = Math.min(...ys) - f, r = { x, y, w: Math.max(...xs) + f - x, h: Math.max(...ys) + f - y }; if (r.w < 8 || r.h < 8) return;
    try { const c = await bruto(r), k = c.width / r.w; await this.modo(null); return this.#acabamento(c, k * this.cena.grid.size, l.map(p => [(p[0] - x) * k, (p[1] - y) * k])); } catch (e) { this.#falhou(e); }
  }
  async acabar() { const a = this.#area; if (!a) return; await this.modo(null); return this.#acabamento(a.canvas, a.canvas.width / a.r.w * a.grade).catch(e => this.#falhou(e)); }
  #acabamento(canvas, porQuadrado, contorno) { return abrirAcabamento({ canvas, porQuadrado, contorno, usar: (p) => this.#noCarimbo(p), guardou: (i, p) => this.#noCarimbo({ ...p, nome: i.nome, src: endereco(i) }) }); }
  /** Põe no carimbo algo medido em quadrados. */
  #noCarimbo({ canvas, qw, qh, nome, src = null, extras = {} }) { if (!this.rendered || !this.cena) return; const g = this.cena.grid.size; this.#area = null; this.f.carimbo = { pedaco: { canvas, w: qw * g, h: qh * g, src, nome, extras }, giro: 0, espelho: false, tamanho: 1 }; return this.modo("colar"); }
  async paraEstoque(t) { if (t) try { const c = await abrirImagem(t.texture.src, 2048); await abrirAcabamento({ canvas: c, porQuadrado: c.width / t.width * this.cena.grid.size, nome: t.getFlag(MODULO, "remendo"), extras: extrasDe(t.flags?.[MODULO]), limpo: true }); } catch (e) { this.#falhou(e); } }
  async doEstoque(i) { const c = await abrirImagem(endereco(i)), t = tamanhoNaGrade(i, 1, c.width, c.height); return this.#noCarimbo({ canvas: c, qw: t.w, qh: t.h, nome: i.nome, src: endereco(i), extras: extrasDe(i) }); }
  colou([x, y]) {
    const { pedaco, giro, espelho, tamanho } = this.f.carimbo;
    return this.mudar(() => aplicar(this.cena, pedaco, { x, y, giro, espelho, tamanho }));
  }
}

let painel = null;
/** Clique na galeria: abre a oficina, se preciso, e deixa o remendo no cursor. */
export async function carimbar(i) { if (!canvas.scene) return ui.notifications.warn("Abra uma cena primeiro."); if (!painel?.rendered) { painel = new Painel(); await painel.render({ force: true }); } return painel.doEstoque(i); }
/** Arrastado da galeria para o mapa. */
export async function soltar(i, [x, y]) {
  const c = i.qw > 0 ? null : await abrirImagem(endereco(i), 512), t = tamanhoNaGrade(i, canvas.scene.grid.size, c?.width, c?.height), fn = () => aplicar(canvas.scene, { src: endereco(i), nome: i.nome, extras: extrasDe(i), ...t }, { x, y });
  return painel?.rendered ? painel.mudar(fn) : fn();
}
export function abrirMapas() {
  if (!game.user.isGM) return;
  if (painel?.rendered) return painel.close();
  painel = new Painel(); painel.render({ force: true }); return painel;
}
/** A cena mudou: as formas pintadas não valem mais. */
export function cenaMudou() { if (!painel?.rendered) return; painel.f.fechar(); painel.f.esquecerPontos(); painel.feitos = []; painel.desfeitos = []; painel.nativo = false; if (painel.voltarModo) painel.f.usar(painel.voltarModo); painel.render(); }
export const painelAberto = () => painel?.rendered ? painel : null;
