// Imprevistos de estrada — a janela do Mestre: o teste do dia, quatro opções e o que contar à mesa.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { TERRENOS } from "./regras.js";
import { PERIGO, FREQ, TIPOS, cdDe, quantos, tipoDoDado, caiHoje, tempoDe, opcoes, porNivel, serve } from "./imprevistos-regras.js";
const { ApplicationV2, DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k), d = (n) => Math.ceil(CONFIG.Dice.randomUniform() * n);
let prontos = null; const vistos = []; // os últimos sorteados não voltam logo
async function lista() { prontos ??= await fetch(foundry.utils.getRoute(`modules/regras-casa-grupo/dados/imprevistos.json?v=${game.modules.get("regras-casa-grupo")?.version}`)).then(r => r.json()).then(j => j.imprevistos); return [...cfg("viagemImprevistosMeus"), ...prontos]; }
const nivel = () => { const p = game.actors.party, l = (p?.members ?? []).map(a => a.level).filter(Number.isFinite); return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : p?.level ?? 1; };
const CAMINHOS = { fora: "Fora da estrada", estrada: "Estrada", trilha: "Trilha", rio: "Rio", ar: "Pelo ar" };
export function registrarImprevistos() {
  const r = (k, x) => game.settings.register(MODULO, k, { scope: "world", ...x });
  r("viagemImprevistos", { name: "Viagem: imprevistos de estrada", hint: "De quanto em quanto tempo o Mapa de viagem testa se acontece algo no caminho. Só o Mestre vê, com quatro opções para escolher.", config: true, type: String, default: "nao", choices: Object.fromEntries(Object.entries(FREQ).map(([k, v]) => [k, v[0]])) });
  r("viagemPerigo", { name: "Viagem: perigo da região", hint: "Muda a chance dos imprevistos, além do terreno.", config: true, type: String, default: "comum", choices: Object.fromEntries(Object.entries(PERIGO).map(([k, v]) => [k, v[0]])) });
  r("viagemImprevistosMeus", { config: false, type: Array, default: [] });
}
export const testar = (n) => caiHoje(cfg("viagemImprevistos"), n);
/** O teste do dia, sem abrir nada: { cd, d20, n, tipo }. */
export function rolarDia({ terreno, caminho }) { const cd = cdDe(terreno, caminho, cfg("viagemPerigo")), d20 = d(20); return { cd, d20, n: quantos(d20, cd), tipo: tipoDoDado(d(10)) }; }

class Imprevistos extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-imprevistos", classes: ["rotr-imprevistos"], position: { width: 740, height: "auto" }, window: { title: "Imprevistos de estrada", icon: "fa-solid fa-road-barrier", resizable: true } };
  /** onde: { terreno, caminho, clima, dia }; teste: o que já foi rolado, ou null (o Mestre pediu). */
  constructor(onde, teste) { super(); this.onde = { terreno: "planicie", caminho: "fora", ...onde }; this.teste = teste; this.tipo = teste?.tipo ?? tipoDoDado(d(10)); this.qual = null; }
  async sortear() { this.l = opcoes(await lista(), { ...this.onde, tempo: tempoDe(this.onde.clima) }, this.tipo, { evitar: vistos, dado: CONFIG.Dice.randomUniform }); for (const x of this.l) vistos.push(x.id); vistos.splice(0, Math.max(0, vistos.length - 24)); this.qual = null; }
  async _renderHTML() {
    if (!this.l) await this.sortear(); const o = this.onde, n = nivel(), t = this.teste, op = (l, v) => l.map(([k, x]) => `<option value="${k}" ${k === v ? "selected" : ""}>${h(x)}</option>`).join("");
    const carta = (x, i) => `<section class="${i === this.qual ? "on" : ""}" data-faz="escolher" data-i="${i}"><h3><i class="fa-solid ${TIPOS[x.tipo][1]}"></i> ${h(x.nome)}</h3><small class="t-${x.tipo}">${TIPOS[x.tipo][0]}${x.horas > 0 ? `, atrasa ${x.horas} h` : x.horas < 0 ? `, adianta ${-x.horas} h` : ""}${x.meu ? ", seu" : ""}</small><p>${h(porNivel(x.texto, n))}</p><ul>${x.saidas.map(y => `<li>${h(porNivel(y, n))}</li>`).join("")}</ul>${x.meu ? `<a data-faz="apagar" data-id="${h(x.id)}"><i class="fa-solid fa-trash"></i> Apagar este</a>` : ""}</section>`;
    return `<div class="im"><header>${o.dia ? `<b>${h(o.dia)}</b>` : ""}${t ? `<span>Teste do dia: <b>${t.d20}</b> contra CD ${t.cd}. ${t.n > 1 ? "Aconteceram duas coisas." : t.n ? "Aconteceu algo." : "Nada aconteceu."}</span>` : "<span>Você pediu um imprevisto.</span>"} <a class="rotr-regra" data-regra="encontros"><i class="fa-solid fa-book"></i> a regra</a></header>
      <div class="im-onde"><label>Terreno <select name="terreno">${op(Object.entries(TERRENOS).filter(([, x]) => x.fator || x.agua).map(([k, x]) => [k, x.nome.replace(/ \(.*/, "")]), o.terreno)}</select></label><label>Caminho <select name="caminho">${op(Object.entries(CAMINHOS), o.caminho)}</select></label><label>Tipo <select name="tipo">${op(Object.entries(TIPOS).map(([k, x]) => [k, x[0]]), this.tipo)}</select></label></div>
      <div class="im-cartas">${this.l.map(carta).join("") || "<p>Nada na lista serve para este lugar.</p>"}</div>
      <footer><button type="button" data-faz="meu"><i class="fa-solid fa-plus"></i> Escrever o meu</button><button type="button" data-faz="outros"><i class="fa-solid fa-dice"></i> Outras opções</button><span></span><label data-tooltip="Soma as horas do atraso no relógio do jogo"><input type="checkbox" name="relogio" ${this.relogio === false ? "" : "checked"}> Passar o atraso no relógio</label><button type="button" data-faz="mestre" ${this.qual === null ? "disabled" : ""}><i class="fa-solid fa-eye-slash"></i> Só para mim</button><button type="button" class="forte" data-faz="todos" ${this.qual === null ? "disabled" : ""}><i class="fa-solid fa-comment"></i> Contar a todos</button></footer></div>`;
  }
  _replaceHTML(r, c) { c.innerHTML = r; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); this.element.addEventListener("change", async (e) => { const t = e.target; if (t.name === "relogio") { this.relogio = t.checked; return; } if (t.name === "tipo") this.tipo = t.value; else if (t.name in this.onde) this.onde[t.name] = t.value; else return; await this.sortear(); this.render(); });
    this.element.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-faz]"); if (!b || b.disabled) return; const f = b.dataset.faz; if (f === "escolher") { this.qual = Number(b.dataset.i); return this.render(); } if (f === "outros") { await this.sortear(); return this.render(); } if (f === "meu") return this.escrever();
      if (f === "apagar") { e.stopPropagation(); await game.settings.set(MODULO, "viagemImprevistosMeus", cfg("viagemImprevistosMeus").filter(x => x.id !== b.dataset.id)); await this.sortear(); return this.render(); } if (f === "todos" || f === "mestre") return this.contar(f === "todos");
    });
  }
  /** Na mensagem para todos vai só a cena; as saídas e as CDs ficam com o Mestre. */
  async contar(todos) {
    const x = this.l[this.qual], n = nivel(), eu = game.users.filter(u => u.isGM).map(u => u.id), corpo = (s) => `<div class="rotr-imprevisto-chat"><h3><i class="fa-solid ${TIPOS[x.tipo][1]}"></i> ${h(x.nome)}</h3><p>${h(porNivel(x.texto, n))}</p>${s ? `<ul>${x.saidas.map(y => `<li>${h(porNivel(y, n))}</li>`).join("")}</ul>${x.horas ? `<p><b>${x.horas > 0 ? `Atrasa ${x.horas} h` : `Adianta ${-x.horas} h`}</b></p>` : ""}` : ""}</div>`, m = (c, whisper) => ({ speaker: { alias: "Na estrada" }, content: c, whisper });
    await ChatMessage.create(todos ? [m(corpo(false), []), m(corpo(true), eu)] : m(corpo(true), eu)); if (this.relogio !== false && x.horas > 0) await game.time.advance(x.horas * 3600); return this.close();
  }
  async escrever() {
    const r = await DialogV2.prompt({ window: { title: "Imprevisto seu", icon: "fa-solid fa-pen" }, classes: ["rotr-dlg"], position: { width: 480 }, rejectClose: false, content: `<div class="form-group"><label>Nome</label><input type="text" name="nome" autofocus></div><div class="form-group"><label>Tipo</label><select name="tipo">${Object.entries(TIPOS).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join("")}</select></div><div class="form-group"><label>Onde</label><select name="onde"><option value="">Qualquer lugar</option>${Object.entries(TERRENOS).filter(([, x]) => x.fator || x.agua).map(([k, x]) => `<option value="${k}" ${k === this.onde.terreno ? "selected" : ""}>${h(x.nome)}</option>`).join("")}</select></div><div class="form-group"><label>Atraso (horas)</label><input type="number" name="horas" value="1" min="-8" max="48"></div><div class="form-group stacked"><label>O que acontece</label><textarea name="texto" rows="3"></textarea></div><div class="form-group stacked"><label>Saídas, uma por linha ({cd} vira a CD do nível do grupo)</label><textarea name="saidas" rows="3"></textarea></div>`,
      ok: { label: "Guardar", callback: (e, b) => { const f = b.form.elements; return { nome: f.nome.value.trim(), tipo: f.tipo.value, onde: f.onde.value, horas: Number(f.horas.value) || 0, texto: f.texto.value.trim(), saidas: f.saidas.value.split("\n").map(x => x.trim()).filter(Boolean) }; } } });
    if (!r) return; if (!r.nome || !r.texto) return ui.notifications.warn("Dê um nome e conte o que acontece."); const { onde, ...x } = r, novo = { id: `meu-${foundry.utils.randomID(8)}`, meu: true, ...x, ...(onde ? { onde: [onde] } : {}) };
    await game.settings.set(MODULO, "viagemImprevistosMeus", [...cfg("viagemImprevistosMeus"), novo]); if (serve(novo, { ...this.onde, tempo: tempoDe(this.onde.clima) })) { this.l = [novo, ...this.l.slice(0, 3)]; this.qual = 0; } return this.render();
  }
  _onClose(o) { super._onClose(o); if (janela === this) janela = null; }
}
let janela = null;
export async function abrirImprevistos(onde = {}, teste = null) { if (!game.user.isGM) return null; await janela?.close(); janela = new Imprevistos(onde, teste); await janela.render({ force: true }); return janela; }
