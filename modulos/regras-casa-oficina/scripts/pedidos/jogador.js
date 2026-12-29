// =============================================================================
// Central de pedidos — o lado do jogador: escolhe a ação, lê a regra, diz o que
// pretende e pede. O pedido é uma mensagem dele, que só ele e os Mestres veem; o
// Mestre aceita (com a CD e o modo que quiser) ou recusa no próprio cartão.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ACOES, PERICIAS, SALVAMENTOS, DEFESAS, MODOS, AJUSTES, TODAS, chaveDe, emIngles, nomeDaAcao } from "./catalogo.js";
import { bonus, estatistica, regraDe, resolverCD, pedir, pedidoDe, rolarPedido, resultados, doGrupo } from "./mesa.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), sinal = (n) => `${n >= 0 ? "+" : ""}${n}`, limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const GLIFO = { 1: "A", 2: "D", 3: "T", r: "R" }, mestres = () => game.users.filter(u => u.isGM).map(u => u.id), cfg = (k) => game.settings.get(MODULO, k);
const FLAG = "pedidoJogador"; export const podePedir = () => !game.user.isGM && cfg("pedidosJogador");
const doJogador = (m) => m?.getFlag?.(MODULO, FLAG) ?? null, situacao = (m) => m.getFlag(MODULO, "pedidoResposta") ?? null;
export const meus = () => { const l = game.actors.filter(a => a.type === "character" && a.isOwner), p = game.user.character; return p ? [p, ...l.filter(a => a !== p)] : l; };
/** Nome do alvo como o jogador o vê (o PF2e pode esconder o nome do token). */
const nomeDe = (t) => { const d = t?.document ?? t; return game.user.isGM || d.playersCanSeeName !== false ? d.name : "a criatura marcada"; };
/** Lê o pedido e confere: a ação existe, e o personagem é mesmo de quem mandou. */
function ler(m) {
  const p = doJogador(m); if (!p) return null; const acao = p.chave ? TODAS.get(p.chave) : null, stat = acao?.stat ?? p.stat, ator = game.actors.get(p.ator); if (!ator || (p.chave && !acao) || !estatistica(ator, stat) || !(m.author && ator.testUserPermission(m.author, "OWNER"))) return null;
  const alvo = p.alvo ? fromUuidSync(p.alvo) : null; return { ator, acao, stat, nome: acao?.nome ?? DEFESAS[stat] ?? estatistica(ator, stat)?.label ?? stat, texto: String(p.texto ?? "").slice(0, 300), alvo: alvo?.documentName === "Token" ? alvo : null };
}

class MinhasAcoes extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-pedir", classes: ["rotr-pedidos", "rotr-pedir"], position: { width: 900, height: 660 }, window: { title: "Pedir uma ação", icon: "fa-solid fa-hand-point-up", resizable: true } };
  aba = "acoes"; busca = ""; escolha = null; texto = ""; quem = null; ocupado = false;
  en = (() => { try { return localStorage.getItem("rotr.pedirEn") === "1"; } catch { return false; } })();
  n(slug, pt) { return this.en ? emIngles(slug) : pt; }
  get ator() { const l = meus(); return l.find(a => a.id === this.quem) ?? l[0] ?? null; }
  async _renderHTML() {
    const l = meus(), a = this.ator, ps = this.pedidos(), novos = ps.filter(m => { const s = situacao(m); return !s || (s.ref && !this.rolou(m, s)); }).length; if (!a) return `<p class="pd-vazio">Você ainda não tem um personagem. Peça ao Mestre.</p>`;
    return `<div class="pd ${this.en ? "rotr-original" : ""}"><nav class="pd-abas">${[["acoes", "fa-person-running", "Ações"], ["testes", "fa-dice-d20", "Só um teste"], ["pedidos", "fa-list-check", `Meus pedidos${novos ? ` (${novos})` : ""}`]].map(([id, i, n]) => `<a data-faz="aba" data-id="${id}" class="${this.aba === id ? "ativa" : ""}"><i class="fa-solid ${i}"></i> ${n}</a>`).join("")}<a data-faz="lingua" class="pd-lingua ${this.en ? "on" : ""}" data-tooltip="Mostrar os nomes ${this.en ? "em português" : "em inglês"}"><i class="fa-solid fa-language"></i> ${this.en ? "EN" : "PT"}</a></nav>
      ${l.length > 1 ? `<header class="pd-topo"><div class="pd-linha"><b>Com</b>${l.map(x => `<a class="pd-quem ${x === a ? "on" : ""}" data-faz="quem" data-id="${x.id}"><img src="${h(x.img)}" alt=""> ${h(x.name)}</a>`).join("")}</div></header>` : ""}<div class="pd-corpo">${this.aba === "pedidos" ? this.listaPedidos(ps) : await this.escolher(a)}</div></div>`;
  }
  async escolher(a) {
    const e = this.escolha, item = (ch, nome, en, custo, b) => `<div class="pd-acao ${e === ch ? "on" : ""}" data-busca="${h(limpo(`${nome} ${en}`))}"><a class="pd-nome" data-faz="escolher" data-id="${h(ch)}" ${en && en !== nome ? `data-tooltip="${h(en)}"` : ""}>${custo ? `<span class="action-glyph">${GLIFO[custo]}</span> ` : ""}${h(nome)}</a>${b != null ? `<b class="pd-bonus">${sinal(b)}</b>` : ""}</div>`;
    const grupo = (t, l) => l ? `<section class="pd-grupo"><h3>${t}</h3>${l}</section>` : "", saberes = Object.entries(a.skills ?? {}).filter(([, s]) => s.lore);
    const lista = this.aba === "acoes" ? Object.entries(ACOES).map(([st, l]) => { const b = bonus(a, st); return grupo(`${h(this.n(st, PERICIAS[st]))} <small>${b != null ? sinal(b) : ""}</small>`, l.map(x => item(chaveDe(st, x), nomeDaAcao(x, this.en), `${this.en ? x.nome : x.en} ${PERICIAS[st]}`, x.custo, null)).join("")); }).join("")
      : grupo("Percepção e salvamentos", Object.entries({ perception: PERICIAS.perception, ...SALVAMENTOS }).map(([k, n]) => item(`=${k}`, this.n(k, n), this.en ? n : k, "", bonus(a, k))).join("")) + grupo("Perícias", Object.entries(PERICIAS).slice(1).map(([k, n]) => item(`=${k}`, this.n(k, n), this.en ? n : k, "", bonus(a, k))).join("")) + grupo("Saberes", saberes.map(([k, s]) => item(`=${k}`, s.label, k, "", bonus(a, k))).join(""));
    return `<div class="pd-ferr"><input type="search" name="busca" value="${h(this.busca)}" placeholder="O que você quer fazer? Procure em português ou inglês…"></div><div class="pd-dois ${e ? "com" : ""}"><div class="pd-colunas">${lista}</div>${e ? await this.painel(a, e) : ""}</div>`;
  }
  async painel(a, ch) {
    const x = ch[0] === "=" ? null : TODAS.get(ch), st = x?.stat ?? ch.slice(1), b = bonus(a, st), alvo = [...game.user.targets][0], regra = x ? await foundry.applications.ux.TextEditor.implementation.enrichHTML(await regraDe(x.slug)) : "";
    return `<aside class="pd-regra"><a class="x" data-faz="fechar" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></a><h3>${h(x?.nome ?? DEFESAS[st] ?? estatistica(a, st)?.label)}</h3><small data-en="${h(x?.en ?? "")}"></small><p><b>${h(a.name)}</b>: ${h(DEFESAS[st] ?? estatistica(a, st)?.label ?? st)} ${b != null ? sinal(b) : ""}${x?.secreto ? `<br><em>Pelas regras, o resultado é secreto: só o Mestre vê.</em>` : ""}</p>
      <label class="pd-intencao">Conte o que pretende <textarea name="texto" rows="2" maxlength="300" placeholder="Ex.: subir pelo muro dos fundos, sem fazer barulho">${h(this.texto)}</textarea></label><p>${alvo ? `<i class="fa-solid fa-crosshairs"></i> Alvo: <b>${h(nomeDe(alvo))}</b>` : x?.defesa ? `<small>Marque o alvo no mapa antes de pedir, se houver um.</small>` : ""}</p><button type="button" class="on" data-faz="mandar"><i class="fa-solid fa-hand"></i> Pedir ao Mestre</button>${regra ? `<hr>${regra}` : ""}</aside>`;
  }
  pedidos() { return game.messages.contents.filter(m => doJogador(m) && m.author === game.user).slice(-15).reverse(); }
  rolou(m, s) { const r = game.messages.get(s.ref); return !r || !!resultados(r).find(x => x.actor === doJogador(m).ator)?.r; }
  listaPedidos(l) {
    return l.map(m => { const p = ler(m), s = situacao(m); if (!p) return ""; const r = s?.ref ? this.rolou(m, s) : false;
      return `<article class="pd-placar" data-msg="${m.id}"><header><b>${h(p.nome)}</b><small>${h(p.ator.name)}${p.alvo ? ` · alvo: ${h(nomeDe(p.alvo))}` : ""}</small>${!s ? `<span>Esperando o Mestre</span><button type="button" data-faz="desistir">Desistir</button>` : s.tipo === "recusado" ? `<span class="nao">Recusado</span>` : s.tipo === "desistiu" ? `<span>Você desistiu</span>` : r ? `<span class="sim">Feito</span>` : `<button type="button" class="on" data-faz="rolar"><i class="fa-solid fa-dice-d20"></i> Rolar</button>`}</header>${p.texto ? `<p>${h(p.texto)}</p>` : ""}${s?.motivo ? `<p><b>Mestre:</b> ${h(s.motivo)}</p>` : ""}</article>`; }).join("") || `<p class="pd-vazio">Você ainda não pediu nada.</p>`;
  }
  _replaceHTML(r, c) { const ys = [".pd-corpo", ".pd-regra"].map(s => c.querySelector(s)?.scrollTop ?? 0), mesma = c.dataset.aba === this.aba, foco = document.activeElement?.name; c.innerHTML = r; c.dataset.aba = this.aba; const e = c.querySelector(".pd-corpo"); if (e && mesma) e.scrollTop = ys[0]; this.filtrar(); if (foco === "texto" && c.querySelector("[name=texto]")) c.querySelector("[name=texto]").focus(); }
  filtrar() { const q = limpo(this.busca).split(/\s+/).filter(Boolean), el = this.element; el.querySelectorAll("[data-busca]").forEach(e => { e.hidden = !q.every(w => e.dataset.busca.includes(w)); }); el.querySelectorAll(".pd-grupo").forEach(g => { g.hidden = !!q.length && !g.querySelector(".pd-acao:not([hidden])"); }); }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element; el.addEventListener("click", (e) => { const b = e.target.closest("[data-faz]"); if (b) { e.preventDefault(); this.fazer(b); } });
    el.addEventListener("input", (e) => { if (e.target.name === "busca") { this.busca = e.target.value; this.filtrar(); } else if (e.target.name === "texto") this.texto = e.target.value; }); this.gancho = Hooks.on("targetToken", foundry.utils.debounce((u) => { if (u === game.user && this.rendered && this.escolha) this.render(); }, 80));
  }
  _onClose(o) { super._onClose(o); Hooks.off("targetToken", this.gancho); janela = null; }
  async fazer(b) {
    const f = b.dataset.faz, id = b.dataset.id, msg = game.messages.get(b.closest("[data-msg]")?.dataset.msg);
    if (f === "lingua") { this.en = !this.en; try { localStorage.setItem("rotr.pedirEn", this.en ? "1" : "0"); } catch { /* sem armazenamento */ } return this.render(); }
    if (f === "aba") { this.aba = id; this.busca = ""; this.escolha = null; return this.render(); } if (f === "quem") { this.quem = id; return this.render(); } if (f === "escolher") { if (this.escolha !== id) this.texto = ""; this.escolha = id; return this.render(); } if (f === "fechar") { this.escolha = null; return this.render(); }
    if (this.ocupado) return; this.ocupado = true;
    try {
      if (f === "mandar") await this.mandar(); else if (f === "desistir" && msg && !situacao(msg)) await msg.setFlag(MODULO, "pedidoResposta", { tipo: "desistiu" }); else if (f === "rolar" && msg) { const r = game.messages.get(situacao(msg)?.ref); if (r) await rolarPedido(r, ler(msg).ator); }
    } catch (e) { console.error("rotr | pedir", e); ui.notifications.error(e.message); } finally { this.ocupado = false; if (this.rendered) this.render(); }
  }
  async mandar() {
    const a = this.ator, ch = this.escolha, x = ch[0] === "=" ? null : TODAS.get(ch), esperando = this.pedidos().filter(m => !situacao(m)); if (esperando.some(m => doJogador(m).ator === a.id && (doJogador(m).chave ?? `=${doJogador(m).stat}`) === ch)) return ui.notifications.warn("Esse pedido já está com o Mestre."); if (esperando.length >= 5) return ui.notifications.warn("Você já tem cinco pedidos esperando.");
    const alvo = [...game.user.targets][0]?.document, nome = x?.nome ?? DEFESAS[ch.slice(1)] ?? estatistica(a, ch.slice(1))?.label, texto = this.texto.trim().slice(0, 300);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: a }), whisper: [...new Set([...mestres(), game.user.id])], content: `<div class="rotr-pedido"><h3><i class="fa-solid fa-hand"></i> ${h(nome)}</h3><p class="pd-sub"><b>${h(a.name)}</b> pede${x ? ` · ${h(DEFESAS[x.stat])}` : ""}${alvo ? ` · alvo: <b>${h(nomeDe(alvo))}</b>` : ""}</p>${texto ? `<p>“${h(texto)}”</p>` : ""}<div data-rotr-jogador></div></div>`,
      flags: { [MODULO]: { [FLAG]: { ator: a.id, chave: x ? ch : null, stat: x ? null : ch.slice(1), texto, alvo: alvo?.uuid ?? null } } } });
    this.texto = ""; this.escolha = null; this.aba = "pedidos"; if (!game.users.activeGM) ui.notifications.info("Nenhum Mestre está conectado agora. O pedido fica esperando no chat.");
  }
}

// ---- O cartão no chat ----------------------------------------------------------------------------
const campo = new Map(); // escolhas ainda não enviadas, por mensagem (o chat é redesenhado sozinho)
function pintar(m, el) {
  const c = el.querySelector?.("[data-rotr-jogador]"); if (!c || !doJogador(m)) return; const s = situacao(m), p = ler(m);
  if (s) { c.innerHTML = `<p class="pd-sub"><i class="fa-solid ${s.tipo === "aceito" ? "fa-check" : "fa-xmark"}"></i> ${s.tipo === "aceito" ? "Aceito pelo Mestre" : s.tipo === "recusado" ? "Recusado pelo Mestre" : "Desistiu"}${s.motivo ? `: ${h(s.motivo)}` : ""}</p>`; return; }
  if (!p) { c.innerHTML = `<p class="pd-sub">Este pedido não vale mais.</p>`; return; } if (!game.user.isGM) { c.innerHTML = `<p class="pd-sub"><i class="fa-solid fa-hourglass-half"></i> Esperando o Mestre</p>`; return; }
  const doAlvo = p.alvo && p.acao?.defesa ? resolverCD({ modo: "alvo", alvo: p.alvo.uuid }, p.acao) : null, nivel = Math.round(doGrupo().reduce((t, a, _i, l) => t + a.level / l.length, 0)) || p.ator.level || 1;
  const o = campo.get(m.id) ?? { cd: doAlvo ? "alvo" : p.acao?.cd ? "regra" : "nada", n: 15, nivel, ajuste: 0, modo: "regras", mostrar: false }; campo.set(m.id, o); const op = (l, v) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${n}</option>`).join("");
  c.className = "pd-decide"; c.innerHTML = `<div><select name="cd" aria-label="CD">${op([["nada", "Sem CD"], ...(doAlvo ? [["alvo", `CD ${doAlvo.valor} (${h(doAlvo.de)})`]] : []), ...(p.acao?.cd ? [["regra", `CD ${p.acao.cd} (da regra)`]] : []), ["numero", "Digitar a CD"], ["nivel", "CD por nível"]], o.cd)}</select>${o.cd === "numero" ? `<input type="number" name="n" value="${o.n}" min="1" max="60" aria-label="CD">` : o.cd === "nivel" ? `<input type="number" name="nivel" value="${o.nivel}" min="-1" max="20" aria-label="Nível"><select name="ajuste" aria-label="Ajuste">${op(AJUSTES.map(([v, n]) => [v, `${n}${v ? ` (${sinal(v)})` : ""}: CD ${resolverCD({ modo: "nivel", nivel: o.nivel, ajuste: v }).valor}`]), o.ajuste)}</select>` : ""}</div>
    <div><select name="modo" aria-label="Quem vê o resultado">${op(Object.entries(MODOS).map(([k, x]) => [k, k === "regras" ? `Pelas regras (${p.acao?.secreto ? "cego" : "público"})` : x[0]]), o.modo)}</select>${o.cd !== "nada" ? `<label><input type="checkbox" name="mostrar" ${o.mostrar ? "checked" : ""}> mostrar a CD</label>` : ""}</div><div><button type="button" data-r="sim"><i class="fa-solid fa-check"></i> Aceitar</button><button type="button" data-r="nao"><i class="fa-solid fa-xmark"></i> Recusar</button></div>`;
  c.onchange = (e) => { const t = e.target; o[t.name] = t.type === "checkbox" ? t.checked : t.type === "number" || t.name === "ajuste" ? Number(t.value) : t.value; if (t.name === "cd" || t.name === "nivel") pintar(m, el); };
  let ocupado = false; c.onclick = async (e) => { const b = e.target.closest("[data-r]"); if (!b || ocupado) return; ocupado = true; try { await (b.dataset.r === "sim" ? aceitar(m, o) : recusar(m)); } catch (x) { console.error("rotr | pedido do jogador", x); ui.notifications.error(x.message); } finally { ocupado = false; } };
}
async function aceitar(m, o) {
  const p = ler(m); if (!p || situacao(m)) return; const cd = { modo: o.cd === "regra" ? "nada" : o.cd, n: o.n, nivel: o.nivel, ajuste: o.ajuste, alvo: p.alvo?.uuid, ...(o.cd === "nada" ? { sem: true } : {}) };
  const r = await pedir({ stat: p.stat, acao: p.acao, nome: p.nome, quem: [p.ator], modo: o.modo, cd, mostrarCD: o.mostrar, regra: false }); if (!r) return; await m.setFlag(MODULO, "pedidoResposta", { tipo: "aceito", ref: r.id }); campo.delete(m.id);
}
async function recusar(m) {
  const v = await DialogV2.wait({ window: { title: "Recusar o pedido", icon: "fa-solid fa-xmark" }, classes: ["rotr-dlg"], rejectClose: false, content: `<div class="form-group"><label>Motivo (opcional)</label><input type="text" name="t" maxlength="200" placeholder="Ex.: o muro é liso demais" autofocus></div>`, buttons: [{ action: "ok", label: "Recusar", icon: "fa-solid fa-xmark", default: true, callback: (e, b) => ({ t: b.form.elements.t.value.trim() }) }, { action: "x", label: "Voltar", callback: () => null }] });
  if (!v || typeof v !== "object" || situacao(m)) return; await m.setFlag(MODULO, "pedidoResposta", { tipo: "recusado", motivo: v.t }); campo.delete(m.id);
}

let janela = null; const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && !janela.ocupado) janela.render(); }, 120);
export function abrirPedir(ator = null, chave = null) { if (game.user.isGM) return; if (!cfg("pedidosJogador")) return ui.notifications.info("O Mestre desligou os pedidos dos jogadores."); if (janela?.rendered && !ator) { janela.close(); return null; } if (!janela?.rendered) janela = new MinhasAcoes(); if (ator) { if (janela.quem !== ator.id) janela.escolha = null; janela.quem = ator.id; janela.aba = "acoes"; if (TODAS.has(chave)) janela.escolha = chave; } janela.render({ force: true }); return janela; }
export function ouvirJogador() {
  Hooks.on("renderChatMessageHTML", (m, el) => pintar(m, el)); for (const k of ["createChatMessage", "updateChatMessage", "deleteChatMessage"]) Hooks.on(k, (m) => { if (doJogador(m) || pedidoDe(m) || m.flags?.pf2e?.context?.options?.some?.(o => String(o).startsWith("rotr-pedido:"))) redesenhar(); if (k === "deleteChatMessage") campo.delete(m.id); });
  Hooks.on("createChatMessage", (m) => { const p = game.user.isGM && doJogador(m) ? ler(m) : null; if (p) ui.notifications.info(`${p.ator.name} pede: ${p.nome}. Responda no chat.`); });
  Hooks.on("updateChatMessage", (m, d) => { const s = foundry.utils.getProperty(d, `flags.${MODULO}.pedidoResposta`); if (!s || game.user.isGM || m.author !== game.user || !["aceito", "recusado"].includes(s.tipo)) return; const p = ler(m); if (p) ui.notifications[s.tipo === "aceito" ? "info" : "warn"](s.tipo === "aceito" ? `O Mestre aceitou: ${p.nome}. Pode rolar.` : `O Mestre recusou: ${p.nome}${s.motivo ? `. ${s.motivo}` : ""}`); });
}
