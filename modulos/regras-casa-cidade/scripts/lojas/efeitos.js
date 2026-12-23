// =============================================================================
// Lojas — efeitos dos itens sem JSON: converte entre "linhas" simples do editor
// e as regras do PF2e (FlatModifier, TempHP, Resistance). Lógica pura + diálogo.
// =============================================================================

export const ALVOS = [
  ["acrobatics", "Acrobacia"], ["arcana", "Arcanismo"], ["athletics", "Atletismo"], ["crafting", "Manufatura"],
  ["deception", "Enganação"], ["diplomacy", "Diplomacia"], ["intimidation", "Intimidação"], ["medicine", "Medicina"],
  ["nature", "Natureza"], ["occultism", "Ocultismo"], ["performance", "Atuação"], ["religion", "Religião"],
  ["society", "Sociedade"], ["stealth", "Furtividade"], ["survival", "Sobrevivência"], ["thievery", "Ladroagem"],
  ["perception", "Percepção"], ["fortitude", "Fortitude"], ["reflex", "Reflexos"], ["will", "Vontade"],
  ["saving-throw", "Todos os salvamentos"], ["skill-check", "Todas as perícias"], ["ac", "CA"],
  ["attack-roll", "Ataques"], ["damage", "Dano"], ["land-speed", "Deslocamento"], ["initiative", "Iniciativa"]
];
export const TIPOS_BONUS = [["status", "status"], ["circumstance", "circunstância"], ["item", "item"]];
export const RESISTENCIAS = [["cold", "frio"], ["fire", "fogo"], ["electricity", "eletricidade"], ["acid", "ácido"], ["sonic", "sônico"], ["poison", "veneno"], ["mental", "mental"], ["bludgeoning", "concussão"], ["piercing", "perfuração"], ["slashing", "corte"], ["physical", "físico"]];
export const GRUPOS = [["refeicao", "Refeição (uma por vez)"], ["bebida", "Bebida (uma por vez)"], ["descanso", "Descanso"], ["banho", "Banho / cuidados"], ["", "Livre (acumula)"]];
/** Validade padrão "para levar", em horas, pelo grupo. */
export const VALIDADE_PADRAO = { refeicao: 24, bebida: 720, descanso: 0, banho: 0, "": 72 };

/** Regras do PF2e → linhas do editor. O que não couber vira linha "avançada" (mantida como está). */
export function linhasDeRegras(regras = []) {
  return regras.map(r => {
    if (r?.key === "FlatModifier" && ALVOS.some(([s]) => s === r.selector) && Number.isFinite(Number(r.value)))
      return { tipo: "bonus", alvo: r.selector, valor: Number(r.value), bonus: r.type ?? "status" };
    if (r?.key === "TempHP") {
      if (r.value === "@actor.level") return { tipo: "pv", valor: "nivel" };
      if (Number.isFinite(Number(r.value))) return { tipo: "pv", valor: Number(r.value) };
    }
    if (r?.key === "Resistance" && Number.isFinite(Number(r.value))) return { tipo: "resist", alvo: r.type, valor: Number(r.value) };
    return { tipo: "avancado", regra: r };
  });
}

/** Linhas do editor → regras do PF2e. Linhas vazias ou com valor 0 saem. */
export function regrasDeLinhas(linhas = []) {
  const out = [];
  for (const l of linhas) {
    if (l.tipo === "bonus" && l.alvo && Number(l.valor)) out.push({ key: "FlatModifier", selector: l.alvo, type: l.bonus || "status", value: Number(l.valor) });
    else if (l.tipo === "pv" && (l.valor === "nivel" || Number(l.valor) > 0)) out.push({ key: "TempHP", value: l.valor === "nivel" ? "@actor.level" : Number(l.valor) });
    else if (l.tipo === "resist" && l.alvo && Number(l.valor) > 0) out.push({ key: "Resistance", type: l.alvo, value: Number(l.valor) });
    else if (l.tipo === "avancado" && l.regra) out.push(l.regra);
  }
  return out;
}

/** Texto curto das regras ("+1 status em Diplomacia; PV temp. = nível"). */
export function resumoRegras(regras = []) {
  const nome = (s) => ALVOS.find(([x]) => x === s)?.[1] ?? s;
  return linhasDeRegras(regras).map(l => {
    if (l.tipo === "bonus") return `${l.valor > 0 ? "+" : ""}${l.valor} ${l.bonus === "circumstance" ? "circ." : l.bonus} em ${nome(l.alvo)}`;
    if (l.tipo === "pv") return `PV temporários ${l.valor === "nivel" ? "= nível" : l.valor}`;
    if (l.tipo === "resist") return `resistência ${l.valor} a ${RESISTENCIAS.find(([x]) => x === l.alvo)?.[1] ?? l.alvo}`;
    return "regra avançada";
  }).join("; ");
}

// ---- Diálogo (Foundry) ----------------------------------------------------------
const opcoes = (lista, sel) => lista.map(([v, n]) => `<option value="${v}" ${v === sel ? "selected" : ""}>${n}</option>`).join("");

function htmlLinha(l, i) {
  if (l.tipo === "avancado") return `<div class="le-ef-linha" data-i="${i}" data-tipo="avancado"><span class="le-ef-av">regra avançada: <code>${foundry.utils.escapeHTML(JSON.stringify(l.regra).slice(0, 80))}</code></span><button type="button" class="le-ef-tirar"><i class="fa-solid fa-xmark"></i></button></div>`;
  const tipoSel = `<select class="le-ef-tipo">${opcoes([["bonus", "Bônus/penalidade"], ["pv", "PV temporários"], ["resist", "Resistência"]], l.tipo)}</select>`;
  let campos = "";
  if (l.tipo === "bonus") campos = `<input type="number" class="le-ef-valor" value="${l.valor ?? 1}" step="1"> <select class="le-ef-bonus">${opcoes(TIPOS_BONUS, l.bonus ?? "status")}</select> em <select class="le-ef-alvo">${opcoes(ALVOS, l.alvo ?? "diplomacy")}</select>`;
  if (l.tipo === "pv") campos = `<select class="le-ef-pvmodo">${opcoes([["nivel", "= nível do personagem"], ["fixo", "valor fixo"]], l.valor === "nivel" ? "nivel" : "fixo")}</select> <input type="number" class="le-ef-valor" value="${l.valor === "nivel" ? "" : (l.valor ?? 5)}" min="0" ${l.valor === "nivel" ? "hidden" : ""}>`;
  if (l.tipo === "resist") campos = `<input type="number" class="le-ef-valor" value="${l.valor ?? 1}" min="0"> a <select class="le-ef-alvo">${opcoes(RESISTENCIAS, l.alvo ?? "cold")}</select>`;
  return `<div class="le-ef-linha" data-i="${i}" data-tipo="${l.tipo}">${tipoSel} ${campos}<button type="button" class="le-ef-tirar"><i class="fa-solid fa-xmark"></i></button></div>`;
}

function lerLinhas(el, antigas) {
  return [...el.querySelectorAll(".le-ef-linha")].map(d => {
    const tipo = d.dataset.tipo, v = d.querySelector(".le-ef-valor")?.value;
    if (tipo === "avancado") return antigas[Number(d.dataset.i)];
    if (tipo === "bonus") return { tipo, valor: Number(v) || 0, bonus: d.querySelector(".le-ef-bonus").value, alvo: d.querySelector(".le-ef-alvo").value };
    if (tipo === "pv") return { tipo, valor: d.querySelector(".le-ef-pvmodo").value === "nivel" ? "nivel" : (Number(v) || 0) };
    if (tipo === "resist") return { tipo, valor: Number(v) || 0, alvo: d.querySelector(".le-ef-alvo").value };
    return null;
  }).filter(Boolean);
}

/**
 * Abre o editor do efeito de um item da loja. Devolve { efeito } (efeito null = tirar) ou null (cancelou).
 * entrada: o item da loja (usa nome, efeito, paraLevar, validade).
 */
export async function editarEfeito(entrada, imgPadrao = "") {
  const h = foundry.utils.escapeHTML;
  const ef = entrada.efeito ?? {};
  let linhas = linhasDeRegras(ef.regras ?? []);
  if (!linhas.length && !entrada.efeito) linhas = [{ tipo: "bonus", alvo: "diplomacy", valor: 1, bonus: "status" }];
  const grupo = ef.grupo ?? "refeicao";
  const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
  const desenhar = (el) => {
    const caixa = el.querySelector(".le-ef-linhas");
    caixa.innerHTML = linhas.map(htmlLinha).join("");
  };
  const r = await foundry.applications.api.DialogV2.wait({
    window: { title: `Efeito — ${entrada.nome}`, icon: "fa-solid fa-star" }, classes: ["rotr-dlg", "le-ef"], position: { width: 620 },
    content: `<div class="le-ef-form">
      <div class="le-ef-topo">
        <label>Nome do efeito <input type="text" name="nome" value="${h(ef.nome ?? entrada.nome)}"></label>
        <label>Dura (horas) <input type="number" name="horas" value="${ef.horas ?? 8}" min="0" step="0.5"></label>
        <label>Grupo <select name="grupo">${opcoes(GRUPOS, grupo)}</select></label>
      </div>
      <label>Texto para os jogadores <input type="text" name="texto" value="${h(ef.texto ?? "")}" placeholder="ex.: Bem alimentado: +1 de status em Sobrevivência."></label>
      <div class="le-ef-linhas"></div>
      <button type="button" class="le-ef-mais"><i class="fa-solid fa-plus"></i> Mais um bônus</button>
      <div class="le-ef-topo">
        <label>Ícone <span class="le-ef-img"><input type="text" name="img" value="${h(ef.img ?? "")}" placeholder="${h(imgPadrao || "ícone da loja")}"><button type="button" class="le-ef-escolher"><i class="fa-solid fa-folder-open"></i></button></span></label>
      </div>
      <fieldset class="le-ef-levar"><legend><i class="fa-solid fa-bag-shopping"></i> Para levar</legend>
        <label class="le-marca"><input type="checkbox" name="paraLevar" ${entrada.paraLevar !== false ? "checked" : ""}> Pode pedir para levar (vira item com botão “Comer/Beber”)</label>
        <label class="le-marca"><input type="checkbox" name="levarSempre" ${entrada.levarSempre ? "checked" : ""}> Sempre para levar (garrafa, barril, marmita…)</label>
        <label>Rende quantas doses/porções <input type="number" name="doses" value="${entrada.doses ?? ""}" min="1" placeholder="1"></label>
        <label>Validade (horas do relógio do mundo; 0 = não estraga) <input type="number" name="validade" value="${entrada.validade ?? ""}" min="0" placeholder="${VALIDADE_PADRAO[grupo] ?? 24}"></label>
      </fieldset>
      <p class="rlc-dica">Efeitos do mesmo grupo se substituem (comer outra refeição troca o efeito da anterior). “Livre” acumula.</p>
    </div>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? dlg;
      desenhar(el);
      el.querySelector(".le-ef-mais").addEventListener("click", () => { linhas = lerLinhas(el, linhas); linhas.push({ tipo: "bonus", alvo: "diplomacy", valor: 1, bonus: "status" }); desenhar(el); });
      el.querySelector(".le-ef-linhas").addEventListener("click", (e) => {
        const b = e.target.closest(".le-ef-tirar"); if (!b) return;
        linhas = lerLinhas(el, linhas); linhas.splice(Number(b.closest(".le-ef-linha").dataset.i), 1); desenhar(el);
      });
      el.querySelector(".le-ef-linhas").addEventListener("change", (e) => {
        if (e.target.matches(".le-ef-tipo")) {
          linhas = lerLinhas(el, linhas);
          const i = Number(e.target.closest(".le-ef-linha").dataset.i);
          linhas[i] = { tipo: e.target.value, valor: e.target.value === "pv" ? "nivel" : 1 };
          desenhar(el);
        } else if (e.target.matches(".le-ef-pvmodo")) {
          e.target.parentElement.querySelector(".le-ef-valor").hidden = e.target.value === "nivel";
        }
      });
      el.querySelector(".le-ef-escolher").addEventListener("click", () => {
        const c = el.querySelector("[name=img]");
        new FP({ type: "image", current: c.value, callback: (p) => { c.value = p; } }).render(true);
      });
    },
    buttons: [
      { action: "ok", label: "Salvar efeito", icon: "fa-solid fa-floppy-disk", default: true, callback: (e, b, dlg) => {
        const f = b.form.elements, el = dlg.element ?? dlg;
        const regras = regrasDeLinhas(lerLinhas(el, linhas));
        const efeito = { nome: f.nome.value.trim() || entrada.nome, texto: f.texto.value.trim(), horas: Math.max(0, Number(f.horas.value) || 0), grupo: f.grupo.value || undefined, regras };
        if (f.img.value.trim()) efeito.img = f.img.value.trim();
        if (!efeito.grupo) delete efeito.grupo;
        const v = f.validade.value;
        const d = Number(f.doses.value);
        return { efeito, paraLevar: f.paraLevar.checked, levarSempre: f.levarSempre.checked, doses: d > 1 ? d : null, validade: v === "" ? null : Math.max(0, Number(v)) };
      } },
      ...(entrada.efeito ? [{ action: "tirar", label: "Tirar o efeito", icon: "fa-solid fa-trash", callback: () => ({ efeito: null }) }] : [])
    ],
    rejectClose: false
  });
  return r && typeof r === "object" ? r : null;
}
