// Guia para a IA — janela do Mestre: escolhe o que quer, escreve o pedido e copia tudo pronto.
import { MODULO } from "../essencia/config.js";
import { ligada } from "../partes.js";
import { GUIAS, montar } from "./textos.js";
const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const mostrados = () => GUIAS.filter(g => ligada(g.parte));

export function registrarGuiaIA() {
  game.settings.register(MODULO, "guiaIAMesa", { scope: "client", config: false, type: String, default: "" }); // só no computador do Mestre
  document.addEventListener("click", (e) => { const a = e.target.closest?.("[data-guia-ia]"); if (!a) return; e.preventDefault(); e.stopPropagation(); abrirGuiaIA(a.dataset.guiaIa); }, true);
}
/** Nomes que a IA precisa acertar: jogadores, pessoas e murais que já existem. */
async function contexto(id) {
  const l = [], jogadores = game.users.filter(u => !u.isGM).map(u => u.character ? `${u.name} (personagem: ${u.character.name})` : u.name);
  if (["npcs", "diarios", "missoes"].includes(id) && jogadores.length) l.push(`Jogadores: ${jogadores.join("; ")}.`);
  if (["npcs", "missoes", "loja"].includes(id) && ligada("conhecidos")) { const n = Object.values(game.settings.get(MODULO, "conhecidos")?.npcs ?? {}).map(x => x.nome).filter(Boolean).slice(0, 120); if (n.length) l.push(`Pessoas que já têm cartão: ${n.join("; ")}.`); }
  if (id === "missoes") { const m = (game.modules.get(MODULO).api.missoes?.murais?.() ?? []).filter(Boolean); if (m.length) l.push(`Murais: ${m.join("; ")}.`); }
  if (id === "lugares" && canvas.scene) l.push(`Mapa aberto: ${canvas.scene.navName || canvas.scene.name}.`);
  return l.join("\n");
}

class GuiaIA extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rotr-guia-ia", classes: ["rotr-guia-ia"], window: { title: "Guia para a IA", icon: "fa-solid fa-robot", resizable: true }, position: { width: Math.min(900, innerWidth - 40), height: Math.min(720, innerHeight - 60) } };
  qual = null; pedidos = {}; nomes = true;
  async montado(tudo = false) { const g = this.atual(); return montar(tudo ? mostrados().map(x => x.id) : [g.id], { mesa: game.settings.get(MODULO, "guiaIAMesa"), contexto: this.nomes && !tudo ? await contexto(g.id) : "", pedido: tudo ? "" : this.pedidos[g.id] ?? "" }); }
  atual() { const l = mostrados(); return l.find(g => g.id === this.qual) ?? l[0] ?? null; }
  async _renderHTML() {
    const l = mostrados(), g = this.atual(); if (!g) return `<p class="gi-vazio">Nenhuma parte ligada recebe texto de uma IA. Ligue Pessoas, Missões, Diário, Lojas, Livros ou Viagem em "Ligar e desligar partes".</p>`;
    return `<div class="gi"><nav>${l.map(x => `<a data-g="${x.id}" class="${x === g ? "on" : ""}"><i class="fa-solid ${x.icone}"></i> ${h(x.nome)}</a>`).join("")}<hr><button type="button" data-faz="tudo" data-tooltip="Copia as regras e todos os formatos de uma vez, para começar uma conversa ou um projeto"><i class="fa-solid fa-copy"></i> Copiar o guia inteiro</button></nav>
      <div class="gi-corpo"><h3>${h(g.nome)}</h3><ol><li>Escreva o que você quer e copie.</li><li>Cole numa conversa com a IA (Claude, ChatGPT, Gemini).</li><li>Copie o bloco que ela responder e cole em <b>${h(g.onde)}</b>.</li></ol>
        <label>O que você quer <small>fica no pedido, no fim do texto</small><textarea name="pedido" rows="3" placeholder="${h(g.pedido)}">${h(this.pedidos[g.id] ?? "")}</textarea></label>
        <label>Sobre a sua mesa <small>vale para todos; fica guardado só neste computador</small><textarea name="mesa" rows="3" placeholder="Ex.: mundo próprio, clima sombrio, grupo de 4 personagens de nível 3, a cidade principal é Vau Cinzento.">${h(game.settings.get(MODULO, "guiaIAMesa"))}</textarea></label>
        <label class="gi-marca"><input type="checkbox" name="nomes" ${this.nomes ? "checked" : ""}> Mandar junto os nomes que já existem aqui (jogadores, pessoas e murais), para ela acertar a grafia</label>
        <button type="button" class="forte" data-faz="copiar"><i class="fa-solid fa-copy"></i> Copiar para a IA</button>
        <details><summary>Ver o que será copiado</summary><pre>${h(await this.montado())}</pre></details></div></div>`;
  }
  _replaceHTML(r, c) { const a = c.querySelector("details")?.open, y = c.querySelector(".gi-corpo")?.scrollTop ?? 0; c.innerHTML = r; if (a) c.querySelector("details").open = true; const e = c.querySelector(".gi-corpo"); if (e) e.scrollTop = y; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element;
    el.addEventListener("change", async (e) => { const t = e.target; if (t.name === "pedido") this.pedidos[this.atual().id] = t.value; else if (t.name === "mesa") await game.settings.set(MODULO, "guiaIAMesa", t.value); else if (t.name === "nomes") this.nomes = t.checked; else return; const p = el.querySelector("pre"); if (p) p.textContent = await this.montado(); });
    el.addEventListener("click", async (e) => {
      const g = e.target.closest("[data-g]"), f = e.target.closest("[data-faz]")?.dataset.faz; if (g) { this.qual = g.dataset.g; return this.render(); } if (!f) return;
      const c = el.querySelector("[name=pedido]"), m = el.querySelector("[name=mesa]"); this.pedidos[this.atual().id] = c.value; if (m.value !== game.settings.get(MODULO, "guiaIAMesa")) await game.settings.set(MODULO, "guiaIAMesa", m.value);
      await game.clipboard.copyPlainText(await this.montado(f === "tudo")); ui.notifications.info(f === "tudo" ? "Guia inteiro copiado. Cole no começo da conversa com a IA." : "Copiado. Cole na conversa com a IA.");
    });
  }
}
let janela = null;
/** qual: abre direto num formato ("npcs", "missoes"…). */
export function abrirGuiaIA(qual = null) { if (!game.user.isGM) return; janela ??= new GuiaIA(); if (qual) janela.qual = qual; return janela.render({ force: true }); }
