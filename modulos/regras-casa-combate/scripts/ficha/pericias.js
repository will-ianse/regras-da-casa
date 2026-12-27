// =============================================================================
// Contagem de perícias na ficha: quantas treinadas e quantos aumentos cabem, o que
// falta, e em que nível cada aumento foi gasto (guardado no personagem).
//  ator.flags["rotr-sistemas-casa"].pericias = { aumentos: { [nível]: k }, dar: { [id do talento]: quantas }, extras: n }
//  extras = número solto, de antes de existirem as caixinhas
//  k = slug da perícia, ou "lore:<id do item>" para os Saberes
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { calcular, degraus, palpite, nivelPara, repetidas, daPericia, quantasDa, fontesExtras, MINIMO } from "./pericias-regras.js";

/** O nome em português, se a mesa já traduziu. */
const emPt = (n) => game.modules.get(MODULO)?.api?.traducao?.nome?.(n) ?? n;
const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), grauNome = (n) => game.i18n.localize(`PF2E.ProficiencyLevel${n}`);
const ehPericia = (k) => typeof k === "string" && k in (CONFIG.PF2E.skills ?? {});
const guardado = (a) => { const f = a.getFlag(MODULO, "pericias") ?? {}; return { aumentos: f.aumentos ?? {}, extras: Number(f.extras) || 0, ...(f.dar ? { dar: f.dar } : {}) }; };

// ---- o que já vem pronto -------------------------------------------------------------------
const prontos = new WeakMap();
/** Graus que classe, antecedente e talentos dão sozinhos: uma cópia do personagem sem nada marcado à mão. */
function prontosDe(a) {
  let r = prontos.get(a); if (r) return r; r = {};
  try { const z = a.clone({ "system.skills": Object.fromEntries(Object.keys(CONFIG.PF2E.skills).map(k => [k, { rank: 0 }])) }, { keepId: true }); for (const k of Object.keys(CONFIG.PF2E.skills)) r[k] = z.skills?.[k]?.rank ?? 0; } catch (e) { console.warn("rotr | perícias: não deu para separar o que vem pronto", e); }
  prontos.set(a, r); return r;
}
const esquecer = (doc) => { const a = doc?.actor ?? doc; if (a) prontos.delete(a); };

/** Tudo o que as contas precisam. null sem classe. */
export function dadosDe(a) {
  const c = a.class; if (!c) return null; const f = guardado(a), pr = prontosDe(a), t = c.system.trainedSkills ?? {}, bg = a.background?.system.trainedSkills ?? {};
  const escolhas = Object.values(c.flags?.system?.rulesSelections ?? c.flags?.pf2e?.rulesSelections ?? {}).filter(ehPericia), fe = ["cleric", "champion"].includes(c.slug) ? [a.itemTypes.deity?.[0]?.system.skill].flat().filter(ehPericia) : [];
  const pericias = Object.keys(CONFIG.PF2E.skills).filter(k => a.skills[k]).map(k => ({ k, nome: a.skills[k].label, grau: a.skills[k].rank ?? 0, auto: pr[k] ?? 0 }));
  let doBg = a.background ? Math.max(1, bg.lore?.length ?? 0) : 0, deTalento = a.itemTypes.feat.filter(i => i.slug === "additional-lore").length; const nv = a.level, sobe = nv >= 15 ? 4 : nv >= 7 ? 3 : nv >= 3 ? 2 : 1;
  for (const i of a.itemTypes.lore) { const grau = Number(i.system.proficient?.value) || 0; if (!grau) continue; pericias.push({ k: `lore:${i.id}`, nome: i.name, grau, lore: true, auto: doBg > 0 ? (doBg--, 1) : deTalento > 0 ? (deTalento--, sobe) : 0 }); }
  return { nivel: nv, adicionais: Number(t.additional) || 0, niveis: c.system.skillIncreaseLevels?.value ?? [], int: a.abilities?.int?.mod ?? 0, dobradas: repetidas([[...(t.value ?? []), ...escolhas], bg.value ?? [], fe]), extras: extrasDe(a).total, registro: f.aumentos, pericias };
}
/** Talentos, heranças e afins da ficha. sugere = o texto dá perícia à escolha e o sistema não marca sozinho. */
const candidatos = (a) => a.items.filter(i => ["feat", "heritage", "ancestry", "background"].includes(i.type)).map(i => { const t = i.system.description?.value; return { id: i.id, nome: emPt(i.name), uuid: i.uuid, sugere: daPericia(t) && i.type !== "background" && !(i.system.rules ?? []).some(r => /system\.skills/.test(r.path ?? "")), n: quantasDa(t) }; });
function extrasDe(a) { const f = guardado(a), l = candidatos(a); return { ...fontesExtras(l, f.dar, f.extras), lista: l }; }

// ---- gravar ------------------------------------------------------------------------------------
const gravar = (a, m) => a.update({ [`flags.${MODULO}.pericias`]: foundry.data.operators.ForcedReplacement.create({ ...guardado(a), ...m }) });
async function porGrau(a, k, grau) { if (k.startsWith("lore:")) return a.items.get(k.slice(5))?.update({ "system.proficient.value": grau }, { rotrPericias: true }); return a.update({ [`system.skills.${k}.rank`]: grau }, { rotrPericias: true }); }
/** Trocar a perícia de um nível: sobe a nova e desce a antiga, se elas ainda não estiverem assim. */
async function escolher(a, nivel, k) {
  const d = dadosDe(a), c = calcular(d), linha = c.linhas.find(l => l.nivel === nivel), antes = linha?.k ?? null; if ((k || null) === antes) return;
  const reg = { ...d.registro }; delete reg[nivel]; const sem = calcular({ ...d, registro: reg }), conta = (x) => sem.linhas.filter(l => l.k === x).length, p = (x) => d.pericias.find(y => y.k === x);
  if (antes) { const q = p(antes); if (q && degraus(q) > conta(antes)) await porGrau(a, antes, q.grau - 1); else if (q && !degraus(q) && !q.auto && c.alem > 0) await porGrau(a, antes, 0); }
  if (k) {
    reg[nivel] = k; const q = p(k), cabia = calcular({ ...d, registro: reg }).linhas.find(l => l.nivel === nivel)?.k === k;
    if (!cabia) { if (q.grau >= 4) return ui.notifications.warn(`${q.nome} já está em ${grauNome(4)}.`); if ((MINIMO[q.grau + 1] ?? 0) > nivel) ui.notifications.warn(`${grauNome(q.grau + 1)} só a partir do nível ${MINIMO[q.grau + 1]}.`); await porGrau(a, k, q.grau + 1); }
  }
  await gravar(a, { aumentos: reg });
}
/** Mudou o grau na própria ficha: anota no primeiro nível vago, ou tira a anotação. */
async function aoMudar(a, mudou) {
  let d = dadosDe(a); if (!d) return; const reg = { ...d.registro };
  for (const [k, antes] of Object.entries(mudou)) {
    const agora = d.pericias.find(p => p.k === k)?.grau ?? 0; if (agora === antes) continue;
    if (agora > antes) for (let i = antes; i < agora; i++) { const n = nivelPara({ ...d, registro: reg }, k); if (n == null) break; reg[n] = k; }
  }
  const vale = calcular({ ...d, registro: reg }).linhas; for (const n of Object.keys(reg)) if (Number(n) <= d.nivel && !vale.some(l => l.nivel === Number(n) && l.k)) delete reg[n];
  if (JSON.stringify(reg) !== JSON.stringify(d.registro)) await gravar(a, { aumentos: reg });
}

// ---- desenho -----------------------------------------------------------------------------------
const placar = (nome, tem, cabe, falta, passou, dica) => `<div class="rp-placar ${passou ? "passou" : falta ? "falta" : "certo"}" data-tooltip="${h(dica)}"><span>${nome}</span><b>${tem} de ${cabe}</b><small>${passou ? `${passou} a mais` : falta ? `${falta === 1 ? "falta" : "faltam"} ${falta}` : "certo"}</small></div>`;
/** Uma caixinha por talento que pode dar perícia; marcada, diz quantas (alguns dão duas). */
function extraHtml(ex, aberto) {
  const vistos = ex.lista.filter(c => c.sugere || ex.dar[c.id]), outros = ex.lista.filter(c => !vistos.includes(c)).sort((x, y) => x.nome.localeCompare(y.nome)); if (!vistos.length && !ex.solto && !aberto) return "";
  const linha = (c) => { const n = ex.dar[c.id] ?? 0; return `<label class="rp-fonte ${n ? "on" : ""}"><input type="checkbox" data-rp-dar="${c.id}" data-n="${c.n}" ${n ? "checked" : ""} ${aberto ? "" : "disabled"}><span>${h(c.nome)}</span>${n ? `<select data-rp-quantas="${c.id}" aria-label="Quantas perícias" ${aberto ? "" : "disabled"}>${[1, 2, 3].map(x => `<option value="${x}" ${x === n ? "selected" : ""}>${x === 1 ? "1 perícia" : `${x} perícias`}</option>`).join("")}</select>` : ""}</label>`; };
  return `<div class="rp-extra"><p class="rp-nota" data-tooltip="Marque o talento ou a herança que deu perícia à sua escolha. Quem já dá a perícia sozinho não aparece aqui.">Perícias a mais por talento ou herança${ex.total ? `: <b>${ex.total}</b>` : ""}</p>${vistos.map(linha).join("")}${ex.solto ? `<label class="rp-fonte on"><input type="checkbox" data-rp-solto checked ${aberto ? "" : "disabled"}><span>Anotadas antes, sem dizer de onde: ${ex.solto}</span></label>` : ""}${aberto && outros.length ? `<select class="rp-outro" data-rp-outro aria-label="Outro talento que deu perícia"><option value="">Outro talento deu perícia…</option>${outros.map(c => `<option value="${c.id}">${h(c.nome)}</option>`).join("")}</select>` : ""}</div>`;
}
function painel(a, pode) {
  const d = dadosDe(a); if (!d) return `<p class="rp-nota">Escolha a classe para ver quantas perícias cabem.</p>`; const c = calcular(d), aberto = a.isOwner && pode;
  const partes = [`${d.adicionais} da classe`, d.int > 0 && `${d.int} de Inteligência`, d.dobradas && `${d.dobradas} por perícia repetida entre classe e antecedente`, d.extras && `${d.extras} de talentos e herança`].filter(Boolean).join(" + ");
  const porNome = (l) => l.map(p => p.nome).sort((x, y) => x.localeCompare(y)).join(", "), fixas = d.pericias.filter(p => p.auto > 0), minhas = d.pericias.filter(p => !(p.auto > 0) && p.grau >= 1), total = fixas.length + minhas.length, ex = extrasDe(a), ordem = [...d.pericias].sort((x, y) => (x.lore ? 1 : 0) - (y.lore ? 1 : 0) || x.nome.localeCompare(y.nome));
  const linha = (l) => `<label class="rp-nivel ${l.k ? "" : "vago"} ${l.cedo ? "cedo" : ""}"${l.cedo ? ` data-tooltip="${h(`${grauNome(l.grau)} só a partir do nível ${MINIMO[l.grau]}`)}"` : ""}><span>Nível ${l.nivel}</span><select data-rp-nivel="${l.nivel}" ${aberto ? "" : "disabled"}><option value="">${c.faltamAumentar || !c.semNivel ? "a gastar" : "não anotado"}</option>${ordem.map(p => `<option value="${p.k}" ${p.k === l.k ? "selected" : ""}>${h(p.nome)}</option>`).join("")}</select><em>${l.k ? h(grauNome(l.grau)) : ""}</em></label>`;
  return `<div class="rp-placares"><div class="rp-placar total" data-tooltip="Tudo em que o personagem já é pelo menos Treinado, com os Saberes."><span>Total de perícias</span><b>${total}</b><small>${minhas.length} à escolha + ${fixas.length} ${fixas.length === 1 ? "fixa" : "fixas"}</small></div>${placar("Treinadas à escolha", c.escolhidas - c.alem + (c.passou ? Math.min(c.alem, c.passou) : 0), c.livres, c.faltamTreinar, Math.min(c.alem, c.passou), `À escolha: ${partes}.`)}${placar("Aumentos de perícia", c.gastos - c.passou + Math.max(0, c.passou - c.alem), c.aumentos, c.faltamAumentar, Math.max(0, c.passou - c.alem), c.proximo ? `O próximo é no nível ${c.proximo}.` : "Não há mais aumentos.")}</div>
    <p class="rp-nota"><b>Fixas (${fixas.length}):</b> ${h(porNome(fixas) || "nenhuma")}.</p>
    <p class="rp-nota"><b>À escolha (${minhas.length}):</b> ${h(porNome(minhas) || "nenhuma ainda")}.</p>
    ${c.linhas.length ? `<div class="rp-niveis">${c.linhas.map(linha).join("")}</div>` : `<p class="rp-nota">O primeiro aumento é no nível ${c.proximo ?? "—"}.</p>`}
    ${c.semNivel && c.linhas.some(l => !l.k) ? `<p class="rp-nota">${c.semNivel === 1 ? "1 aumento já feito ainda não tem" : `${c.semNivel} aumentos já feitos ainda não têm`} o nível anotado.${aberto ? ` <a data-rp-palpite>Preencher sozinho</a>` : ""}</p>` : ""}
    ${extraHtml(ex, aberto)}`;
}
function por(app, el) {
  const a = app.actor; if (!el || a?.type !== "character" || !game.settings.get(MODULO, "periciasNaFicha")) return; const aba = el.querySelector('.tab[data-tab="proficiencies"]'); if (!aba) return;
  aba.querySelectorAll(":scope > .rotr-pericias, .rotr-nivel-gasto").forEach(x => x.remove()); const caixa = document.createElement("section"), aberto = game.settings.get(MODULO, "periciasAberto"); caixa.className = "rotr-pericias";
  caixa.innerHTML = `<div class="rp-titulo" data-rp-abre role="button" tabindex="0" aria-expanded="${aberto}"><i class="fa-solid ${aberto ? "fa-chevron-down" : "fa-chevron-right"}"></i> Contagem de perícias</div>${painel(a, app.isEditable)}`; caixa.classList.toggle("fechado", !aberto); aba.prepend(caixa);
  const d = dadosDe(a); if (d) for (const p of d.pericias) { const n = calcular(d).linhas.filter(l => l.k === p.k); if (!n.length) continue; const li = p.lore ? aba.querySelector(`li[data-item-id="${p.k.slice(5)}"]`) : aba.querySelector(`li[data-statistic="${p.k}"]`), nome = li?.querySelector(".name, input[type=text]"); if (!nome) continue; const s = document.createElement("span"); s.className = "rotr-nivel-gasto"; s.textContent = n.map(l => l.nivel).join("·"); s.dataset.tooltip = n.map(l => `Nível ${l.nivel}: ${grauNome(l.grau)}`).join("<br>"); nome.after(s); }
  caixa.addEventListener("change", (e) => { const t = e.target; if (t.dataset.rpNivel) { e.stopPropagation(); escolher(a, Number(t.dataset.rpNivel), t.value || null).catch(x => console.error("rotr | perícias", x)); return; }
    const id = t.dataset.rpDar ?? t.dataset.rpQuantas ?? (t.matches("[data-rp-outro]") ? t.value : null); if (!id && !t.matches("[data-rp-solto]")) return; e.stopPropagation(); const ex = extrasDe(a), dar = { ...ex.dar };
    if (id) { const n = t.dataset.rpDar ? (t.checked ? Number(t.dataset.n) || 1 : 0) : t.dataset.rpQuantas ? Number(t.value) : ex.lista.find(c => c.id === id)?.n ?? 1; if (n) dar[id] = n; else delete dar[id]; }
    gravar(a, { dar, extras: id ? ex.solto : 0 }).catch(x => console.error("rotr | perícias", x)); });
  caixa.addEventListener("click", async (e) => {
    if (e.target.closest("[data-rp-abre]")) { await game.settings.set(MODULO, "periciasAberto", !game.settings.get(MODULO, "periciasAberto")); return app.render(); }
    if (e.target.closest("[data-rp-palpite]")) return gravar(a, { aumentos: palpite(dadosDe(a)) });
  });
}
export function registrarPericias() {
  const refaz = () => { for (const a of game.actors) if (a.type === "character") a.render(false); };
  game.settings.register(MODULO, "periciasNaFicha", { name: "Contagem de perícias na ficha", hint: "No alto da aba de proficiências: quantas perícias treinadas e aumentos cabem, o que falta e em que nível cada aumento foi gasto.", scope: "client", config: true, type: Boolean, default: true, onChange: refaz });
  game.settings.register(MODULO, "periciasAberto", { scope: "client", config: false, type: Boolean, default: true });
  Hooks.on("renderCharacterSheetPF2e", (app, html) => { try { por(app, html instanceof HTMLElement ? html : html?.[0]); } catch (e) { console.warn("rotr | contagem de perícias", e); } });
  Hooks.on("preUpdateActor", (a, m, op) => { if (a.type === "character" && m.system?.skills && !op.rotrPericias) op.rotrAntes = Object.fromEntries(Object.keys(m.system.skills).filter(ehPericia).map(k => [k, a.skills?.[k]?.rank ?? 0])); });
  Hooks.on("updateActor", (a, m, op, uid) => { if (a.type !== "character") return; esquecer(a); if (uid === game.user.id && op.rotrAntes) aoMudar(a, op.rotrAntes).catch(e => console.error("rotr | perícias", e)); });
  Hooks.on("preUpdateItem", (i, m, op) => { if (i.type === "lore" && i.actor?.type === "character" && m.system?.proficient && !op.rotrPericias) op.rotrAntes = { [`lore:${i.id}`]: Number(i.system.proficient?.value) || 0 }; });
  Hooks.on("updateItem", (i, m, op, uid) => { if (i.actor?.type !== "character") return; esquecer(i); if (uid === game.user.id && op.rotrAntes) aoMudar(i.actor, op.rotrAntes).catch(e => console.error("rotr | perícias", e)); });
  for (const n of ["createItem", "deleteItem"]) Hooks.on(n, (i) => { if (i.actor?.type === "character") esquecer(i); });
}
