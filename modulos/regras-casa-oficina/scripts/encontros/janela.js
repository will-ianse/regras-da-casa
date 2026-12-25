// Construtor de encontros — a janela do Mestre.
import { PAPEIS, MARCAS } from "./papeis.js";
import { nivelAjustado } from "./posicoes.js";
import { Mapa, sugerir, podeUsar } from "./mapa.js";
import { dados, novo, guardar, apagar, lembrarPapel, grupoDe, conta, itemDe, papelAtual, unidades, dosTokens, porNaCena, tirarDaCena, nossos, daCena, emCombate, comecar } from "./mesa.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), TE = () => foundry.applications.ux.TextEditor.implementation;
const MODOS = { guarda: ["Em guarda", "fa-shield", "Prontos para a chegada do grupo: a frente segura a passagem, os outros ficam atrás."], emboscada: ["Emboscada", "fa-eye-slash", "Todos fora da vista de quem entra."], distraidos: ["Distraídos", "fa-fire-burner", "Em rodinhas pelo lugar, sem posição de combate."] };

class Encontros extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-encontros", classes: ["rotr-encontros"], position: { width: 640, height: 760 }, window: { title: "Construtor de encontros", icon: "fa-solid fa-chess-knight", resizable: true } };
  e = novo(); avisos = []; semente = 1; ocupado = null; revelar = true;
  guardarLogo = foundry.utils.debounce(() => { if (this.e.itens.length || dados().encontros.some(x => x.id === this.e.id)) guardar(this.e); }, 600);
  get aqui() { return this.e.cena === canvas.scene?.id; }
  usuarios() { return unidades(this.e, dados().papeis); }
  pintar() { this.mapa?.mostrar(this.aqui ? this.e : { ...this.e, entrada: null, area: null, pos: {} }, this.aqui && !nossos(this.e).length ? this.usuarios() : []); }
  mudou(mapa = true) { this.guardarLogo(); if (mapa) this.pintar(); this.render(); }

  async _renderHTML() {
    const e = this.e, d = dados(), g = grupoDe(e), c = conta(e), us = this.usuarios(), marca = new Map(us.map(u => [u.item.id, u.marca])), postos = this.aqui || e.itens.some(i => i.tokens.length) ? daCena(e).length : 0, criados = this.aqui ? nossos(e).length : 0, luta = criados && emCombate(e), lugares = us.filter(u => e.pos[u.id]).length, ok = podeUsar();
    const linha = (i) => {
      const p = papelAtual(i, d.papeis), mao = i.papel ?? d.papeis[i.chave], a = i.auto, m = marca.get(i.id), nv = nivelAjustado(i.nivel, i.ajuste);
      return `<div class="en-item"><img src="${h(i.img)}" alt=""><div class="en-meio"><b><a data-faz="ficha" data-id="${i.id}">${h(i.nome)}</a></b> <small>nível ${nv}${i.ajuste > 0 ? " (elite)" : i.ajuste < 0 ? " (fraco)" : ""}</small>${m ? ` <em class="${m}"><i class="fa-solid ${MARCAS[m].icone}"></i> ${MARCAS[m].nome}</em>` : ""}
        ${i.tipo === "hazard" ? `<div class="en-papel"><i class="fa-solid fa-triangle-exclamation"></i> Perigo${i.complexo ? " complexo" : ""}</div>` : `<div class="en-papel"><i class="fa-solid ${PAPEIS[p].icone}" style="color:${PAPEIS[p].cor}"></i><select name="papel" data-id="${i.id}" data-tooltip="${h(PAPEIS[p].dica)}">${Object.entries(PAPEIS).map(([k, x]) => `<option value="${k}" ${k === p ? "selected" : ""}>${x.nome}${!mao && k === a.segundo ? " (quase igual)" : ""}</option>`).join("")}</select>${mao ? `<small>escolha sua <a data-faz="palpite" data-id="${i.id}">voltar ao palpite</a></small>` : `<small>${a.segundo ? `<span class="en-confira">Confira:</span> pode ser ${PAPEIS[a.segundo].nome.toLowerCase()}. ` : ""}${h(a.motivos.join("; "))}</small>`}</div>`}</div>
        <div class="en-qtd">${i.tokens.length ? `<span data-tooltip="Já estão na cena">${i.qtd}×</span>` : `<button type="button" data-faz="menos" data-id="${i.id}" aria-label="Menos um">−</button><span>${i.qtd}</span><button type="button" data-faz="mais" data-id="${i.id}" aria-label="Mais um">+</button>`}${i.tipo === "hazard" || i.tokens.length ? "" : `<select name="ajuste" data-id="${i.id}">${[[0, "Normal"], [1, "Elite"], [-1, "Fraco"]].map(([v, n]) => `<option value="${v}" ${v === i.ajuste ? "selected" : ""}>${n}</option>`).join("")}</select>`}<a data-faz="tirar" data-id="${i.id}" data-tooltip="Tirar do encontro"><i class="fa-solid fa-xmark"></i></a></div></div>`;
    };
    return `<div class="en"><header class="en-topo"><select name="abrir"><option value="">Guardados (${d.encontros.length})</option>${[...d.encontros].sort((a, b) => a.nome.localeCompare(b.nome)).map(x => `<option value="${x.id}" ${x.id === e.id ? "selected" : ""}>${h(x.nome)}</option>`).join("")}</select><input type="text" name="nome" value="${h(e.nome)}" aria-label="Nome do encontro"><button type="button" data-faz="novo"><i class="fa-solid fa-plus"></i> Novo</button><a data-faz="copiar" data-tooltip="Fazer uma cópia"><i class="fa-solid fa-copy"></i></a><a data-faz="apagar" data-tooltip="Apagar este encontro"><i class="fa-solid fa-trash"></i></a></header>
      <div class="en-conta">${c ? `<span class="en-xp ${c.perigo}">${c.xp} XP, ${c.nome}</span>` : ""}<label>Grupo de <input type="number" name="gn" min="1" max="12" value="${g?.n ?? ""}" placeholder="4"> no nível <input type="number" name="gl" min="1" max="20" value="${g?.nivel ?? ""}" placeholder="1"></label>${g?.mao ? `<a data-faz="grupoAuto">usar a ficha do grupo</a>` : g ? "" : `<small>A ficha do grupo está vazia: diga o tamanho e o nível.</small>`}</div>
      <section class="en-lista">${e.itens.map(linha).join("") || `<p class="en-vazio">Arraste monstros e perigos para cá, dos compêndios ou da lista de fichas.<br>Ou selecione tokens no mapa e use o botão abaixo.</p>`}<button type="button" data-faz="tokens"><i class="fa-solid fa-object-group"></i> Trazer os tokens selecionados</button></section>
      <section class="en-mapa">${ok ? `<div class="en-l"><b>1. Entrada</b><button type="button" data-faz="entrada" class="${this.mapa?.modo === "entrada" ? "on" : ""}"><i class="fa-solid fa-door-open"></i> ${this.mapa?.modo === "entrada" ? "Clique no mapa…" : this.aqui && e.entrada ? "Mudar por onde o grupo entra" : "Marcar por onde o grupo entra"}</button><button type="button" data-faz="area" class="${this.mapa?.modo === "area" ? "on" : ""}"><i class="fa-solid fa-vector-square"></i> ${this.mapa?.modo === "area" ? "Arraste no mapa…" : "Limitar a área"}</button>${this.aqui && e.area ? `<a data-faz="semArea">sem limite</a>` : ""}</div>
        <div class="en-l"><b>2. Jeito</b>${Object.entries(MODOS).map(([k, [n, i, t]]) => `<button type="button" data-faz="modo" data-id="${k}" class="${e.modo === k ? "on" : ""}" data-tooltip="${t}"><i class="fa-solid ${i}"></i> ${n}</button>`).join("")}<label>a pelo menos <input type="number" name="min" min="0" max="120" step="5" value="${e.min}"> pés</label></div>
        <div class="en-l"><b>3. Lugares</b><button type="button" data-faz="sugerir" ${this.aqui && e.entrada && e.itens.length && !criados ? "" : "disabled"}><i class="fa-solid fa-wand-magic-sparkles"></i> ${lugares && this.aqui ? "Outra sugestão" : "Sugerir posições"}</button><small>${criados ? "Os tokens já estão na cena: mova-os no mapa." : lugares && this.aqui ? "Arraste os círculos para acertar." : ""}</small></div>` : `<p class="en-aviso">A cena aberta não usa grade quadrada. Dá para montar o encontro, mas não sugerir posições.</p>`}
        ${this.avisos.map(a => `<p class="en-aviso"><i class="fa-solid fa-triangle-exclamation"></i> ${h(a)}</p>`).join("")}</section>
      <footer class="en-pe">${this.ocupado ? `<span><i class="fa-solid fa-spinner fa-spin"></i> ${h(this.ocupado)}</span>` : luta ? `<span>Em combate. Ao encerrar, o XP é sugerido para o grupo.</span>` : `<button type="button" data-faz="por" ${this.aqui && lugares ? "" : "disabled"}><i class="fa-solid fa-map-pin"></i> ${criados ? "Tirar e pôr de novo" : "Pôr na cena, escondidos"}</button>${criados ? `<button type="button" data-faz="recolher"><i class="fa-solid fa-rotate-left"></i> Tirar da cena</button>` : ""}<label><input type="checkbox" name="revelar" ${this.revelar ? "checked" : ""}> revelar</label><button type="button" class="en-ja" data-faz="comecar" ${postos ? "" : "disabled"}><i class="fa-solid fa-khanda"></i> Começar</button>`}</footer></div>`;
  }
  _replaceHTML(r, c) { const y = c.querySelector(".en-lista")?.scrollTop ?? 0; c.innerHTML = r; const l = c.querySelector(".en-lista"); if (l) l.scrollTop = y; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element;
    this.mapa = new Mapa({ mudou: () => this.render(), entrada: (p) => { if (!this.aqui) this.trocarCena(); this.e.entrada = p; this.e.pos = {}; this.avisos = []; this.mudou(); }, area: (a) => { if (!this.aqui) this.trocarCena(); this.e.area = a; this.mudou(); }, moveu: (id, p) => { this.e.pos[id] = p; this.mudou(false); } }); this.pintar();
    el.addEventListener("click", (ev) => { const b = ev.target.closest("[data-faz]"); if (b && !b.disabled) { ev.preventDefault(); this.fazer(b.dataset.faz, b.dataset.id); } });
    el.addEventListener("change", (ev) => this.campo(ev.target)); el.addEventListener("dragover", (ev) => ev.preventDefault());
    el.addEventListener("drop", async (ev) => { ev.preventDefault(); const x = TE().getDragEventData(ev), l = x?.type === "Folder" ? (await fromUuid(x.uuid))?.contents ?? [] : [x?.uuid ? await fromUuid(x.uuid) : null]; let n = 0; for (const a of l) if (a?.documentName === "Actor" && this.somar(a)) n++; if (n) this.mudou(); else ui.notifications.warn("Só entram monstros e perigos."); });
    this.ganchos = [["canvasReady", () => { this.mapa.limpar(); this.avisos = []; this.pintar(); this.render(); }], ["createToken", () => this.atualizar()], ["deleteToken", () => this.atualizar()], ["deleteCombat", () => this.atualizar()], ["createCombatant", () => this.atualizar()]].map(([n, f]) => [n, Hooks.on(n, f)]);
  }
  atualizar = foundry.utils.debounce(() => { if (this.rendered && !this.ocupado) { this.pintar(); this.render(); } }, 150);
  _onClose(o) { super._onClose(o); this.mapa?.fechar(); for (const [n, id] of this.ganchos ?? []) Hooks.off(n, id); janela = null; }
  trocarCena() { Object.assign(this.e, { cena: canvas.scene.id, entrada: null, area: null, pos: {} }); }
  somar(a) { const novoItem = itemDe(a); if (!novoItem) return false; const m = this.e.itens.find(i => i.uuid === novoItem.uuid && !i.ajuste && !i.tokens.length); if (m) m.qtd = Math.min(40, m.qtd + 1); else this.e.itens.push(novoItem); return true; }
  async campo(t) {
    const e = this.e, i = e.itens.find(x => x.id === t.dataset.id);
    if (t.name === "abrir") { const x = dados().encontros.find(x => x.id === t.value); if (x) { await guardarAgora(this); this.e = { ...novo(), ...x }; this.avisos = []; this.pintar(); } return this.render(); }
    if (t.name === "nome") { e.nome = t.value.trim() || "Encontro"; return this.mudou(false); } if (t.name === "min") { e.min = Math.max(0, Number(t.value) || 0); return this.mudou(false); } if (t.name === "revelar") { this.revelar = t.checked; return; }
    if (t.name === "gn" || t.name === "gl") { const el = this.element, n = Number(el.querySelector("[name=gn]").value), nv = Number(el.querySelector("[name=gl]").value); if (n > 0 && nv > 0) { e.grupo = { n, nivel: nv }; this.mudou(); } return; }
    if (t.name === "ajuste" && i) { i.ajuste = Number(t.value); return this.mudou(); } if (t.name === "papel" && i) { i.papel = null; await lembrarPapel(i.chave, t.value); return this.mudou(); }
  }
  async fazer(f, id) {
    const e = this.e, i = e.itens.find(x => x.id === id); if (this.ocupado) return;
    if (f === "novo") { await guardarAgora(this); this.e = novo(); this.avisos = []; this.pintar(); return this.render(); } if (f === "copiar") { await guardarAgora(this); this.e = { ...foundry.utils.deepClone(e), id: foundry.utils.randomID(10), nome: `${e.nome} (cópia)`, itens: foundry.utils.deepClone(e.itens).map(x => ({ ...x, tokens: [] })) }; return this.mudou(); }
    if (f === "mais" || f === "menos") { i.qtd = Math.min(40, Math.max(1, i.qtd + (f === "mais" ? 1 : -1))); delete e.pos[`${i.id}#${i.qtd}`]; return this.mudou(); } if (f === "tirar") { e.itens = e.itens.filter(x => x !== i); for (const k of Object.keys(e.pos)) if (k.startsWith(`${id}#`)) delete e.pos[k]; return this.mudou(); }
    if (f === "ficha") return (await fromUuid(i.uuid))?.sheet.render(true); if (f === "palpite") { i.papel = null; await lembrarPapel(i.chave, null); return this.mudou(); } if (f === "grupoAuto") { e.grupo = null; return this.mudou(); }
    if (f === "entrada" || f === "area") { this.mapa.pedir(this.mapa.modo === f ? null : f); return this.render(); } if (f === "semArea") { e.area = null; return this.mudou(); } if (f === "modo") { e.modo = id; return this.mudou(); }
    if (f === "tokens") { const l = canvas.tokens.controlled.map(t => t.document); if (!this.aqui) this.trocarCena(); const n = dosTokens(e, l); if (!n) return ui.notifications.warn("Selecione no mapa tokens de monstros que ainda não estão no encontro."); return this.mudou(); }
    if (f === "apagar") { if (!await DialogV2.confirm({ window: { title: "Apagar encontro" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Apagar <b>${h(e.nome)}</b>? Os tokens que já estão na cena ficam.</p>` })) return; await apagar(e.id); this.e = novo(); this.pintar(); return this.render(); }
    const TXT = { sugerir: "Olhando o mapa…", por: "Pondo na cena…", recolher: "Tirando…", comecar: "Começando…" }; if (!TXT[f]) return;
    if (f === "por" && nossos(e).length && !await DialogV2.confirm({ window: { title: "Pôr de novo" }, classes: ["rotr-dlg"], rejectClose: false, content: "<p>Os tokens deste encontro saem e entram novos nos lugares sugeridos. O que mudou neles (vida, posição) se perde.</p>" })) return;
    this.ocupado = TXT[f]; this.render();
    try {
      if (f === "sugerir") { const us = this.usuarios(), r = await sugerir(e, us, { semente: this.semente++, ignorar: new Set(e.itens.flatMap(x => x.tokens)) }); e.pos = Object.fromEntries(Object.entries(r.pos).filter(([, p]) => p)); this.avisos = r.avisos; }
      if (f === "por") { const r = await porNaCena(e); ui.notifications.info(`${r.feitos ? `${r.feitos} na cena, escondidos dos jogadores.` : ""}${r.movidos ? ` ${r.movidos} mudaram de lugar.` : ""}`.trim()); }
      if (f === "recolher") await tirarDaCena(e); if (f === "comecar") { await comecar(e, { revelar: this.revelar }); }
    } catch (x) { console.error("rotr | encontros", x); ui.notifications.error(`Encontro: ${x.message}`); } finally { this.ocupado = null; this.mudou(); }
  }
}
const guardarAgora = async (j) => { if (j.e.itens.length) await guardar(j.e); };
let janela = null;
export function abrirEncontros() { if (!game.user.isGM) return null; if (janela?.rendered) { janela.close(); return null; } janela = new Encontros(); janela.render({ force: true }); return janela; }
