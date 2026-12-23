// =============================================================================
// Ficha do grupo — dados das abas Estoque, Viagem, Conquistas e Aflições
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { companheirosDe, tipoDoCompanheiro } from "./dados.js";
import { textoVolume } from "../casa/estoque-regras.js";
import { horariosDaVigilia, calcularViagem, MEIOS, TERRENOS } from "./calculos.js";

const num = (v, p = 0) => (Number.isFinite(Number(v)) ? Number(v) : p);

// ---- Estoque ---------------------------------------------------------------------
const GRUPOS = [
  ["armas", "Armas e escudos", ["weapon", "shield", "ammo"]],
  ["armaduras", "Armaduras", ["armor"]],
  ["consumiveis", "Consumíveis", ["consumable"]],
  ["equipamento", "Equipamento", ["equipment", "book"]],
  ["recipientes", "Recipientes", ["backpack"]],
  ["tesouros", "Tesouros", ["treasure"]]
];

/** Compartimentos: estoque comum + cada montaria/companheiro que carrega coisas. */
export function compartimentos(party) {
  const est = game.modules.get(MODULO).api?.estoque?.(party);
  const lista = [{
    id: party.id, nome: "Estoque comum", img: party.img, icone: "fa-sack",
    usado: est ? textoVolume(est.usado) : String(party.inventory?.bulk?.value ?? "—"),
    limite: est && est.limite ? textoVolume(est.limite) : null,
    pct: est?.limite ? Math.min(100, Math.round(est.usado / est.limite * 100)) : 0,
    excede: !!est?.excede
  }];
  for (const c of companheirosDe(party)) {
    const a = game.actors.get(c.actorId);
    if (!a || tipoDoCompanheiro(a, c) === "familiar") continue;
    const b = a.inventory?.bulk, v = b?.value;
    const dec = v?.toLightBulk ? v.toLightBulk() : num(v?.normal) * 10 + num(v?.light);
    const lim = num(b?.encumberedAfter) * 10, max = num(b?.max) * 10;
    lista.push({
      id: a.id, nome: a.name, img: a.img, icone: "fa-horse",
      usado: String(v ?? "—"), limite: b ? `${b.encumberedAfter}` : null, maximo: b?.max,
      pct: lim ? Math.min(100, Math.round(dec / lim * 100)) : 0,
      excede: lim > 0 && dec > lim, estourou: max > 0 && dec > max
    });
  }
  return lista;
}

function linhaItem(i, todos) {
  const lv = i.getFlag?.(MODULO, "levar");
  const filhos = i.type === "backpack" ? todos.filter(x => x.system?.containerId === i.id).map(x => linhaItem(x, todos)) : [];
  const usos = i.system?.uses?.max > 1 ? `${i.system.uses.value}/${i.system.uses.max}` : null;
  return {
    id: i.id, uuid: i.uuid, nome: i.name, img: i.img, qtd: num(i.quantity ?? i.system?.quantity, 1),
    volume: String(i.bulk ?? "—"), preco: i.price?.value ? String(i.price.value) : "", usos,
    levar: !!lv, beber: !!lv?.beber, carta: !!i.getFlag?.(MODULO, "carta"),
    recipiente: i.type === "backpack", filhos, aberto: false,
    extradim: i.type === "backpack" && (i.system?.traits?.value ?? []).includes("extradimensional"),
    com: i.getFlag?.(MODULO, "comQuem") ?? "", comNome: game.actors.get(i.getFlag?.(MODULO, "comQuem"))?.name ?? ""
  };
}

/** Itens de uma ficha, agrupados (recipientes com o conteúdo dentro). */
export function itensAgrupados(ator, busca = "") {
  const todos = (ator?.items ?? []).filter(i => "quantity" in (i.system ?? {}) && i.type !== "lore");
  const termo = String(busca ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const combina = (i) => !termo || i.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(termo);
  const topo = todos.filter(i => !i.system?.containerId || !todos.some(x => x.id === i.system.containerId));
  const grupos = [];
  for (const [id, nome, tipos] of GRUPOS) {
    const itens = topo.filter(i => tipos.includes(i.type) && (combina(i) || (i.type === "backpack" && todos.some(x => x.system?.containerId === i.id && combina(x)))))
      .sort((a, b) => a.name.localeCompare(b.name)).map(i => linhaItem(i, todos));
    if (itens.length) grupos.push({ id, nome, itens });
  }
  const outros = topo.filter(i => !GRUPOS.some(([, , t]) => t.includes(i.type)) && combina(i)).map(i => linhaItem(i, todos));
  if (outros.length) grupos.push({ id: "outros", nome: "Outros", itens: outros });
  return grupos;
}

/** Moedas em texto ("100 po, 14 pp, 1 pc"). */
export function textoMoedas(c = {}) {
  const p = [["pp", "pl"], ["gp", "po"], ["sp", "pp"], ["cp", "pc"]].filter(([k]) => num(c[k]) > 0).map(([k, n]) => `${num(c[k])} ${n}`);
  return p.join(", ") || "sem moedas";
}

const MOEDAS = [["pp", "platinum", "Platina"], ["gp", "gold", "Ouro"], ["sp", "silver", "Prata"], ["cp", "copper", "Cobre"]];
/** Moedas do estoque com as imagens, total em po e riqueza total (moedas + itens). */
export function moedasComImagem(party) {
  const inv = party.inventory, c = inv?.coins ?? {};
  const fmt = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return {
    lista: MOEDAS.map(([k, n, nome]) => ({ k, nome, val: num(c[k]), img: `systems/pf2e/icons/equipment/treasure/currency/${n}-pieces.webp` })),
    total: fmt(c.goldValue ?? (num(c.pp) * 10 + num(c.gp) + num(c.sp) / 10 + num(c.cp) / 100)),
    riqueza: fmt(inv?.totalWealth?.goldValue ?? 0)
  };
}

/** Cartas de crédito das lojas no estoque e nas fichas dos personagens. */
export function cartasDoGrupo(party) {
  const fichas = [party, ...(party.members ?? [])];
  const out = [];
  for (const a of fichas) for (const i of a.items) {
    const c = i.getFlag?.(MODULO, "carta");
    if (!c) continue;
    out.push({ nome: i.name, com: a.id === party.id ? "Estoque" : a.name, valor: `${(num(c.valor) / 100).toLocaleString("pt-BR")} po` });
  }
  return out;
}

// ---- Viagem ------------------------------------------------------------------------
const desl = (a) => num(a?.movement?.speeds?.travel?.value ?? a?.movement?.speeds?.land?.value ?? a?.system?.attributes?.speed?.total ?? a?.system?.attributes?.speed?.value, 0);

export function viagem(party) {
  const membros = (party.members ?? []).filter(a => a.type === "character");
  const comps = companheirosDe(party);
  const vig = party.getFlag(MODULO, "vigilia")?.turnos ?? [[], [], []];
  const pessoas = membros.map(a => {
    const montaria = comps.find(c => c.montado === a.id);
    const m = montaria ? game.actors.get(montaria.actorId) : null;
    const ativas = new Set(a.system?.exploration ?? []);
    return {
      id: a.id, nome: a.name, img: a.img, meu: a.isOwner,
      deslocamento: m ? desl(m) : desl(a), montaria: m?.name ?? null,
      atividades: a.itemTypes.action.filter(x => x.system?.traits?.value?.includes("exploration")).map(x => ({ id: x.id, uuid: x.uuid, nome: x.name, ativa: ativas.has(x.id) }))
    };
  });
  const minimo = pessoas.length ? Math.min(...pessoas.map(p => p.deslocamento || 0)) : 0;
  const mph = minimo / 10;
  // Comida: Rations (7 usos = 1 semana) e itens para levar que são rações
  let dias = 0;
  for (const a of [party, ...membros, ...comps.map(c => game.actors.get(c.actorId)).filter(Boolean)]) for (const i of a.items) {
    const q = num(i.quantity ?? i.system?.quantity, 0);
    if (!q) continue;
    if (i.system?.slug === "rations") { const max = num(i.system.uses?.max, 7), u = num(i.system.uses?.value, max); dias += u + (q - 1) * max; }
    else if ((/ra[çc][ãa]o/i.test(i.name) || i.getFlag?.(MODULO, "levar")?.refeicao) && i.getFlag?.(MODULO, "levar")) dias += q * Math.max(1, num(i.system?.uses?.max, 1));
  }
  const vf = party.getFlag(MODULO, "vigilia") ?? {};
  const horarios = horariosDaVigilia(vig, { inicio: vf.inicio ?? "22:00", horas: vf.horas ?? 8, pessoas: pessoas.map(p => p.id) });
  const nomeDe = (id) => pessoas.find(p => p.id === id)?.nome ?? game.actors.get(id)?.name ?? "?";
  return {
    inicio: vf.inicio ?? "22:00", horasDescanso: vf.horas ?? 8,
    horarios: { ...horarios, totalHoras: horarios.total / 60, impossivel: horarios.impossivel.map(nomeDe), sono: horarios.sono.map(x => ({ ...x, nome: nomeDe(x.id) })) },
    pessoas, minimo, mph, milhasDia: mph * 8, kmDia: Math.round(mph * 8 * 1.6),
    lento: pessoas.find(p => p.deslocamento === minimo)?.nome,
    turnos: vig.map((t, n) => ({ n: n + 1, de: horarios.turnos[n]?.de, ate: horarios.turnos[n]?.ate, quem: pessoas.map(p => ({ id: p.id, nome: p.nome, marcado: (t ?? []).includes(p.id) })) })),
    comida: { dias, porPessoa: pessoas.length ? Math.floor(dias / pessoas.length) : 0 }
  };
}

/** Calculadora de viagem: meios (com as montarias do grupo), terreno e o resultado. */
export function calculadora(party, estado = {}, minimo = 0) {
  const comps = companheirosDe(party).map(c => game.actors.get(c.actorId)).filter(a => a && a.type !== "familiar");
  const meios = [...MEIOS.map(m => ({ ...m, pes: m.id === "grupo" ? minimo : m.pes })),
    ...comps.map(a => ({ id: `ator:${a.id}`, nome: `${a.name} (montaria)`, pes: desl(a) }))];
  const meio = meios.find(m => m.id === estado.meio) ?? meios[0];
  const pes = meio.id === "outro" ? Number(estado.pes ?? 30) : meio.pes;
  const horasDia = estado.horasDia ?? (meio.diaENoite ? 24 : 8);
  const r = calcularViagem({ distancia: estado.distancia ?? 0, unidade: estado.unidade ?? "milhas", pes, terreno: estado.terreno ?? "normal", horasDia });
  return {
    meios: meios.map(m => ({ ...m, sel: m.id === meio.id, rotulo: `${m.nome}${m.pes ? ` — ${m.pes} pés` : ""}` })),
    meio, pes, outro: meio.id === "outro", horasDia, distancia: estado.distancia ?? "", unidade: estado.unidade ?? "milhas",
    terrenos: Object.entries(TERRENOS).map(([k, [nome]]) => ({ k, nome, sel: k === (estado.terreno ?? "normal") })), r
  };
}

// ---- Folga (downtime) ------------------------------------------------------------------
let indiceFolga = null;
/** Atividades de folga: as do compêndio do PF2e (traço downtime) e as das fichas. */
export async function atividadesDeFolga() {
  if (!indiceFolga) {
    const pk = game.packs.get("pf2e.actionspf2e");
    const idx = pk ? await pk.getIndex({ fields: ["system.traits.value", "system.slug"] }) : [];
    indiceFolga = idx.filter(i => i.system?.traits?.value?.includes("downtime")).map(i => ({ uuid: i.uuid ?? `Compendium.pf2e.actionspf2e.Item.${i._id}`, nome: i.name, slug: i.system?.slug ?? "" }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }
  return indiceFolga;
}
export function folgaDoGrupo(party, gerais) {
  const f = party.getFlag(MODULO, "folga") ?? {};
  return (party.members ?? []).filter(a => a.type === "character").map(a => {
    const proprias = a.items.filter(i => (i.system?.traits?.value ?? []).includes("downtime") && ["action", "feat"].includes(i.type)).map(i => ({ uuid: i.uuid, nome: i.name }));
    const atual = f[a.id] ?? {};
    const todas = [...proprias.map(x => ({ ...x, propria: true })), ...gerais];
    return { id: a.id, nome: a.name, img: a.img, meu: a.isOwner, acao: atual.acao ?? "", dias: atual.dias ?? 0, nota: atual.nota ?? "",
      opcoes: todas.map(o => ({ ...o, sel: o.uuid === atual.acao })), nomeAcao: todas.find(o => o.uuid === atual.acao)?.nome ?? "" };
  });
}

// ---- Conquistas ----------------------------------------------------------------------
// Cada conquista: { titulo, texto, img, dono } — dono "" = do grupo; senão, id do personagem.
const donoDoHelper = (owner) => (owner && game.actors.get(owner)?.type === "character" ? owner : "");

export function conquistasDe(party) {
  const nossas = party.getFlag(MODULO, "conquistas");
  if (Array.isArray(nossas)) return nossas.map(c => ({ dono: "", ...c }));
  const doHelper = party.flags?.["pf2e-party-sheet-helper"]?.achievements;
  return Array.isArray(doHelper) ? doHelper.map(c => ({ titulo: c.text ?? "", texto: c.description ?? "", img: c.img ?? "", dono: donoDoHelper(c.owner) })) : [];
}

/** Conquistas separadas: do grupo e de cada personagem (o índice é o da lista inteira). */
export function conquistasSeparadas(party) {
  const l = conquistasDe(party).map((c, i) => ({ ...c, i }));
  const membros = (party.members ?? []).filter(a => a.type === "character");
  const marcar = (itens) => itens.map((c, k) => ({ ...c, primeiro: k === 0, ultimo: k === itens.length - 1 }));
  const secoes = [{ id: "", nome: party.name, img: party.img, grupo: true, itens: marcar(l.filter(c => !c.dono || !membros.some(a => a.id === c.dono))) }];
  for (const a of membros) secoes.push({ id: a.id, nome: a.name, img: a.img, itens: marcar(l.filter(c => c.dono === a.id)) });
  return secoes;
}

/** Mestre: copia as conquistas do Party Sheet Helper (na primeira vez) e recupera de quem é cada uma. */
export async function migrarConquistas(party) {
  if (!game.user.isGM) return false;
  const nossas = party.getFlag(MODULO, "conquistas");
  if (!Array.isArray(nossas)) { await party.setFlag(MODULO, "conquistas", conquistasDe(party)); return true; }
  if (nossas.every(c => "dono" in c)) return false;
  const doHelper = party.flags?.["pf2e-party-sheet-helper"]?.achievements ?? [];
  const lista = nossas.map(c => ("dono" in c) ? c : { ...c, dono: donoDoHelper(doHelper.find(h => h.text === c.titulo)?.owner) });
  await party.setFlag(MODULO, "conquistas", lista);
  return true;
}

// ---- Aflições ---------------------------------------------------------------------------
const CONDICOES_AFLICAO = new Set(["drained", "doomed", "sickened", "enfeebled", "clumsy", "stupefied", "wounded", "fatigued", "blinded", "deafened", "paralyzed", "slowed", "confused", "controlled", "petrified", "persistent-damage"]);

export function aflicoes(party) {
  return (party.members ?? []).filter(a => a.type === "character").map(a => {
    const efeitos = a.itemTypes.effect.filter(e => (e.system?.traits?.value ?? []).some(t => ["poison", "disease", "curse", "affliction"].includes(t)) || /veneno|doen[çc]a|maldi[çc][ãa]o|poison|disease|curse|affliction|stage|est[áa]gio/i.test(e.name))
      .map(e => ({ nome: e.name, img: e.img, resto: e.remainingDuration?.label ?? "", texto: e.system?.description?.value ? "" : "" }));
    const conds = (a.conditions?.active ?? []).filter(c => CONDICOES_AFLICAO.has(c.slug)).map(c => ({ nome: c.name, img: c.img, valor: c.value ?? null }));
    return { id: a.id, nome: a.name, img: a.img, efeitos, conds, nada: !efeitos.length && !conds.length };
  });
}

// ---- Imprimir ---------------------------------------------------------------------------
export function imprimirInventario(party, comPreco = true) {
  const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
  const fichas = [party, ...companheirosDe(party).map(c => game.actors.get(c.actorId)).filter(a => a && tipoDoCompanheiro(a, companheirosDe(party).find(c => c.actorId === a.id)) !== "familiar")];
  const secao = (a) => {
    const linhas = [];
    const rec = (it, nivel) => {
      linhas.push(`<tr><td style="padding-left:${8 + nivel * 18}px">${esc(it.nome)}${it.usos ? ` <small>(${it.usos})</small>` : ""}</td><td>${it.qtd}</td><td>${esc(it.volume)}</td>${comPreco ? `<td>${esc(it.preco)}</td>` : ""}</tr>`);
      for (const f of it.filhos) rec(f, nivel + 1);
    };
    for (const g of itensAgrupados(a)) { linhas.push(`<tr class="g"><td colspan="${comPreco ? 4 : 3}">${esc(g.nome)}</td></tr>`); for (const it of g.itens) rec(it, 0); }
    return `<h2>${esc(a.id === party.id ? `Estoque comum — ${party.name}` : a.name)}</h2>${a.id === party.id ? `<p>Moedas: ${esc(textoMoedas(party.inventory?.coins))}</p>` : ""}
      <table><thead><tr><th>Item</th><th>Qtd</th><th>Volume</th>${comPreco ? "<th>Preço</th>" : ""}</tr></thead><tbody>${linhas.join("") || `<tr><td colspan="4"><em>vazio</em></td></tr>`}</tbody></table>`;
  };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Inventário — ${esc(party.name)}</title>
    <style>body{font-family:Georgia,serif;margin:24px;color:#222}h1{margin:0 0 4px}h2{margin:22px 0 6px;border-bottom:2px solid #8b5a2b}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #ddd;padding:3px 8px;text-align:left}th{background:#f3eadb}tr.g td{background:#faf5ec;font-weight:bold}td:nth-child(2),td:nth-child(3){width:70px}</style>
    </head><body><h1>Inventário do grupo</h1><p>${esc(party.name)} — ${new Date().toLocaleDateString("pt-BR")}</p>${fichas.map(secao).join("")}</body></html>`;
  const w = window.open("", "_blank", "width=900,height=900");
  if (!w) return ui.notifications.warn("O navegador bloqueou a janela de impressão.");
  w.document.write(html); w.document.close(); w.focus();
  setTimeout(() => w.print(), 400);
}
