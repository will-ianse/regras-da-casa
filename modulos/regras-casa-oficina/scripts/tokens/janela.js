// =============================================================================
// Oficina de tokens (só o Mestre) — três abas:
//  Criar tokens: artes da pasta → token com a borda, gravado ao lado da arte
//  Ligar às fichas: retrato + token (e as variações) pelo nome da ficha
//  Bordas: modelos do mundo e o padrão de cada tipo
// =============================================================================
import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { parear, lerNome, nomeDoToken, nomeArquivo, semExtensao, pastaDe, acharImagens, palavras, nomeLivre, caber, AJUSTE_PADRAO } from "./regras.js";
import { carregar, preparar, arteDe, desenhar, paraArquivo, naArte } from "./desenho.js";
import { EditorDeArte } from "./editor.js";
import { LARGO, EFEITOS, anotar, aparencia, noProto, guardar, devolver } from "./aparencia.js";

const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const FP = () => foundry.applications.apps.FilePicker.implementation;
const EXT = /\.(png|webp|jpe?g|avif)$/i;
const TAMANHO = 512;
const ler = (k) => foundry.utils.deepClone(game.settings.get(MODULO, k));
const decod = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const TIPOS = ["npc", "character", "familiar"];

const BORDAS = "modules/regras-casa-oficina/imagens/bordas";
export const BORDAS_INICIAIS = [
  { id: "bronze", nome: "Corda de bronze", src: `${BORDAS}/bronze.webp`, zoom: 1, x: 0, y: 0, corte: 90 },
  { id: "ferro", nome: "Ferro trançado", src: `${BORDAS}/ferro.webp`, zoom: 1, x: 0, y: 0, corte: 90 }
];
/** Bordas do módulo que o Mestre pode acrescentar quando quiser. */
export const BORDAS_PRONTAS = [["ouro", "Ouro com rebites"], ["prata", "Prata martelada"], ["madeira", "Madeira com cravos"], ["pedra", "Pedra com runas"], ["corrente", "Corrente"], ["espinhos", "Espinhos"], ["folhas", "Coroa de folhas"], ["gelo", "Gelo"], ["brasa", "Brasa"], ["arcano", "Arcano"]].map(([id, nome]) => ({ id, nome, src: `${BORDAS}/${id}.webp`, zoom: 1, x: 0, y: 0, corte: 90 }));

/** O que a ficha usa agora (o token do protótipo e o retrato). */
const atuais = (a) => [a.img, a.prototypeToken?.texture?.src];

class Oficina extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-tokens", classes: ["rotr-tokens"], position: { width: 980, height: 800 },
    window: { title: "Oficina de tokens", icon: "fa-solid fa-circle-user", resizable: true },
    actions: {
      aba(ev, el) { this.daCaca = null; this.aba = el.dataset.aba; this.busca = ""; return this.render(); },
      pasta() { return new (FP())({ type: "folder", current: this.pasta, callback: (p) => this.irPara(p) }).render(true); },
      irPasta(ev, el) { return this.irPara(el.dataset.pasta); },
      abrirArte(ev, el) { if (ev.target.closest("input")) return; return this.abrirArte(el.dataset.url); },
      marcarTodas() { for (const f of this.element.querySelectorAll(".rt-grade figure:not([hidden]) [data-marca]")) { f.checked = true; this.marcadas.add(f.dataset.marca); } this.contar(); },
      desmarcar() { this.marcadas.clear(); this.element.querySelectorAll("[data-marca]").forEach(c => c.checked = false); this.contar(); },
      espelhar() { this.mudar({ espelhar: !this.ajuste(this.atual).espelhar }); },
      automatico() { const { borda, mascara } = this.ajuste(this.atual); this.ajustes.set(this.atual, { ...AJUSTE_PADRAO, borda, ...(mascara ? { mascara } : {}) }); return this.render(); },
      ignorar(ev, el) { return this.ignorar([el.closest("figure").dataset.url], this.filtro !== "ignoradas"); },
      ignorarMarcadas() { return this.ignorar([...this.marcadas], this.filtro !== "ignoradas"); },
      salvarUm() { return this.salvar([this.atual]); },
      salvarMarcados() { return this.salvar([...this.marcadas]); },
      variacao(ev, el) { const p = this.fichas.get(el.dataset.id)?.pares[el.dataset.i]; if (p) { p.fora = !p.fora; el.classList.toggle("fora", p.fora); } },
      ligar() { return this.ligar(); },
      buscarNaWeb(ev, el) { window.open(`https://www.google.com/search?udm=2&q=${encodeURIComponent(`${el.dataset.nome} ${this.junto}`.trim())}`, "_blank", "noopener"); this.focar(el.closest(".rt-caca")); },
      focarCaca(ev, el) { this.focar(el); },
      alinhar(ev, el) { ev.stopPropagation(); return this.alinhar(el.dataset.arte, el.closest(".rt-caca").dataset.uuid); },
      voltarCaca() { this.aba = "cacar"; this.atual = null; this.daCaca = null; this.busca = ""; return this.render(); },
      voltar(ev, el) { return this.voltar(el.dataset.id); },
      novaBorda() { return new (FP())({ type: "image", callback: (src) => this.novaBorda({ src, zoom: 1, x: 0, y: 0, corte: 96 }) }).render(true); },
      prontas() { return this.prontas(); },
      novoAnel() { return this.novaBorda({ nome: "Anel que brilha", anel: { efeitos: 0, fundo: "" }, cor: "#d4af37", largura: 40 }); },
      editar(ev, el) { return this.editar(el.dataset.modo); },
      pincel() { this.pincel = !this.pincel; return this.render(); },
      desfazerPincel() { const l = this.ajuste(this.atual).tracos ?? []; this.mudar({ tracos: l.slice(0, -1) }); }, limparPincel() { this.mudar({ tracos: [] }); },
      novaCor() { return this.novaBorda({ cor: "#d4af37", largura: 24 }); },
      apagarBorda(ev, el) { return this.apagarBorda(el.dataset.id); }
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-oficina/templates/tokens.hbs`, scrollable: [".rt-grade", ".rt-fichas", ".rt-bordas", ".rt-editor"] } };

  fonte = "mundo"; junto = "fantasy creature art"; alvoCaca = null;
  aba = "criar"; busca = ""; filtro = "sem"; comSub = true; naCena = false; pincel = false; grossura = 0.05;
  pasta = ""; marcadas = new Set(); atual = null; fichas = new Map();
  daCaca = null; versao = 1; // daCaca: a ficha de onde veio a imagem que está sendo alinhada
  #arquivos = null; #subpastas = []; #artes = new Map(); #fila = []; #ativas = 0; #grande = null; #ocupada = false;

  constructor(o) {
    super(o);
    this.pasta = game.settings.get(MODULO, "tokensPasta") || "";
    this.ajustes = new Map(Object.entries(ler("tokensAjustes")));
  }

  // ---- pasta ------------------------------------------------------------------
  async irPara(p) {
    this.pasta = decod(p || ""); this.#arquivos = null; this.marcadas.clear(); this.atual = null; this.#artes.clear(); this.busca = "";
    this.fichas.clear();
    await game.settings.set(MODULO, "tokensPasta", this.pasta);
    return this.render();
  }
  async #listar(pasta, fundo) {
    const r = await FP().browse("data", pasta);
    let f = r.files.filter(u => EXT.test(u));
    if (fundo > 0) for (const d of r.dirs) if (!/(^|\/)recortes$/.test(decod(d))) f = f.concat(await this.#listar(decod(d), fundo - 1));
    if (pasta === this.pasta) this.#subpastas = r.dirs.filter(d => !/(^|\/)recortes$/.test(decod(d))).map(d => ({ url: decod(d), nome: decod(d).split("/").pop() }));
    return f;
  }
  async lerPasta() {
    if (this.#arquivos) return this.#arquivos;
    try { this.#arquivos = await this.#listar(this.pasta, 0); }
    catch (e) { console.warn("rotr | tokens", e); ui.notifications.warn(`Não consegui abrir a pasta "${this.pasta}".`); this.#arquivos = []; this.#subpastas = []; }
    return this.#arquivos;
  }

  // ---- ignoradas (cenas, capas…): somem da lista e não vão para as fichas ---------
  ignoradas() { return new Set(ler("tokensIgnoradas")); }
  async ignorar(urls, sim) {
    if (!urls.length) return ui.notifications.warn("Marque pelo menos uma imagem (a caixinha no canto).");
    const s = this.ignoradas();
    for (const u of urls) { s[sim ? "add" : "delete"](decod(u)); this.marcadas.delete(u); if (u === this.atual) this.atual = null; }
    await game.settings.set(MODULO, "tokensIgnoradas", [...s]);
    this.fichas.clear();
    return this.render();
  }

  // ---- bordas e ajustes -------------------------------------------------------
  get bordas() { // até a versão 0.78 as bordas do Mestre moravam na Base; agora vêm do módulo da campanha
    return ler("tokensBordas").map(b => campanha.imagens && b.src?.startsWith("modules/rotr-sistemas-casa/imagens/") ? { ...b, src: b.src.replace("modules/rotr-sistemas-casa/imagens", campanha.imagens) } : b);
  }
  bordaPadrao() { const p = ler("tokensPadrao"); return /(^|\/)(players|jogadores|pjs?)(\/|$)/i.test(this.pasta) ? p.pj : p.npc; }
  ajuste(url) { return { ...AJUSTE_PADRAO, ...(this.ajustes.get(url) ?? {}) }; }
  bordaDe(url) { const b = this.bordas; return b.find(x => x.id === this.ajuste(url).borda) ?? b.find(x => x.id === this.bordaPadrao()) ?? b[0]; }
  async #imgBorda(b) { return b?.src ? carregar(b.src, true).catch(() => null) : null; }

  // ---- tela -------------------------------------------------------------------
  async _prepareContext() {
    const c = { v: this.versao, daCaca: this.daCaca && { nome: fromUuidSync(this.daCaca, { strict: false })?.name ?? "a lista" }, aba: this.aba, busca: this.busca, bordas: this.bordas, abas: [["cacar", "Achar imagens", "fa-magnifying-glass"], ["criar", "Criar tokens", "fa-crop-simple"], ["ligar", "Ligar às fichas", "fa-link"], ["bordas", "Bordas", "fa-ring"]].map(([id, nome, icone]) => ({ id, nome, icone, ativa: id === this.aba })) };
    if (this.aba === "bordas") return { ...c, padrao: ler("tokensPadrao"), bordas: this.bordas.map(b => b.anel ? { ...b, efeitos: Object.entries(EFEITOS).map(([id, [nome, n]]) => ({ id, nome, n, sim: !!(b.anel.efeitos & n) })), corFundo: b.anel.fundo || "#20242c" } : b), faltam: BORDAS_PRONTAS.some(p => !this.bordas.some(b => b.id === p.id)) };
    const urls = await this.lerPasta();
    Object.assign(c, { pastaCurta: this.pasta.split("/").slice(-2).join(" / ") || "Data", acima: this.pasta.includes("/") ? pastaDe(this.pasta) : "", subpastas: this.#subpastas });
    if (this.aba === "criar") {
      const pares = parear(urls).filter(p => p.arte);
      this.tokens = new Map(pares.map(p => [p.arte, p.token]));
      const ign = this.ignoradas(), fora = this.filtro === "ignoradas";
      const itens = pares.filter(p => ign.has(decod(p.arte)) === fora && (fora || this.filtro === "todas" || !!p.token === (this.filtro === "com")))
        .map(p => ({ arte: p.arte, token: p.token, arquivo: nomeArquivo(p.arte), nome: semExtensao(nomeArquivo(p.arte)), busca: palavras(nomeArquivo(p.arte)).join(" "), marcada: this.marcadas.has(p.arte), aberta: p.arte === this.atual }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt", { numeric: true }));
      const aj = this.atual ? this.ajuste(this.atual) : null;
      Object.assign(c, {
        itens, filtro: this.filtro, filtros: { sem: "Sem token", com: "Já têm token", todas: "Todas", ignoradas: "Ignoradas" }, fora, marcadas: this.marcadas.size,
        vazio: urls.length ? "Nenhuma imagem neste filtro." : "Não há imagens nesta pasta. Escolha outra acima.",
        atual: aj && { arquivo: nomeArquivo(this.atual), aj, borda: this.bordaDe(this.atual)?.id, token: this.tokens.get(this.atual), corFundo: aj.fundo || "#20242c", vazada: this.#grande?.url === this.atual ? this.#grande.arte.vazada : (await this.#arteGrande().catch(() => null))?.vazada, anel: !!this.bordaDe(this.atual)?.anel, editada: !!aj.mascara, saiFeito: !!aj.mascara?.sai }, pincel: this.pincel, grossura: this.grossura, naCena: this.naCena, temCena: !!canvas.scene
      });
    } else if (this.aba === "cacar") Object.assign(c, await this.#contextoCaca(urls));
    else Object.assign(c, await this.#contextoFichas());
    return c;
  }

  async _onRender(ctx, opts) {
    await super._onRender?.(ctx, opts);
    const el = this.element, q = (s) => el.querySelector(s);
    const filtrar = () => { const ws = palavras(this.busca); el.querySelectorAll("[data-busca]").forEach(f => f.hidden = !ws.every(w => f.dataset.busca.includes(w))); };
    q("[name=busca]")?.addEventListener("input", (ev) => { this.busca = ev.target.value; filtrar(); });
    if (this.busca) filtrar();
    if (this.aba === "criar") {
      q("[name=filtro]").addEventListener("change", (ev) => { this.filtro = ev.target.value; this.render(); });
      el.querySelectorAll("[data-marca]").forEach(m => m.addEventListener("change", () => { this.marcadas[m.checked ? "add" : "delete"](m.dataset.marca); this.contar(); }));
      this.#obs?.disconnect(); this.#fila = [];
      this.#obs = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { this.#obs.unobserve(e.target); this.#fila.push(e.target); } this.#andar(); }, { root: q(".rt-grade"), rootMargin: "150px" });
      el.querySelectorAll(".rt-grade figure").forEach(f => this.#obs.observe(f));
      if (this.atual) this.#ligarEditor(q);
    } else if (this.aba === "cacar") {
      q("[name=fonte]").addEventListener("change", (ev) => { this.fonte = ev.target.value; this.alvoCaca = null; this.render(); });
      q("[name=junto]").addEventListener("change", (ev) => { this.junto = ev.target.value.trim(); });
      for (const l of el.querySelectorAll(".rt-caca")) {
        l.addEventListener("dragover", (ev) => { ev.preventDefault(); l.classList.add("sobre"); }); l.addEventListener("dragleave", () => l.classList.remove("sobre"));
        l.addEventListener("drop", (ev) => { ev.preventDefault(); ev.stopPropagation(); l.classList.remove("sobre"); this.focar(l); this.receber(ev.dataTransfer); });
      }
      const alvo = [...el.querySelectorAll(".rt-caca")].find(l => l.dataset.uuid === this.alvoCaca); if (alvo) this.focar(alvo);
    } else if (this.aba === "ligar") {
      q("[name=subpastas]").addEventListener("change", (ev) => { this.comSub = ev.target.checked; this.fichas.clear(); this.render(); });
      q("[name=naCena]").addEventListener("change", (ev) => { this.naCena = ev.target.checked; });
      el.querySelectorAll("[data-ficha]").forEach(m => m.addEventListener("change", () => { this.fichas.get(m.dataset.ficha).marcada = m.checked; }));
    } else {
      for (const [n, k] of [["padraoNpc", "npc"], ["padraoPj", "pj"]]) q(`[name=${n}]`).addEventListener("change", async (ev) => { await game.settings.set(MODULO, "tokensPadrao", { ...ler("tokensPadrao"), [k]: ev.target.value }); });
      for (const f of el.querySelectorAll("[data-borda]")) {
        const b = this.bordas.find(x => x.id === f.dataset.borda), cv = f.querySelector("canvas");
        const lerCampos = () => { for (const i of f.querySelectorAll("input[name]")) b[i.name] = i.type === "number" ? Number(i.value) : i.value; if (b.anel) b.anel = { fundo: f.querySelector("[data-anel=temFundo]").checked ? f.querySelector("[data-anel=fundo]").value : "", efeitos: [...f.querySelectorAll("[data-efeito]:checked")].reduce((s, x) => s | Number(x.dataset.efeito), 0) }; };
        const pintar = async () => desenhar(cv, null, b, await this.#imgBorda(b), { fundo: b.anel?.fundo || "#7d8794" }, { previa: true });
        pintar();
        f.addEventListener("input", () => { lerCampos(); pintar(); });
        f.addEventListener("change", async () => { lerCampos(); await game.settings.set(MODULO, "tokensBordas", this.bordas.map(x => x.id === b.id ? b : x)); this.#artes.clear(); });
      }
    }
  }
  #obs = null;
  #colar = (ev) => { if (this.aba !== "cacar" || !this.alvoCaca || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; ev.preventDefault(); ev.stopPropagation(); this.receber(ev.clipboardData); };
  _onFirstRender(c, o) { super._onFirstRender?.(c, o); document.addEventListener("paste", this.#colar, true); }
  _onClose(o) { super._onClose(o); document.removeEventListener("paste", this.#colar, true); this.#obs?.disconnect(); this.#artes.clear(); this.#grande = null; }

  contar() { const c = this.element.querySelector("[data-conta]"); if (c) c.textContent = this.marcadas.size; }
  avisar(t) { const a = this.element?.querySelector("[data-andamento]"); if (a) a.textContent = t; }

  // ---- miniaturas (3 por vez, só as que aparecem) --------------------------------
  #andar() {
    while (this.#ativas < 3 && this.#fila.length) {
      const f = this.#fila.shift(); if (!f.isConnected) continue;
      this.#ativas++;
      this.#miniatura(f).catch(() => f.classList.add("falhou")).finally(() => { this.#ativas--; this.#andar(); });
    }
  }
  async #miniatura(f) {
    const url = f.dataset.url;
    if (!this.#artes.has(url)) this.#artes.set(url, await arteDe(url, this.ajuste(url), 260));
    const b = this.bordaDe(url), cv = f.querySelector("canvas"), g = document.createElement("canvas");
    g.width = g.height = 224; // desenha maior e reduz: borda mais lisa
    desenhar(g, this.#artes.get(url), b, await this.#imgBorda(b), this.ajuste(url), { fator: fatorDe(this.ajuste(url)), previa: true });
    const x = cv.getContext("2d"); x.clearRect(0, 0, 112, 112); x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, 112, 112);
  }

  // ---- editor -----------------------------------------------------------------
  async abrirArte(url) { this.atual = url; return this.render(); }
  async #arteGrande() {
    if (this.#grande?.url !== this.atual) { const url = this.atual; const arte = await arteDe(url, this.ajuste(url), 1200); this.#grande = { url, arte }; }
    return this.#grande.arte;
  }
  async #pintarGrande() {
    const url = this.atual, cv = this.element?.querySelector(".rt-grande"); if (!url || !cv) return;
    try { const arte = await this.#arteGrande(), b = this.bordaDe(url), ib = await this.#imgBorda(b); if (url !== this.atual) return; const aj = this.ajuste(url), fator = fatorDe(aj); if (cv.width !== TAMANHO * fator) cv.width = cv.height = TAMANHO * fator; desenhar(cv, arte, b, ib, aj, { fator, previa: true }); }
    catch (e) { ui.notifications.error(e.message); }
  }
  /** A janela grande: limpar o fundo e escolher o que sai da borda. */
  async editar(modo = "fundo") {
    const url = this.atual; if (!url) return; if (this.editor?.rendered) return this.editor.bringToFront(); const borda = this.bordaDe(url);
    this.editor = new EditorDeArte({ url, modo, ajuste: this.ajuste(url), borda, imgBorda: await this.#imgBorda(borda), fator: LARGO, pronto: async (mascara) => {
      const { mascara: _m, tracos: _t, ...resto } = this.ajustes.get(url) ?? {}, aj = { ...resto, ...(mascara ? { mascara } : {}) }; if (mascara?.sai) { if (!aj.sai && (aj.zoom ?? 1) === 1) aj.zoom = 1.25; aj.sai = true; } this.ajustes.set(url, aj); await game.settings.set(MODULO, "tokensAjustes", Object.fromEntries(this.ajustes)); this.#artes.delete(url); if (this.#grande?.url === url) this.#grande = null; this.pincel = false; return this.render();
    } }); return this.editor.abrir().catch(e => ui.notifications.error(e.message));
  }
  mudar(d) {
    this.ajustes.set(this.atual, { ...(this.ajustes.get(this.atual) ?? {}), ...d });
    this.#pintarGrande();
    clearTimeout(this.#espera);
    this.#espera = setTimeout(() => { const f = [...(this.element?.querySelectorAll(".rt-grade figure") ?? [])].find(x => x.dataset.url === this.atual); if (f) { this.#fila.push(f); this.#andar(); } }, 200);
  }
  #espera = 0;
  #ligarEditor(q) {
    this.#pintarGrande();
    for (const n of ["zoom", "brilho", "contraste", "saiDe"]) q(`.rt-editor [name=${n}]`)?.addEventListener("input", (ev) => this.mudar({ [n]: Number(ev.target.value) }));
    q(".rt-editor [name=borda]").addEventListener("change", (ev) => { this.mudar({ borda: ev.target.value }); this.render(); });
    q("[name=sai]").addEventListener("change", (ev) => { const vaz = this.#grande?.arte.vazada; this.mudar({ sai: ev.target.checked, ...(ev.target.checked && vaz && this.ajuste(this.atual).zoom === 1 ? { zoom: 1.25 } : {}) }); this.pincel = ev.target.checked && !this.#grande?.arte.vazada; this.render(); });
    q("[name=grossura]")?.addEventListener("input", (ev) => { this.grossura = Number(ev.target.value); }); q(".rt-editor [name=naCena]")?.addEventListener("change", (ev) => { this.naCena = ev.target.checked; });
    const fundo = () => this.mudar({ fundo: q("[name=temFundo]").checked ? q("[name=fundo]").value : "" });
    q("[name=temFundo]").addEventListener("change", fundo);
    q("[name=fundo]").addEventListener("input", () => { q("[name=temFundo]").checked = true; fundo(); });
    const cv = q(".rt-grande"); let de = null;
    // com o pincel ligado, arrastar pinta o que passa por cima da borda (Alt apaga)
    let traco = null; const ponto = (ev) => { const r = cv.getBoundingClientRect(), f = fatorDe(this.ajuste(this.atual)), n = (v, a, l) => ((v - a) / l - 0.5) * f + 0.5; return naArte(this.#grande.arte, this.ajuste(this.atual), n(ev.clientX, r.left, r.width), n(ev.clientY, r.top, r.height)); };
    const pinta = (ev) => { const p = ponto(ev); traco.pts.push([p.u, p.v].map(v => Math.round(v * 1e4) / 1e4)); this.#pintarGrande(); };
    cv.addEventListener("pointerdown", (ev) => { if (!this.pincel || !this.#grande) return; ev.stopImmediatePropagation(); try { cv.setPointerCapture(ev.pointerId); } catch {} traco = { r: Math.round(this.grossura / ponto(ev).w * 1e4) / 1e4, pts: [], ...(ev.altKey ? { menos: true } : {}) }; this.mudar({ tracos: [...(this.ajuste(this.atual).tracos ?? []), traco] }); pinta(ev); });
    cv.addEventListener("pointermove", (ev) => { if (traco) { ev.stopImmediatePropagation(); pinta(ev); } }); cv.addEventListener("pointerup", () => { if (traco) { traco = null; this.mudar({}); } });
    cv.addEventListener("pointerdown", (ev) => { const a = this.ajuste(this.atual); de = { px: ev.clientX, py: ev.clientY, x: a.x, y: a.y }; try { cv.setPointerCapture(ev.pointerId); } catch {} });
    cv.addEventListener("pointermove", (ev) => { if (!de) return; const l = cv.getBoundingClientRect().width / fatorDe(this.ajuste(this.atual)); this.mudar({ x: de.x + (ev.clientX - de.px) / l, y: de.y + (ev.clientY - de.py) / l }); });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, () => { de = null; });
    cv.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      const a = this.ajuste(this.atual), z = Math.min(4, Math.max(0.3, a.zoom * (ev.deltaY < 0 ? 1.05 : 1 / 1.05))), r = z / a.zoom;
      q(".rt-editor [name=zoom]").value = z; this.mudar({ zoom: z, x: a.x * r, y: a.y * r });
    }, { passive: false });
  }

  // ---- gravar -----------------------------------------------------------------
  async salvar(urls) {
    if (this.#ocupada) return;
    if (!urls.length) return ui.notifications.warn("Marque pelo menos uma imagem (a caixinha no canto).");
    const troca = this.daCaca ? [] : urls.filter(u => this.tokens.get(u)); // recém-colada: o token foi feito agora, não precisa perguntar
    if (troca.length) {
      const ok = await DialogV2.confirm({
        window: { title: "Substituir tokens?" }, rejectClose: false,
        content: `<p>${troca.length === 1 ? "Este token já existe e será substituído" : `${troca.length} destes já têm token e serão substituídos`}. O arquivo antigo não volta.</p><p>${troca.slice(0, 8).map(u => esc(nomeArquivo(this.tokens.get(u)))).join("<br>")}${troca.length > 8 ? "<br>…" : ""}</p>`
      });
      if (!ok) return;
    }
    this.#ocupada = true;
    const falhas = [], notas = [], prontos = []; let feitos = 0;
    try {
      for (const url of urls) {
        this.avisar(`Salvando ${feitos + falhas.length + 1} de ${urls.length}: ${nomeArquivo(url)}`);
        try {
          const b = this.bordaDe(url), ib = await this.#imgBorda(b);
          if (b?.src && !ib) throw new Error("a imagem da borda não abriu");
          const aj = this.ajuste(url), fator = fatorDe(aj), cv = Object.assign(document.createElement("canvas"), { width: TAMANHO * fator, height: TAMANHO * fator });
          desenhar(cv, await arteDe(url, aj, 1600), b, ib, aj, { fator });
          const velho = this.tokens.get(url), nome = velho ? nomeArquivo(velho) : nomeDoToken(url);
          const r = await FP().upload("data", pastaDe(url), await paraArquivo(cv, nome), {}, { notify: false });
          if (!r?.path) throw new Error("o Foundry não gravou");
          feitos++; this.marcadas.delete(url); notas.push([r.path, { k: fator, ...(b?.anel ? { anel: { cor: b.cor, ...b.anel } } : {}) }]); prontos.push({ arte: url, token: r.path });
        } catch (e) { console.error("rotr | tokens", url, e); falhas.push(`${nomeArquivo(url)} (${e.message})`); }
      }
      await game.settings.set(MODULO, "tokensAjustes", Object.fromEntries(this.ajustes)); await anotar(notas);
    } finally { this.#ocupada = false; }
    this.#arquivos = null; this.fichas.clear(); this.versao++; await refrescar(urls.map(u => this.tokens.get(u)).filter(Boolean)); const naMesa = await this.#aplicar(prontos).catch(e => { console.error("rotr | tokens", e); return 0; });
    if (feitos && this.daCaca) { this.aba = "cacar"; this.atual = null; this.daCaca = null; }
    if (urls.includes(this.atual) && this.filtro === "sem") this.atual = null;
    await this.render();
    if (falhas.length) ui.notifications.error(`Não salvou: ${falhas.join("; ")}`, { permanent: true });
    if (feitos) ui.notifications.info(`${feitos} token${feitos > 1 ? "s salvos" : " salvo"}. ${naMesa ? `${naMesa} token${naMesa > 1 ? "s trocados" : " trocado"} nesta cena.` : `Na aba "Ligar às fichas" você põe nas fichas.`}`);
  }

  /** Depois de salvar: acerta quem já usa estes arquivos e, se pedido, troca nos tokens da cena das mesmas criaturas. */
  async #aplicar(prontos) {
    const igual = (a, b) => decod((a ?? "").split("?")[0]) === decod((b ?? "").split("?")[0]), muda = (o, doc) => Object.entries(o).some(([k, v]) => foundry.utils.getProperty(doc._source ?? doc, k) !== v), fichas = [];
    for (const a of game.actors) { const p = prontos.find(x => igual(a.prototypeToken.texture.src, x.token)); if (!p) continue; const o = aparencia(p.token, a.prototypeToken, a.size); if (Object.keys(o).length && muda(o, a.prototypeToken)) fichas.push({ _id: a.id, ...noProto(o) }); }
    if (fichas.length) await Actor.implementation.updateDocuments(fichas); const s = canvas.scene; if (!s) return 0; const ts = [], pares = parear(prontos.flatMap(p => [p.arte, p.token])); let n = 0;
    for (const t of s.tokens) {
      let p = prontos.find(x => igual(t.texture.src, x.token)); const usa = !!p, a = t.baseActor ?? game.actors.get(t.actorId);
      if (!p && this.naCena && a) { const org = a._stats?.compendiumSource ? fromUuidSync(a._stats.compendiumSource, { strict: false }) : null, r = acharImagens(pares, [a.name, org?.name, org?.flags?.babele?.originalName], [t.texture.src, t.actor?.img, ...atuais(a)]); if (r && r.certeza !== "talvez") p = prontos.find(x => igual(x.token, r.pares[0].token)); }
      if (!p) continue; const o = { ...(usa ? {} : { "texture.src": p.token, ...(t.actorLink ? {} : { "delta.img": p.arte }) }), ...aparencia(p.token, t, a?.size) }; if (!usa) n++; if (usa && !muda(o, t)) { n++; continue; } if (usa) n++; ts.push({ _id: t.id, ...o });
    }
    if (ts.length) await s.updateEmbeddedDocuments("Token", ts); return n;
  }

  /** Da lista "Achar imagens" direto para o encaixe na borda. */
  async alinhar(arte, uuid) { this.daCaca = uuid ?? null; if (uuid) this.alvoCaca = uuid; this.aba = "criar"; this.filtro = "todas"; this.busca = ""; this.atual = arte; return this.render(); }
  /** Aberta pela janela de token de uma ficha: "achar" (a linha dela pronta para colar) ou "alinhar" (a imagem que ela usa). */
  async daFicha(a, oque) {
    if (oque === "achar") { this.fonte = "mundo"; this.alvoCaca = a.uuid; this.daCaca = null; this.aba = "cacar"; this.busca = a.name; return this.render(); }
    const srcs = [a.prototypeToken.texture.src, a.img].filter(Boolean).map(s => decod(s.split("?")[0])), dono = (s) => !/^(https?:|systems\/|modules\/|icons\/)/.test(s), pasta = pastaDe(srcs.find(dono) ?? "");
    if (!pasta) return ui.notifications.warn(`${a.name} ainda usa uma imagem do sistema. Use "Achar imagem" primeiro.`);
    if (pasta !== this.pasta) { this.pasta = pasta; this.#arquivos = null; this.marcadas.clear(); this.fichas.clear(); }
    const p = parear(await this.lerPasta()).find(x => x.arte && [x.arte, x.token].some(u => u && srcs.includes(decod(u)))); if (!p) { this.render(); return ui.notifications.warn("Não achei na pasta a arte sem borda deste token. Sem ela não dá para alinhar de novo."); }
    return this.alinhar(p.arte, null);
  }

  // ---- achar imagens: buscar na internet, colar e já virar retrato e token -----------
  focar(l) { this.element.querySelectorAll(".rt-caca.on").forEach(x => x.classList.remove("on")); l?.classList.add("on"); this.alvoCaca = l?.dataset.uuid ?? null; if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) document.activeElement.blur(); }
  async #contextoCaca(urls) {
    const sem = (i) => !i || /default-icons|mystery-man/.test(i), pares = parear(urls); let l;
    if (this.fonte === "mundo" || this.fonte === "cena") {
      const as = this.fonte === "cena" ? [...new Set((canvas.scene?.tokens ?? []).map(t => t.baseActor ?? game.actors.get(t.actorId)).filter(Boolean))] : [...game.actors];
      l = as.filter(a => TIPOS.includes(a.type) && (sem(a.img) || a.uuid === this.alvoCaca)).map(a => { const org = a._stats?.compendiumSource ? fromUuidSync(a._stats.compendiumSource, { strict: false }) : null; return { uuid: a.uuid, nome: a.name, ingles: org?.flags?.babele?.originalName ?? org?.name ?? a.name, img: a.img }; });
    } else { const p = game.packs.get(this.fonte); l = p ? [...await p.getIndex()].filter(i => TIPOS.includes(i.type) && sem(i.img)).map(i => ({ uuid: i.uuid, nome: i.name, ingles: i.flags?.babele?.originalName ?? i.originalName ?? i.name, img: i.img })) : []; }
    const lista = l.sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map(x => { const tem = pares.filter(p => p.base === palavras(x.ingles).join(" ") && p.arte); return { ...x, outro: x.ingles !== x.nome ? x.ingles : "", busca: palavras(`${x.nome} ${x.ingles}`).join(" "), tem: tem.map(p => ({ src: p.token ?? p.arte, arte: p.arte })) }; });
    const packs = game.packs.filter(p => p.documentName === "Actor").map(p => [p.collection, p.title]).sort((a, b) => a[1].localeCompare(b[1]));
    return { caca: lista, junto: this.junto, fonte: this.fonte, fontes: { mundo: "Fichas do mundo sem imagem", cena: "Fichas desta cena sem imagem", ...Object.fromEntries(packs) }, semPasta: !this.pasta };
  }
  /** Recebe a imagem colada ou arrastada: grava a arte, faz o token com a borda padrão e liga à ficha. */
  async receber(dt) {
    const uuid = this.alvoCaca, linha = [...this.element.querySelectorAll(".rt-caca")].find(l => l.dataset.uuid === uuid); if (!uuid || !linha || this.#ocupada) return;
    if (!this.pasta) return ui.notifications.warn("Escolha primeiro a pasta onde as imagens vão ficar (o botão da pasta, em cima).");
    const f = [...(dt?.files ?? [])].find(x => x.type.startsWith("image/")) ?? [...(dt?.items ?? [])].find(i => i.type.startsWith("image/"))?.getAsFile();
    if (!f) return ui.notifications.warn("Não veio uma imagem. No navegador, use o botão direito e \"Copiar imagem\" (não o endereço) e cole aqui.");
    this.#ocupada = true; linha.classList.add("gravando"); this.avisar(`Gravando a imagem de ${linha.dataset.nome}…`); const url = URL.createObjectURL(f);
    try {
      const img = await carregar(url), t = caber(img.naturalWidth, img.naturalHeight), cv = Object.assign(document.createElement("canvas"), { width: t.w, height: t.h }), x = cv.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, t.w, t.h);
      const nome = nomeLivre(await this.#listar(this.pasta, 0), linha.dataset.nome), arte = (await FP().upload("data", this.pasta, await paraArquivo(cv, nome), {}, { notify: false }))?.path; if (!arte) throw new Error("o Foundry não gravou");
      const tk = Object.assign(document.createElement("canvas"), { width: TAMANHO, height: TAMANHO }), b = this.bordaDe(arte); desenhar(tk, preparar(img, 1600), b, await this.#imgBorda(b), AJUSTE_PADRAO);
      if (!(await FP().upload("data", this.pasta, await paraArquivo(tk, nomeDoToken(arte)), {}, { notify: false }))?.path) throw new Error("o Foundry não gravou o token");
      this.#arquivos = null; const a = uuid.startsWith("Actor.") ? game.actors.get(uuid.slice(6)) : null;
      if (a) { const base = lerNome(arte).base, n = alvoDa(a, parear(await this.lerPasta()).filter(p => p.base === base).sort((p, q) => p.n - q.n)); if (n) await a.update(mudancaDa(a, n)); }
      this.fichas.clear(); ui.notifications.info(`${linha.dataset.nome}: ${nome} gravada${a ? " e posta na ficha" : ". A ficha recebe quando você a importar e usar a aba Ligar às fichas"}.`);
      if (Math.min(img.naturalWidth, img.naturalHeight) < 400) ui.notifications.warn(`Esta imagem é pequena (${img.naturalWidth}×${img.naturalHeight}). Se achar uma maior, cole por cima: vira variação.`);
    } catch (e) { console.error("rotr | tokens", e); ui.notifications.error(`Não consegui guardar a imagem: ${e.message}`); }
    finally { URL.revokeObjectURL(url); this.#ocupada = false; await this.render(); }
  }

  // ---- ligar às fichas ----------------------------------------------------------
  async #contextoFichas() {
    if (!this.fichas.size) {
      await this.lerPasta();
      const ign = this.ignoradas();
      const pares = parear(await this.#listar(this.pasta, this.comSub ? 3 : 0).catch(() => [])).filter(p => !p.arte || !ign.has(decod(p.arte)));
      for (const a of game.actors.filter(x => TIPOS.includes(x.type))) {
        const org = a._stats?.compendiumSource ? fromUuidSync(a._stats.compendiumSource, { strict: false }) : null;
        const r = acharImagens(pares, [a.name, org?.name, org?.flags?.babele?.originalName], atuais(a));
        if (!r) continue;
        const ps = r.pares.map(p => ({ ...p, fora: false }));
        const novo = alvoDa(a, ps);
        const igual = !novo || (decod(a.img) === decod(novo.img) && decod(a.prototypeToken.texture.src ?? "") === decod(novo.src) && iguais(a.getFlag(MODULO, "tokens")?.lista, novo.lista));
        const antes = a.getFlag(MODULO, "tokens")?.antes;
        if (igual && !antes) continue;
        this.fichas.set(a.id, { pares: ps, certeza: r.certeza, igual, marcada: !igual && r.certeza !== "talvez" && a.type === "npc" });
      }
    }
    const motivo = { imagem: "já usa imagem desta pasta", nome: "mesmo nome", talvez: "nome parecido: confira" };
    const fichas = [...this.fichas].map(([id, f]) => {
      const a = game.actors.get(id); if (!a) return null;
      const varia = f.pares.filter(p => p.token).length;
      return { id, nome: a.name, busca: palavras(a.name).join(" "), img: a.img, src: a.prototypeToken.texture.src, certeza: f.certeza, marcada: f.marcada, voltar: !!a.getFlag(MODULO, "tokens")?.antes,
        motivo: f.igual ? "já ligada" : motivo[f.certeza] + (varia > 1 && !a.prototypeToken.actorLink ? ` · sorteia entre ${varia}` : ""),
        pares: f.pares.map(p => ({ ...p, dica: `${nomeArquivo(p.arte ?? p.token)} — clique para ${p.fora ? "usar" : "não usar"}` })), igual: f.igual };
    }).filter(Boolean).sort((a, b) => a.igual - b.igual || (a.certeza === "talvez") - (b.certeza === "talvez") || a.nome.localeCompare(b.nome, "pt"));
    const semToken = [...this.fichas.values()].filter(f => !f.pares.some(p => p.token)).length;
    return { fichas, comSub: this.comSub, naCena: this.naCena, resumo: `${fichas.length} fichas com imagem nesta pasta${semToken ? `; ${semToken} ainda sem token na pasta (o token atual fica, ou a arte se não houver)` : ""}.` };
  }

  async ligar() {
    if (this.#ocupada) return;
    const ups = [], trocas = new Map();
    for (const [id, f] of this.fichas) {
      const a = game.actors.get(id); if (!f.marcada || !a) continue;
      const n = alvoDa(a, f.pares.filter(p => !p.fora)); if (!n) continue;
      ups.push({ _id: id, ...mudancaDa(a, n) });
      trocas.set(id, n);
    }
    if (!ups.length) return ui.notifications.warn("Marque pelo menos uma ficha.");
    this.#ocupada = true;
    try {
      await Actor.implementation.updateDocuments(ups);
      let cena = 0;
      if (this.naCena && canvas.scene) {
        const usadas = [], ts = [];
        for (const t of canvas.scene.tokens) {
          const n = trocas.get(t.actorId); if (!n) continue;
          const v = n.lista.length > 1 ? n.lista[usadas.filter(x => x === t.actorId).length % n.lista.length] : { token: n.src, arte: n.img };
          usadas.push(t.actorId);
          ts.push({ _id: t.id, "texture.src": v.token, ...aparencia(v.token, t, game.actors.get(t.actorId)?.size), ...(t.actorLink ? {} : { "delta.img": v.arte ?? n.img }) });
        }
        if (ts.length) await canvas.scene.updateEmbeddedDocuments("Token", ts); cena = ts.length;
      }
      ui.notifications.info(`${ups.length} ficha${ups.length > 1 ? "s ligadas" : " ligada"}${cena ? ` e ${cena} token(s) da cena trocados` : ""}.`);
    } catch (e) { console.error("rotr | tokens", e); ui.notifications.error(`Não consegui ligar: ${e.message}`); }
    finally { this.#ocupada = false; }
    this.fichas.clear(); return this.render();
  }

  async voltar(id) {
    const a = game.actors.get(id), v = a?.getFlag(MODULO, "tokens")?.antes; if (!v) return;
    await a.update({ img: v.img, "prototypeToken.texture.src": v.src, "prototypeToken.randomImg": !!v.sorteio, ...devolver(v.ap) });
    await a.unsetFlag(MODULO, "tokens");
    ui.notifications.info(`${a.name} voltou às imagens de antes.`);
    this.fichas.clear(); return this.render();
  }

  // ---- bordas -------------------------------------------------------------------
  /** Escolher, vendo, quais bordas do módulo entram na lista. */
  async prontas() {
    const ja = new Set(this.bordas.map(b => b.id)), l = BORDAS_PRONTAS.filter(b => !ja.has(b.id));
    const r = await DialogV2.prompt({ window: { title: "Bordas do módulo", icon: "fa-solid fa-ring" }, position: { width: 560 }, rejectClose: false, content: `<div class="rt-prontas">${l.map(b => `<label><img src="${b.src}" alt=""><span><input type="checkbox" name="${b.id}"> ${b.nome}</span></label>`).join("")}</div>`, ok: { label: "Acrescentar", callback: (ev, b) => l.filter(x => b.form.elements[x.id].checked) } });
    if (r?.length) { await game.settings.set(MODULO, "tokensBordas", [...this.bordas, ...r]); this.render(); }
  }
  async novaBorda(d) {
    const nome = d.src ? semExtensao(nomeArquivo(d.src)) : "Cor lisa";
    await game.settings.set(MODULO, "tokensBordas", [...this.bordas, { id: foundry.utils.randomID(8), nome, ...d }]);
    return this.render();
  }
  async apagarBorda(id) {
    const bs = this.bordas, b = bs.find(x => x.id === id);
    if (bs.length < 2) return ui.notifications.warn("Deixe pelo menos uma borda.");
    if (!await DialogV2.confirm({ window: { title: "Apagar borda?" }, content: `<p>Apagar o modelo <b>${esc(b?.nome)}</b>? Os tokens já feitos continuam.</p>`, rejectClose: false })) return;
    const resto = bs.filter(x => x.id !== id), p = ler("tokensPadrao");
    for (const k of ["npc", "pj"]) if (p[k] === id) p[k] = resto[0].id;
    await game.settings.set(MODULO, "tokensBordas", resto); await game.settings.set(MODULO, "tokensPadrao", p);
    return this.render();
  }
}

/** Figura que sai da borda pede uma imagem maior que o quadrado. */
const fatorDe = (aj) => aj.sai ? LARGO : 1;
/** O que a ficha passa a ter: retrato, token e a lista de variações (só criatura sem ficha única). */
function alvoDa(a, pares) {
  if (!pares.length) return null;
  const p1 = pares.find(p => p.token) ?? pares[0];
  const agora = a.prototypeToken.texture.src;
  // sem token na pasta: um token próprio que a ficha já tenha continua (não vira a arte quadrada)
  const temProprio = agora && agora !== a.img && !/default-icons|mystery-man/.test(agora);
  const img = p1.arte ?? a.img, src = p1.token ?? (temProprio ? agora : p1.arte);
  const lista = a.prototypeToken.actorLink ? [] : pares.filter(p => p.token).map(p => ({ token: p.token, arte: p.arte }));
  return { img, src, lista: lista.length > 1 ? lista : [] };
}
/** O que gravar na ficha para usar estas imagens (guarda as de antes, para voltar). */
const mudancaDa = (a, n) => ({ img: n.img, "prototypeToken.texture.src": n.src, "prototypeToken.randomImg": false, ...noProto(aparencia(n.src, a.prototypeToken, a.size)),
  [`flags.${MODULO}.tokens`]: { lista: n.lista, antes: a.getFlag(MODULO, "tokens")?.antes ?? { img: a.img, src: a.prototypeToken.texture.src, sorteio: a.prototypeToken.randomImg, ap: guardar(a.prototypeToken) } } });
const iguais = (a, b) => JSON.stringify((a ?? []).map(v => v.token)) === JSON.stringify((b ?? []).map(v => v.token));

/** O arquivo foi trocado no mesmo lugar: tira a imagem velha da memória e redesenha os tokens dela. */
async function refrescar(srcs) {
  for (const s of srcs.map(x => x.split("?")[0])) for (const t of canvas.tokens?.placeables ?? []) {
    if (decod(t.document.texture.src ?? "") !== decod(s)) continue;
    try { const b = t.texture?.baseTexture, r = b?.resource; if (!r) continue; const i = await carregar(`${foundry.utils.getRoute(s)}?v=${Date.now()}`), bmp = await createImageBitmap(i); if (r.source !== undefined) r.source = bmp; b.update(); } catch (e) { console.warn("rotr | tokens: imagem nova só ao recarregar", e); } break;
  }
}
let janela = null;
/** O atalho da janela de token da ficha. */
export async function abrirDaFicha(a, oque) { const j = abrirOficina(); if (!j) return; await new Promise(z => setTimeout(z, 50)); return j.daFicha(a, oque); }
export function abrirOficina() {
  if (!game.user.isGM) return;
  if (!janela?.rendered) janela = new Oficina();
  janela.render({ force: true }); return janela;
}
