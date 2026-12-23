// =============================================================================
// Pedras de Essência — Janela de configuração da criatura (só GM)
// =============================================================================

import {
  MODULO, DENSIDADES, AFINIDADES, MATRIZES, PECADOS, PROPRIEDADES, PERICIAS, MODOS,
  RARIDADE_LABEL, calcularPedra, formatarMoeda
} from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { imagemDaPedra } from "./pedras.js";
import { CAMPOS, lerEssencia, gravarFlags } from "./dados.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const HERDAR = "__herdar__";

export class JanelaEssencia extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @param {Actor|Token|TokenDocument} alvo */
  constructor(alvo, options = {}) {
    super(options);
    this.alvo = alvo;
    const info = lerEssencia(alvo);
    // Escopo inicial: token não vinculado → "só este token"; senão ficha base
    this.escopo = info.tokenDoc && !info.tokenDoc.actorLink ? "token" : "base";
    this.rascunho = null; // valores do formulário ainda não salvos
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-essencia"],
    tag: "form",
    window: { title: "Essência da Criatura", icon: "fa-solid fa-gem", resizable: true },
    position: { width: 640, height: "auto" },
    form: { handler: JanelaEssencia.#aoSalvar, submitOnChange: false, closeOnSubmit: true },
    actions: {
      escopo: JanelaEssencia.#trocarEscopo,
      limpar: JanelaEssencia.#limparEscopo
    }
  };

  static PARTS = {
    main: { template: `modules/rotr-durabilidade/templates/essencia-config.hbs` }
  };

  get title() {
    return `Essência: ${lerEssencia(this.alvo).actor?.name ?? "Criatura"}`;
  }

  /** Camada que está sendo editada agora. */
  #flagsDoEscopo(info) {
    return this.escopo === "token" ? info.flagsToken : info.flagsBase;
  }

  /** Valor herdado (o que vale se esta camada não definir nada). */
  #herdado(info, campo) {
    if (this.escopo === "token" && info.flagsBase[campo] !== undefined) return { v: info.flagsBase[campo], de: "ficha base" };
    if (info.chave[campo] !== undefined) return { v: info.chave[campo], de: "notas privadas" };
    if (info.catalogo[campo] !== undefined) return { v: info.catalogo[campo], de: "catálogo" };
    return { v: info.sugestao[campo], de: "automático" };
  }

  async _prepareContext() {
    const info = lerEssencia(this.alvo);
    const proprias = this.rascunho ?? this.#flagsDoEscopo(info);
    const valor = (c) => proprias[c] !== undefined ? proprias[c] : this.#herdado(info, c).v;

    const opcoes = (campo, mapa) => {
      const h = this.#herdado(info, campo);
      const lbl = (k) => mapa[k]?.label ?? mapa[k] ?? k;
      return [
        { value: HERDAR, label: `Herdar → ${h.v == null ? "—" : lbl(h.v)} (${h.de})`, selected: proprias[campo] === undefined },
        ...Object.keys(mapa).map(k => ({ value: k, label: lbl(k), selected: proprias[campo] === k }))
      ];
    };
    const lista = (arr) => Object.fromEntries(arr.map(x => [x, x]));

    const pecadoH = this.#herdado(info, "pecado");
    const pecadoOpcoes = [
      { value: HERDAR, label: `Herdar → ${pecadoH.v ? "Sim" : "Não"} (${pecadoH.de})`, selected: proprias.pecado === undefined },
      { value: "sim", label: "Sim", selected: proprias.pecado === true },
      { value: "nao", label: "Não", selected: proprias.pecado === false }
    ];

    const propsPersonalizadas = proprias.propriedades !== undefined;
    const propsAtuais = new Set(valor("propriedades") ?? []);
    const propsSugeridas = new Set(info.sugestao.propriedades);
    const propriedades = Object.entries(PROPRIEDADES).map(([k, p]) => ({
      key: k, nome: p.nome, bonus: Math.round(p.bonus * 100),
      checked: propsAtuais.has(k), sugerida: propsSugeridas.has(k)
    }));

    // Prévia com o que está no formulário agora
    const ef = {};
    for (const c of CAMPOS) ef[c] = valor(c);
    const pedra = calcularPedra({
      nivelBase: info.resumo.nivelBase, ajuste: info.resumo.ajuste,
      densidade: ef.densidade, afinidade: ef.afinidade, propriedades: ef.propriedades,
      bonusManual: ef.bonusManual, pecado: ef.pecado
    });
    const modo = ef.modo ?? "pericia";

    const ajusteLabel = { elite: "Elite (+1 Nv)", weak: "Fraco (−1 Nv)", normal: "Normal" }[info.resumo.ajuste] ?? "Normal";

    return {
      nome: info.actor?.name,
      img: info.actor?.img,
      temToken: !!info.tokenDoc,
      tokenVinculado: !!info.tokenDoc?.actorLink,
      escopoToken: this.escopo === "token",
      escopoBase: this.escopo === "base",
      temPersonalizacao: Object.keys(this.#flagsDoEscopo(info)).length > 0,
      resumo: {
        nivelBase: info.resumo.nivelBase,
        ajuste: ajusteLabel,
        raridade: RARIDADE_LABEL[info.resumo.raridade] ?? info.resumo.raridade,
        tracos: info.resumo.tracos.join(", ") || "—",
        motivo: info.sugestao.motivoPericia,
        catalogo: info.catalogoNome
      },
      densidade: opcoes("densidade", DENSIDADES),
      afinidade: opcoes("afinidade", AFINIDADES),
      matriz: opcoes("matriz", lista(MATRIZES)),
      pecado: pecadoOpcoes,
      pecadoTipo: opcoes("pecadoTipo", lista(PECADOS)),
      mostrarPecadoTipo: !!ef.pecado,
      modo: opcoes("modo", MODOS),
      pericia: opcoes("pericia", PERICIAS),
      periciaSecundaria: opcoes("periciaSecundaria", { ...PERICIAS, nenhuma: "Nenhuma" }),
      mostrarPericias: modo === "pericia",
      bonusManual: proprias.bonusManual ?? "",
      bonusManualHerdado: this.#herdado(info, "bonusManual").v ?? 0,
      propsPersonalizadas,
      propriedades,
      prev: {
        img: imagemDaPedra(pedra.nivel, pedra.corKey),
        nivel: pedra.nivel,
        cor: pedra.cor,
        intensidade: pedra.intensidade,
        cd: pedra.cd,
        cdSecundaria: pedra.cdSecundaria,
        periciaLabel: PERICIAS[ef.pericia] ?? "—",
        secundariaLabel: ef.periciaSecundaria && ef.periciaSecundaria !== "nenhuma" ? PERICIAS[ef.periciaSecundaria] : null,
        modo,
        modoLabel: MODOS[modo],
        bonus: Math.round(pedra.bonusProps * 100),
        padrao: formatarMoeda(pedra.valor),
        pristina: formatarMoeda(pedra.valor * 1.5),
        trincada: formatarMoeda(pedra.valor * 0.5),
        venda: formatarMoeda(pedra.valor * 0.5)
      }
    };
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    // Atualiza a prévia a cada mudança, sem salvar (o <form> persiste entre renders)
    this.element.addEventListener("change", (ev) => {
      if (!ev.target.closest("[name]")) return;
      this.rascunho = this.#lerFormulario();
      this.render();
    });
  }

  /** Converte o formulário em um objeto de flags (só o que esta camada define). */
  #lerFormulario() {
    const f = this.element;
    const out = {};
    const sel = (nome) => f.querySelector(`[name="${nome}"]`)?.value;
    for (const c of ["densidade", "afinidade", "matriz", "pecadoTipo", "modo", "pericia", "periciaSecundaria"]) {
      const v = sel(c);
      if (v !== undefined && v !== HERDAR) out[c] = v;
    }
    const p = sel("pecado");
    if (p === "sim") out.pecado = true;
    else if (p === "nao") out.pecado = false;

    const b = sel("bonusManual");
    if (b !== undefined && b !== "") out.bonusManual = Number(b) || 0;

    const personalizar = f.querySelector(`[name="propsPersonalizadas"]`)?.checked;
    if (personalizar) {
      out.propriedades = Array.from(f.querySelectorAll(`[name="prop"]:checked`)).map(el => el.value);
    }
    return out;
  }

  static async #aoSalvar() {
    const info = lerEssencia(this.alvo);
    const doc = this.escopo === "token" ? info.tokenDoc : info.base;
    if (!doc) return;
    await gravarFlags(doc, this.#lerFormulario());
    ui.notifications.info(`Essência salva (${this.escopo === "token" ? "só este token" : "ficha base"}): ${info.actor?.name}`);
  }

  static async #trocarEscopo(event, target) {
    this.escopo = target.dataset.escopo;
    this.rascunho = null;
    this.render();
  }

  static async #limparEscopo() {
    const info = lerEssencia(this.alvo);
    const doc = this.escopo === "token" ? info.tokenDoc : info.base;
    if (!doc) return;
    await gravarFlags(doc, {});
    this.rascunho = null;
    ui.notifications.info(`Personalização removida (${this.escopo === "token" ? "só este token" : "ficha base"}).`);
    this.render();
  }
}

export function abrirEssencia(alvo) {
  if (!game.user.isGM) return ui.notifications.warn("Apenas o Mestre configura a essência das criaturas.");
  const info = lerEssencia(alvo);
  if (!info.actor) return ui.notifications.warn("Selecione uma criatura.");
  if (info.actor.type !== "npc") return ui.notifications.warn("A essência só é configurada em NPCs.");
  new JanelaEssencia(alvo).render(true);
}
