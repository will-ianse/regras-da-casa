// Tradução: a janela do Mestre (chave, o que traduzir, andamento, glossário, levar para outra mesa).
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { GLOSSARIO, chave } from "./regras.js";
import { quantas, faltam, partes, guardar, arquivo, nomeDe, textoDe, redesenharTudo, rotulos, emPortugues } from "./dados.js";
import { temChave, modelos, traduzirLista } from "./gemini.js";
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api, ler = (k) => game.settings.get(MODULO, k), esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
let lista = null;

class Tradutor extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-traducao", classes: ["rotr-mapas", "rotr-traducao"], position: { width: 430, height: "auto" }, window: { title: "Tradução para o português", icon: "fa-solid fa-language", resizable: false },
    actions: {
      async chave() { const c = this.element.querySelector("[name=chave]"), v = c.value.trim(); c.value = ""; if (!v) return; await game.settings.set(MODULO, "geminiKey", v); return this.testar(); },
      async esquecer() { await game.settings.set(MODULO, "geminiKey", ""); lista = null; return this.render(); },
      testar() { return this.testar(); },
      cena() { return this.fila([...new Set((canvas.scene?.tokens ?? []).map(t => t.baseActor ?? t.actor))].filter(a => a && !a.hasPlayerOwner), `cena ${canvas.scene?.name}`); },
      combate() { return this.fila([...new Set((game.combat?.combatants ?? []).map(c => c.token?.baseActor ?? c.actor))].filter(a => a && !a.hasPlayerOwner), "combate"); },
      grupo() { return this.fila((game.actors.party?.members ?? []).filter(a => a.type === "character"), "fichas do grupo"); },
      pacote() { const p = game.packs.get(this.element.querySelector("[name=pacote]").value); return p && this.pacote(p); },
      parar() { this.freio?.abort(); }, ver() { return game.settings.set(MODULO, "traducaoVer", !ler("traducaoVer")); },
      tudo() { this.tudo(); }, outros() { this.outros(); },
      interface() { const l = rotulos(); return l.length ? this.trabalhar((sinal, avisar) => traduzirLista(l, { sinal, avisar, grande: true, contexto: "rótulos e textos da interface do Foundry e da ficha de Pathfinder 2e; o que está entre chaves, como {name}, fica igual" })) : ui.notifications.info("A interface já está toda em português."); },
      async idioma() { await game.settings.set("core", "language", "pt-BR"); foundry.utils.debouncedReload?.() ?? location.reload(); },
      async glossario() { const v = await DialogV2.prompt({ window: { title: "Termos da mesa" }, position: { width: 520 }, rejectClose: false, content: `<p>Um por linha: inglês = português. Vale para as próximas traduções.</p><textarea name="g" rows="18" style="font-family:monospace">${esc(ler("traducaoGlossario"))}</textarea>`, ok: { label: "Guardar", callback: (e, b) => b.form.elements.g.value } }); if (v !== null && v !== undefined) await game.settings.set(MODULO, "traducaoGlossario", v.trim() || GLOSSARIO); },
      baixar() { foundry.utils.saveDataToFile(JSON.stringify(arquivo()), "application/json", "traducoes-pt-br.json"); },
      async juntar() {
        const f = await new Promise(ok => { const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json" }); i.onchange = () => ok(i.files[0]); i.click(); }); if (!f) return; const limpo = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => typeof v === "string" && !/<(script|iframe|style|object|embed)|\son\w+\s*=|javascript:/i.test(v)));
        try { const d = JSON.parse(await f.text()); if (!d.t && !d.n) throw new Error(); await guardar({ t: limpo(d.t), n: limpo(d.n) }); ui.notifications.info("Traduções juntadas."); this.render(); } catch { ui.notifications.error("Esse arquivo não é de traduções."); }
      }
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-traducao/templates/traducao.hbs`, scrollable: [".rm"] } };
  estado = null; freio = null; msg = "";

  async testar() { this.msg = "Conferindo a chave…"; await this.render(); try { lista = await modelos(); this.msg = "Chave funcionando."; } catch (e) { lista = null; this.msg = e.message; } return this.render(); }
  async _prepareContext() {
    const q = quantas(), pre = ["pf2e.pathfinder-monster-core", "pf2e.pathfinder-monster-core-2", "pf2e.spells-srd", "pf2e.feats-srd", "pf2e.equipment-srd", "pf2e.actionspf2e", "pf2e.conditionitems", "pf2e.classfeatures", "pf2e.backgrounds", "pf2e.ancestries", "pf2e.heritages"];
    const ps = game.packs.filter(p => ["Actor", "Item", "JournalEntry"].includes(p.metadata.type)).map(p => ({ id: p.collection, nome: `${pronto(p, "texto") && pronto(p, "nome") ? "✓ " : pronto(p, "nome") ? "½ " : ""}${p.title} (${p.index.size})`, o: pre.indexOf(p.collection) })).sort((a, b) => (a.o < 0) - (b.o < 0) || a.o - b.o || a.nome.localeCompare(b.nome));
    return { ...q, tem: temChave(), msg: this.msg, modelos: lista ? Object.fromEntries(lista.map(m => [m, m])) : ler("geminiModelo") ? { [ler("geminiModelo")]: ler("geminiModelo") } : null, modelo: ler("geminiModelo"), ver: ler("traducaoVer"), pacotes: ps, ...andamento(), pt: emPortugues(), rotulos: emPortugues() ? rotulos().length : 0, est: this.estado, pct: this.estado?.total ? Math.round(100 * this.estado.feitos / this.estado.total) : 0 };
  }
  async _onRender(c, o) {
    await super._onRender?.(c, o); this.element.querySelector("[name=modelo]")?.addEventListener("change", (ev) => game.settings.set(MODULO, "geminiModelo", ev.target.value));
    const z = this.element.querySelector(".rt-solte"); z?.addEventListener("dragover", (ev) => ev.preventDefault()); z?.addEventListener("drop", (ev) => this.soltou(ev));
  }
  _onClose(o) { super._onClose(o); if (janela === this && !this.freio) janela = null; }
  async soltou(ev) {
    ev.preventDefault(); const d = foundry.applications.ux.TextEditor.implementation.getDragEventData(ev); if (!d?.type) return; if (d.type === "Compendium") { const p = game.packs.get(d.collection ?? d.id); return p && this.pacote(p); }
    const x = await fromUuid(d.uuid); if (!x) return; const abre = (f) => [...f.contents, ...(f.children ?? []).flatMap(k => abre(k.folder ?? k))]; return this.fila(x.documentName === "Folder" ? abre(x) : [x], x.name);
  }
  async pacote(p) {
    const ids = p.index.map(i => i._id); if (!await DialogV2.confirm({ window: { title: p.title }, content: `<p>Traduzir as <b>${ids.length}</b> entradas de <b>${esc(p.title)}</b>?</p><p>Compêndio grande leva bastante tempo e pode passar do limite diário da chave. O que já está traduzido é pulado, e dá para parar e continuar depois.</p>` })) return;
    return this.compendios([p]);
  }
  /** Compêndios inteiros, em pedidos grandes: primeiro todos os nomes, depois os textos (que assim já usam os nomes traduzidos). */
  compendios(ps, { esperar = false, pular = false } = {}) {
    return this.trabalhar(async (sinal, avisar) => {
      let f = 0; const ruins = [], POR = 200;
      for (const so of ["nome", "texto"]) for (const p of ps) {
        if (pular && pronto(p, so)) continue; const antes = ruins.length, ids = p.index.map(i => i._id);
        for (let i = 0; i < ids.length; i += so === "nome" ? 1800 : POR) {
          if (sinal.aborted) return { feitos: f, ficaram: ruins }; const passo = so === "nome" ? 1800 : POR, l = faltam(await p.getDocuments({ _id__in: ids.slice(i, i + passo) })).filter(x => x.tipo === so); if (!l.length) continue;
          const r = await traduzirLista(l, { sinal, grande: true, esperar, contexto: `compêndio ${p.title}`, avisar: (e) => avisar({ feitos: Math.min(ids.length, i + Math.round(Math.min(passo, ids.length - i) * e.feitos / Math.max(1, e.total))), total: ids.length, msg: `${p.title}, ${so === "nome" ? "nomes" : "textos"}. ${e.msg}` }) }); f += r.feitos; ruins.push(...r.ficaram);
        }
        if (!sinal.aborted && ruins.length - antes <= Math.max(10, ids.length * 0.03)) await marcar(p, so); // uns poucos teimosos não seguram a fila: o botão do livro tenta de novo
      }
      return { feitos: f, ficaram: ruins };
    });
  }
  /** A fila toda, do ponto em que parou; acabou o limite do dia, espera e segue. */
  tudo() { return this.compendios(FILA.map(i => game.packs.get(i)).filter(Boolean), { esperar: true, pular: true }); }
  /** Aventuras, bestiários antigos, efeitos, diários: tudo do PF2e que não está na fila das regras. */
  async outros() {
    const l = restantes().filter(p => !pronto(p, "texto") || !pronto(p, "nome")); if (!l.length) return ui.notifications.info("Todos os compêndios do PF2e já foram traduzidos.");
    const ok = await DialogV2.confirm({ window: { title: "Os outros compêndios" }, content: `<p>Faltam <b>${l.length}</b> compêndios que não são de regras: efeitos, bestiários de aventuras, bestiários antigos, deuses e diários.</p><p>São muitos textos: no uso grátis leva vários dias, com esta página aberta. Dá para parar e continuar depois.</p>` }); return ok && this.compendios(l, { esperar: true, pular: true });
  }
  async fila(docs, nome) {
    const l = faltam(docs.filter(Boolean)); if (!l.length) return ui.notifications.info(docs.length ? "Tudo isso já está traduzido (ou não está em inglês)." : "Não achei nada para traduzir.");
    return this.trabalhar((sinal, avisar) => traduzirLista(l, { sinal, avisar, contexto: nome }));
  }
  async trabalhar(fn) {
    if (!temChave()) { this.msg = "Cole a chave do Gemini primeiro."; return this.rendered ? this.render() : abrirTradutor(); } if (this.freio) return ui.notifications.warn("Já tem uma tradução em andamento."); this.freio = new AbortController(); this.estado = { feitos: 0, total: 0, msg: "Preparando…" }; if (this.rendered) await this.render();
    const avisar = (e) => { this.estado = e; if (!this.rendered) return; const b = this.element.querySelector(".rt-barra"); if (!b) return this.render(); b.querySelector("i").style.width = `${e.total ? 100 * e.feitos / e.total : 0}%`; b.nextElementSibling.textContent = `${e.feitos} de ${e.total}${e.msg ? `. ${e.msg}` : ""}`; };
    try { const r = await fn(this.freio.signal, avisar); this.msg = `Pronto: ${r.feitos} trecho${r.feitos === 1 ? "" : "s"} traduzido${r.feitos === 1 ? "" : "s"}.${r.ficaram.length ? ` ${r.ficaram.length} ficaram em inglês porque voltaram com erro.` : ""}`; ui.notifications.info(this.msg); }
    catch (e) { this.msg = e.name === "AbortError" ? "Parado. O que já foi feito está guardado." : e.message; if (e.name !== "AbortError") { console.warn("rotr | tradução", e.message); ui.notifications.warn(this.msg); } } finally { this.freio = null; this.estado = null; if (this.rendered) this.render(); }
  }
}
let janela = null;
/** A fila do "Continuar tudo": o que um jogador vê primeiro vai antes. */
const FILA = ["actionspf2e", "conditionitems", "ancestries", "heritages", "ancestryfeatures", "classes", "familiar-abilities", "spells-srd", "classfeatures", "feats-srd", "equipment-srd", "pathfinder-monster-core", "pathfinder-monster-core-2", "backgrounds", "pathfinder-npc-core", "spell-effects", "hazards"].map(x => `pf2e.${x}`);
/** Os que não são da fila, dos mais úteis na mesa aos menos: efeitos, veículos, bestiários, diários. */
const restantes = () => { const o = (i) => /effects|boons/.test(i) ? 0 : /deities|critical|vehicles|specific|features/.test(i) ? 1 : /bestiary/.test(i) ? 2 : 3; return game.packs.filter(p => p.metadata.packageType === "system" && ["Actor", "Item", "JournalEntry"].includes(p.metadata.type) && !FILA.includes(p.collection)).sort((a, b) => o(a.collection) - o(b.collection) || a.index.size - b.index.size); };
const andamento = () => { const f = FILA.map(i => game.packs.get(i)).filter(Boolean), r = restantes(), ok = (p) => pronto(p, "nome") && pronto(p, "texto"); return { regrasOk: f.filter(ok).length, regras: f.length, outrosOk: r.filter(ok).length, outros: r.length }; };
const prontos = () => ler("traducaoProntos") ?? {};
/** Já terminado (nomes ou textos) e sem entradas novas desde então? */
const pronto = (p, so) => prontos()[p.collection]?.[so] === p.index.size;
const marcar = (p, so) => game.settings.set(MODULO, "traducaoProntos", { ...prontos(), [p.collection]: { ...prontos()[p.collection], [so]: p.index.size } });
export function abrirTradutor() { if (!game.user.isGM) return; janela ??= new Tradutor(); janela.render({ force: true }); return janela; }
/** Vários compêndios em sequência. esperar: quando o limite do dia acaba, continua sozinho no dia seguinte (com a página aberta). */
export function traduzirCompendios(ids, op = {}) { const j = abrirTradutor(); return j?.compendios([ids].flat().map(i => game.packs.get(i)).filter(Boolean), op); }
export function traduzirDoc(doc) { janela ??= new Tradutor(); return janela.fila([doc], doc.name); }
export const atualizarJanela = () => { if (janela?.rendered && !janela.freio) janela.render(); };

/** Busca da janela de correção: todas as palavras, sem acento, no inglês e no português. */
function ligarBusca(raiz) {
  const campo = raiz?.querySelector(".rt-busca input"), conta = raiz?.querySelector(".rt-busca span"); if (!campo) return;
  const limpo = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), linhas = [...raiz.querySelectorAll(".rt-corrigir > div")];
  const filtrar = () => {
    const ps = limpo(campo.value).split(/\s+/).filter(Boolean); let n = 0;
    for (const l of linhas) { const t = limpo(`${l.querySelector(".rt-orig").textContent} ${l.querySelector("input, textarea").value}`), ok = ps.every(p => t.includes(p)); l.style.display = ok ? "" : "none"; if (ok) n++; }
    raiz.querySelector(".rt-corrigir").classList.toggle("filtrada", !!ps.length); conta.textContent = ps.length ? `${n} de ${linhas.length}` : `${linhas.length}`; raiz.querySelector(".dialog-content")?.scrollTo(0, 0);
  };
  // clicar num resultado (ou Enter no primeiro) tira o filtro e leva até ele, com o que vem em volta
  const ir = (l) => {
    if (!l) return; campo.value = ""; filtrar();
    const lista = raiz.querySelector(".dialog-content"); lista.scrollTop += l.getBoundingClientRect().top - lista.getBoundingClientRect().top - raiz.querySelector(".rt-busca").offsetHeight - 8;
    linhas.forEach(x => x.classList.toggle("rt-achado", x === l)); l.querySelector("input, textarea").focus({ preventScroll: true });
  };
  for (const l of linhas) l.querySelector(".rt-orig").addEventListener("click", () => { if (campo.value.trim()) ir(l); });
  campo.addEventListener("input", filtrar); campo.addEventListener("keydown", (ev) => { if (ev.key !== "Enter") return; ev.preventDefault(); if (campo.value.trim()) ir(linhas.find(l => l.style.display !== "none")); }); filtrar(); campo.focus();
}

/** Corrigir à mão o que o Gemini traduziu numa ficha. */
export async function corrigir(doc) {
  const l = partes(doc).filter(p => p.tipo === "nome" ? nomeDe(p.texto) : textoDe(chave(p.texto))); if (!l.length) return ui.notifications.info("Esta ficha ainda não tem tradução."); const uma = l.filter((p, i) => l.findIndex(q => q.texto === p.texto) === i);
  const r = await DialogV2.prompt({ window: { title: `Corrigir tradução: ${nomeDe(doc.name) ?? doc.name}`, resizable: true }, position: { width: 760, height: 640 }, rejectClose: false, render: (ev, d) => ligarBusca(d?.element ?? ev?.target?.element), content: `<div class="rt-busca"><input type="search" placeholder="Procurar em inglês ou português…" autocomplete="off"><span></span></div><p>Deixe vazio para voltar ao inglês. O que está entre @ e colchetes são comandos do jogo: não mexa.</p><div class="rt-corrigir">${uma.map((p, i) => `<div><div class="rt-orig">${esc(p.texto.replace(/<[^>]+>/g, " ").trim())}</div>${p.tipo === "nome" ? `<input type="text" name="c${i}" value="${esc(nomeDe(p.texto))}">` : `<textarea name="c${i}" rows="${Math.min(12, 2 + Math.ceil(p.texto.length / 70))}">${esc(textoDe(chave(p.texto)))}</textarea>`}</div>`).join("")}</div>`, ok: { label: "Guardar", callback: (e, b) => uma.map((_, i) => b.form.elements[`c${i}`].value.trim()) } }); if (!r) return;
  const n = { t: {}, n: {} }; uma.forEach((p, i) => { if (p.tipo === "nome") { if (r[i] !== nomeDe(p.texto)) n.n[p.texto] = r[i]; } else if (r[i] !== textoDe(chave(p.texto))) n.t[chave(p.texto)] = r[i]; }); if (Object.keys(n.t).length + Object.keys(n.n).length) { await guardar(n); redesenharTudo(); }
}
