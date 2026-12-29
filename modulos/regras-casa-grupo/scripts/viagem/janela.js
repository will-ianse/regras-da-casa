// =============================================================================
// Mapa de viagem: o painel ao lado do mapa. O Mestre marca lugares, caminhos e
// terrenos; todos traçam rotas e veem distância, tempo, dias e comida.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { preparar, TERRENOS, CAMINHOS, calcularRota, resumo, pontoEm, milhasTxt, simplificar, tabelaDeTerrenos, jornada, paradas, trechoEntre, caminhado, CLASSES, classeDe, deFabrica } from "./regras.js";
import { abrirImprevistos, testar, rolarDia } from "./imprevistos.js";
import { FREQ, PERIGO } from "./imprevistos-regras.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { limparRios, correnteza, CORRENTES, fatoresDoRio } from "./rios.js";
import { areaDa, dadosDe, escalaDe, mapaPronto, temMapa, rotaDe, visiveis, porNaRegua, tirarDaRegua, naRegua } from "./dados.js";
import { MEIOS, calcularViagem, duracaoTxt } from "../grupo/calculos.js";
import { viagem as doGrupo, calculadora } from "../grupo/abas.js";
import { dentro } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
import { Ferramenta, acharBorda } from "./ferramenta.js";
import { pintar } from "./desenho.js";
import { verCores, montarGrade, verEstradas, verCidades, verEscala, verPantanos, corEm, corDoRio, semSobras, colarGrade, alisar, palpitePelaGrade } from "./reconhecimento.js";
import { semDestino, pintarCaixas, trocarMancha } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
import { PINOS, SETAS, OPOSTA, setaDoLado, tipoDoPino, norma } from "../../../rotr-sistemas-casa/scripts/viagem/lugares.js";
import { filtro, pintarPinos, calarPinos, janelaImportar, escreverLugar, lerPagina, fontes, pinosLigados, irAoLugar, notasDoLugar, anotarLugar, podeAnotar, destinos, buscaDe, outrosNomes, desviarClique, levarPino } from "./pinos.js";
import { temChave } from "../pontes/traducao-gemini.js";
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;
const kmTxt = (v) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("pt-BR");
const esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const AJUDA = {
  rota: "Clique no começo, nos lugares por onde passa e na chegada, ou escreva o nome. Clicar num pino escolhe aquele lugar. Backspace tira o último ponto.",
  lugar: "Clique em cima da cidade ou ponto e dê o nome.", mover: "Arraste um pino para o lugar certo. As estradas ficam onde estão. Ctrl + Z desfaz.", passagem: "Clique onde fica a seta que leva ao outro mapa (na beirada, por exemplo).",
  escala: "Arraste entre dois lugares de distância conhecida e escreva quantos quilômetros são.",
  estrada: "Clique ao longo da estrada; ela gruda nos lugares e nas outras estradas. Duplo clique termina. Botão direito cancela. Alt + clique vai reto, sem seguir o desenho.",
  terreno: "Clique em volta da área; duplo clique fecha e o botão direito cancela. Com “achar a borda” ligado, basta passar por alto: eu procuro a borda do desenho. O que é pintado depois fica por cima.", balde: "Clique no mar, num lago ou numa mancha de cor igual.",
  amostra: "Clique bem em cima de uma estrada: procuro no mapa inteiro as linhas dessa cor.",
  amostraRio: "Aproxime e clique no meio de um rio: procuro no mapa inteiro as linhas finas dessa cor. Mares e lagos ficam de fora.",
  area: "Contorne o pedaço que saiu errado; duplo clique fecha, botão direito cancela. Eu separo as cores só dele, com mais detalhe.",
  corrente: "As setas mostram para onde a água corre. Clique num rio para inverter.",
  ajustar: "Arraste lugares e pontos dos caminhos.", apagar: "Clique num lugar, caminho ou terreno para apagar."
};
AJUDA.trilha = AJUDA.rio = AJUDA.estrada;

async function perguntar(titulo, campos, valores = {}) {
  return DialogV2.prompt({ window: { title: titulo }, rejectClose: false, content: campos.map(([n, r, t, dica = ""]) => t && typeof t === "object" ? `<div class="form-group"><label>${r}</label><select name="${n}">${Object.entries(t).map(([k, v]) => `<option value="${k}" ${k === (valores[n] ?? "") ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></div>` : t === "checkbox" ? `<div class="form-group"><label>${r}</label><input type="checkbox" name="${n}" ${valores[n] ? "checked" : ""}></div>` : `<div class="form-group"><label>${r}</label><input type="text" name="${n}" value="${esc(valores[n])}" placeholder="${esc(dica)}" ${n === campos[0][0] ? "autofocus" : ""}></div>`).join(""),
    ok: { label: "Pronto", callback: (ev, b) => Object.fromEntries(campos.map(([n, , t]) => [n, t === "checkbox" ? b.form.elements[n].checked : b.form.elements[n].value.trim()])) } });
}

const TIPOS_LUGAR = { "": "Pelo nome", ...Object.fromEntries(Object.entries(PINOS).filter(([, t]) => !t.interno).map(([k, t]) => [k, t.nome])) };
const CAMPOS_LUGAR = [["nome", "Nome"], ["outros", "Outros nomes", "", "Em inglês, antigo… separe com vírgula"], ["tipo", "Tipo", TIPOS_LUGAR], ["oculto", "Escondido dos jogadores", "checkbox"]];
const camposLugar = () => [...CAMPOS_LUGAR.slice(0, 3), ["mapa", "Mapa da cidade (cena)", { "": "Nenhum", ...Object.fromEntries(game.scenes.filter(c => c.id !== canvas.scene.id).sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])) }], ...CAMPOS_LUGAR.slice(3)];
const doLugar = (r) => ({ nome: r.nome, oculto: r.oculto, outros: r.outros.split(",").map(x => x.trim()).filter(Boolean), tipo: r.tipo || undefined, mapa: r.mapa || undefined });

/** O calendário da mesa, se estiver ligado. */
const cal = () => { const c = game.modules.get(MODULO).api?.calendario; return c?.clima ? c : null; };
const RITMOS = { nao: "Não muda nada", parar: "Param antes de cansar", seguir: "Seguem e ficam cansados" };
class Painel extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "rotr-viagem", classes: ["rotr-mapas", "rotr-viagem"], position: { width: 350, height: "auto", left: 130, top: 80 }, window: { title: "Mapa de viagem", icon: "fa-solid fa-route", resizable: false },
    actions: {
      aba(ev, el) { this.aba = el.dataset.aba; this.f.usar(this.aba === "rota" ? "rota" : null); return this.render(); },
      pinos() { return this.mudar(d => { d.pinos = !d.pinos; }); }, trazer() { return janelaImportar(canvas.scene).then(() => this.render()); }, tipoPino(ev, el) { filtro[filtro.has(el.dataset.id) ? "delete" : "add"](el.dataset.id); pintarPinos(); return this.render(); }, anotarLugar(ev, el) { return anotarLugar(canvas.scene, el.dataset.id); }, abrirLugar(ev, el) { return irAoLugar(canvas.scene, el.dataset.id); },
      async comecar() { const p = canvas.stage.pivot, z = canvas.stage.scale.x; await canvas.scene.update({ initial: { x: Math.round(p.x), y: Math.round(p.y), scale: Math.round(z * 1000) / 1000 } }); ui.notifications.info("Pronto: quem abrir este mapa começa nesta vista."); this.render(); },
      irComeco() { const i = canvas.scene.initial; return canvas.animatePan({ x: i.x, y: i.y, scale: i.scale ?? undefined, duration: 400 }); }, async semComeco() { await canvas.scene.update({ initial: { x: null, y: null, scale: null } }); this.render(); },
      modo(ev, el) { this.f.usar(this.f.modo === el.dataset.modo ? null : el.dataset.modo); return this.render(); },
      terreno(ev, el) { this.op.terreno = el.dataset.id; if (!["terreno", "balde"].includes(this.f.modo)) this.f.usar("terreno"); return this.render(); },
      desfazer() { return this.desfazer(); },
      alisar() { return this.mudar(d => { if (d.grade) d.grade = alisar(d.grade); }); }, arrumarRios() { return this.arrumarRios(); }, tirarRios() { return this.mudar(d => { d.caminhos = d.caminhos.filter(c => !(c.auto && c.tipo === "rio" && !c.nome)); }); },
      verTerrenos() { return this.terrenos(); },
      usarCores() { const g = this.cores?.grade, onde = this.cores?.area; this.cores = null; return g && this.mudar(d => { d.grade = onde ? colarGrade(d.grade, areaDa(canvas.scene), g, onde, d.base) : g; this.#sobras(d); }); }, largarCores() { this.cores = null; return this.render(); },
      tirarGrade() { return this.mudar(d => { d.grade = null; }); },
      verEstradas() { return this.estradas(null); },
      verCidades() { return this.reconhecer("Cidades", async (av) => { const { lista: l, faltou, total, motivo } = await verCidades(canvas.scene, av); await this.mudar(d => { for (const c of l) { const x = d.lugares.find(y => Math.hypot(y.x - c.x, y.y - c.y) < 20); if (!x) d.lugares.push({ id: foundry.utils.randomID(8), nome: c.nome, oculto: false, x: c.x, y: c.y, auto: true, ...(c.tipo in PINOS ? { tipo: c.tipo } : {}) }); } this.#sobras(d); }); ui.notifications.info(`${l.length} lugares lidos no mapa.${faltou ? ` ${faltou} de ${total} pedaços ficaram sem ler${motivo ? `: ${motivo}` : "."} Clique em Cidades de novo mais tarde; o que já está marcado não repete.` : ""}`, { permanent: !!faltou }); }); },
      verPantanos() { return this.reconhecer("Pântanos", async (av) => { const { lista: l, faltou, motivo } = await verPantanos(canvas.scene, av); if (l.length) { // a caixa do Gemini diz onde; a borda sai do desenho
        const bordas = l.map(c => { av(`achando a borda: ${c.nome}`); const X = (c.x0 + c.x1) / 2, Y = (c.y0 + c.y1) / 2, rx = (c.x1 - c.x0) * 0.8, ry = Math.max((c.y1 - c.y0) * 0.8, rx * 0.6); return acharBorda(Array.from({ length: 24 }, (_, i) => [X + rx * Math.cos(i * Math.PI / 12), Y + ry * Math.sin(i * Math.PI / 12)])); });
        await this.mudar(d => { const sem = l.filter((_, i) => !bordas[i]); if (sem.length && d.grade) d.grade = pintarCaixas(d.grade, areaDa(canvas.scene), sem, "pantano"); l.forEach((c, i) => { if (!bordas[i]) return; d.regioes = d.regioes.filter(r => r.auto !== c.nome); this.#regiao(d, { id: foundry.utils.randomID(8), terreno: "pantano", auto: c.nome, pts: bordas[i].map(p => p.map(v => Math.round(v * 10) / 10)) }); }); }); } ui.notifications.info(`${l.length ? `Pântanos marcados: ${l.map(x => x.nome).join(", ")}.` : "Nenhum pântano com nome no mapa."}${faltou ? ` Uma parte do mapa ficou sem ler${motivo ? `: ${motivo}` : "."}` : ""}`, { permanent: true }); }); },
      verEscala() { return this.reconhecer("Escala", async (av) => { const e = await verEscala(canvas.scene, av); if (!e) return ui.notifications.warn("Não achei a barra de escala. Use Medir."); await this.mudar(d => { d.escala = e.milhasPorPx; }); ui.notifications.info(`Escala lida da barra de ${e.texto}. Confira medindo uma distância conhecida.`); }); },
      limpar() { this.pontos = []; this.calcular(); return this.render(); },
      tirarPonto(ev, el) { this.pontos.splice(Number(el.dataset.i), 1); this.calcular(); return this.render(); },
      volta() { this.pontos = [...this.pontos, ...this.pontos.slice(0, -1).reverse()]; this.calcular(); return this.render(); },
      imprevisto() { return this.imprevisto(); }, porNaRota(ev, el) { return this.porLugar(el.dataset.id); }, verRota() { return this.verRota(); }, mostrar() { return this.mostrar(); }, esconder() { return canvas.scene.unsetFlag(MODULO, "rota"); }, chat() { return this.chat(); },
      andar(ev, el) { return this.andar(el.dataset.quanto); },
      tirarLugar(ev, el) { return this.tirarLugar(el.dataset.id); }, editar(ev, el) { return this.editar(el.dataset.tipo, el.dataset.id); }, olho(ev, el) { return this.trocar(el.dataset.tipo, el.dataset.id, (x) => ({ oculto: !x.oculto })); },
      achar(ev, el) { const l = dadosDe(canvas.scene).lugares.find(x => x.id === el.dataset.id); if (l) canvas.animatePan({ x: l.x, y: l.y, duration: 300 }); }
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-grupo/templates/viagem.hbs`, scrollable: [".rm", ".rv-lista"] } };

  aba = "rota"; buscaLugar = ""; op = { corrente: "media", atracar: true, seguir: true, borda: true, terrenos: true, caminhos: true, terreno: "floresta", tolerancia: 24, preferir: true, relogio: true }; conta = {}; pontos = []; rota = null; feitos = []; ocupado = false;
  f = new Ferramenta({
    op: this.op, pintar: () => pintar(this), saiu: () => { this.f.usar(null); this.render(); },
    ponto: (p, nome) => { this.pontos.push({ p, nome }); this.calcular(); this.render(); }, voltarPonto: () => { this.pontos.pop(); this.calcular(); this.render(); },
    lugar: async (p) => {
      const novo = this.aba === "lugares", r = await perguntar(novo ? "Lugar novo" : "Lugar", [...camposLugar(), ...(novo ? [["texto", "Escrever a descrição agora", "checkbox"]] : [])], { texto: true }); if (!r?.nome) return;
      const id = foundry.utils.randomID(8); await this.mudar(d => { if (novo) d.pinos = true; d.lugares.push({ id, ...doLugar(r), x: Math.round(p[0]), y: Math.round(p[1]) }); }); if (novo) { this.f.usar(null); this.render(); if (r.texto) escreverLugar(canvas.scene, id); }
    },
    passagem: async (p) => { this.f.usar(null); await this.passagem(null, p); this.render(); }, levar: levarPino, porPino: (id, p) => this.mudar(d => { const l = d.lugares.find(x => x.id === id); if (l) [l.x, l.y] = p.map(Math.round); }),
    escala: async (px) => { const r = await perguntar("Escala do mapa", [["mi", "Distância em km (para milhas, escreva 100 mi)"]]); const n = parseFloat(String(r?.mi ?? "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")); if (n > 0) this.mudar(d => { d.escala = (/mi/i.test(r.mi) ? n : n / 1.609) / px; }).then(() => { this.f.usar(null); this.render(); }); },
    fez: async (modo, l) => {
      if (modo === "area") { this.f.usar(null); return this.terrenos(l); }
      const pts = (modo === "terreno" ? l : simplificar(l, 1.5)).map(p => p.map(v => Math.round(v * 10) / 10)), id = foundry.utils.randomID(8);
      if (modo === "terreno") return this.mudar(d => { this.#regiao(d, { id, terreno: this.op.terreno, pts }); });
      const r = await perguntar(CAMINHOS[modo].nome, [["nome", "Nome (pode ficar vazio)"], ["oculto", "Escondido dos jogadores", "checkbox"]]); if (r) this.mudar(d => { d.caminhos.push({ id, tipo: modo, nome: r.nome, oculto: r.oculto, pts }); });
    },
    amostra: async (p) => { const c = await corEm(canvas.scene, p).catch(() => null); if (!c) return ui.notifications.warn("Não vi nenhuma linha aí. Aproxime e clique em cima da estrada."); this.f.usar(null); return this.estradas(c); },
    amostraRio: async (p) => { const c = await corDoRio(canvas.scene, p).catch(() => null); if (!c) return ui.notifications.warn("Não vi um rio aí. Aproxime e clique em cima da linha."); this.f.usar(null); return this.rios(c); },
    corrente: (id) => this.mudar(d => { const i = d.caminhos.findIndex(c => c.id === id), c = d.caminhos[i]; if (!c) return; const s = correnteza(mapaPronto(canvas.scene)).sentido(i); c.sentido = s === 1 ? -1 : 1; }),
    apagar: ({ tipo, id }) => this.mudar(d => { d[tipo] = d[tipo].filter(x => x.id !== id); }),
    mover: ({ tipo, id, i }, p) => this.mudar(d => {
      const q = p.map(Math.round);
      if (tipo === "lugares") { const l = d.lugares.find(x => x.id === id); for (const c of d.caminhos) for (const [j, u] of c.pts.entries()) if (Math.hypot(u[0] - l.x, u[1] - l.y) < 2) c.pts[j] = [...q]; [l.x, l.y] = q; } // leva as pontas grudadas
      else { const velho = d.caminhos.find(x => x.id === id).pts[i]; for (const c of d.caminhos) for (const [j, u] of c.pts.entries()) if (Math.hypot(u[0] - velho[0], u[1] - velho[1]) < 1.5) c.pts[j] = [...q]; }
    })
  });

  get party() { return game.actors.party ?? null; }
  /** O meio de viagem: velocidade em milhas por hora, por terra, água ou ar. */
  meio() {
    const p = this.party, c = calculadora(p ?? { getFlag: () => null }, this.conta, p ? doGrupo(p).minimo || 25 : 25), m = MEIOS.find(x => x.id === c.meio.id);
    return { ...c, mph: calcularViagem({ distancia: 1, pes: c.pes, horasDia: c.horasDia }).mph, via: m?.voo ? "ar" : m?.agua ? "agua" : "terra" };
  }
  /** Rio acima e abaixo no barco escolhido. Quem navega dia e noite no mar atraca à noite no rio (12 h de água por dia). */
  rio(m) { return fatoresDoRio(m.mph, CORRENTES[this.op.corrente]?.[1] ?? 0, this.op.atracar && m.horasDia > 12 ? 12 / m.horasDia : 1); }
  calcular() {
    this.erro = null; this.rota = null; const s = canvas.scene, esc = escalaDe(s); if (this.pontos.length < 2) return pintar(this);
    if (!esc) { this.erro = game.user.isGM ? "Falta a escala: na aba Marcar, use Medir escala." : "O Mestre ainda não marcou a escala deste mapa."; return pintar(this); }
    const m = this.meio(), r = calcularRota(mapaPronto(s), this.pontos.map(x => x.p), { via: m.via, preferirEstrada: this.op.preferir, rio: this.rio(m) });
    if (!r) { this.erro = m.via === "agua" ? "De barco não dá para chegar lá pelas águas marcadas." : "Não há caminho por terra até lá."; return pintar(this); }
    this.rota = { ...r, ...resumo(r, esc, m.mph), mph: m.mph, horasDia: m.horasDia, escala: esc, meio: m.meio.nome, de: this.pontos[0].nome ?? "", ate: this.pontos.at(-1).nome ?? "", via: m.via, andou: 0 };
    this.rota.jornada = this.dias(this.rota); this.rota.camp = m.horasDia >= 24 && !this.rota.jornada.some(d => d.h < m.horasDia - 0.01 && d !== this.rota.jornada.at(-1)) ? [] : paradas(this.rota, esc, m.mph, this.rota.jornada);
    pintar(this);
  }
  /** Um lugar vira o próximo ponto da rota. */
  porLugar(id) { const l = visiveis(dadosDe(canvas.scene).lugares).find(x => x.id === id); if (!l) return; if (this.aba !== "rota") { this.aba = "rota"; this.f.usar("rota"); } this.pontos.push({ p: [l.x, l.y], nome: l.nome }); this.calcular(); return this.render(); }
  /** Aproxima o mapa para a rota mostrada caber inteira. */
  verRota() {
    const r = this.rota ?? rotaDe(canvas.scene); if (!r?.pts?.length) return; const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), t = canvas.app.renderer.screen;
    // no espaço livre entre o painel e a barra lateral
    let L = 0, R = t.width; const a = this.element?.getBoundingClientRect(), b = document.getElementById("sidebar")?.getBoundingClientRect(); if (b?.left > t.width / 2) R = b.left; if (a?.width && a.left < t.width / 2) L = a.right; if (R - L < 260) { L = 0; R = t.width; }
    const scale = Math.min(1.5, Math.max(canvas.dimensions.scale?.min ?? 0.02, Math.min((R - L - 90) / Math.max(1, x1 - x0), (t.height - 240) / Math.max(1, y1 - y0)))); return canvas.animatePan({ x: (x0 + x1) / 2 - ((L + R) / 2 - t.width / 2) / scale, y: (y0 + y1) / 2, scale, duration: 500 });
  }
  /** O clima pesa nesta viagem? No barco, não: quem anda é ele. */
  ritmo(via) { return via !== "agua" && cal() ? game.settings.get(MODULO, "viagemClima") : "nao"; }
  /** Os dias da viagem, a partir de hoje ou de "andou" horas. O jogador só conta com o tempo de hoje: o de amanhã ele não sabe. */
  dias(r, andou = 0) {
    const c = cal(), q = this.ritmo(r.via), hoje = c?.hoje(), tempo = (i) => q === "nao" || i > 0 && !game.user.isGM ? null : c.clima(c.mais(hoje, i));
    return jornada({ horas: r.horas - andou, horasDia: r.horasDia, parar: q === "parar", seguras: q === "nao" ? undefined : (i) => c.horasSeguras(tempo(i)) }).map((d, i) => ({ ...d, ...(q === "nao" ? {} : { iso: c.mais(hoje, i), clima: tempo(i) }) }));
  }
  /** "3 dias e 2h30": o último dia pode ser só um pedaço. */
  duracao(l, hd) { const u = l.at(-1); if (!u) return "nada"; const cheio = u.h >= Math.min(hd, u.seguras) - 0.05, n = cheio ? l.length : l.length - 1; return [n ? `${n} dia${n > 1 ? "s" : ""}` : "", cheio && n ? "" : duracaoTxt(Math.max(1, u.h * 60))].filter(Boolean).join(" e "); }
  tempo(h, hd) { const d = Math.floor(h / hd + 1e-6), r = h - d * hd; return [d ? `${d} dia${d > 1 ? "s" : ""}` : "", r > 0.05 || !d ? duracaoTxt(Math.max(1, r * 60)) : ""].filter(Boolean).join(" e "); }

  async _prepareContext() {
    const s = canvas.scene; if (!s) return { semCena: true };
    const gm = game.user.isGM, d = dadosDe(s), m = this.f.modo, e = escalaDe(s), c = this.meio(), bt = (id, nome, icone, cor) => ({ id, nome, icone, cor, ativo: m === id });
    const r = this.rota, dias = r ? r.jornada.length : 0, comida = r && this.party ? doGrupo(this.party).comida.porPessoa : null, naMesa = rotaDe(s);
    const resta = naMesa ? this.dias(naMesa, naMesa.andou) : [], q = this.ritmo(c.via), jc = cal(), feitos = naMesa ? naMesa.dias ?? Math.floor(naMesa.andou / naMesa.horasDia + 1e-6) : 0;
    const andando = naMesa ? { falta: this.duracao(resta, naMesa.horasDia), chegou: naMesa.andou >= naMesa.horas - 0.01, de: naMesa.de, ate: naMesa.ate, dist: milhasTxt(naMesa.milhas), dia: feitos, dias: feitos + resta.length, pct: Math.round(100 * Math.min(1, naMesa.andou / naMesa.horas)) } : null;
    const vistos = visiveis(d.lugares), qb = norma(this.buscaLugar);
    return {
      temPinos: pinosLigados(s), verPinos: game.settings.get(MODULO, "viagemPinos"), buscaLugar: this.buscaLugar, comeco: s.initial?.x != null || s.initial?.scale != null, temFonte: fontes().length > 0, semTexto: vistos.filter(l => !l.cena && !lerPagina(l)).length,
      tiposPino: Object.entries(PINOS).map(([id, t]) => ({ id, ...t, n: vistos.filter(l => tipoDoPino(l) === id).length, apagado: filtro.has(id) })).filter(t => t.n),
      achados: vistos.filter(l => !filtro.has(tipoDoPino(l))).map(l => { const t = PINOS[tipoDoPino(l)], pg = lerPagina(l); return { id: l.id, nome: l.nome, busca: buscaDe(l), outros: outrosNomes(l).join(", "), icone: t.icone, cor: t.cor, texto: !!pg || destinos(s, l).some(x => x.icone !== "fa-feather-pointed"), passa: !!l.cena, notas: notasDoLugar(s, l), anota: !l.cena && podeAnotar(), oculto: l.oculto }; }).sort((a, b) => b.texto - a.texto || a.nome.localeCompare(b.nome)), q: qb,
      deBarco: c.via === "agua", correntes: Object.fromEntries(Object.entries(CORRENTES).map(([k, [n]]) => [k, n])), podeAtracar: c.horasDia > 12, vendoTabela: this.vendoTabela, corrigindoCorrente: m === "corrente", temRios: d.caminhos.some(k => k.tipo === "rio"),
      tabela: tabelaDeTerrenos(c.via, c.mph, c.horasDia, this.rio(c)).map(t => ({ ...t, ...(gm && c.via === "terra" && t.id ? { classe: classeDe(TERRENOS[t.id].fator), mudado: classeDe(TERRENOS[t.id].fator) !== deFabrica(t.id) } : { id: "" }), kmh: kmTxt(t.kmh), kmDia: Math.round(t.kmDia).toLocaleString("pt-BR"), cem: t.cem < Infinity ? this.tempo(t.cem, c.horasDia) : "", trilha: t.trilha ? kmTxt(t.trilha) : "" })), passoTxt: `${c.meio.nome}, ${c.pes} pés, ${c.horasDia} h por dia`,
      gm, cena: s.name, aba: gm || this.aba !== "marcar" ? this.aba : "rota", semMapa: !temMapa(s) && !e, op: this.op, modo: m, ajuda: AJUDA[m] ?? "", podeDesfazer: this.feitos.length > 0, calc: c, tracando: m === "rota", erro: this.erro, naMesa: andando,
      pontos: this.pontos.map((p, i) => ({ i, letra: String.fromCharCode(65 + i % 26), nome: p.nome ?? "ponto no mapa" })), escala: e ? `${milhasTxt(e * 100)} a cada 100 px` : "", escalaDaGrade: e && !d.escala, podeRegua: d.escala > 0, naRegua: naRegua(s), quadro: naRegua(s) ? milhasTxt(s.grid.distance) : "",
      temClima: !!jc && c.via !== "agua", ritmo: q, ritmos: RITMOS, imprevistos: gm && ligada("imprevistos") ? { freq: game.settings.get(MODULO, "viagemImprevistos"), freqs: Object.fromEntries(Object.entries(FREQ).map(([k, v]) => [k, v[0]])), perigo: game.settings.get(MODULO, "viagemPerigo"), perigos: Object.fromEntries(Object.entries(PERIGO).map(([k, v]) => [k, v[0]])) } : null,
      diario: r && q !== "nao" ? { semClima: this.tempo(r.horas, r.horasDia), mudou: this.duracao(r.jornada, r.horasDia) !== this.tempo(r.horas, r.horasDia), cansados: r.jornada.filter(x => x.cansado).length, aberto: this.vendoDias, soHoje: !gm, dias: r.jornada.slice(0, 60).map((x, i) => ({ n: i + 1, data: jc.ler(x.iso).replace(/,? (de )?-?\d+$/, ""), icone: jc.CEUS[x.clima?.ceu]?.[1] ?? "", ceu: x.clima?.ceu ? `${jc.CEUS[x.clima.ceu][0]}, ${x.clima.min} a ${x.clima.max} °C` : "sem clima", horas: duracaoTxt(Math.max(1, x.h * 60)), cansado: x.cansado, menos: x.seguras < r.horasDia && !x.cansado })) } : null,
      classes: Object.fromEntries(Object.entries(CLASSES).map(([k, [n]]) => [k, n])),
      rota: r && { dist: milhasTxt(r.milhas), tempo: this.duracao(r.jornada, r.horasDia), hd: r.horasDia, dias, trechos: r.trechos.map(t => ({ nome: t.nome, dist: milhasTxt(t.milhas), tempo: this.tempo(t.horas, r.horasDia), lento: t.fator < 1, cor: CAMINHOS[t.tipo]?.cor ?? "#9aa0ac", passo: [`${kmTxt(r.mph * (t.rel ?? t.fator) * 1.609)} km/h`, t.tipo === "rio" ? "" : t.fator < 0.4 ? "um terço da velocidade" : t.fator < 1 ? "metade da velocidade" : ""].filter(Boolean).join(", ") })),
        comida: comida === null ? null : { tem: comida, falta: Math.max(0, dias - comida) } },
      caminhosB: [bt("estrada", "Estrada", "fa-road", CAMINHOS.estrada.cor), bt("trilha", "Trilha", "fa-shoe-prints", CAMINHOS.trilha.cor), bt("rio", "Rio, barco", "fa-water", CAMINHOS.rio.cor)], geral: [bt("lugar", "Lugar", "fa-location-dot"), bt("ajustar", "Ajustar", "fa-up-down-left-right"), bt("apagar", "Apagar", "fa-eraser")],
      terrenosB: [bt("terreno", "Contorno", "fa-draw-polygon"), bt("balde", "Balde", "fa-fill-drip")], medindo: m === "escala", tracaLinha: m in CAMINHOS,
      terrenos: Object.entries(TERRENOS).map(([id, t]) => ({ id, ...t, ativo: this.op.terreno === id, dica: t.fator === 1 ? "Velocidade normal" : t.fator ? (t.fator < 0.4 ? "Um terço da velocidade" : "Metade da velocidade") : "" })), bases: Object.fromEntries(Object.entries(TERRENOS).map(([k, t]) => [k, t.nome])), base: d.base,
      ia: temChave(), amostrando: m === "amostra", temGrade: !!d.grade, conferindo: this.cores?.conferindo, falhou: this.cores?.falhou, cores: this.cores?.cores.filter(c => c.parte > 0.002).toSorted((a, b) => b.parte - a.parte).map(c => ({ ...c, pct: Math.max(1, Math.round(c.parte * 100)) })), escolhas: { "": "Letra ou linha (ignorar)", ...Object.fromEntries(Object.entries(TERRENOS).map(([k, t]) => [k, t.nome])) }, autos: d.caminhos.filter(k => k.auto && !k.nome && k.tipo !== "rio").length, riosAuto: d.caminhos.filter(k => k.auto && !k.nome && k.tipo === "rio").length, soPedaco: !!this.cores?.area, contornando: m === "terreno", amostrandoRio: m === "amostraRio", escolhendoArea: m === "area",
      paraRota: this.aba === "rota" ? vistos.map(l => ({ id: l.id, nome: l.nome, outros: outrosNomes(l).join(", "), busca: buscaDe(l) })).sort((a, b) => a.nome.localeCompare(b.nome)) : [], pondoLugar: m === "lugar", pondoPassagem: m === "passagem", movendo: m === "mover",
      lugares: d.lugares.toSorted((a, b) => a.nome.localeCompare(b.nome)), caminhos: d.caminhos.filter(k => !k.auto || k.nome).map(k => ({ ...k, nomeTipo: CAMINHOS[k.tipo].nome, cor: CAMINHOS[k.tipo].cor, dist: e ? milhasTxt(k.pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - k.pts[i][0], p[1] - k.pts[i][1]), 0) * e) : "" }))
    };
  }
  async _onRender(c, o) {
    await super._onRender?.(c, o); const q = (n) => this.element.querySelector(`[name=${n}]`), muda = (n, fn) => q(n)?.addEventListener("change", (ev) => fn(ev.target));
    muda("meio", (t) => { this.conta = { ...this.conta, meio: t.value, horasDia: undefined }; this.calcular(); this.render(); });
    muda("pes", (t) => { this.conta.pes = Math.max(5, Number(t.value) || 25); this.calcular(); this.render(); }); muda("horasDia", (t) => { this.conta.horasDia = Math.min(24, Math.max(1, Number(t.value) || 8)); this.calcular(); this.render(); });
    muda("ritmo", (t) => game.settings.set(MODULO, "viagemClima", t.value)); muda("freqImp", (t) => game.settings.set(MODULO, "viagemImprevistos", t.value)); muda("perigoImp", (t) => game.settings.set(MODULO, "viagemPerigo", t.value));
    this.element.querySelector("details.rv-dias")?.addEventListener("toggle", (ev) => { this.vendoDias = ev.target.open; }); for (const t of this.element.querySelectorAll("[data-classe]")) t.addEventListener("change", () => { const m = { ...game.settings.get(MODULO, "viagemTerrenos") }; if (t.value === deFabrica(t.dataset.classe)) delete m[t.dataset.classe]; else m[t.dataset.classe] = t.value; game.settings.set(MODULO, "viagemTerrenos", m); });
    muda("preferir", (t) => { this.op.preferir = t.checked; this.calcular(); this.render(); }); muda("naRegua", async (t) => { const sim = t.checked; await this.mudar(d => { if (sim) delete d.semRegua; else d.semRegua = true; }); await (sim ? porNaRegua : tirarDaRegua)(canvas.scene); this.render(); }); muda("base", (t) => this.mudar(d => { d.base = t.value; }));
    muda("corrente", (t) => { this.op.corrente = t.value; this.calcular(); this.render(); }); muda("atracar", (t) => { this.op.atracar = t.checked; this.calcular(); this.render(); }); this.element.querySelector("details.rv-tabela")?.addEventListener("toggle", (ev) => { this.vendoTabela = ev.target.open; });
    for (const n of ["seguir", "relogio", "borda"]) muda(n, (t) => { this.op[n] = t.checked; }); muda("terrenos", (t) => { this.op.terrenos = t.checked; pintar(this); }); q("tolerancia")?.addEventListener("input", (ev) => { this.op.tolerancia = Number(ev.target.value); });
    for (const s of this.element.querySelectorAll("[data-cor]")) s.addEventListener("change", () => { Object.assign(this.cores.cores.find(c => c.i === Number(s.dataset.cor)), { terreno: s.value, mexido: true }); this.cores.grade = montarGrade(this.cores); pintar(this); });
    muda("verPinos", (t) => game.settings.set(MODULO, "viagemPinos", t.checked)); const bl = q("buscaLugar"), filtra = () => { const w = norma(this.buscaLugar).split(" "); for (const e of this.element.querySelectorAll("[data-nome]")) e.hidden = !w.every(x => e.dataset.nome.includes(x)); };
    bl?.addEventListener("input", () => { this.buscaLugar = bl.value; filtra(); }); if (bl) filtra(); calarPinos(!!this.f.modo);
    const pr = q("paraRota"), li = this.element.querySelector(".rv-sugere"); if (pr && li) {
      const mostra = () => { const w = norma(pr.value).split(" ").filter(Boolean); let n = 0; for (const e of li.children) { e.hidden = !w.length || n >= 8 || !w.every(x => e.dataset.busca.includes(x)); if (!e.hidden) n++; } li.hidden = !n; };
      pr.addEventListener("input", mostra); pr.addEventListener("keydown", (ev) => { if (ev.key !== "Enter") return; ev.preventDefault(); ev.stopPropagation(); const e = [...li.children].find(x => !x.hidden); if (e) { this.focaRota = true; this.porLugar(e.dataset.id); } }); if (this.focaRota) { this.focaRota = false; pr.focus(); }
    }
    pintar(this);
  }
  _onFirstRender(c, o) { super._onFirstRender?.(c, o); if (game.user.isGM && naRegua(canvas.scene) && canvas.scene.grid.units === "mi") porNaRegua(canvas.scene); /* mapas de antes: a régua passa para km */ if (pinosLigados(canvas.scene)) this.aba = "lugares"; else this.f.usar("rota"); desviarClique((l) => this.aba === "rota" && !this.ocupado && (this.porLugar(l.id), true)); if (game.user.isGM && !temMapa(canvas.scene)) { this.aba = "marcar"; this.f.usar(null); } this.render(); window.addEventListener("keydown", this.#teclas, { capture: true }); }
  _onClose(o) { super._onClose(o); window.removeEventListener("keydown", this.#teclas, { capture: true }); this.f.usar(null); painel = null; desviarClique(null); calarPinos(false); pintar(null); }
  #teclas = (ev) => { if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && /^z$/i.test(ev.key) && this.aba !== "rota" && this.feitos.length && !/^(INPUT|TEXTAREA)$/.test(ev.target?.tagName)) { ev.preventDefault(); ev.stopImmediatePropagation(); this.desfazer(); } };

  // ---- marcar (Mestre) -----------------------------------------------------------------
  async mudar(fn) {
    if (!game.user.isGM) return; const s = canvas.scene, antes = foundry.utils.deepClone(dadosDe(s)), d = foundry.utils.deepClone(antes); fn(d);
    this.feitos.push(antes); if (this.feitos.length > 40) this.feitos.shift(); await s.setFlag(MODULO, "viagem", d); if (d.escala !== antes.escala && !d.semRegua) await porNaRegua(s); this.f.alvo = null; if (this.pontos.length > 1) this.calcular(); return this.render();
  }
  async desfazer() { const d = this.feitos.pop(); if (!d) return; const e = escalaDe(canvas.scene); await canvas.scene.setFlag(MODULO, "viagem", d); if (d.escala && d.escala !== e && !d.semRegua) await porNaRegua(canvas.scene); if (this.pontos.length > 1) this.calcular(); return this.render(); }
  trocar(tipo, id, fn) { return this.mudar(d => { const x = d[tipo].find(y => y.id === id); if (x) Object.assign(x, fn(x)); }); }
  /** Passagem para outra cena, nova (p) ou já feita (l). Pode criar a de volta no outro mapa. */
  async passagem(l, p = null) {
    const s = canvas.scene, a = areaDa(s), cenas = game.scenes.filter(c => c.id !== s.id).sort((x, y) => x.name.localeCompare(y.name)); if (!cenas.length) return ui.notifications.warn("Crie primeiro a cena do outro mapa e ponha a imagem nela.");
    const v = l ?? { nome: "", cena: cenas[0].id, seta: setaDoLado((p[0] - a.x) / a.w, (p[1] - a.y) / a.h), oculto: false, volta: true, abrir: true };
    const r = await perguntar(l ? "Passagem" : "Passagem nova", [["cena", "Leva para", Object.fromEntries(cenas.map(c => [c.id, c.name]))], ["nome", "Nome", "", "Vazio: o nome da cena"], ["seta", "A seta aponta", Object.fromEntries(Object.entries(SETAS).map(([k, [n]]) => [k, n]))], ["oculto", "Escondida dos jogadores", "checkbox"], ...(l ? [] : [["volta", "Criar também a volta no outro mapa", "checkbox"], ["abrir", "Os jogadores podem abrir o outro mapa", "checkbox"]])], v); if (!r) return;
    const alvo = game.scenes.get(r.cena), dados = { nome: r.nome || alvo.name, cena: alvo.id, seta: r.seta, oculto: r.oculto }; if (l) return this.trocar("lugares", l.id, () => dados);
    const id = foundry.utils.randomID(8), idVolta = foundry.utils.randomID(8); await this.mudar(d => { d.pinos = true; d.lugares.push({ id, ...dados, ...(r.volta ? { par: idVolta } : {}), x: Math.round(p[0]), y: Math.round(p[1]) }); });
    if (r.volta) { const d = foundry.utils.deepClone(dadosDe(alvo)), b = areaDa(alvo), [fx, fy] = SETAS[r.seta][2]; d.pinos = true; d.lugares.push({ id: idVolta, par: id, nome: s.name, cena: s.id, seta: OPOSTA[r.seta], oculto: r.oculto, x: Math.round(b.x + fx * b.w), y: Math.round(b.y + fy * b.h) }); await alvo.setFlag(MODULO, "viagem", d); }
    if (r.abrir && (alvo.ownership?.default ?? 0) < 1) await alvo.update({ "ownership.default": 1 }); ui.notifications.info(`Passagem para "${alvo.name}" pronta.${r.volta ? " A de volta está na beirada do outro mapa; use Mover para acertar." : ""}`);
  }
  async tirarLugar(id) { const l = dadosDe(canvas.scene).lugares.find(x => x.id === id); if (l && await DialogV2.confirm({ window: { title: "Tirar do mapa" }, rejectClose: false, content: `<p>Tirar <b>${esc(l.nome)}</b> do mapa? ${l.cena ? "A outra cena continua, com a passagem de volta dela." : "A descrição continua no diário."} Ctrl + Z desfaz.</p>` })) return this.mudar(d => { d.lugares = d.lugares.filter(x => x.id !== id); }); }
  async editar(tipo, id) { const x = dadosDe(canvas.scene)[tipo].find(y => y.id === id); if (!x) return; if (x.cena) return this.passagem(x); const lugar = tipo === "lugares", r = await perguntar(lugar ? "Lugar" : "Caminho", lugar ? camposLugar() : [["nome", "Nome"], ["oculto", "Escondido dos jogadores", "checkbox"]], lugar ? { ...x, outros: (x.outros ?? []).join(", ") } : x); if (r) return this.trocar(tipo, id, () => lugar ? doLugar(r) : r); }

  // ---- reconhecer o desenho -----------------------------------------------------------------
  cores = null;
  async reconhecer(titulo, fn) {
    if (this.ocupado) return; this.ocupado = true; this.element?.classList.add("ocupado"); const n = ui.notifications.info(`${titulo}…`, { permanent: true });
    try { await fn((t) => { const m = n.element?.querySelector?.("p") ?? n.element; n.update?.({ message: `${titulo}: ${t}` }); if (!n.update && m) m.textContent = `${titulo}: ${t}`; }); } catch (e) { console.error("rotr | reconhecer", e); ui.notifications.error(`${titulo}: ${e.message}`); } finally { ui.notifications.remove(n); this.ocupado = false; this.element?.classList.remove("ocupado"); if (this.rendered) this.render(); }
  }
  #sobras(d) { if (d.grade) d.caminhos = semSobras(d.caminhos, preparar({ area: areaDa(canvas.scene), regioes: d.regioes, base: d.base, grade: d.grade })); const rio = (c) => c.auto && c.tipo === "rio"; d.caminhos = [...semDestino(d.caminhos.filter(c => !rio(c)), d.lugares, areaDa(canvas.scene).w), ...d.caminhos.filter(rio)]; }
  #regiao(d, r) { d.regioes.push(r); if (d.grade && this.op.borda) d.grade = trocarMancha(d.grade, areaDa(canvas.scene), r.terreno, (x, y) => dentro([x, y], r.pts)); }
  /** Reconhece os terrenos do mapa todo ou só de dentro de um contorno. */
  terrenos(poli = null) { return this.reconhecer("Terrenos", async (av) => { const v = await verCores(canvas.scene, av, poli); palpitePelaGrade(v, dadosDe(canvas.scene).grade, areaDa(canvas.scene)); v.grade = montarGrade(v); this.cores = v; if (!v.conferir) return; v.conferindo = true; v.conferir().then(() => { v.grade = montarGrade(v); }).catch(e => { console.warn("rotr | terrenos", e.message); v.falhou = true; }).finally(() => { v.conferindo = false; if (this.cores === v && this.rendered) this.render(); }); }); }
  rios({ cor, ...faixa }) {
    return this.reconhecer("Rios", async (av) => { const r = await verEstradas(canvas.scene, cor, av, { ...faixa, ...this.op.rio }), o = dadosDe(canvas.scene), l = limparRios(r.caminhos, preparar({ area: areaDa(canvas.scene), regioes: o.regioes, base: o.base, grade: o.grade }), simplificar); if (!l.length) return ui.notifications.warn("Não achei rios dessa cor. Aproxime mais e clique bem no meio de um.");
      await this.mudar(d => { d.caminhos = d.caminhos.filter(c => !(c.auto && c.tipo === "rio" && !c.nome)).concat(l.map(c => ({ id: foundry.utils.randomID(8), nome: "", oculto: false, auto: true, ...c }))); }); ui.notifications.info(`${l.length} trechos de rio marcados. Quem viaja de barco já pode usar.`); });
  }
  /** Os rios já marcados: tira as linhas que só acompanham a margem. */
  async arrumarRios() { let antes = 0, depois = 0; await this.mudar(d => { const auto = (c) => c.auto && c.tipo === "rio" && !c.nome, v = d.caminhos.filter(auto); antes = v.length; const l = limparRios(v.map(({ id: _i, sentido: _s, ...c }) => c), preparar({ area: areaDa(canvas.scene), regioes: d.regioes, base: d.base, grade: d.grade }), simplificar).map(c => ({ ...c, id: foundry.utils.randomID(8) })); depois = l.length; d.caminhos = d.caminhos.filter(c => !auto(c)).concat(l); }); ui.notifications.info(`Rios: de ${antes} trechos ficaram ${depois}.`); }
  estradas(cor) {
    return this.reconhecer("Estradas", async (av) => { const { caminhos: l } = await verEstradas(canvas.scene, cor, av); if (!l.length) return ui.notifications.warn("Não achei linhas de estrada. Tente apontar uma no mapa.");
      await this.mudar(d => { d.caminhos = d.caminhos.filter(c => !c.auto || c.tipo === "rio").concat(l.map(c => ({ id: foundry.utils.randomID(8), nome: "", oculto: false, auto: true, ...c }))); this.#sobras(d); }); ui.notifications.info(`${l.filter(c => c.tipo === "estrada").length} trechos de estrada e ${l.filter(c => c.tipo === "trilha").length} de trilha.`); });
  }

  // ---- a rota na mesa ----------------------------------------------------------------------
  /** O Mestre pede um imprevisto: no trecho onde o grupo está, ou no começo da rota traçada. */
  imprevisto() { const s = canvas.scene, r = rotaDe(s) ?? this.rota, t = r ? trechoEntre(r, r.escala, r.mph, r.andou ?? 0, (r.andou ?? 0) + r.horasDia) : {}; return abrirImprevistos({ terreno: t.terreno ?? dadosDe(s).base, caminho: t.caminho ?? "fora", clima: cal()?.clima(cal().hoje()) ?? null }); }
  async mostrar() { if (!this.rota || !game.user.isGM) return; const { pts, segs, camp, trechos, jornada: _j, ...r } = this.rota; await canvas.scene.unsetFlag(MODULO, "rota"); await canvas.scene.setFlag(MODULO, "rota", { ...r, pts, segs: segs.map(x => ({ px: x.px, fator: x.fator, tipo: x.tipo, ...(x.terreno ? { terreno: x.terreno } : {}) })), camp, dias: 0 }); ui.notifications.info("A rota aparece no mapa de todos."); }
  chat() {
    const r = this.rota; if (!r) return;
    return ChatMessage.create({ speaker: ChatMessage.getSpeaker(), content: `<div class="rotr-viagem-chat"><h3><i class="fa-solid fa-route"></i> ${esc(r.de || "Daqui")} até ${esc(r.ate || "o destino")}</h3><p><b>${this.duracao(r.jornada, r.horasDia)}</b> de viagem (${r.horasDia} h por dia), ${milhasTxt(r.milhas)}.<br>${esc(r.meio)}.</p><ul>${r.trechos.map(t => `<li>${esc(t.nome)}: ${milhasTxt(t.milhas)}, ${this.tempo(t.horas, r.horasDia)}</li>`).join("")}</ul></div>` });
  }
  /** Leva o token do grupo pela rota mostrada: um dia de viagem ou até o fim. */
  async andar(quanto) {
    const s = canvas.scene, r = rotaDe(s); if (!r || this.ocupado || !game.user.isGM) return;
    const t = canvas.tokens.controlled[0]?.document ?? s.tokens.find(x => x.actor?.type === "party"); if (!t) return ui.notifications.warn("Ponha o token do grupo no mapa (ou selecione um token) para ele andar pela rota.");
    const antes = r.andou, feitos = r.dias ?? Math.floor(antes / r.horasDia + 1e-6), dias = this.dias(r, antes); let depois = antes, k = 0, evento = null; const cansou = [];
    // dia a dia: um imprevisto para o andar ali mesmo
    for (const d of dias) { const t = trechoEntre(r, r.escala, r.mph, depois, depois + d.h), onde = { terreno: t.terreno ?? dadosDe(s).base, caminho: t.caminho ?? "fora", clima: cal()?.clima(cal().mais(cal().hoje(), k)) ?? null, dia: `Dia ${feitos + k + 1} de viagem` }; const x = ligada("imprevistos") && testar(feitos + k) ? rolarDia(onde) : null; depois += d.h; k++; if (d.cansado) cansou.push(d); if (x?.n) { evento = [onde, x]; break; } if (quanto !== "tudo") break; }
    depois = Math.min(r.horas, depois); if (depois <= antes) return;
    this.ocupado = true; this.element?.classList.add("ocupado");
    try {
      const a = pontoEm(r, r.escala, r.mph, antes), b = pontoEm(r, r.escala, r.mph, depois), meio = simplificar([a.p, ...r.pts.slice(a.i + 1, b.i + 1), b.p], canvas.grid.size * 0.1);
      const larg = t.width * s.grid.size / 2, alt = t.height * s.grid.size / 2, em = ([x, y]) => ({ x: Math.round(x - larg), y: Math.round(y - alt) });
      // num movimento só: vários updates seguidos se interrompem no meio do caminho
      await t.move(meio.map(p => ({ ...em(p), action: "travel", snapped: false })), { showRuler: false, autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true }, animation: { duration: 2500 } });
      await t.object?.movementAnimationPromise;
      await s.setFlag(MODULO, "rota", { andou: depois, dias: feitos + k });
      const chegou = depois >= r.horas - 0.01, ult = dias[k - 1].h; if (this.op.relogio) await game.time.advance(Math.round((chegou ? (k - 1) * 24 + ult : k * 24) * 3600)); // noites acampadas contam no relógio
      ui.notifications.info(chegou ? `Chegaram${r.ate ? ` a ${r.ate}` : ""}.` : `Fim do dia ${feitos + k} de viagem.`);
      if (cansou.length) await ChatMessage.create({ speaker: { alias: "Na estrada" }, content: `<div class="rotr-viagem-chat"><h3><i class="fa-solid fa-person-hiking"></i> Dia puxado</h3><p>${cansou.length > 1 ? `Em ${cansou.length} dias o grupo andou ${duracaoTxt(cansou[0].h * 60)}` : `O grupo andou ${duracaoTxt(cansou[0].h * 60)}`}, e com este tempo só dá para andar ${[...new Set(cansou.map(d => duracaoTxt(d.seguras * 60)))].join(" ou ")} sem cansar. Todos ficam @UUID[Compendium.pf2e.conditionitems.Item.HL2l2VRSaQHu9lUw]{Fatigados} até uma noite inteira de sono. <a class="rotr-regra" data-regra="cansaco"><i class="fa-solid fa-book"></i> regra</a></p></div>` });
      if (evento) abrirImprevistos(...evento);
    } catch (e) { console.error("rotr | viagem", e); ui.notifications.error(`Não deu certo: ${e.message}`); } finally { this.ocupado = false; this.element?.classList.remove("ocupado"); this.render(); }
  }
}
/** Tempo de viagem de uma distância em milhas, no passo escolhido no painel (ou no do grupo). */
export function tempoDe(mi) { const p = painel ?? (parado ??= new Painel()), m = p.meio(); return m.mph > 0 ? p.tempo(mi / m.mph, m.horasDia) : ""; }
/** Em que pé está a rota mostrada numa cena (serve sem o painel aberto): textos prontos para a ficha do grupo. */
export function situacaoDa(s) {
  const p = painel ?? (parado ??= new Painel()), nd = (n) => `${n} dia${n === 1 ? "" : "s"}`, r = rotaDe(s), resta = p.dias(r, r.andou), feitos = r.dias ?? Math.floor(r.andou / r.horasDia + 1e-6), chegou = r.andou >= r.horas - 0.01, feito = caminhado(r, r.escala, r.mph, r.andou), t = trechoEntre(r, r.escala, r.mph, r.andou, r.andou + 0.5), c = cal(), hoje = c?.clima(c.hoje()), party = game.actors.party, comida = party ? doGrupo(party).comida.porPessoa : 0;
  const semComida = chegou ? 0 : Math.max(0, resta.length - comida);
  return { de: r.de, ate: r.ate, meio: r.meio, chegou, dist: milhasTxt(r.milhas), andaram: milhasTxt(feito), restaTxt: milhasTxt(Math.max(0, r.milhas - feito)), falta: p.duracao(resta, r.horasDia), dia: feitos, diasTxt: nd(feitos), dias: feitos + resta.length, pct: Math.round(100 * Math.min(1, r.milhas ? feito / r.milhas : 1)), horasDia: r.horasDia,
    onde: chegou ? "" : [t.caminho && t.caminho !== "fora" ? CAMINHOS[t.caminho]?.nome.toLowerCase() : "", t.terreno ? TERRENOS[t.terreno]?.nome.toLowerCase() : ""].filter(Boolean).join(", "), clima: hoje?.ceu ? { icone: c.CEUS[hoje.ceu]?.[1], nome: c.CEUS[hoje.ceu]?.[0], min: hoje.min, max: hoje.max } : null, faltaComida: semComida, faltaTxt: nd(semComida) };
}
let painel = null, parado = null;
export const painelAberto = () => painel?.rendered ? painel : null;
export function abrirViagem() {
  if (painel?.rendered) return painel.close(); if (!canvas.scene) return;
  if (!game.user.isGM && !temMapa(canvas.scene)) return ui.notifications.info("Este mapa não é de viagem.");
  painel = new Painel(); painel.render({ force: true }); return painel;
}
export function cenaMudou() { const p = painelAberto(); if (p) { p.pontos = []; p.rota = null; p.feitos = []; p.cores = null; p.f.usar(null); p.render(); } pintar(p); }
