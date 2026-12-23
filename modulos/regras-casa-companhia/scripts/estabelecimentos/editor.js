// =============================================================================
// Estabelecimentos — Editor da Casa (só o Mestre)
// Edita textos, preços, imagens, cortesãs, serviços e efeitos; salva no mundo.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ABORDAGENS, formatarPreco } from "./regras.js";
import {
  CASAS, temBase, paraEditor, salvarCasa, removerCasaEditada, casaAtiva,
  ALVOS, MODOS_BONUS, TRACOS_SUGERIDOS, ACOES_SUGERIDAS, DANOS, IMUNIDADES, CONDICOES, TIPOS_EFEITO
} from "./modelo.js";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const opts = (mapa, sel) => Object.entries(mapa).map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? "selected" : ""}>${esc(l)}</option>`).join("");
const slug = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "item";
const novoId = (base, existentes) => { let id = slug(base), n = 2; while (existentes.includes(id)) id = `${slug(base)}-${n++}`; return id; };
const ATRIBUTOS = Object.fromEntries(Object.keys(ABORDAGENS).map(a => [a, a]));

const ABAS = {
  casa: "A Casa", cortesas: "Cortesãs", especialidades: "Especialidades", gerais: "Serviços Gerais", pacotes: "Acomodações"
};

// ---- Pedaços de formulário --------------------------------------------------
const campo = (rot, caminho, valor, tipo = "texto", extra = "") =>
  `<label class="ed-campo"><span>${rot}</span><input type="${tipo === "numero" ? "number" : "text"}" name="${caminho}" data-tipo="${tipo}" value="${esc(valor)}" ${tipo === "numero" ? 'step="0.1"' : ""} ${extra}></label>`;
const area = (rot, caminho, valor, linhas = 3, tipo = "texto") =>
  `<label class="ed-campo ed-largo"><span>${rot}</span><textarea name="${caminho}" data-tipo="${tipo}" rows="${linhas}">${esc(tipo === "linhas" ? (valor ?? []).join("\n") : valor)}</textarea></label>`;
const selecao = (rot, caminho, mapa, valor, tipo = "texto") =>
  `<label class="ed-campo"><span>${rot}</span><select name="${caminho}" data-tipo="${tipo}">${opts(mapa, valor)}</select></label>`;
const marca = (rot, caminho, valor) =>
  `<label class="ed-marca"><input type="checkbox" name="${caminho}" data-tipo="bool" ${valor ? "checked" : ""}> ${rot}</label>`;
const imagem = (rot, caminho, valor) =>
  `<div class="ed-campo ed-largo"><span>${rot}</span><div class="ed-imagem"><img src="${esc(valor)}" alt=""><input type="text" name="${caminho}" data-tipo="texto" value="${esc(valor)}"><button type="button" data-action="escolherImagem" data-caminho="${caminho}"><i class="fa-solid fa-folder-open"></i> Escolher</button></div></div>`;

function htmlEfeitos(caminho, efeitos = []) {
  const linhas = efeitos.map((e, i) => {
    const p = `${caminho}.${i}`;
    let corpo = "";
    switch (e.tipo) {
      case "bonus":
        corpo = `${selecao("Em", `${p}.alvo`, ALVOS, e.alvo)}
          ${campo("Valor", `${p}.valor`, e.valor, "numero", 'step="1"')}
          ${selecao("Tipo", `${p}.modo`, MODOS_BONUS, e.modo)}
          ${selecao("Quando", `${p}.condicao.tipo`, { sempre: "Sempre", traco: "Contra efeitos com traço…", acao: "Ao usar a ação…", rodada1: "Na 1ª rodada de combate" }, e.condicao?.tipo ?? "sempre")}
          ${["traco", "acao"].includes(e.condicao?.tipo) ? `<label class="ed-campo"><span>${e.condicao.tipo === "traco" ? "Traço(s)" : "Ação(ões)"} <small>(separe por vírgula)</small></span><input type="text" name="${p}.condicao.valor" data-tipo="texto" value="${esc(e.condicao.valor)}" list="ed-lista-${e.condicao.tipo}"></label>` : ""}`;
        break;
      case "pv": corpo = campo("PV temporários", `${p}.valor`, e.valor, "numero", 'step="1"'); break;
      case "resistencia": corpo = `${selecao("Dano", `${p}.dano`, DANOS, e.dano)}${campo("Valor", `${p}.valor`, e.valor, "numero", 'step="1"')}`; break;
      case "imunidade": corpo = selecao("Contra", `${p}.alvo`, IMUNIDADES, e.alvo); break;
      case "acao":
        corpo = `${campo("Nome da ação", `${p}.nome`, e.nome)}
          ${selecao("Tipo", `${p}.acaoTipo`, { free: "Ação livre", reaction: "Reação", action: "Ação" }, e.acaoTipo)}
          ${area("Descrição (aparece na ficha)", `${p}.descricao`, e.descricao, 2)}
          ${e.efeitoAoUsar ? `<p class="ed-dica ed-largo"><i class="fa-solid fa-wand-magic-sparkles"></i> Esta ação aplica um efeito ao ser usada (${esc(e.efeitoAoUsar.nome)}).</p>` : ""}`;
        break;
      case "heroi": corpo = `<p class="ed-dica">+1 Ponto de Herói ao aplicar a estadia.</p>`; break;
      case "condicao": corpo = `${selecao("Ação", `${p}.modo`, { reduzir: "Reduzir em 1", remover: "Remover" }, e.modo)}${selecao("Condição", `${p}.slug`, CONDICOES, e.slug)}`; break;
      case "nota": corpo = `${selecao("Aparece em", `${p}.alvo`, ALVOS, e.alvo)}${area("Texto", `${p}.texto`, e.texto, 2)}`; break;
      case "bonusTeste": corpo = campo("+ no teste da noite", `${p}.valor`, e.valor, "numero", 'step="1"'); break;
      case "avancado":
        corpo = `${selecao("Onde", `${p}.onde`, { regra: "Rule element", aoAplicar: "Ação ao aplicar" }, e.onde)}${area("JSON", `${p}.json`, e.json, 3)}`;
        break;
    }
    return `<div class="ed-efeito">
      <div class="ed-efeito-topo">
        <select name="${p}.tipo" data-tipo="texto" data-tipo-efeito="1">${opts(TIPOS_EFEITO, e.tipo)}</select>
        <button type="button" class="ed-mini" data-action="remEfeito" data-caminho="${caminho}" data-indice="${i}" title="Remover efeito"><i class="fa-solid fa-trash"></i></button>
      </div>
      <div class="ed-grade">${corpo}</div>
    </div>`;
  }).join("");
  return `<div class="ed-efeitos">${linhas || `<p class="ed-dica">Sem efeito automático (só narrativa).</p>`}
    <button type="button" class="ed-add" data-action="addEfeito" data-caminho="${caminho}"><i class="fa-solid fa-plus"></i> Adicionar efeito</button></div>`;
}

const EFEITO_PADRAO = {
  bonus: { tipo: "bonus", alvo: "diplomacy", modo: "circumstance", valor: 1, condicao: { tipo: "sempre", valor: "" } },
  pv: { tipo: "pv", valor: 5 }, resistencia: { tipo: "resistencia", dano: "cold", valor: 5 },
  imunidade: { tipo: "imunidade", alvo: "fear-effects" },
  acao: { tipo: "acao", nome: "", acaoTipo: "free", descricao: "<p><strong>Frequência:</strong> 1/dia.</p>" },
  heroi: { tipo: "heroi" }, condicao: { tipo: "condicao", modo: "reduzir", slug: "fatigued" },
  nota: { tipo: "nota", alvo: "skill-check", texto: "" }, bonusTeste: { tipo: "bonusTeste", valor: 1 },
  avancado: { tipo: "avancado", onde: "regra", json: "{}" }
};

// =============================================================================
export class EditorCasa extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(casaId = casaAtiva(), options = {}) {
    super(foundry.utils.mergeObject({
      position: { width: Math.min(window.innerWidth - 40, 1180), height: Math.min(window.innerHeight - 40, 820) }
    }, options));
    this.carregar(casaId);
    this.aba = "cortesas";
    this.sel = 0;
  }

  carregar(id) {
    this.casaId = id;
    this.rascunho = paraEditor(CASAS[id]);
    this.sujo = false;
  }

  static DEFAULT_OPTIONS = {
    id: "rotr-editor-casa",
    classes: ["rotr-essencia", "rotr-editor"],
    window: { title: "Editor da Casa", icon: "fa-solid fa-pen-ruler", resizable: true },
    actions: {
      aba: EditorCasa.#aba, selecionar: EditorCasa.#selecionar, adicionar: EditorCasa.#adicionar,
      duplicar: EditorCasa.#duplicar, remover: EditorCasa.#remover,
      addEfeito: EditorCasa.#addEfeito, remEfeito: EditorCasa.#remEfeito,
      addBencao: EditorCasa.#addBencao, remBencao: EditorCasa.#remBencao,
      addRetrato: EditorCasa.#addRetrato, remRetrato: EditorCasa.#remRetrato, escolherImagem: EditorCasa.#escolherImagem,
      addIncompat: EditorCasa.#addIncompat, remIncompat: EditorCasa.#remIncompat,
      addTier: EditorCasa.#addTier,
      salvar: EditorCasa.#salvar, descartar: EditorCasa.#descartar, restaurar: EditorCasa.#restaurar,
      exportar: EditorCasa.#exportar, importar: EditorCasa.#importar, novaCasa: EditorCasa.#novaCasa,
      abrirParaJogadores: EditorCasa.#abrirParaJogadores, fecharParaJogadores: EditorCasa.#fecharParaJogadores,
      verLivro: EditorCasa.#verLivro
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-companhia/templates/editor-casa.hbs`, scrollable: [".ed-lista", ".ed-form"] } };

  get title() { return `Editor da Casa — ${this.rascunho?.nome ?? ""}${this.sujo ? " (não salvo)" : ""}`; }

  // ---------------------------------------------------------------------------
  async _prepareContext() {
    const c = this.rascunho;
    const editadas = game.settings.get(MODULO, "casasEditadas") ?? {};
    const lista = this.#lista();
    if (this.sel !== null && this.sel >= lista.length) this.sel = lista.length ? 0 : null;
    return {
      casas: Object.values(CASAS).map(x => ({ id: x.id, nome: `${x.nome} (${x.cidade ?? ""})`, sel: x.id === this.casaId }))
        .concat(CASAS[this.casaId] ? [] : [{ id: this.casaId, nome: `${c.nome} (nova)`, sel: true }]),
      ativa: casaAtiva() === this.casaId,
      aberta: casaAtiva() === this.casaId && game.settings.get(MODULO, "casaAberta"),
      editada: !!editadas[this.casaId],
      temBase: temBase(this.casaId),
      sujo: this.sujo,
      abas: Object.entries(ABAS).map(([id, nome]) => ({ id, nome, ativa: id === this.aba })),
      temLista: this.aba !== "casa",
      itens: lista.map((it, i) => ({ i, nome: it.rotulo, sub: it.sub, img: it.img, ativo: i === this.sel })),
      podeAdicionar: this.aba !== "casa",
      form: this.#formulario(),
      datalists: `<datalist id="ed-lista-traco">${Object.entries(TRACOS_SUGERIDOS).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</datalist>
        <datalist id="ed-lista-acao">${Object.entries(ACOES_SUGERIDAS).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</datalist>`
    };
  }

  #lista() {
    const c = this.rascunho;
    const nomeDama = (id) => c.cortesas.find(x => x.id === id)?.nome ?? "—";
    switch (this.aba) {
      case "cortesas": return c.cortesas.map(x => ({ rotulo: x.nome, sub: `${c.tiers[x.tier]?.nome ?? "?"} • ${formatarPreco(x.preco)}`, img: x.retratos?.[0] }));
      case "especialidades": return c.especialidades.map(x => ({ rotulo: x.nome, sub: `${nomeDama(x.cortesa)} • ${formatarPreco(x.preco)}` }));
      case "gerais": return c.gerais.map(x => ({ rotulo: x.nome, sub: formatarPreco(x.preco) }));
      case "pacotes": return c.pacotes.map(x => ({ rotulo: x.nome, sub: x.preco ? `+${formatarPreco(x.preco)}` : "incluso" }));
      default: return [];
    }
  }

  #formulario() {
    const c = this.rascunho;
    if (this.aba === "casa") {
      const tiers = Object.entries(c.tiers).map(([n, t]) => `
        <fieldset class="ed-bloco"><legend>Tier ${n}</legend><div class="ed-grade">
          ${campo("Nome", `tiers.${n}.nome`, t.nome)}
          ${campo("Nível do desafio (CD)", `tiers.${n}.nivel`, t.nivel, "numero", 'step="1"')}
          ${campo("Ajuste estilo preferido", `tiers.${n}.ajustes.pref`, t.ajustes.pref, "numero", 'step="1"')}
          ${campo("Ajuste estilo secundário", `tiers.${n}.ajustes.sec`, t.ajustes.sec, "numero", 'step="1"')}
          ${campo("Ajuste estilo oposto", `tiers.${n}.ajustes.dif`, t.ajustes.dif, "numero", 'step="1"')}
          ${area("Citação (epígrafe no livro)", `tiers.${n}.citacao`, t.citacao, 2)}
        </div></fieldset>`).join("");
      const nomesEsp = Object.fromEntries(c.especialidades.map(e => [e.id, `${e.nome} (${c.cortesas.find(x => x.id === e.cortesa)?.nome ?? "?"})`]));
      const incompat = (c.regras.incompativeis ?? []).map((par, i) => `
        <div class="ed-linha">${selecao("", `regras.incompativeis.${i}.0`, nomesEsp, par[0])} <span>não combina com</span> ${selecao("", `regras.incompativeis.${i}.1`, nomesEsp, par[1])}
        <button type="button" class="ed-mini" data-action="remIncompat" data-indice="${i}"><i class="fa-solid fa-trash"></i></button></div>`).join("");
      return `
        <h2>A Casa</h2>
        <div class="ed-grade">
          ${campo("Nome", "nome", c.nome)}${campo("Cidade", "cidade", c.cidade)}${campo("Anfitriã / dono(a)", "anfitria", c.anfitria)}
          ${campo("Lema", "lema", c.lema)}
          ${imagem("Imagem da capa", "imagem", c.imagem)}
          ${area("Citação da anfitriã (capa)", "citacao", c.citacao, 2)}
          ${area("Boas-vindas", "boasVindas", c.boasVindas, 4)}
          ${area("Regras da casa (uma por linha)", "regrasCasa", c.regrasCasa, 6, "linhas")}
          ${area("Como funciona (uma por linha)", "comoFunciona", c.comoFunciona, 3, "linhas")}
          ${campo("Máx. serviços gerais", "regras.maxGerais", c.regras.maxGerais, "numero", 'step="1"')}
          ${campo("Máx. especialidades de outra cortesã", "regras.maxExternas", c.regras.maxExternas, "numero", 'step="1"')}
        </div>
        <h3>Tiers</h3>${tiers}
        <button type="button" class="ed-add" data-action="addTier"><i class="fa-solid fa-plus"></i> Adicionar tier</button>
        <h3>Especialidades que não combinam</h3>${incompat || `<p class="ed-dica">Nenhuma.</p>`}
        <button type="button" class="ed-add" data-action="addIncompat"><i class="fa-solid fa-plus"></i> Adicionar par</button>`;
    }
    if (this.sel === null) return `<p class="ed-dica">Nada aqui ainda. Use "Adicionar".</p>`;
    const i = this.sel;

    if (this.aba === "cortesas") {
      const x = c.cortesas[i], p = `cortesas.${i}`;
      const tiers = Object.fromEntries(Object.entries(c.tiers).map(([n, t]) => [n, `${n} — ${t.nome}`]));
      const estilos = ["pref", "sec", "dif"].map(k => `
        <div class="ed-coluna">
          ${selecao({ pref: "Estilo preferido", sec: "Estilo secundário", dif: "Estilo oposto" }[k], `${p}.estilos.${k}.attr`, ATRIBUTOS, x.estilos[k].attr)}
          ${campo("Como ela chama", `${p}.estilos.${k}.label`, x.estilos[k].label)}
        </div>`).join("");
      const retratos = (x.retratos ?? []).map((r, j) => `<div class="ed-retrato" draggable="true" data-arrastar="retrato" data-indice="${j}" title="Arraste para mudar a ordem"><img src="${esc(r)}" alt="" draggable="false">${j === 0 ? `<span class="ed-principal">Principal</span>` : `<span class="ed-ordem">${j + 1}</span>`}<button type="button" class="ed-mini" data-action="remRetrato" data-indice="${j}"><i class="fa-solid fa-trash"></i></button></div>`).join("");
      const bencaos = (x.bencaos ?? []).map((b, j) => `
        <fieldset class="ed-bloco"><legend>Bênção ${j + 1}</legend>
          <div class="ed-grade">${campo("Nome", `${p}.bencaos.${j}.nome`, b.nome)}${area("Texto (o que faz — visão do Mestre)", `${p}.bencaos.${j}.texto`, b.texto, 2)}</div>
          ${htmlEfeitos(`${p}.bencaos.${j}.efeitos`, b.efeitos)}
          <button type="button" class="ed-mini ed-direita" data-action="remBencao" data-indice="${j}"><i class="fa-solid fa-trash"></i> Remover bênção</button>
        </fieldset>`).join("");
      return `
        <h2>${esc(x.nome)}</h2>
        <div class="ed-grade">
          ${campo("Nome", `${p}.nome`, x.nome)}${campo("Raça", `${p}.raca`, x.raca)}
          ${selecao("Tier", `${p}.tier`, tiers, x.tier, "numero")}${campo("Preço da noite (gp)", `${p}.preco`, x.preco, "numero")}
          ${campo("Título", `${p}.titulo`, x.titulo)}${area("Frase", `${p}.frase`, x.frase, 2)}
        </div>
        <h3>Retratos <small class="ed-dica">arraste para reordenar — o primeiro é o principal</small></h3>
        <div class="ed-retratos">${retratos}<button type="button" class="ed-add" data-action="addRetrato"><i class="fa-solid fa-plus"></i> Adicionar retrato</button></div>
        <h3>Estilos do teste</h3><div class="ed-estilos">${estilos}</div>
        <h3>No livro</h3>
        <div class="ed-grade">
          ${area("Descrição", `${p}.descricao`, x.descricao, 4)}
          ${campo("Nome da noite", `${p}.noite.nome`, x.noite?.nome)}
          ${area("A noite (narrativa)", `${p}.noite.texto`, x.noite?.texto, 4)}
        </div>
        <h3>Bênçãos da noite</h3>${bencaos}
        <button type="button" class="ed-add" data-action="addBencao"><i class="fa-solid fa-plus"></i> Adicionar bênção</button>`;
    }

    if (this.aba === "especialidades") {
      const x = c.especialidades[i], p = `especialidades.${i}`;
      return `
        <h2>${esc(x.nome)}</h2>
        <div class="ed-grade">
          ${selecao("Cortesã", `${p}.cortesa`, Object.fromEntries(c.cortesas.map(d => [d.id, d.nome])), x.cortesa)}
          ${campo("Nome", `${p}.nome`, x.nome)}${campo("Preço (gp)", `${p}.preco`, x.preco, "numero")}
          ${area("Narrativa (o que os jogadores leem)", `${p}.narrativa`, x.narrativa, 4)}
          ${campo("Nota da casa (opcional)", `${p}.nota`, x.nota)}
          ${area("Regra (visão do Mestre)", `${p}.texto`, x.texto, 2)}
        </div>
        <h3>Efeitos</h3>${htmlEfeitos(`${p}.efeitos`, x.efeitos)}`;
    }

    if (this.aba === "gerais") {
      const x = c.gerais[i], p = `gerais.${i}`;
      return `
        <h2>${esc(x.nome)}</h2>
        <div class="ed-grade">
          ${campo("Nome", `${p}.nome`, x.nome)}${campo("Preço (gp)", `${p}.preco`, x.preco, "numero")}
          ${area("Narrativa (o que os jogadores leem)", `${p}.narrativa`, x.narrativa, 3)}
          ${area("Regra (visão do Mestre)", `${p}.texto`, x.texto, 2)}
        </div>
        <h3>Efeitos</h3>${htmlEfeitos(`${p}.efeitos`, x.efeitos)}`;
    }

    if (this.aba === "pacotes") {
      const x = c.pacotes[i], p = `pacotes.${i}`;
      return `
        <h2>${esc(x.nome)}</h2>
        <div class="ed-grade">
          ${campo("Nome", `${p}.nome`, x.nome)}${campo("Preço extra (gp)", `${p}.preco`, x.preco, "numero")}
          ${area("Narrativa (o que os jogadores leem)", `${p}.narrativa`, x.narrativa, 3)}
          ${area("Regra (visão do Mestre)", `${p}.texto`, x.texto, 2)}
          ${campo("Descanso: × taxa natural", `${p}.fatorDescanso`, x.fatorDescanso, "numero", 'step="1"')}
          ${campo("PV temporários: nível ×", `${p}.fatorPV`, x.fatorPV ?? x.fatorDescanso, "numero", 'step="0.5"')}
          ${campo("Reduz Drenado em", `${p}.reduzDrenado`, x.reduzDrenado, "numero", 'step="1"')}
          ${marca("Exige cortesã (pernoite)", `${p}.exigeCortesa`, x.exigeCortesa)}
          ${marca("Especialidade mais cara da cortesã grátis", `${p}.especialidadeGratis`, x.especialidadeGratis)}
        </div>
        <h3>Efeitos</h3>${htmlEfeitos(`${p}.efeitos`, x.efeitos)}`;
    }
    return "";
  }

  // ---- Edição dos campos ----------------------------------------------------
  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    this.#ligarArrastar();
    this.element.addEventListener("change", (ev) => {
      const el = ev.target;
      if (el.name === "_casa") return this.#trocarCasa(el.value);
      if (!el.name || !el.dataset.tipo) return;
      let v = el.value;
      if (el.dataset.tipo === "numero") v = Number(v) || 0;
      if (el.dataset.tipo === "bool") v = el.checked;
      if (el.dataset.tipo === "linhas") v = v.split("\n").map(s => s.trim()).filter(Boolean);
      if (el.dataset.tipoEfeito) {
        // trocou o tipo do efeito: recomeça com os campos padrão desse tipo
        const caminho = el.name.replace(/\.tipo$/, "");
        foundry.utils.setProperty(this.rascunho, caminho, clone(EFEITO_PADRAO[v]));
      } else {
        foundry.utils.setProperty(this.rascunho, el.name, v);
      }
      this.sujo = true;
      this.render();
    });
  }

  /** Arrastar e soltar: reordena retratos (de uma cortesã) e itens da lista lateral. */
  #ligarArrastar() {
    const el = this.element;
    let arrasto = null;
    const limpar = () => el.querySelectorAll(".arrastando, .alvo-soltar").forEach(n => n.classList.remove("arrastando", "alvo-soltar"));
    el.addEventListener("dragstart", (ev) => {
      const alvo = ev.target.closest?.("[data-arrastar]");
      if (!alvo) return;
      arrasto = { tipo: alvo.dataset.arrastar, de: Number(alvo.dataset.indice) };
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", `rotr-${arrasto.tipo}-${arrasto.de}`);
      alvo.classList.add("arrastando");
    });
    el.addEventListener("dragover", (ev) => {
      const alvo = ev.target.closest?.("[data-arrastar]");
      if (!arrasto || !alvo || alvo.dataset.arrastar !== arrasto.tipo) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "move";
      el.querySelectorAll(".alvo-soltar").forEach(n => n !== alvo && n.classList.remove("alvo-soltar"));
      alvo.classList.add("alvo-soltar");
    });
    el.addEventListener("drop", (ev) => {
      const alvo = ev.target.closest?.("[data-arrastar]");
      if (!arrasto || !alvo || alvo.dataset.arrastar !== arrasto.tipo) return;
      ev.preventDefault();
      const de = arrasto.de, para = Number(alvo.dataset.indice), tipo = arrasto.tipo;
      arrasto = null; limpar();
      if (de === para || Number.isNaN(para)) return;
      if (tipo === "retrato") {
        const lista = this.rascunho.cortesas[this.sel]?.retratos;
        if (!lista) return;
        lista.splice(para, 0, lista.splice(de, 1)[0]);
      } else {
        const arr = this.rascunho[this.aba];
        if (!Array.isArray(arr)) return;
        const atual = arr[this.sel];
        arr.splice(para, 0, arr.splice(de, 1)[0]);
        this.sel = Math.max(0, arr.indexOf(atual));
      }
      this.sujo = true;
      this.render();
    });
    el.addEventListener("dragend", () => { arrasto = null; limpar(); });
  }

  async #trocarCasa(id) {
    if (this.sujo && !(await DialogV2.confirm({ window: { title: "Trocar de casa" }, content: "<p>Há alterações não salvas. Descartar?</p>" }))) return this.render();
    this.carregar(id);
    this.sel = 0;
    this.render();
  }

  // ---- Ações ----------------------------------------------------------------
  static #aba(ev, alvo) { this.aba = alvo.dataset.aba; this.sel = this.aba === "casa" ? null : 0; this.render(); }
  static #selecionar(ev, alvo) { this.sel = Number(alvo.dataset.indice); this.render(); }

  static #adicionar() {
    const c = this.rascunho;
    const ids = (arr) => arr.map(x => x.id);
    if (this.aba === "cortesas") {
      c.cortesas.push({
        id: novoId("nova-cortesa", ids(c.cortesas)), nome: "Nova Cortesã", raca: "Humana", tier: Number(Object.keys(c.tiers)[0]), preco: 2,
        titulo: "", frase: "", retratos: [], descricao: "", noite: { nome: "", texto: "" },
        estilos: { pref: { attr: "Carisma", label: "" }, sec: { attr: "Destreza", label: "" }, dif: { attr: "Constituição", label: "" } },
        bencaos: []
      });
    } else if (this.aba === "especialidades") {
      c.especialidades.push({ id: novoId("nova-especialidade", ids(c.especialidades)), cortesa: c.cortesas[0]?.id ?? "", nome: "Nova Especialidade", preco: 1, narrativa: "", nota: "", texto: "", efeitos: [] });
    } else if (this.aba === "gerais") {
      c.gerais.push({ id: novoId("novo-servico", ids(c.gerais)), nome: "Novo Serviço", preco: 0.5, narrativa: "", texto: "", efeitos: [] });
    } else if (this.aba === "pacotes") {
      c.pacotes.push({ id: novoId("novo-pacote", ids(c.pacotes)), nome: "Nova Acomodação", preco: 1, narrativa: "", texto: "", fatorDescanso: 2, fatorPV: 1, reduzDrenado: 0, exigeCortesa: true, efeitos: [] });
    }
    this.sel = this.#lista().length - 1;
    this.sujo = true;
    this.render();
  }

  static #duplicar() {
    if (this.aba === "casa" || this.sel === null) return;
    const arr = this.rascunho[this.aba];
    const copia = clone(arr[this.sel]);
    copia.id = novoId(`${copia.id}-copia`, arr.map(x => x.id));
    copia.nome = `${copia.nome} (cópia)`;
    arr.splice(this.sel + 1, 0, copia);
    this.sel += 1; this.sujo = true; this.render();
  }

  static async #remover() {
    if (this.aba === "casa" || this.sel === null) return;
    const arr = this.rascunho[this.aba];
    const item = arr[this.sel];
    const extra = this.aba === "cortesas" ? " As especialidades dela também serão removidas." : "";
    if (!(await DialogV2.confirm({ window: { title: "Remover" }, content: `<p>Remover <b>${esc(item.nome)}</b>?${extra}</p>` }))) return;
    arr.splice(this.sel, 1);
    if (this.aba === "cortesas") this.rascunho.especialidades = this.rascunho.especialidades.filter(e => e.cortesa !== item.id);
    const idsEsp = new Set(this.rascunho.especialidades.map(e => e.id));
    this.rascunho.regras.incompativeis = (this.rascunho.regras.incompativeis ?? []).filter(([a, b]) => idsEsp.has(a) && idsEsp.has(b));
    this.sel = arr.length ? Math.min(this.sel, arr.length - 1) : null;
    this.sujo = true; this.render();
  }

  static #addEfeito(ev, alvo) {
    const lista = foundry.utils.getProperty(this.rascunho, alvo.dataset.caminho) ?? [];
    lista.push(clone(EFEITO_PADRAO.bonus));
    foundry.utils.setProperty(this.rascunho, alvo.dataset.caminho, lista);
    this.sujo = true; this.render();
  }
  static #remEfeito(ev, alvo) {
    foundry.utils.getProperty(this.rascunho, alvo.dataset.caminho).splice(Number(alvo.dataset.indice), 1);
    this.sujo = true; this.render();
  }
  static #addBencao() {
    const x = this.rascunho.cortesas[this.sel];
    (x.bencaos ??= []).push({ nome: "Nova Bênção", texto: "", efeitos: [] });
    this.sujo = true; this.render();
  }
  static #remBencao(ev, alvo) {
    this.rascunho.cortesas[this.sel].bencaos.splice(Number(alvo.dataset.indice), 1);
    this.sujo = true; this.render();
  }

  #filePicker(atual, aoEscolher) {
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "image", current: atual || "", callback: aoEscolher }).render(true);
  }
  static #addRetrato() {
    const x = this.rascunho.cortesas[this.sel];
    this.#filePicker("", (caminho) => { (x.retratos ??= []).push(caminho); this.sujo = true; this.render(); });
  }
  static #remRetrato(ev, alvo) {
    this.rascunho.cortesas[this.sel].retratos.splice(Number(alvo.dataset.indice), 1);
    this.sujo = true; this.render();
  }
  static #escolherImagem(ev, alvo) {
    const cam = alvo.dataset.caminho;
    this.#filePicker(foundry.utils.getProperty(this.rascunho, cam), (caminho) => {
      foundry.utils.setProperty(this.rascunho, cam, caminho); this.sujo = true; this.render();
    });
  }
  static #addIncompat() {
    const e = this.rascunho.especialidades;
    if (e.length < 2) return ui.notifications.warn("Precisa de ao menos duas especialidades.");
    (this.rascunho.regras.incompativeis ??= []).push([e[0].id, e[1].id]);
    this.sujo = true; this.render();
  }
  static #remIncompat(ev, alvo) {
    this.rascunho.regras.incompativeis.splice(Number(alvo.dataset.indice), 1);
    this.sujo = true; this.render();
  }
  static #addTier() {
    const n = Math.max(...Object.keys(this.rascunho.tiers).map(Number)) + 1;
    this.rascunho.tiers[n] = { nome: `Tier ${n}`, nivel: 8, ajustes: { pref: 2, sec: 5, dif: 8 }, citacao: "", descricao: "" };
    this.sujo = true; this.render();
  }

  static async #salvar() {
    await salvarCasa(this.rascunho);
    this.sujo = false;
    ui.notifications.info(`${this.rascunho.nome}: alterações salvas. Os jogadores já veem a nova versão.`);
    this.render();
  }

  static #descartar() { this.carregar(this.casaId); this.render(); }

  static async #restaurar() {
    const original = temBase(this.casaId);
    const ok = await DialogV2.confirm({
      window: { title: original ? "Restaurar original" : "Excluir casa" },
      content: original
        ? `<p>Voltar <b>${esc(this.rascunho.nome)}</b> à versão original do módulo? Todas as edições serão perdidas.</p>`
        : `<p>Excluir a casa <b>${esc(this.rascunho.nome)}</b>? Isto não pode ser desfeito (exporte antes, se quiser guardar).</p>`
    });
    if (!ok) return;
    await removerCasaEditada(this.casaId);
    this.carregar(original ? this.casaId : casaAtiva());
    this.render();
  }

  static #exportar() {
    const salvar = foundry.utils.saveDataToFile ?? globalThis.saveDataToFile;
    salvar(JSON.stringify(this.rascunho, null, 2), "text/json", `casa-${this.casaId}.json`);
  }

  static #importar() {
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      const arq = input.files?.[0];
      if (!arq) return;
      try {
        const dados = JSON.parse(await arq.text());
        if (!dados.id || !Array.isArray(dados.cortesas) || !dados.tiers) throw new Error("formato");
        this.casaId = dados.id;
        this.rascunho = dados;
        this.sujo = true;
        this.sel = 0;
        ui.notifications.info(`Casa "${dados.nome}" importada. Revise e clique em Salvar.`);
        this.render();
      } catch {
        ui.notifications.error("Arquivo inválido: não é uma casa exportada por este editor.");
      }
    });
    input.click();
  }

  static async #novaCasa() {
    const nome = await DialogV2.prompt({
      window: { title: "Nova casa" },
      content: `<p>Cria uma nova casa copiando <b>${esc(this.rascunho.nome)}</b> como ponto de partida.</p>
        <label>Nome: <input type="text" name="nome" value="" placeholder="ex.: A Rosa do Cais" autofocus></label>
        <label>Cidade: <input type="text" name="cidade" value="" placeholder="ex.: Porto Velho"></label>`,
      ok: { label: "Criar", callback: (e, b) => ({ nome: b.form.elements.nome.value, cidade: b.form.elements.cidade.value }) },
      rejectClose: false
    });
    if (!nome?.nome) return;
    const nova = clone(this.rascunho);
    nova.id = novoId(nome.nome, Object.keys(CASAS));
    nova.nome = nome.nome;
    nova.cidade = nome.cidade;
    this.casaId = nova.id;
    this.rascunho = nova;
    this.sujo = true;
    ui.notifications.info(`"${nova.nome}" criada a partir da casa anterior. Edite e clique em Salvar.`);
    this.render();
  }

  static async #abrirParaJogadores() {
    if (this.sujo || !CASAS[this.casaId]) return ui.notifications.warn("Salve a casa antes de abri-la para os jogadores.");
    await game.settings.set(MODULO, "casaAtiva", this.casaId);
    await game.settings.set(MODULO, "casaAberta", true);
    ui.notifications.info(`${this.rascunho.nome} está aberta: os jogadores veem o coração na barra de ferramentas.`);
    this.render();
  }

  static async #fecharParaJogadores() {
    await game.settings.set(MODULO, "casaAberta", false);
    ui.notifications.info(`${this.rascunho.nome} está fechada: o coração some para os jogadores.`);
    this.render();
  }

  static async #verLivro() {
    if (this.sujo) return ui.notifications.warn("Salve antes de ver no livro.");
    const { LivroCasa } = await import("./livro.js");
    const ator = canvas.tokens?.controlled[0]?.actor ?? game.user.character ?? game.actors.find(a => a.type === "character");
    if (!ator) return ui.notifications.warn("Selecione um token de personagem para abrir o livro.");
    const livro = new LivroCasa(ator, this.casaId);
    livro.visaoMestre = true;
    livro.render(true);
  }
}

export function abrirEditor(casaId) {
  if (!game.user.isGM) return;
  new EditorCasa(casaId).render(true);
}
