// =============================================================================
// Cores do PF2e HUD e ícones de ação. Substitui o PF2e HUD Colors e o PF2E Smart
// Action Icons. O ícone muda só na tela: nada é gravado nas fichas, e quem tem
// arte própria continua com ela.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { iconeDaAcao, TEMAS, variaveisDoTema, faixaDeVida } from "./hud-regras.js";

const ler = (k) => { try { return game.settings.get(MODULO, k); } catch { return null; } };
const RARIDADES = ["uncommon", "rare", "unique"];

export function registrarHudInit() {
  const r = (k, o) => game.settings.register(MODULO, k, { config: true, ...o });
  r("iconesAcao", { name: "Ícones de ação pelo custo", hint: "Ação ou talento sem arte própria aparece com o símbolo do custo (1, 2 ou 3 ações, reação, livre, passiva). Muda só na tela; a ficha não é alterada.", scope: "world", type: Boolean, default: true, requiresReload: true });
  r("hudTema", { name: "Tema do PF2e HUD", hint: "Cores do painel, das barras laterais e das dicas do PF2e HUD. Cada um escolhe o seu.", scope: "client", type: String, choices: Object.fromEntries(Object.entries(TEMAS).map(([k, t]) => [k, t.nome])), default: "noite", onChange: aplicar });
  r("hudIcones", { name: "PF2e HUD: ícones coloridos", hint: "Coração pela vida que resta, salvaguardas, Percepção, barras e botões, cada um com a sua cor.", scope: "client", type: Boolean, default: true, onChange: aplicar });
  r("hudBotoes", { name: "PF2e HUD: botões de ataque e dano coloridos", hint: "Ataque, dano, crítico e ações auxiliares em cores diferentes; o que está ligado fica aceso.", scope: "client", type: Boolean, default: true, onChange: aplicar });
  Hooks.on("renderApplicationV2", aoDesenhar);
}
/** No setup, antes de as fichas serem preparadas. */
export function registrarIconesSetup() {
  if (!ler("iconesAcao")) return;
  for (const tipo of ["action", "feat"]) {
    const proto = CONFIG.PF2E?.Item?.documentClasses?.[tipo]?.prototype; if (!proto || Object.hasOwn(proto, "_rotrIcone")) continue;
    const antes = proto.prepareBaseData; Object.defineProperty(proto, "_rotrIcone", { value: true });
    proto.prepareBaseData = function () {
      const r = antes.apply(this, arguments), nova = iconeDaAcao(this._source.img, this.system.actionType?.value, this.system.actions?.value);
      if (nova) this.img = nova;
      return r;
    };
  }
}
/** O PF2e HUD Colors ligado ao mesmo tempo manda; o nosso espera ele sair. */
const podeColorir = () => game.modules.get("pf2e-hud")?.active && !game.modules.get("pf2e-hud-colors")?.active;
export function aplicar() {
  const ok = podeColorir(), tema = ok ? ler("hudTema") ?? "padrao" : "padrao", b = document.body;
  for (const n of ["fundo", "fundo2", "borda", "titulo", "texto", "destaque", "ataque", "dano", "auxiliar"]) b.style.removeProperty(`--rh-${n}`);
  for (const [k, v] of Object.entries(variaveisDoTema(tema))) b.style.setProperty(k, v);
  b.classList.toggle("rotr-hud-tema", !!TEMAS[tema]?.cores); b.classList.toggle("rotr-hud-icones", !!(ok && ler("hudIcones"))); b.classList.toggle("rotr-hud-botoes", !!(ok && ler("hudBotoes")));
}
export function registrarHudReady() {
  aplicar(); for (const app of foundry.applications.instances.values()) aoDesenhar(app);
  return { aplicar };
}
function aoDesenhar(app) {
  const el = app?.element; if (!(el instanceof HTMLElement) || !el.id?.startsWith("pf2e-hud") || !podeColorir()) return;
  for (const s of el.querySelectorAll('[data-section="hp"]')) { const i = s.querySelector("input"); if (i) s.dataset.rotrVida = faixaDeVida(Number(i.value), Number(i.max || s.querySelector(".max")?.textContent)); }
  if (el.id === "pf2e-hud-sidebar" && el.dataset.type === "spells") raridades(el);
}
/** Nome da magia na cor da raridade. */
function raridades(el) {
  const atores = [...new Set([...(canvas?.tokens?.controlled ?? []).map(t => t.actor), game.user.character, ...game.actors])].filter(Boolean);
  for (const l of el.querySelectorAll(".item[data-item-id]")) {
    const a = l.querySelector('.name > a[data-action="item-description"]'); if (!a) continue;
    const item = atores.map(x => x.items.get(l.dataset.itemId)).find(Boolean), rar = item?.system?.traits?.rarity;
    a.classList.remove(...RARIDADES.map(x => `rarity-${x}`)); if (RARIDADES.includes(rar)) a.classList.add(`rarity-${rar}`);
  }
}
