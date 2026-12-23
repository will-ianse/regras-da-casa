// =============================================================================
// Deslocamentos na lateral da ficha (parte "deslocamentos") — substitui o
// PF2e Speeds in Sidebar. Em português, em pés e metros, com o valor já com os
// efeitos (Fleet, armadura, condições) e o detalhe no tooltip; mostra também a
// montaria de quem está montado (ficha do grupo) e o deslocamento de viagem
// quando ele é diferente do terrestre.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

const TIPOS = [
  ["land", "Terrestre", "fa-person-running"],
  ["fly", "Voo", "fa-feather-pointed"],
  ["swim", "Natação", "fa-person-swimming"],
  ["climb", "Escalada", "fa-mountain"],
  ["burrow", "Escavação", "fa-water-ladder"]
];
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const metros = (pes) => (Math.round(Number(pes) * 0.3 * 10) / 10).toLocaleString("pt-BR");

/** Deslocamentos do ator: [{ chave, nome, icone, valor, base, detalhe }] */
export function deslocamentosDe(a) {
  const sp = a?.movement?.speeds ?? {};
  const out = [];
  for (const [k, nome, icone] of TIPOS) {
    const s = sp[k];
    const valor = Number(s?.value ?? s?.total ?? 0);
    if (!valor) continue;
    const mods = (s.modifiers ?? []).filter(m => m.enabled && m.modifier).map(m => `${m.label} ${m.modifier > 0 ? "+" : ""}${m.modifier}`);
    out.push({ chave: k, nome, icone, valor, base: Number(s.base ?? valor), detalhe: mods.join(", ") });
  }
  const viagem = Number(sp.travel?.value ?? 0);
  const terrestre = out.find(o => o.chave === "land")?.valor ?? 0;
  if (viagem && viagem !== terrestre) out.push({ chave: "travel", nome: "Viagem", icone: "fa-route", valor: viagem, base: Number(sp.travel.base ?? viagem), detalhe: "" });
  return out;
}

/** Montaria de quem está montado (pela ficha do grupo). */
function montariaDe(a) {
  for (const p of game.actors.filter(x => x.type === "party")) {
    const c = (p.getFlag(MODULO, "companheiros") ?? []).find(c => c.montado === a.id);
    const m = c ? game.actors.get(c.actorId) : null;
    if (m) return m;
  }
  return null;
}

function linha(d) {
  const dica = `${d.nome}: ${d.valor} pés (${metros(d.valor)} m)${d.base !== d.valor ? ` — base ${d.base}` : ""}${d.detalhe ? `<br>${esc(d.detalhe)}` : ""}`;
  return `<li data-tooltip="${esc(dica)}"${d.valor !== d.base ? ` class="${d.valor > d.base ? "mais" : "menos"}"` : ""}><i class="fa-solid ${d.icone}"></i><span class="v">${d.valor}</span><span class="u">pés</span></li>`;
}

function desenhar(app, html) {
  const a = app.actor;
  if (a?.type !== "character") return;
  const raiz = html instanceof HTMLElement ? html : html?.[0];
  const lado = raiz?.querySelector("aside.sidebar") ?? raiz?.querySelector(".sheet-body > aside") ?? raiz?.querySelector(".sidebar");
  if (!lado) return;
  lado.querySelectorAll(".rotr-desl").forEach(e => e.remove());
  const lista = deslocamentosDe(a);
  if (!lista.length) return;
  const m = montariaDe(a);
  const montado = m ? deslocamentosDe(m).filter(d => d.chave !== "travel") : [];
  const cab = document.createElement("header");
  cab.className = "rotr-desl";
  cab.textContent = "Deslocamento";
  const sec = document.createElement("section");
  sec.className = "rotr-desl rotr-desl-lista";
  sec.innerHTML = `<ul>${lista.map(linha).join("")}</ul>${m ? `<div class="rotr-desl-mont" data-tooltip="Montado (ficha do grupo)"><img src="${esc(m.img)}" alt=""> ${esc(m.name)}: <ul>${montado.map(linha).join("")}</ul></div>` : ""}`;
  lado.append(cab, sec);
}

export function registrarDeslocamentos() {
  Hooks.on("renderCharacterSheetPF2e", desenhar);
}

// ---- Régua colorida pelo número de ações (1 verde, 2 amarela, 3 vermelha, 4+ roxa) ------------
const ACAO_PARA_DESLOC = { walk: "land", crawl: "land", jump: "land", fly: "fly", swim: "swim", climb: "climb", burrow: "burrow" };
const corHex = (s, p) => { const n = Number.parseInt(String(s ?? p).replace("#", ""), 16); return Number.isFinite(n) ? n : Number.parseInt(p.replace("#", ""), 16); };

function corDaAcao(regua, waypoint) {
  const modo = game.settings.get(MODULO, "reguaCores");
  if (modo === "nao") return null;
  const token = regua.token, ator = token?.actor;
  if (!ator || !waypoint?.measurement) return null;
  if (modo === "combate" && !token.inCombat) return null;
  const sp = ator.movement?.speeds ?? {};
  const velocidade = Number(sp[ACAO_PARA_DESLOC[waypoint.action] ?? waypoint.action]?.value ?? sp.land?.value ?? 0);
  if (!velocidade) return null;
  const custo = Number(waypoint.measurement.cost ?? waypoint.measurement.distance ?? 0);
  const acoes = Math.max(1, Math.ceil(custo / velocidade));
  const cores = game.settings.get(MODULO, "reguaCoresLista") ?? "";
  const lista = String(cores).split(",").map(s => s.trim()).filter(Boolean);
  const padrao = ["#22c55e", "#eab308", "#ef4444", "#a855f7"];
  return corHex(lista[Math.min(acoes, 4) - 1], padrao[Math.min(acoes, 4) - 1]);
}

export function registrarReguaInit() {
  game.settings.register(MODULO, "reguaCores", {
    name: "Régua do movimento colorida pelas ações",
    hint: "Ao arrastar um token, o caminho muda de cor conforme as ações de movimento: 1ª verde, 2ª amarela, 3ª vermelha, 4ª roxa (pelo deslocamento do tipo de movimento usado).",
    scope: "world", config: true, type: String, default: "sempre",
    choices: { sempre: "Sempre", combate: "Só em combate", nao: "Não (cor do jogador)" }
  });
  game.settings.register(MODULO, "reguaCoresLista", {
    name: "Régua do movimento: cores das ações",
    hint: "Quatro cores separadas por vírgula, da 1ª à 4ª ação (ex.: #22c55e, #eab308, #ef4444, #a855f7).",
    scope: "world", config: true, type: String, default: "#22c55e, #eab308, #ef4444, #a855f7"
  });
  Hooks.once("setup", () => {
    const Base = CONFIG.Token.rulerClass;
    if (!Base) return;
    CONFIG.Token.rulerClass = class ReguaDaCasa extends Base {
      _getWaypointLabelContext(waypoint, state) { // "10 + 5 = 15 ft": o total com o terreno difícil
        const c = super._getWaypointLabelContext(waypoint, state), a = c?.cost?.additional;
        if (a?.total > 0) a.total = `${a.total} = ${waypoint.measurement.cost}`; return c;
      }
      _getGridHighlightStyle(waypoint, offset) {
        const s = super._getGridHighlightStyle(waypoint, offset);
        if (!s || s.alpha === 0) return s;
        const c = corDaAcao(this, waypoint);
        return c == null ? s : { ...s, color: c };
      }
      _getSegmentStyle(waypoint) {
        const s = super._getSegmentStyle(waypoint);
        if (!s || !s.width) return s;
        const c = corDaAcao(this, waypoint);
        return c == null ? s : { ...s, color: c };
      }
      _getWaypointStyle(waypoint) {
        const s = super._getWaypointStyle(waypoint);
        if (!s || !s.radius) return s;
        const c = corDaAcao(this, waypoint);
        return c == null ? s : { ...s, color: c };
      }
    };
  });
}
