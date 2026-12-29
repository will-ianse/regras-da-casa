// =============================================================================
// Painel na ficha do item: números, estado, material e grau (Mestre escolhe)
// =============================================================================

import { MOD, NOME_GRAU, NOME_FAMILIA, ORDEM_GRAU, NOME_CATEGORIA, NOME_MULT, ELEMENTOS, esc, elemento } from "./constantes.js";
import { ler, gerenciado, runas, categoriaComMotivo } from "./calculo.js";
import { tabela, material, materialAutomatico, nomeMaterial, origemMaterial } from "./materiais.js";
import { analisarRunas, textoLimite, nomeRuna } from "./runas.js";
import { escolhaDoItem, textoMaterial } from "./efeitos-materiais.js";
import { CalculadoraForja } from "./forja.js";
import { INFO } from "./compendio.js";
import { danificar, reparar, definirPV, definirPVTemp } from "./estado.js";
import { repararComPericia, atividadeBemCuidado } from "./atividades.js";

const { DialogV2 } = foundry.applications.api;

const abertos = new Set();   // painéis de origem abertos (sobrevive ao redesenho da ficha)
const sinal = (n) => (n >= 0 ? `+${n}` : `${n}`);
const RUNA_2 = { weapon: ["", "golpe", "golpe maior", "golpe superior", "golpe mítico"], armor: ["", "resiliente", "resiliente maior", "resiliente superior", "resiliente mítico"] };
const REFORCO = ["", "menor", "inferior", "moderado", "maior", "superior", "supremo"];

/** D3 — painel com a origem dos números (Mestre e dono do item). */
/** Linha visível: runas com a estrela do crítico (Inscrição Perfeita / Runa Assentada). Mestre clica para marcar. */
function linhaRunasCritico(item, d) {
  if (!["weapon", "armor", "shield"].includes(item.type)) return "";
  const gm = game.user.isGM;
  const perf = item.getFlag(MOD, "runasPerfeitas") ?? [], assent = item.getFlag(MOD, "runasAssentadas") ?? [];
  const runasSrc = item._source?.system?.runes ?? {};
  const chavesFund = item.type === "weapon" ? ["potency", "striking"] : item.type === "armor" ? ["potency", "resilient"] : ["reinforcing"];
  const itens = [];
  for (const k of chavesFund) if ((runasSrc[k] ?? 0) > 0) itens.push({ tipo: "assentada", v: k, nome: NOME_FUND_CHAVE[k], on: assent.includes(k), dica: "Runa Assentada: transferir sem custo e sem teste" });
  for (const sl of runasSrc.property ?? []) if (sl) itens.push({ tipo: "perfeita", v: sl, nome: nomeRuna(item, sl), on: perf.includes(sl),
    dica: `Inscrição Perfeita: ${d.estado === "quebrado" ? "ativa mesmo com o item Quebrado" : "segue ativa se o item quebrar"}` });
  if (!itens.length || (!gm && !item.isOwner && !itens.some(i => i.on))) return "";
  const html = itens.filter(i => gm || i.on).map(i => gm
    ? `<a class="rdp-runa-crit ${i.on ? "on" : ""}" data-rdp="${i.tipo}" data-${i.tipo === "perfeita" ? "slug" : "chave"}="${esc(i.v)}" data-tooltip="${i.on ? `${i.dica}. Clique para tirar.` : `Marcar: ${i.dica} (crítico na forja)`}"><i class="fa-${i.on ? "solid" : "regular"} fa-star"></i> ${esc(i.nome)}</a>`
    : `<span class="rdp-runa-crit on" data-tooltip="${i.dica}"><i class="fa-solid fa-star"></i> ${esc(i.nome)}</span>`).join(" ");
  const nome = gm || item.isOwner ? ` <a class="rdp-runa-crit" data-rdp="nome" data-tooltip="Mostrar as runas junto do nome próprio deste item"><i class="fa-regular fa-${item.getFlag(MOD, "nomeSimples") ? "square" : "square-check"}"></i> no nome</a>` : "";
  return `<div class="rdp-efeitos rdp-perfeita"><strong>Runas:</strong> ${html}${nome}</div>`;
}

const NOME_FUND_CHAVE = { potency: "potência", striking: "golpe", resilient: "resiliente", reinforcing: "reforço" };

function detalhes(item, d) {
  const linhas = [];
  const li = (rotulo, valor) => linhas.push(`<tr><th>${rotulo}</th><td>${valor}</td></tr>`);
  if (d.oficial) {
    li("Escudo Robusto", `valores oficiais do PF2e: Dureza ${d.durezaPlena}, PV ${d.max}, LQ ${d.lq}`);
  } else {
    const m = d.material;
    li("Material", `${esc(nomeMaterial(m))} · ${esc(NOME_FAMILIA[m.familia] ?? m.familia)}${m.comum ? " · comum" : ""} <span class="rdp-de">(${esc(origemMaterial(item))})</span>`);
    li("Dureza do material", `${d.base} <span class="rdp-de">(${d.usaItem ? "“item”: armadura / Escudo-Torre" : "“fina”: armas e escudos comuns"})</span>`);
    const r = runas(item);
    let runasTxt;
    if (item.type === "shield") runasTxt = r.estagio ? `Reforço ${REFORCO[r.estagio]} → estágio ${r.estagio}` : "sem Runa de Reforço";
    else if (!r.potencia && !r.segunda) runasTxt = "sem runas fundamentais (mundano)";
    else runasTxt = `+${r.potencia}${r.segunda ? ` ${RUNA_2[item.type][r.segunda]}` : ""} → estágio ${r.estagio}`;
    const assent = item.getFlag(MOD, "runasAssentadas") ?? [];
    const chavesFund = item.type === "weapon" ? ["potency", "striking"] : item.type === "armor" ? ["potency", "resilient"] : ["reinforcing"];
    const estrelas = chavesFund.filter(k => (item.system.runes?.[k] ?? 0) > 0).map(k => {
      const on = assent.includes(k);
      return game.user.isGM
        ? `<a data-rdp="assentada" data-chave="${k}" data-tooltip="${on ? "Runa Assentada (crítico): transferir sem custo e sem teste. Clique para tirar." : `Marcar ${NOME_FUND_CHAVE[k]} como Runa Assentada`}"><i class="fa-${on ? "solid" : "regular"} fa-star rdp-estrela"></i> ${NOME_FUND_CHAVE[k]}</a>`
        : on ? `<i class="fa-solid fa-star rdp-estrela"></i> ${NOME_FUND_CHAVE[k]} assentada` : "";
    }).filter(Boolean).join(" ");
    li("Runas fundamentais", `${runasTxt}${r.estagio ? ` → ${sinal(d.bonusBruto)}` : ""}${estrelas ? ` <span class="rdp-estrelas">${estrelas}</span>` : ""}`);
    if (d.estagio) li("Teto do grau", d.travado
      ? `<span class="rdp-trava"><i class="fa-solid fa-lock"></i> grau ${NOME_GRAU[m.grau]} para em ${sinal(d.teto)} — usa ${sinal(d.bonus)}</span>`
      : `grau ${NOME_GRAU[m.grau]} aceita até ${sinal(d.teto)} — usa ${sinal(d.bonus)}`);
    const cat = categoriaComMotivo(item);
    li("Tipo", `${NOME_CATEGORIA[d.categoria]} ${NOME_MULT[d.mult] ?? `×${d.mult}`} <span class="rdp-de">(${esc(cat.motivo)})</span>`);
    li("Dureza", `⌊(${d.base} ${sinal(d.bonus)}) ${NOME_MULT[d.mult] ?? `×${d.mult}`}⌋ = <b>${d.durezaPlena}</b>`);
    li("PV e LQ", `${d.durezaPlena} × ${d.magico ? "8 (tem runa fundamental)" : "4 (mundano)"} = <b>${d.max}</b> · LQ ${d.lq}`);
  }
  if (d.dureza !== d.durezaPlena) li("No estado atual", `${d.rotulo}: Dureza <b>${d.dureza}</b>`);
  if (d.pvTemp) li("Bem cuidado", `${d.pvTemp} PV temporários`);
  const perf = item.getFlag(MOD, "runasPerfeitas") ?? [], assent = item.getFlag(MOD, "runasAssentadas") ?? [];
  if (perf.length) li("Inscrição Perfeita", `${perf.map(sl => esc(nomeRuna(item, sl))).join(", ")} <span class="rdp-de">— funciona mesmo com o item Quebrado</span>`);
  if (assent.length) li("Runa Assentada", `${assent.map(k => esc(NOME_FUND_CHAVE[k] ?? k)).join(", ")} <span class="rdp-de">— transferir sai sem custo e sem teste</span>`);
  if (!d.oficial) li("Encaixe Sublime", item.getFlag(MOD, "sublime")
    ? `<b><i class="fa-solid fa-star"></i> sim</b> — CD −2 em Reparar e Bem cuidado (crítico na forja)`
    : `não <span class="rdp-de">(vem de um sucesso crítico na forja)</span>`);
  const a = analisarRunas(item);
  if (a.runas.length) {
    const perfeitas = item.getFlag(MOD, "runasPerfeitas") ?? [];
    const gmAqui = game.user.isGM;
    li("Runas de propriedade", `${a.runas.map(x => { const p = perfeitas.includes(x.slug); return `<span class="${x.acima ? "rdp-trava" : ""}">${gmAqui ? `<a data-rdp="perfeita" data-slug="${esc(x.slug)}" data-tooltip="${p ? "Inscrição Perfeita (crítico): segue ativa com o item Quebrado. Clique para tirar." : "Marcar Inscrição Perfeita (crítico ao gravar)"}"><i class="fa-${p ? "solid" : "regular"} fa-star rdp-estrela"></i></a> ` : p ? `<i class="fa-solid fa-star rdp-estrela" data-tooltip="Inscrição Perfeita: segue ativa com o item Quebrado"></i> ` : ""}${esc(x.nome)} (nv ${x.nivel ?? "?"})${x.acima ? ` <i class="fa-solid fa-triangle-exclamation"></i>` : ""}</span>`; }).join(", ")}
      <span class="rdp-de">— ${esc(textoLimite(a))}</span>`);
  } else if (item.type !== "shield" && a.limite) {
    li("Runas de propriedade", `nenhuma <span class="rdp-de">— ${esc(textoLimite(a))}</span>`);
  }
  const aberto = abertos.has(item.uuid) ? "open" : "";
  return `<details class="rdp-detalhes" ${aberto}><summary>De onde vêm esses números</summary><table>${linhas.join("")}</table></details>`;
}

function efeitoMaterial(item, d) {
  if (d.oficial) return "";
  const t = textoMaterial(item, d.material);
  const info = d.material && !d.material.comum ? INFO.get(d.material.id) : null;
  if (!t && !info) return "";
  const parado = d.estado === "quebrado" || d.estado === "destruido";
  const link = info ? ` <a class="content-link rdp-link-material" draggable="true" data-link data-uuid="${info.uuid}" data-type="Item" data-tooltip="Abrir a matéria-prima no compêndio"><i class="fa-solid fa-cube"></i> ${esc(info.nome)}</a>` : "";
  const efeito = t ? `${esc(t)}${parado ? " <em>(desligado enquanto quebrado)</em>" : ""}` : "<em>sem efeito especial</em>";
  const lore = info?.descricao ? `<details class="rdp-lore"><summary>Descrição do material</summary>${info.descricao}</details>` : "";
  return `<div class="rdp-efeitos rdp-material ${parado ? "rdp-parado" : ""}"><i class="fa-solid fa-gem"></i> <strong>${esc(nomeMaterial(d.material))}:</strong> ${efeito}${link}${lore}</div>`;
}

function avisoRunas(item) {
  const a = analisarRunas(item);
  if (!a.acima.length) return "";
  return `<div class="rdp-efeitos rdp-aviso-runas"><i class="fa-solid fa-triangle-exclamation"></i> ${a.acima.map(x => `${esc(x.nome)} (nv ${x.nivel})`).join(", ")} acima do limite: ${esc(textoLimite(a))}.</div>`;
}

function efeitosTexto(item, d) {
  let txt = "";
  if (d.estado === "desgastado") txt = `Desgastado: Dureza ${d.dureza} em vez de ${d.durezaPlena} (−${d.durezaPlena - d.dureza}).`;
  else if (d.estado === "quebrado" || d.estado === "destruido") {
    const nome = d.estado === "destruido" ? "Destruído (o kit não conserta; um ferreiro reforja por 50% do preço)" : "Quebrado";
    if (item.type === "weapon") txt = `${nome}: −2 no ataque, sem especialização (nem a crítica), sem runas de propriedade, Dureza pela metade.`;
    else if (item.type === "armor") {
      const ca = { light: 1, medium: 2, heavy: 3 }[item.system.category];
      txt = ca ? `${nome}: CA −${ca}, sem especialização, sem runas de propriedade, Dureza pela metade, penalidade de teste vale sempre e piora em 1.`
        : `${nome}: sem runas de propriedade, Dureza pela metade.`;
    } else txt = d.estado === "destruido" ? `${nome}: sem CA e sem Bloquear.` : `${nome}: no máximo +1 de CA, ainda pode Bloquear; Dureza pela metade.`;
  }
  if (d.pvTemp) txt += `${txt ? " " : ""}Bem cuidado: ${d.pvTemp} PV temporários absorvem o próximo dano.`;
  return txt ? `<div class="rdp-efeitos"><i class="fa-solid fa-circle-info"></i> ${txt}</div>` : "";
}

function seletores(item, d) {
  const escolhido = item.getFlag(MOD, "material");
  const atual = escolhido ? material(escolhido) : null;
  const auto = materialAutomatico(item);
  const lista = tabela().filter(m => !m.escondido || m.id === atual?.id);
  // bases únicas por família
  const porFamilia = {};
  for (const m of lista) (porFamilia[m.familia] ??= new Set()).add(m.base);
  const optBases = Object.entries(NOME_FAMILIA).filter(([f]) => porFamilia[f]).map(([f, nome]) =>
    `<optgroup label="${esc(nome)}">${[...porFamilia[f]].sort((a, b) => a.localeCompare(b)).map(b =>
      `<option value="${esc(b)}" ${atual?.base === b ? "selected" : ""}>${esc(b)}</option>`).join("")}</optgroup>`).join("");
  const graus = atual ? lista.filter(m => m.base === atual.base).sort((a, b) => ORDEM_GRAU.indexOf(a.grau) - ORDEM_GRAU.indexOf(b.grau)) : [];
  const optGraus = atual
    ? graus.map(m => `<option value="${m.id}" ${m.id === atual.id ? "selected" : ""}>${esc(NOME_GRAU[m.grau] ?? m.grau)}</option>`).join("")
    : `<option>${esc(NOME_GRAU[auto.grau] ?? auto.grau)}</option>`;

  let cat = "";
  if (item.type === "weapon" || item.type === "shield") {
    const f = item.getFlag(MOD, "categoria") ?? "";
    const opcoes = item.type === "weapon" ? ["leve", "umaMao", "duasMaos"] : ["escudo", "torre"];
    cat = `<label>Tipo <select data-rdp-campo="categoria">
      <option value="" ${!f ? "selected" : ""}>Automático</option>
      ${opcoes.map(o => `<option value="${o}" ${f === o ? "selected" : ""}>${NOME_CATEGORIA[o]}</option>`).join("")}
    </select></label>`;
  }
  let dragao = "";
  if (d.material?.dragao) {
    const el = item.getFlag(MOD, "elementoDragao") ?? "";
    dragao = `<label>Elemento do dragão <select data-rdp-campo="elementoDragao">
      <option value="" ${!el ? "selected" : ""}>—</option>
      ${Object.entries(ELEMENTOS).map(([k, v]) => `<option value="${k}" ${el === k ? "selected" : ""}>${v}</option>`).join("")}
    </select></label>`;
  }
  const esc2 = escolhaDoItem(item, d.material);
  if (esc2) {
    dragao += `<label>${esc(esc2.rotulo)} <select data-rdp-campo="escolhaMaterial">
      ${Object.entries(esc2.opcoes).map(([k, v]) => `<option value="${k}" ${esc2.valor === k ? "selected" : ""}>${esc(v)}</option>`).join("")}
    </select></label>`;
  }
  return `<div class="rdp-escolhas">
    <label>Material <select data-rdp-campo="base">
      <option value="" ${!atual ? "selected" : ""}>Automático (${esc(auto.base)})</option>${optBases}
    </select></label>
    <label>Grau <select data-rdp-campo="grau" ${atual ? "" : "disabled"}>${optGraus}</select></label>
    ${cat}${dragao}
  </div>`;
}

export function aoRenderizarFicha(app, html) {
  const item = app.item ?? app.document;
  if (!gerenciado(item)) return;
  const raiz = elemento(html);
  if (!raiz) return;
  raiz.querySelector(".rdur-painel")?.remove();
  const d = ler(item);
  if (!d) return;
  const gm = game.user.isGM, dono = item.isOwner;
  const p = document.createElement("div");
  p.className = `rdur-painel rdur-est-${d.estado}`;
  p.innerHTML = `
    <div class="rdp-linha">
      <span class="rdp-estado"><i class="fa-solid fa-hammer"></i> ${d.rotulo}</span>
      <span>Dureza <b>${d.dureza}</b>${d.dureza !== d.durezaPlena ? ` <span class="rdp-plena" data-tooltip="Dureza do item intacto">(${d.durezaPlena})</span>` : ""}</span>
      <span>PV <b>${d.pv}</b>/${d.max}${d.pvTemp ? ` <span class="rdp-temp" data-tooltip="PV temporários (absorvem dano primeiro)">+${d.pvTemp}</span>` : ""}</span>
      <span>LQ <b>${d.lq}</b></span>
      ${d.oficial ? "" : `<span class="rdp-mat">${esc(nomeMaterial(d.material))}</span>`}
    </div>
    <div class="rdp-barra"><div style="width:${d.pct}%"></div><span class="rdp-marca" style="left:${d.max ? (d.lq / d.max) * 100 : 50}%"></span><span class="rdp-marca rdp-marca-75" style="left:75%"></span></div>
    ${efeitosTexto(item, d)}
    ${item.isSpecific ? `<div class="rdp-efeitos rdp-aviso-runas"><i class="fa-solid fa-lock"></i> Marcado como <strong>item específico</strong> no PF2e: material e runas ficam travados, a lista de material mostra só o atual e o preço é o do PF2e (sem a tabela). Se não for um item específico, desmarque "Specific Magic Weapon/Armor/Shield" na aba Detalhes.</div>` : ""}
    ${avisoRunas(item)}
    ${efeitoMaterial(item, d)}
    ${linhaRunasCritico(item, d)}
    ${gm || dono ? detalhes(item, d) : ""}
    ${gm && !d.oficial ? seletores(item, d) : ""}
    <div class="rdp-botoes">
      ${dono && d.pv > 0 && d.pv < d.max ? `<button type="button" data-rdp="reparar"><i class="fa-solid fa-screwdriver-wrench"></i> Reparar (10 min)</button>` : ""}
      ${dono && d.pv > 0 && !d.oficial ? `<button type="button" data-rdp="cuidado"><i class="fa-solid fa-shield-heart"></i> Bem cuidado (1 h)</button>` : ""}
      ${gm ? `<button type="button" data-rdp="danificar"><i class="fa-solid fa-burst"></i> Danificar</button>
      <button type="button" data-rdp="restaurar"><i class="fa-solid fa-rotate-left"></i> Restaurar</button>
      <button type="button" data-rdp="ajustar"><i class="fa-solid fa-sliders"></i> Ajustar PV</button>
      ${!d.oficial ? `<button type="button" data-rdp="sublime" data-tooltip="Encaixe Sublime: CD −2 em Reparar e Bem cuidado"><i class="fa-${item.getFlag(MOD, "sublime") ? "solid" : "regular"} fa-star"></i> Sublime</button>` : ""}
      <button type="button" data-rdp="forja" data-tooltip="Prazo, insumos e abatimento para forjar este item"><i class="fa-solid fa-fire-burner"></i> Forja</button>` : ""}
    </div>`;

  p.querySelector(".rdp-detalhes")?.addEventListener("toggle", (ev) => {
    ev.target.open ? abertos.add(item.uuid) : abertos.delete(item.uuid);
  });
  p.addEventListener("change", async (ev) => {
    const campo = ev.target.dataset?.rdpCampo;
    if (!campo) return;
    ev.stopPropagation();
    const v = ev.target.value;
    if (campo === "base") {
      if (!v) return item.unsetFlag(MOD, "material");
      const atual = material(item.getFlag(MOD, "material")) ?? materialAutomatico(item);
      const daBase = tabela().filter(m => m.base === v);
      const escolha = daBase.find(m => m.grau === atual.grau && !m.escondido) ?? daBase.find(m => !m.escondido) ?? daBase[0];
      if (escolha) await item.setFlag(MOD, "material", escolha.id);
    } else if (campo === "grau") {
      await item.setFlag(MOD, "material", v);
    } else if (campo === "categoria" || campo === "elementoDragao" || campo === "escolhaMaterial") {
      v ? await item.setFlag(MOD, campo, v) : await item.unsetFlag(MOD, campo);
    }
  });
  p.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-rdp]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (b.dataset.rdp === "danificar") await dialogoDanificar(item);
    else if (b.dataset.rdp === "restaurar") { await reparar(item); }
    else if (b.dataset.rdp === "ajustar") await dialogoAjustar(item);
    else if (b.dataset.rdp === "reparar") await repararComPericia(item);
    else if (b.dataset.rdp === "forja") CalculadoraForja.deItem(item).render(true);
    else if (b.dataset.rdp === "cuidado") await atividadeBemCuidado(item);
    else if (b.dataset.rdp === "perfeita" || b.dataset.rdp === "assentada") {
      const chave = b.dataset.rdp === "perfeita" ? "runasPerfeitas" : "runasAssentadas";
      const v = b.dataset.slug ?? b.dataset.chave;
      const l = new Set(item.getFlag(MOD, chave) ?? []);
      l.has(v) ? l.delete(v) : l.add(v);
      await item.setFlag(MOD, chave, [...l]);
    }
    else if (b.dataset.rdp === "nome") item.getFlag(MOD, "nomeSimples") ? await item.unsetFlag(MOD, "nomeSimples") : await item.setFlag(MOD, "nomeSimples", true);
    else if (b.dataset.rdp === "sublime") item.getFlag(MOD, "sublime") ? await item.unsetFlag(MOD, "sublime") : await item.setFlag(MOD, "sublime", true);
  });

  const alvo = raiz.querySelector("header.sheet-header") ?? raiz.querySelector(".sheet-header");
  if (alvo) alvo.insertAdjacentElement("afterend", p);
  else (raiz.querySelector("form") ?? raiz.querySelector(".window-content") ?? raiz).prepend(p);
}

async function dialogoDanificar(item) {
  const r = await DialogV2.prompt({
    window: { title: `Danificar: ${item.name}` },
    content: `<div class="rdur-form"><label>Dano <input type="number" name="dano" value="5" min="0" autofocus></label>
      <label class="rdur-marca"><input type="checkbox" name="ignorar"> Ignorar a Dureza</label></div>`,
    ok: { label: "Aplicar", callback: (ev, btn) => ({ dano: Number(btn.form.elements.dano.value) || 0, ignorar: btn.form.elements.ignorar.checked }) },
    rejectClose: false
  });
  if (r) await danificar(item, r.dano, { ignorarDureza: r.ignorar });
}

async function dialogoAjustar(item) {
  const d = ler(item);
  const r = await DialogV2.prompt({
    window: { title: `PV de ${item.name}` },
    content: `<div class="rdur-form">
      <label>PV atuais (máx. ${d.max}) <input type="number" name="pv" value="${d.pv}" min="0" max="${d.max}"></label>
      <label>PV temporários <input type="number" name="temp" value="${d.pvTemp}" min="0"></label>
      <p class="hint">Dureza e PV máximos vêm do material, das runas e do tipo. Para mudar, troque o material ou edite a tabela de materiais.</p></div>`,
    ok: { label: "Salvar", callback: (ev, btn) => ({ pv: Number(btn.form.elements.pv.value) || 0, temp: Number(btn.form.elements.temp.value) || 0 }) },
    rejectClose: false
  });
  if (!r) return;
  await definirPV(item, r.pv);
  await definirPVTemp(item, r.temp);
}
