// Calendário — a janela: mês em grade, dia escolhido, eventos e passar o tempo.
import { MODULO } from "../essencia/config.js";
import { acontece as doDiaEm, grade, vizinho, partes, ler, escrever, emFaerun, numero, mais, MUNDOS, NOSSOS_MESES, NOSSOS_DIAS } from "./regras.js";
import { festaDe } from "./festas.js";
import { diaDe, mundo, diferenca, lerDia, eventos, doDia, gravarEvento, encomendas, noCaminho, passar, acertar, camposDe, lerCampos } from "./mesa.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const CORES = { vermelho: "#d4473b", laranja: "#e08a2f", verde: "#4f9d5a", azul: "#4a86c5", roxo: "#8c5bb8", cinza: "#7d8794" };

class Calendario extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-calendario", classes: ["rotr-calendario"], position: { width: 880, height: 640 }, window: { title: "Calendário", icon: "fa-solid fa-calendar-days", resizable: true } };
  dia = null; ver = null; ocupado = false;
  mesDe(iso) { return { ano: partes(iso).ano, mes: mundo() === "faerun" ? emFaerun(iso).mes : partes(iso).mes }; }
  async _renderHTML() {
    const hoje = diaDe(); if (!hoje) return `<p class="cl-vazio">Não achei o relógio do PF2e.</p>`; this.dia ??= hoje; this.ver ??= this.mesDe(this.dia);
    const gm = game.user.isGM, w = mundo(), M = MUNDOS[w], dif = diferenca(), g = grade(w, this.ver.ano, this.ver.mes), evs = eventos(), enc = encomendas(), nossoMes = NOSSOS_MESES[this.ver.mes - 1], festas = game.settings.get(MODULO, "calendarioFestas");
    const celula = (d) => { if (!d) return `<span></span>`; const x = ler(d, w, dif), e = evs.filter(v => numero(v.ini) <= numero(d)).filter(v => doDiaEm(v, d)), f = festas ? festaDe(d, w) : [], n = enc.filter(z => z.dia === d).length;
      return `<a class="cl-dia ${d === hoje ? "hoje" : ""} ${d === this.dia ? "on" : ""} ${numero(d) < numero(hoje) ? "foi" : ""} ${x.festa ? "festa" : ""}" data-faz="dia" data-id="${d}"><b>${x.festa ? h(x.festa) : x.dia}</b>${f.length || x.festa ? `<i class="fa-solid fa-star" data-tooltip="${h(f.map(z => z.nome).join("; ") || x.festa)}"></i>` : ""}${n ? `<i class="fa-solid fa-box" data-tooltip="${n} ${n > 1 ? "encomendas prontas" : "encomenda pronta"}"></i>` : ""}<span class="cl-evs">${e.slice(0, 3).map(v => `<span style="--c:${CORES[v.cor] ?? CORES.azul}" class="${v.publico ? "" : "seg"}">${v.prazo ? "⏳ " : ""}${h(v.nome)}</span>`).join("")}${e.length > 3 ? `<em>+${e.length - 3}</em>` : ""}</span></a>`; };
    return `<div class="cl"><header class="cl-topo"><button type="button" data-faz="mes" data-id="-1" aria-label="Mês anterior"><i class="fa-solid fa-chevron-left"></i></button><h2>${M.meses[this.ver.mes - 1]} de ${this.ver.ano + dif}${nossoMes && w !== "nosso" ? ` <small>${nossoMes}</small>` : ""}</h2><button type="button" data-faz="mes" data-id="1" aria-label="Próximo mês"><i class="fa-solid fa-chevron-right"></i></button><button type="button" data-faz="hoje">Hoje</button>${gm ? `<select name="mundoRapido" aria-label="Calendário de que mundo" data-tooltip="Troca só os nomes. O dia continua o mesmo.">${Object.entries(MUNDOS).map(([k, m]) => `<option value="${k}" ${k === w ? "selected" : ""}>${m.nome}</option>`).join("")}</select>` : ""}<span class="cl-hoje">${h(lerDia(hoje).texto)}${w !== "nosso" ? `<small>${h(lerDia(hoje).nosso)}</small>` : ""}</span></header>
      <div class="cl-meio"><div class="cl-mes">${w === "faerun" ? "" : `<div class="cl-sem">${NOSSOS_DIAS.map((n, i) => `<span>${M.dias ? `<b>${M.dias[i]}</b>` : ""}<small>${n}</small></span>`).join("")}</div>`}<div class="cl-grade" style="--col:${g.colunas}">${g.dias.map(celula).join("")}</div></div>${this.lado(gm, hoje)}</div>
      ${gm ? `<footer class="cl-pe"><button type="button" class="forte" data-faz="passar" data-id="1">+1 dia</button><button type="button" class="forte" data-faz="passar" data-id="7">+1 semana</button><button type="button" data-faz="ir" ${numero(this.dia) > numero(hoje) ? "" : "disabled"}><i class="fa-solid fa-forward"></i> Passar até o dia escolhido</button><span></span><button type="button" data-faz="acertar"><i class="fa-solid fa-pen-to-square"></i> Acertar a data</button></footer>` : ""}</div>`;
  }
  lado(gm, hoje) {
    const d = this.dia, x = lerDia(d), falta = numero(d) - numero(hoje), l = doDia(d), f = game.settings.get(MODULO, "calendarioFestas") ? festaDe(d, mundo()) : [], enc = encomendas().filter(e => e.dia === d);
    const prox = noCaminho(mais(hoje, 60)).eventos.slice(0, 8), linha = (e, dia = null) => `<li style="--c:${CORES[e.cor] ?? CORES.azul}">${dia ? `<a data-faz="dia" data-id="${dia}"><small>${h(lerDia(dia).texto)} · em ${numero(dia) - numero(hoje)} ${numero(dia) - numero(hoje) === 1 ? "dia" : "dias"}</small></a>` : ""}<b>${e.prazo ? "⏳ " : ""}${h(e.nome)}</b>${gm && !e.publico ? ` <i class="fa-solid fa-eye-slash" data-tooltip="Só o Mestre vê"></i>` : ""}${e.uuid ? ` <a data-faz="abrir" data-id="${h(e.uuid)}" data-tooltip="Abrir"><i class="fa-solid fa-link"></i></a>` : ""}${e.missao ? ` <a data-faz="missao" data-id="${h(e.missao)}" data-tooltip="Abrir a missão"><i class="fa-solid fa-scroll"></i></a>` : ""}${gm && !dia && !e.fonte ? ` <a data-faz="editar" data-id="${e.id}" data-tooltip="Mudar"><i class="fa-solid fa-pen"></i></a> <a data-faz="apagar" data-id="${e.id}" data-tooltip="Apagar"><i class="fa-solid fa-trash"></i></a>` : ""}${e.nota && !dia ? `<p>${h(e.nota)}</p>` : ""}</li>`;
    return `<aside class="cl-lado"><h3>${h(x.texto)}</h3><small>${h(x.nosso)} · ${falta === 0 ? "hoje" : falta > 0 ? `daqui a ${falta} ${falta === 1 ? "dia" : "dias"}` : `há ${-falta} ${falta === -1 ? "dia" : "dias"}`}</small>
      ${f.map(z => `<p class="cl-festa"><i class="fa-solid fa-star"></i> ${h(z.nome)} <small>(${h(z.quem)})</small></p>`).join("")}${enc.map(z => `<p><i class="fa-solid fa-box"></i> ${h(z.nome)}${z.quem ? ` <small>(${h(z.quem)})</small>` : ""} fica pronta</p>`).join("")}
      <ul>${l.map(e => linha(e)).join("")}</ul>${gm ? `<button type="button" data-faz="novo"><i class="fa-solid fa-plus"></i> Marcar algo neste dia</button>` : l.length ? "" : `<p class="cl-nada">Nada marcado.</p>`}
      ${prox.length ? `<h3 class="cl-prox">A seguir</h3><ul>${prox.map(p => linha(p.e, p.dia)).join("")}</ul>` : ""}</aside>`;
  }
  _replaceHTML(r, c) { const y = c.querySelector(".cl-lado")?.scrollTop ?? 0; c.innerHTML = r; const e = c.querySelector(".cl-lado"); if (e) e.scrollTop = y; }
  _onFirstRender(c, o) { super._onFirstRender?.(c, o); this.element.addEventListener("change", (e) => { if (e.target.name === "mundoRapido") this.trocarMundo(e.target.value); }); this.element.addEventListener("click", (e) => { const b = e.target.closest("[data-faz]"); if (b && !b.disabled) { e.preventDefault(); this.fazer(b.dataset.faz, b.dataset.id); } }); this.element.addEventListener("dblclick", (e) => { if (e.target.closest(".cl-dia") && game.user.isGM) this.editar(); }); }
  async trocarMundo(k) { await game.settings.set(MODULO, "calendarioMundo", k); this.ver = this.mesDe(this.dia ?? diaDe()); this.render(); }
  async fazer(f, id) {
    if (f === "mes") { this.ver = vizinho(this.ver.ano, this.ver.mes, Number(id)); return this.render(); } if (f === "hoje") { this.dia = diaDe(); this.ver = this.mesDe(this.dia); return this.render(); } if (f === "dia") { this.dia = id; this.ver = this.mesDe(id); return this.render(); }
    if (f === "missao") return game.modules.get(MODULO).api.missoes?.abrir(id);
    if (f === "abrir") { const d = await fromUuid(id); if (!d) return ui.notifications.warn("O que estava ligado foi apagado."); return d.documentName === "JournalEntryPage" ? d.parent.sheet.render(true, { pageId: d.id }) : d.sheet.render(true); }
    if (!game.user.isGM || this.ocupado) return; this.ocupado = true;
    try {
      if (f === "novo") await this.editar(); else if (f === "editar") await this.editar(eventos().find(e => e.id === id));
      else if (f === "apagar") { const e = eventos().find(z => z.id === id); if (e && await DialogV2.confirm({ window: { title: "Apagar" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Apagar <b>${h(e.nome)}</b> do calendário${e.repete ? ", em todas as datas" : ""}?</p>` })) await gravarEvento(e, true); }
      else if (f === "passar") await this.passar(Number(id)); else if (f === "ir") await this.passar(numero(this.dia) - numero(diaDe())); else if (f === "acertar") await this.acertar();
    } catch (e) { console.error("rotr | calendário", e); ui.notifications.error(e.message); } finally { this.ocupado = false; if (this.rendered) this.render(); }
  }
  async passar(n) {
    const ate = mais(diaDe(), n), c = noCaminho(ate), l = [...c.eventos.map(x => [x.dia, `${x.e.prazo ? "Prazo: " : ""}${x.e.nome}`]), ...c.encomendas.map(x => [x.dia, `Encomenda pronta: ${x.nome}`])].sort((a, b) => a[0].localeCompare(b[0]));
    if ((l.length || n > 7) && !await DialogV2.confirm({ window: { title: `Passar ${n} ${n > 1 ? "dias" : "dia"}`, icon: "fa-solid fa-forward" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>Até <b>${h(lerDia(ate).texto)}</b>. ${l.length ? "No caminho:" : "Nada marcado no caminho. Comida, encomendas e efeitos com prazo também andam."}</p>${l.length ? `<ul>${l.slice(0, 20).map(([d, t]) => `<li>${h(t)} <small>(${h(lerDia(d).texto)})</small></li>`).join("")}</ul>` : ""}`, yes: { label: "Passar" }, no: { label: "Cancelar" } })) return;
    await passar(n); this.dia = diaDe(); this.ver = this.mesDe(this.dia);
  }
  async editar(e = null) {
    const v = e ?? { nome: "", ini: this.dia, dias: 1, repete: "", cor: "azul", publico: false, uuid: "", nota: "", prazo: false };
    const r = await DialogV2.wait({ window: { title: e ? "Mudar evento" : "Marcar no calendário", icon: "fa-solid fa-calendar-plus" }, classes: ["rotr-dlg", "rotr-cal-dlg"], position: { width: 500 }, rejectClose: false,
      content: `<div class="form-group"><label>O quê</label><input type="text" name="nome" value="${h(v.nome)}" autofocus></div><div class="form-group"><label>Começa em</label><div class="form-fields">${camposDe(v.ini)}</div></div><div class="form-group"><label>Dura (dias)</label><input type="number" name="dias" value="${v.dias}" min="1" max="400"></div>
        <div class="form-group"><label>Repete</label><select name="repete">${[["", "Não"], ["semana", "Toda semana"], ["mes", "Todo mês"], ["ano", "Todo ano"]].map(([k, n]) => `<option value="${k}" ${v.repete === k ? "selected" : ""}>${n}</option>`).join("")}</select></div><div class="form-group"><label>Cor</label><select name="cor">${Object.keys(CORES).map(k => `<option ${v.cor === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
        <div class="form-group"><label>Ligado a</label><input type="text" name="uuid" value="${h(v.uuid)}" placeholder="Arraste aqui um diário, ficha, cena ou item"></div><div class="form-group stacked"><label>Anotação (se o grupo não agir, o que acontece?)</label><textarea name="nota" rows="3">${h(v.nota)}</textarea></div>
        <label class="rotr-marca"><input type="checkbox" name="prazo" ${v.prazo ? "checked" : ""}> É um prazo</label><label class="rotr-marca"><input type="checkbox" name="publico" ${v.publico ? "checked" : ""}> Os jogadores veem</label>`,
      buttons: [{ action: "ok", label: "Guardar", icon: "fa-solid fa-check", default: true, callback: (ev, b) => { const f = b.form.elements; return { nome: f.nome.value.trim(), ini: lerCampos(f), dias: Math.max(1, Number(f.dias.value) || 1), repete: f.repete.value, cor: f.cor.value, uuid: f.uuid.value.trim(), nota: f.nota.value.trim(), prazo: f.prazo.checked, publico: f.publico.checked }; } }, { action: "x", label: "Cancelar", callback: () => null }],
      render: (ev, dlg) => { const i = (dlg.element ?? ev?.target?.element)?.querySelector("[name=uuid]"); i?.addEventListener("drop", (e2) => { const d = foundry.applications.ux.TextEditor.implementation.getDragEventData(e2); if (d?.uuid) { e2.preventDefault(); i.value = d.uuid; } }); } });
    if (!r || typeof r !== "object") return; if (!r.nome) return ui.notifications.warn("Dê um nome ao evento."); if (!r.ini) return ui.notifications.warn("Esse dia não existe nesse mês.");
    await gravarEvento({ id: e?.id ?? foundry.utils.randomID(10), ...r }); this.dia = r.ini; this.ver = this.mesDe(r.ini); if (this.rendered) this.render();
  }
  async acertar() {
    const r = await DialogV2.wait({ window: { title: "Que dia é hoje no jogo?", icon: "fa-solid fa-pen-to-square" }, classes: ["rotr-dlg", "rotr-cal-dlg"], position: { width: 480 }, rejectClose: false, content: `<div class="form-group"><label>Mundo</label><select name="mundo">${Object.entries(MUNDOS).map(([k, m]) => `<option value="${k}" ${k === mundo() ? "selected" : ""}>${m.nome}</option>`).join("")}</select></div><div class="form-group"><label>Hoje é</label><div class="form-fields" data-hoje>${camposDe(diaDe())}</div></div><p class="hint">Só a data muda: comida não estraga e encomenda não vence. Para o tempo passar de verdade, use os botões de passar dias.</p>`,
      render: (ev, dlg) => { const f = dlg.element ?? ev?.target?.element, s = f?.querySelector("[name=mundo]"); s?.addEventListener("change", () => { f.querySelector("[data-hoje]").innerHTML = camposDe(diaDe(), "", s.value); }); },
      buttons: [{ action: "ok", label: "Acertar", icon: "fa-solid fa-check", default: true, callback: (e, b) => { const f = b.form.elements; return { mundo: f.mundo.value, dia: Number(f.dia.value), mes: Number(f.mes.value), ano: Number(f.ano.value) }; } }, { action: "x", label: "Cancelar", callback: () => null }] });
    if (!r || typeof r !== "object") return; await game.settings.set(MODULO, "calendarioMundo", r.mundo);
    if (r.mundo === "faerun") await game.settings.set(MODULO, "calendarioAnoFR", r.ano - partes(diaDe()).ano);
    const iso = escrever(r.mundo, r.ano, r.mes, r.dia, diferenca()); if (!iso) return ui.notifications.warn("Esse dia não existe nesse mês."); await acertar(iso); await new Promise(z => setTimeout(z, 300)); this.dia = diaDe(); this.ver = this.mesDe(this.dia);
  }
  _onClose(o) { super._onClose(o); janela = null; }
}

let janela = null;
export function abrirCalendario() { if (!game.user.isGM && !game.settings.get(MODULO, "calendarioJogadores")) return; if (janela?.rendered) { janela.close(); return null; } janela = new Calendario(); janela.render({ force: true }); return janela; }
export const redesenhar = foundry.utils.debounce(() => { if (janela?.rendered && !janela.ocupado) janela.render(); }, 120);
