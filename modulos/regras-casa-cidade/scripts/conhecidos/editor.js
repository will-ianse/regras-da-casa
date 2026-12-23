// =============================================================================
// Conhecidos — editor do cartão (Mestre)
// Textos, imagem, atitude, área e quem conhece em que nível.
// =============================================================================

import { todasLojas } from "../lojas/dados.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { NIVEIS, ATITUDES, lerNPC, todosNPCs, jogadores, npcNovo, importarDaFicha, salvarNPC, salvarNPCs, areasUsadas, categoriasUsadas, galeria, ocultaDe, tirarMortoDoNome } from "./dados.js";

const SEM_IMAGEM = "icons/svg/mystery-man.svg";

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

export class EditorCartao extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(npcId, options = {}) {
    super(foundry.utils.mergeObject({ id: `rotr-editor-cartao-${npcId}` }, options));
    this.npcId = npcId;
    this.actor = game.actors.get(npcId) ?? null;
    const atual = lerNPC(npcId);
    this.novo = !atual;
    this.rascunho = foundry.utils.deepClone(atual ?? npcNovo(npcId, this.actor));
    this.rascunho.revelado ??= { todos: false, nivelTodos: -1, usuarios: {} };
    this.rascunho.revelado.usuarios ??= {};
    this.rascunho.imagensExtras ??= [];
    this.rascunho.imagensOcultas ??= [];
    this.rascunho.categoria ??= "";
    this.rascunho.categorias2 ??= [];
    this.rascunho.relacoes ??= [];
    this.rascunho.loja ??= { paginaUuid: "", paginaNome: "", atorUuid: "", atorNome: "", liberar: true };
    this.sujo = this.novo;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rotr-essencia", "rotr-editor-cartao"],
    window: { title: "Editar cartão", icon: "fa-solid fa-pen", resizable: true },
    position: { width: 640, height: Math.min(window.innerHeight - 60, 760) },
    actions: {
      importar: EditorCartao.#importar,
      escolherImagem: EditorCartao.#escolherImagem,
      addImagem: EditorCartao.#addImagem,
      ocultarImagem: EditorCartao.#ocultarImagem,
      addLaco: EditorCartao.#addLaco,
      remLaco: EditorCartao.#remLaco,
      moverLaco: EditorCartao.#moverLaco,
      limparLoja: EditorCartao.#limparLoja,
      tirarVinculo: EditorCartao.#tirarVinculo,
      remImagem: EditorCartao.#remImagem,
      abrirFicha: EditorCartao.#abrirFicha,
      salvar: EditorCartao.#salvar,
      esquecer: EditorCartao.#esquecer,
      verCartao: EditorCartao.#verCartao
    }
  };

  static PARTS = { main: { template: `modules/regras-casa-cidade/templates/conhecidos-editor.hbs`, scrollable: [".ec-corpo"] } };

  get title() { return `Editar cartão — ${this.rascunho.nome}${this.sujo ? " (não salvo)" : ""}`; }

  async _prepareContext() {
    const r = this.rascunho;
    const opcoesNivel = (valor) => [{ v: "-1", rotulo: "— não conhece —", sel: valor == null || valor < 0 },
      ...NIVEIS.map((rotulo, i) => ({ v: String(i), rotulo, sel: valor === i }))];
    return {
      r, novo: this.novo, sujo: this.sujo, temFicha: !!this.actor,
      atitudes: Object.entries(ATITUDES).map(([id, nome]) => ({ id, nome, sel: id === r.atitude })),
      areas: areasUsadas(),
      categorias: categoriasUsadas(),
      cat2: (r.categorias2 ?? []).join(", "),
      fotos: this.#fotos(),
      lacos: r.relacoes.map((l, i) => ({ ...l, i, opcoes: this.#alvos(l.alvo) })),
      loja: r.loja,
      catalogos: todasLojas().map(c => ({ id: c.id, nome: c.nome, sel: c.id === r.loja?.catalogo })),
      todos: opcoesNivel(r.revelado.todos ? r.revelado.nivelTodos : -1),
      porJogador: jogadores().map(u => ({ id: u.id, nome: u.name, opcoes: opcoesNivel(r.revelado.usuarios[u.id]), intimidade: r.intimidade?.[u.id] ?? "" }))
    };
  }

  /** Galeria do editor: a 1ª é a principal. Num PC a principal vem da ficha (fica fixa). */
  #fotos() {
    const r = this.rascunho, nome = (id) => game.users.get(id)?.name ?? "?";
    return galeria(r).filter(src => src !== SEM_IMAGEM || r.imagensExtras.length).map((src, i) => {
      const o = i > 0 ? ocultaDe(r, src) : null;
      return {
        src, i, n: i + 1, principal: i === 0, oculta: !!o,
        quem: o ? ((o.usuarios ?? []).map(nome).join(", ") || "só o Mestre") : "",
        arrastavel: !(r.pc && i === 0), removivel: !(r.pc && i === 0)
      };
    });
  }

  /** Grava a galeria de volta: 1ª = principal, resto = extras; a principal nunca fica escondida. */
  #definirGaleria(lista) {
    const r = this.rascunho;
    lista = [...new Set(lista.filter(Boolean))];
    r.img = lista[0] ?? SEM_IMAGEM;
    r.imagensExtras = lista.slice(1);
    r.imagensOcultas = (r.imagensOcultas ?? []).filter(o => r.imagensExtras.includes(o.src));
    this.sujo = true;
    this.render();
  }

  /** Alvos possíveis de um laço: personagens dos jogadores e NPCs do registro. */
  #alvos(sel) {
    const pcs = game.actors.filter(a => a.type === "character" && a.hasPlayerOwner).map(a => ({ v: `pc:${a.id}`, nome: a.name, grupo: "pc" }));
    const npcs = Object.values(todosNPCs()).filter(n => n.id !== this.npcId && !n.pc).map(n => ({ v: `npc:${n.id}`, nome: n.nome, grupo: "npc" }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const marca = (l) => l.map(o => ({ ...o, sel: o.v === sel }));
    return { pcs: marca(pcs), npcs: marca(npcs) };
  }

  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    // Loja: soltar uma página/diário ou um ator (mercador) nos campos
    this.element.addEventListener("dragover", (ev) => { if (ev.target.closest?.("[data-soltar]")) ev.preventDefault(); });
    this.element.addEventListener("drop", async (ev) => {
      const zona = ev.target.closest?.("[data-soltar]");
      if (!zona) return;
      ev.preventDefault();
      let dados;
      try { dados = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      const doc = dados?.uuid ? await fromUuid(dados.uuid) : null;
      if (!doc) return ui.notifications.warn("Não reconheci o que foi solto.");
      const loja = this.rascunho.loja;
      if (zona.dataset.soltar === "pagina") {
        if (!["JournalEntry", "JournalEntryPage"].includes(doc.documentName)) return ui.notifications.warn("Solte aqui um diário ou uma página de diário.");
        loja.paginaUuid = doc.uuid; loja.paginaNome = doc.documentName === "JournalEntryPage" ? `${doc.parent.name} › ${doc.name}` : doc.name;
      } else {
        if (doc.documentName !== "Actor") return ui.notifications.warn("Solte aqui a ficha (ator) da loja.");
        loja.atorUuid = doc.uuid; loja.atorNome = doc.name;
      }
      this.sujo = true; this.render();
    });
    // Arrastar as imagens para mudar a ordem (soltar na 1ª torna a principal)
    let de = null;
    this.element.addEventListener("dragstart", (ev) => {
      const a = ev.target.closest?.("[data-foto]");
      if (!a) return;
      de = Number(a.dataset.foto);
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("text/plain", `rotr-foto-${de}`);
    });
    this.element.addEventListener("dragover", (ev) => { if (de != null && ev.target.closest?.("[data-foto]")) ev.preventDefault(); });
    this.element.addEventListener("drop", (ev) => {
      const a = ev.target.closest?.("[data-foto]");
      if (de == null || !a) return;
      ev.preventDefault();
      ev.stopPropagation();
      const para = Number(a.dataset.foto), lista = galeria(this.rascunho);
      const origem = de; de = null;
      if (para === origem) return;
      if (this.rascunho.pc && (para === 0 || origem === 0)) return ui.notifications.warn("Num personagem de jogador a imagem principal vem da ficha.");
      lista.splice(para, 0, lista.splice(origem, 1)[0]);
      this.#definirGaleria(lista);
    });
    this.element.addEventListener("dragend", () => { de = null; });
    this.element.addEventListener("change", (ev) => {
      const el = ev.target, r = this.rascunho;
      if (el.name === "nivelTodos") {
        const v = Number(el.value);
        r.revelado.todos = v >= 0; r.revelado.nivelTodos = v;
      } else if (el.dataset.nivelUsuario) {
        const v = Number(el.value);
        if (v < 0) delete r.revelado.usuarios[el.dataset.nivelUsuario];
        else r.revelado.usuarios[el.dataset.nivelUsuario] = v;
      } else if (el.dataset.intimidadeUsuario) {
        r.intimidade ??= {};
        const v = el.value === "" ? null : Math.max(0, Math.min(10, Math.round(Number(el.value) || 0)));
        if (v == null) delete r.intimidade[el.dataset.intimidadeUsuario]; else r.intimidade[el.dataset.intimidadeUsuario] = v;
      } else if (el.name === "morto") {
        r.morto = el.checked;
        if (r.morto) { r.nome = tirarMortoDoNome(r.nome).nome; if (r.apelido) r.apelido = tirarMortoDoNome(r.apelido).nome; }
      } else if (el.name === "silhueta") {
        r.silhueta = el.checked;
      } else if (el.name === "apelido") {
        r.apelido = el.value.trim();
      } else if (el.name === "apelidoAte") {
        r.apelidoAte = Number(el.value);
      } else if (el.dataset.laco != null) {
        const l = r.relacoes[Number(el.dataset.laco)];
        if (el.dataset.campoLaco === "intimo") l.intimo = el.checked;
        else l[el.dataset.campoLaco] = el.value;
      } else if (el.name === "categorias2Texto") {
        r.categorias2 = [...new Set(el.value.split(",").map(c => c.trim()).filter(c => c && c !== r.categoria))];
      } else if (el.name === "lojaCatalogo") {
        r.loja.catalogo = el.value;
      } else if (el.name === "lojaLiberar") {
        r.loja.liberar = el.checked;
      } else if (el.name && el.name in r) {
        r[el.name] = el.value;
      } else return;
      this.sujo = true;
      this.render();
    });
  }

  static async #importar() {
    if (!this.actor) return ui.notifications.warn("Este NPC não tem ficha no mundo.");
    const ok = await DialogV2.confirm({
      window: { title: "Importar da ficha" },
      content: "<p>Substituir nome, imagem, título, aparência, personalidade e história pelo que está nas Notas da ficha?</p><p><small>Lê os parágrafos que começam com <b>Aparência:</b>, <b>Personalidade:</b> (Notas) e <b>História:</b> / <b>Família:</b> (Notas privadas). Táticas ficam de fora.</small></p>"
    });
    if (!ok) return;
    Object.assign(this.rascunho, importarDaFicha(this.actor));
    this.sujo = true;
    this.render();
  }

  static #escolherImagem() {
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "image", current: this.rascunho.img || "", callback: (c) => {
      const lista = galeria(this.rascunho).filter(s => s !== c);
      lista[0] = c;   // troca a principal; a antiga sai (use "Adicionar imagem" para guardar as duas)
      this.#definirGaleria(lista);
    } }).render(true);
  }

  static #addImagem() {
    const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    new FP({ type: "image", current: "", callback: (c) => {
      const lista = galeria(this.rascunho).filter(s => s !== SEM_IMAGEM);
      if (lista.includes(c)) return ui.notifications.warn("Essa imagem já está no cartão.");
      this.#definirGaleria([...lista, c]);
    } }).render(true);
  }

  static #remImagem(ev, alvo) {
    const lista = galeria(this.rascunho), i = Number(alvo.dataset.i);
    if (this.rascunho.pc && i === 0) return;
    lista.splice(i, 1);
    this.#definirGaleria(lista);
  }

  /** Esconder uma imagem (não a principal) de alguns jogadores: marca quem pode ver. */
  static async #ocultarImagem(ev, alvo) {
    const r = this.rascunho, src = galeria(r)[Number(alvo.dataset.i)];
    if (!src || src === r.img) return;
    const o = ocultaDe(r, src);
    const esc = foundry.utils.escapeHTML;
    const linhas = jogadores().map(u => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="u" value="${u.id}" ${o?.usuarios?.includes(u.id) ? "checked" : ""}> ${esc(u.name)}</label>`).join("");
    const res = await DialogV2.wait({
      window: { title: "Quem vê esta imagem" },
      content: `<div style="display:flex;gap:12px"><img src="${esc(src)}" style="width:90px;height:120px;object-fit:cover;object-position:top;border-radius:4px">
        <div style="display:flex;flex-direction:column;gap:4px"><p style="margin:0">Escondida: só veem os marcados (e o Mestre).</p>${linhas || "<p><i>Nenhum jogador no mundo.</i></p>"}</div></div>`,
      buttons: [
        { action: "todos", label: "Todos que conhecem veem", icon: "fa-solid fa-eye", callback: () => ({ todos: true }) },
        { action: "esconder", label: "Esconder (só os marcados)", icon: "fa-solid fa-eye-slash", default: true,
          callback: (e, botao) => ({ usuarios: [...botao.form.querySelectorAll('input[name="u"]:checked')].map(i => i.value) }) }
      ],
      rejectClose: false
    });
    if (!res) return;
    r.imagensOcultas = (r.imagensOcultas ?? []).filter(x => x.src !== src);
    if (!res.todos) r.imagensOcultas.push({ src, usuarios: res.usuarios });
    this.sujo = true; this.render();
  }

  static #addLaco() { this.rascunho.relacoes.push({ alvo: "", rotulo: "", intimo: false }); this.sujo = true; this.render(); }
  static #moverLaco(ev, alvo) {
    const l = this.rascunho.relacoes, i = Number(alvo.dataset.i), j = i + Number(alvo.dataset.dir);
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    this.sujo = true; this.render();
  }

  static #remLaco(ev, alvo) { this.rascunho.relacoes.splice(Number(alvo.dataset.i), 1); this.sujo = true; this.render(); }
  static #limparLoja() { this.rascunho.loja = { paginaUuid: "", paginaNome: "", atorUuid: "", atorNome: "", liberar: true }; this.sujo = true; this.render(); }

  /** Tira só a página ou só a ficha da loja (o resto do vínculo fica). */
  static #tirarVinculo(ev, alvo) {
    ev.stopPropagation();
    const l = this.rascunho.loja;
    if (alvo.dataset.qual === "pagina") { l.paginaUuid = ""; l.paginaNome = ""; }
    else { l.atorUuid = ""; l.atorNome = ""; }
    this.sujo = true; this.render();
  }

  static #abrirFicha() { this.actor?.sheet?.render(true); }

  static async #salvar() {
    this.rascunho.relacoes = this.rascunho.relacoes.filter(l => l.alvo);
    await salvarNPC(this.rascunho);
    await liberarLoja(this.rascunho);
    this.novo = false; this.sujo = false;
    ui.notifications.info(`${this.rascunho.nome}: cartão salvo.`);
    this.render();
  }

  static async #esquecer() {
    if (this.novo) return this.close();
    const ok = await DialogV2.confirm({
      window: { title: "Remover dos conhecidos" },
      content: `<p>Remover <b>${foundry.utils.escapeHTML?.(this.rascunho.nome) ?? this.rascunho.nome}</b> dos conhecidos? Os jogadores deixam de ver o cartão. A ficha do NPC não é alterada.</p>`
    });
    if (!ok) return;
    await salvarNPCs({ [this.npcId]: null });
    this.close();
  }

  static async #verCartao() {
    if (this.sujo) { await salvarNPC(this.rascunho); await liberarLoja(this.rascunho); }
    this.novo = false; this.sujo = false;
    const { abrirCartao } = await import("./cartao.js");
    abrirCartao(this.npcId);
    this.render();
  }
}

/** Dá aos jogadores acesso de leitura à página da loja (se marcado). */
async function liberarLoja(n) {
  if (!n.loja?.liberar || !n.loja.paginaUuid) return;
  const doc = await fromUuid(n.loja.paginaUuid);
  if (!doc) return;
  const { LIMITED, OBSERVER } = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  if (doc.documentName === "JournalEntryPage") {
    if ((doc.ownership.default ?? -1) < OBSERVER) await doc.update({ "ownership.default": OBSERVER });
    const entrada = doc.parent;
    if ((entrada.ownership.default ?? 0) < LIMITED) await entrada.update({ "ownership.default": LIMITED });
  } else if ((doc.ownership.default ?? 0) < OBSERVER) {
    await doc.update({ "ownership.default": OBSERVER });
  }
}

export function abrirEditorCartao(npcId) {
  if (!game.user.isGM) return;
  const existente = foundry.applications.instances?.get(`rotr-editor-cartao-${npcId}`);
  if (existente) return existente.render({ force: true });
  if (!lerNPC(npcId) && !game.actors.get(npcId)) return ui.notifications.warn("NPC não encontrado.");
  new EditorCartao(npcId).render({ force: true });
}
