// =============================================================================
// Contagem de magias na ficha: quantos espaços, truques e magias conhecidas cabem no
// nível, o que falta ou passou, lista por lista, e um botão que acerta os espaços.
//  ator.flags["rotr-sistemas-casa"].magias = {
//    listas: { [id da lista]: origem ("classe", "fonte", "aparicoes", "arq:<nome>", "nada") },
//    sem: { [slug]: true }            talentos que o jogador desmarcou,
//    fora: { [id]: { lista, nome, r, q, t } }   o que veio de outro lugar,
//    quando, saidas, trocas           o nível de cada magia e as trocas (magias-nivel.js),
//    livro, dia                       o livro do Polímata Esotérico (magias-livro.js) }
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { CLASSES, EXTRAS, VARIAM, daClasse, dasAparicoes, doArquetipo, doLivro, fonteDivina, daEscola, concedidas, arquetipos, esperado, comparar, levarFonte, mudouDeRanque, porNivel, casar, somar, vazio, topo } from "./magias-regras.js";
import { niveisHtml, cliqueNivel, mudaNivel, registrarNiveis } from "./magias-nivel.js";
import { livroHtml, ligarLivro, cliqueLivro, mudaLivro, registrarLivro, ehDoDia } from "./magias-livro.js";

const emPt = (n) => game.modules.get(MODULO)?.api?.traducao?.nome?.(n) ?? n, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const RANQUE = (r) => r ? `${r}º` : "Truques", doRanque = (r, n) => r ? `de ${r}º ranque` : n === 1 ? "truque" : "truques";
export const guardado = (a) => { const f = a.getFlag(MODULO, "magias") ?? {}; return { ...f, listas: f.listas ?? {}, sem: f.sem ?? {}, fora: f.fora ?? {}, quando: f.quando ?? {}, saidas: f.saidas ?? {}, trocas: f.trocas ?? {}, livro: f.livro ?? [], dia: f.dia ?? null }; };
export const gravar = (a, m) => a.update({ [`flags.${MODULO}.magias`]: foundry.data.operators.ForcedReplacement.create({ ...guardado(a), ...m }) });
const TIPO = { prepared: "preparada", spontaneous: "espontânea" };

/** A conta da classe num nível: espaços, magias conhecidas e o mínimo do livro. O que já entrou vai para soma e avisos. */
function daFicha(c, nivel, itens, soma, avisos) {
  const tem = new Map(itens.map(i => [i.slug, i])), nome = (i) => emPt(i.name);
  const op = { flexivel: tem.has("flexible-spell-preparation"), dedicacaoFlexivel: tem.has("flexible-spellcaster-dedication") }, k = CLASSES[c]; let e = daClasse(c, nivel, op), m = k.tipo === "spontaneous" ? [...e] : null;
  if (m && m[10]) m[10] = 2; if (op.flexivel) avisos.push("Conjurador Flexível: menos espaços e menos truques.");
  const escola = c === "wizard" ? itens.find(i => /^school-of-/.test(i.slug ?? "")) : null, unificada = escola?.slug === "school-of-unified-magical-theory";
  if (escola && !unificada && soma("escola", `${nome(escola)}: 1 truque e 1 espaço a mais por ranque`, {})) e = somar(e, daEscola(nivel));
  const musa = c === "bard" ? itens.find(i => i.system.traits?.otherTags?.includes("bard-muse")) : null; if (musa && soma("musa", `${nome(musa)}: a magia da musa`, {})) m[1]++;
  const de = { oracle: "oracle-mystery", psychic: "psychic-conscious-mind" }[c], dom = de && itens.find(i => i.system.traits?.otherTags?.includes(de) || /Granted Spells/i.test(i.system.description?.value ?? "") && !["mystery", "conscious-mind"].includes(i.slug));
  if (dom && soma("dom", `${nome(dom)}: as magias que vêm junto`, {})) m = somar(m, concedidas(dom.system.description?.value, nivel)); if (c === "psychic" && soma("psi", "Truques psi: 3", {})) m[0] += 3;
  for (const [s, x] of Object.entries(EXTRAS)) { const i = tem.get(s); if (!i) continue; const de = x.e?.(nivel), dm = x.m?.(nivel), txt = resumoDe(de ?? dm, de ? "espaço" : "magia"); if (!soma(s, `${nome(i)}: ${txt}`, {})) continue; if (de) e = somar(e, de); if (dm && m) m = somar(m, dm); }
  for (const [s, t] of Object.entries(VARIAM)) if (tem.has(s)) avisos.push(`${nome(tem.get(s))} ${t}.`);
  const licoes = itens.filter(i => ["basic-lesson", "greater-lesson", "major-lesson"].includes(i.slug)).length;
  return { e, m, livro: doLivro(c, nivel, { escola: !!escola && !unificada, unificada, licoes }) };
}
const pego = (i) => i.system.level?.taken ?? 1;
/** A mesma conta em cada nível, de 1 ao atual, com os talentos que o personagem já tinha em cada um. */
export function nivelANivel(a) { const c = a.class?.slug, f = guardado(a), itens = a.items.filter(i => ["feat", "heritage"].includes(i.type)); if (!CLASSES[c]) return []; return Array.from({ length: a.level }, (_, i) => daFicha(c, i + 1, i + 1 === a.level ? itens : itens.filter(x => pego(x) <= i + 1), (id) => !f.sem[id], [])); }

/** Tudo de uma vez: as origens que o personagem tem, as listas da ficha e a comparação. */
export function dadosDe(a) {
  const f = guardado(a), nivel = a.level, c = a.class?.slug, itens = a.items.filter(i => ["feat", "heritage"].includes(i.type)), tem = new Map(itens.map(i => [i.slug, i])), nome = (i) => emPt(i.name), origens = [], somas = [], avisos = [];
  const soma = (id, txt, o) => { const x = { id, txt, ligada: !f.sem[id], ...o }; somas.push(x); return x.ligada; };
  if (CLASSES[c]) {
    const k = CLASSES[c], { e, m, livro } = daFicha(c, nivel, itens, soma, avisos), o = { id: "classe", nome: emPt(a.class.name), tipo: k.tipo, trad: k.trad ?? null, espacos: e, magias: m, livro }; origens.push(o);
    if (c === "animist") { const v = dasAparicoes(nivel); origens.unshift({ id: "aparicoes", nome: "Aparições", tipo: "spontaneous", trad: "divine", nomes: ["apparition", "apari"], espacos: v, magias: null }); }
    if (c === "cleric" && tem.has("divine-font")) origens.unshift({ id: "fonte", nome: "Fonte divina", tipo: "prepared", trad: "divine", nomes: ["font", "fonte", "heal", "harm", "cura"], soPeloNome: true, espacos: fonteDivina(nivel), magias: null });
  }
  for (const q of arquetipos(itens.map(i => ({ slug: i.slug, nome: i.name, texto: i.system.description?.value })))) {
    if (q.id === c) continue; const v = doArquetipo(nivel, q.tem); if (!v.some(x => x)) continue; const ded = q.nome ? emPt(q.nome) : "";
    origens.push({ id: `arq:${q.id}`, nome: `${(ded || q.id).replace(/\s*(Dedication|Dedicação)\s*/i, " ").replace(/^\s*(de|do|da)\s+/i, "").trim() || q.id} (arquétipo)`, tipo: q.tipo, trad: q.trad, nomes: [q.id], espacos: v, magias: q.tipo === "spontaneous" ? [...v] : null });
  }
  const entradas = a.itemTypes.spellcastingEntry.filter(e => ["prepared", "spontaneous"].includes(e.system.prepared.value));
  const listas = entradas.map(e => ({ id: e.id, nome: e.name, tipo: e.system.prepared.value, trad: e.system.tradition?.value || null, soma: Object.values(e.system.slots).reduce((s, x) => s + (x.max || 0), 0) }));
  const de = casar(listas, origens, f.listas), usadas = new Set(Object.values(de));
  // sem uma lista só dela, a fonte divina conta na lista do Clérigo
  const fonte = origens.find(o => o.id === "fonte"), cls = origens.find(o => o.id === "classe"); if (fonte && !usadas.has("fonte")) { origens.splice(origens.indexOf(fonte), 1); if (soma("fonte", `Fonte divina na mesma lista: ${resumoDe(fonte.espacos, "espaço")}`, {})) cls.espacos = somar(cls.espacos, fonte.espacos); }
  return { nivel, origens, somas, avisos, fora: f.fora, classe: c, flexivel: tem.has("flexible-spell-preparation"), dedicacaoFlexivel: tem.has("flexible-spellcaster-dedication"),
    listas: listas.map(l => lista(entradas.find(e => e.id === l.id), l, origens.find(o => o.id === de[l.id]) ?? null, Object.entries(f.fora).filter(([, x]) => x.lista === l.id).map(([id, x]) => ({ id, ...x })))),
    faltamListas: origens.filter(o => !usadas.has(o.id) && !listas.some(l => f.listas[l.id] === "nada" && l.tipo === o.tipo)) };
}
function resumoDe(v, coisa) { const l = v.map((n, r) => [r, n]).filter(([, n]) => n); return l.length > 2 && l.every(([, n]) => n === l[0][1]) ? `${l[0][1]} ${coisa} a mais por ranque, do ${l[0][0]}º ao ${l.at(-1)[0]}º` : l.map(([r, n]) => r ? `${n} ${coisa}${n > 1 ? "s" : ""} de ${r}º ranque` : `${n} ${doRanque(0, n)}`).join(" e "); }

/** Uma lista da ficha diante da origem dela. */
function lista(e, l, o, fora) {
  const tem = vazio().map((_, r) => e.system.slots[`slot${r}`]?.max ?? 0), magias = [...(e.spells ?? [])].filter(s => !s.isFocusSpell && !s.isRitual && !ehDoDia(s)), esp = l.tipo === "spontaneous", flex = !!e.system.prepared.flexible;
  const conhece = vazio(); for (const s of magias) conhece[s.isCantrip ? 0 : Math.min(10, s.rank)]++;
  const r = { id: l.id, nome: l.nome, tipo: l.tipo, origem: o, fora, flex, magiasDaFicha: magias }; if (!o) return r;
  const cabe = esperado({ espacos: o.espacos, magias: esp ? o.magias ?? null : null }, fora); r.cabe = cabe; r.espacos = { ...comparar(tem, cabe.espacos, esp ? 1 : 0), de: tem };
  if (esp && cabe.magias) r.magias = comparar(conhece, cabe.magias);
  if (esp) { const com = new Set(magias.filter(s => !s.isCantrip && s.system.location?.signature).map(s => s.rank)); r.semAssinatura = o.id === "classe" && e.actor.level >= 3 ? cabe.espacos.map((n, k) => k && k < 10 && n && conhece[k] && !com.has(k) ? k : 0).filter(Boolean) : []; }
  if (!esp) { r.vazios = flex ? 0 : tem.reduce((s, n, k) => s + ((e.system.slots[`slot${k}`]?.prepared ?? []).slice(0, n).filter(p => !p?.id).length), 0); if (o.livro) r.livro = { ...o.livro, temT: conhece[0], temM: conhece.slice(1).reduce((x, y) => x + y, 0) }; if (flex) r.colecao = { tem: magias.filter(s => !s.isCantrip && s.system.location?.signature).length, cabe: cabe.espacos.slice(1).reduce((x, y) => x + y, 0) }; }
  return r;
}

const precisa = (l) => !!l.cabe && l.espacos.linhas.some(x => x.estado !== "certo");
/** O que gravar numa lista para ela ficar com os espaços do nível. Os novos já entram cheios; o que estava preparado continua. */
function mudancas(a, l) {
  const e = a.items.get(l.id), up = { _id: l.id }, bruto = (r) => { const p = e._source.system.slots[`slot${r}`]?.prepared; return Array.isArray(p) ? p : Object.values(p ?? {}); };
  const cura = l.origem.id === "fonte" ? levarFonte(vazio().map((_, r) => bruto(r)), l.cabe.espacos, e.spells?.find?.(s => !s.isCantrip)?.id ?? null) : null;
  for (const x of l.espacos.linhas) {
    if (x.estado === "certo") continue; const k = `system.slots.slot${x.r}`, v = e.system.slots[`slot${x.r}`]?.value ?? 0; up[`${k}.max`] = x.cabe; up[`${k}.value`] = Math.max(0, Math.min(x.cabe, v + Math.max(0, x.cabe - x.tem)));
    if (cura) up[`${k}.prepared`] = cura[x.r]; else if (l.tipo === "prepared") up[`${k}.prepared`] = Array.from({ length: l.flex && x.r ? 0 : x.cabe }, (_, i) => bruto(x.r).filter(p => p?.id)[i] ?? { id: null, expended: false });
  }
  return up;
}
/** Acerta todas as listas de uma vez. Só pergunta quando algum espaço vai sumir de verdade. */
async function acertar(a) {
  const ls = dadosDe(a).listas.filter(precisa); if (!ls.length) return;
  const menos = ls.filter(l => l.espacos.passou && !mudouDeRanque(l.espacos.de, l.cabe.espacos)).map(l => `<li><b>${h(l.nome)}</b>: ${l.espacos.linhas.filter(x => x.estado === "passou").map(x => `${x.r ? `${x.r}º ranque` : "truques"}, de ${x.tem} para ${x.cabe}`).join("; ")}</li>`);
  if (menos.length && !await foundry.applications.api.DialogV2.confirm({ window: { title: "Acertar os espaços" }, rejectClose: false, content: `<p>Há espaços a mais nestas listas:</p><ul>${menos.join("")}</ul><p>Tirar o que passou? Se vieram de um item ou talento, cancele e anote em “Por fora”.</p>` })) return;
  await a.updateEmbeddedDocuments("Item", ls.map(l => mudancas(a, l)));
  const faltam = dadosDe(a).listas.reduce((s, l) => s + (l.vazios || 0), 0); ui.notifications.info(`Espaços de magia acertados para o nível ${a.level}: ${ls.map(l => l.nome).join(", ")}.${faltam ? ` Falta preparar magia em ${faltam} ${faltam === 1 ? "espaço" : "espaços"}.` : ""}`);
}
async function anotar(a, l) {
  const r = await foundry.applications.api.DialogV2.prompt({ window: { title: "Magia ou espaço por fora" }, rejectClose: false, content: `<p>Para o que veio de um item, de uma recompensa ou de um talento que eu não conheço. Um número negativo tira.</p>
    <div class="form-group"><label>De onde veio</label><input type="text" name="nome" maxlength="60" placeholder="Ex.: Anel de Magia" autofocus></div><div class="form-group"><label>Ranque</label><select name="r">${vazio().map((_, i) => `<option value="${i}" ${i === 1 ? "selected" : ""}>${RANQUE(i)}</option>`).join("")}</select></div>
    <div class="form-group"><label>Quantos</label><input type="number" name="q" value="1" min="-9" max="20" step="1"></div><div class="form-group"><label>O quê</label><select name="t">${l.tipo === "spontaneous" ? `<option value="magia">Magia conhecida</option><option value="espaco">Espaço por dia</option><option value="tudo">Os dois</option>` : `<option value="espaco">Espaço por dia</option>`}</select></div>`,
    ok: { label: "Anotar", callback: (ev, b) => { const x = b.form.elements; return { nome: x.nome.value.trim(), r: Number(x.r.value), q: Math.trunc(Number(x.q.value)) || 0, t: x.t.value }; } } });
  if (!r?.q) return; if (l.tipo === "spontaneous" && !r.r && r.t === "espaco") r.t = "magia"; return gravar(a, { fora: { ...guardado(a).fora, [foundry.utils.randomID(8)]: { lista: l.id, ...r } } });
}

// ---- desenho -----------------------------------------------------------------------------------
/** O que falta ou passou numa lista, em poucas palavras. */
function pendencias(l) {
  if (!l.origem) return []; const out = [], diz = (c, um, varios) => { if (c.falta) out.push(`${c.falta === 1 ? "falta" : "faltam"} ${c.falta} ${c.falta === 1 ? um : varios}`); if (c.passou) out.push(`${c.passou} ${c.passou === 1 ? um : varios} a mais`); }, p = (c, so) => { const x = c.linhas.filter(so); return { falta: x.reduce((s, y) => s + Math.max(0, y.cabe - y.tem), 0), passou: x.reduce((s, y) => s + Math.max(0, y.tem - y.cabe), 0) }; };
  const tr = l.magias ?? l.espacos; if (mudouDeRanque(l.espacos.de, l.cabe.espacos)) out.push("espaços mudam de ranque"); else diz(p(l.espacos, x => x.r > 0), "espaço", "espaços"); diz(p(tr, x => !x.r), "truque", "truques"); if (l.magias) diz(p(l.magias, x => x.r > 0), "magia", "magias");
  if (l.livro) { const m = l.livro.magias - l.livro.temM, t = l.livro.truques - l.livro.temT; if (m > 0) out.push(`${m === 1 ? "falta 1 magia" : `faltam ${m} magias`} no livro`); if (t > 0) out.push(`${t === 1 ? "falta 1 truque" : `faltam ${t} truques`} no livro`); }
  if (l.colecao && l.colecao.tem !== l.colecao.cabe) out.push(`coleção do dia: ${l.colecao.tem} de ${l.colecao.cabe}`); return out;
}
const etiquetas = (d) => d.listas.filter(l => l.origem).map(l => { const p = pendencias(l); return `<span class="rmg-chip ${p.length ? "falta" : "certo"}" data-tooltip="${h(l.nome)}">${h(l.origem.nome)}: ${p.join(", ") || "certo"}</span>`; }).join("") + d.faltamListas.map(o => `<span class="rmg-chip falta">${h(o.nome)}: sem lista na ficha</span>`).join("");
function tabela(l) {
  const linhas = [["Espaços", l.espacos], ["Magias", l.magias]].filter(([, c]) => c), rs = [...new Set(linhas.flatMap(([, c]) => c.linhas.map(x => x.r)))].sort((a, b) => a - b); if (!rs.length) return "";
  return `<table class="rmg-tabela"><thead><tr><th></th>${rs.map(r => `<th scope="col">${RANQUE(r)}</th>`).join("")}</tr></thead><tbody>${linhas.map(([n, c]) => `<tr><th scope="row">${n}</th>${rs.map(r => { const x = c.linhas.find(y => y.r === r); return x ? `<td class="${x.estado}" data-tooltip="${x.estado === "certo" ? "Certo" : x.estado === "falta" ? `Falta ${x.cabe - x.tem}` : `${x.tem - x.cabe} a mais`}">${x.tem}/${x.cabe}</td>` : `<td>–</td>`; }).join("")}</tr>`).join("")}</tbody></table>`;
}
function listaHtml(l, d, aberto) {
  const escolhas = `<label class="rmg-origem"><span>De onde vem</span><select data-mg-origem="${l.id}" ${aberto ? "" : "disabled"}>${d.origens.map(o => `<option value="${o.id}" ${o.id === l.origem?.id ? "selected" : ""}>${h(o.nome)}</option>`).join("")}<option value="nada" ${l.origem ? "" : "selected"}>Não contar</option></select></label>`;
  const topoL = `<div class="rmg-cabeca"><b>${h(l.nome)}</b><em>${TIPO[l.tipo]}${l.flex ? ", flexível" : ""}</em>${escolhas}</div>`; if (!l.origem) return `<div class="rmg-lista">${topoL}</div>`;
  const extra = [l.livro && `<span data-tooltip="O mínimo do nível. Aprender Magia põe mais, então passar é normal.">${d.classe === "witch" ? "Com o familiar" : d.classe === "necromancer" ? "No réquiem" : "No livro"}: <b>${l.livro.temM}/${l.livro.magias}</b> magias, <b>${l.livro.temT}/${l.livro.truques}</b> truques</span>`, l.colecao && `<span>Coleção do dia: <b>${l.colecao.tem}/${l.colecao.cabe}</b></span>`].filter(Boolean).join(" · ");
  const mudou = mudouDeRanque(l.espacos.de, l.cabe.espacos), notas = [mudou ? `Neste nível, os espaços ${mudou[1] > mudou[0] ? "sobem" : "descem"} do ${mudou[0]}º para o ${mudou[1]}º ranque. O botão leva as magias junto.` : "", l.vazios ? `${l.vazios} ${l.vazios === 1 ? "espaço está" : "espaços estão"} sem magia preparada.` : "", l.semAssinatura?.length ? `Sem magia de assinatura: ${l.semAssinatura.map(r => `${r}º`).join(", ")} ranque.` : ""].filter(Boolean).join(" ");
  return `<div class="rmg-lista">${topoL}${tabela(l)}${extra ? `<p class="rp-nota">${extra}</p>` : ""}${notas ? `<p class="rp-nota">${notas}</p>` : ""}${l.fora.map(x => `<p class="rmg-fora"><span>${h(x.nome || "Por fora")}: ${x.q > 0 ? "+" : ""}${x.q} ${x.r ? `${x.t === "magia" ? "magia" : x.t === "espaco" ? "espaço" : "espaço e magia"} de ${x.r}º ranque` : doRanque(0, Math.abs(x.q))}</span>${aberto ? `<a data-mg-tirar="${x.id}" role="button" tabindex="0" aria-label="Tirar" data-tooltip="Tirar"><i class="fa-solid fa-xmark"></i></a>` : ""}</p>`).join("")}
    ${aberto ? `<div class="rmg-botoes"><button type="button" data-mg-fora="${l.id}" data-tooltip="Espaço ou magia que veio de item, recompensa ou outro talento"><i class="fa-solid fa-plus"></i> Por fora</button></div>` : ""}</div>`;
}
function painel(a, d, pode) {
  const aberto = a.isOwner && pode; if (!d.origens.length && !d.listas.length) return ""; const ganhos = CLASSES[d.classe] ? porNivel(d.classe, Math.min(20, d.nivel + 1), { flexivel: d.flexivel, dedicacaoFlexivel: d.dedicacaoFlexivel }) : [], esp = CLASSES[d.classe]?.tipo === "spontaneous";
  const frase = (g) => [g.espacos.length ? g.espacos.map(([r, n]) => r ? `${n} ${esp ? (n === 1 ? "espaço e magia" : "espaços e magias") : n === 1 ? "espaço" : "espaços"} de ${r}º ranque` : `${n} ${doRanque(0, n)}`).join(", ") : "nenhum espaço novo", g.livro && d.classe !== "witch" ? "2 magias novas no livro" : g.livro ? "2 magias novas com o familiar" : ""].filter(Boolean).join("; ");
  return `${d.listas.map(l => listaHtml(l, d, aberto)).join("")}${d.faltamListas.length ? `<p class="rp-nota"><b>Sem lista na ficha:</b> ${h(d.faltamListas.map(o => o.nome).join(", "))}. Crie a lista de magias (${d.faltamListas.map(o => TIPO[o.tipo]).filter((x, i, l) => l.indexOf(x) === i).join(" ou ")}) no fim desta aba, ou diga acima qual já é.</p>` : ""}
    ${d.somas.length ? `<div class="rp-extra"><p class="rp-nota">Já entrou na conta</p>${d.somas.map(s => `<label class="rp-fonte ${s.ligada ? "on" : ""}"><input type="checkbox" data-mg-soma="${s.id}" ${s.ligada ? "checked" : ""} ${aberto ? "" : "disabled"}><span>${h(s.txt)}</span></label>`).join("")}</div>` : ""}
    ${d.avisos.length ? `<p class="rp-nota"><i class="fa-solid fa-circle-info"></i> ${h(d.avisos.join(" "))}</p>` : ""}
    ${niveisHtml(a, d, aberto)}${livroHtml(a, d, aberto)}
    ${ganhos.length ? `<details class="rmg-ganhos" data-mg-ganhos ${ganhosAbertos ? "open" : ""}><summary>O que a classe dá em cada nível</summary><ol>${ganhos.map(g => `<li class="${g.nivel > d.nivel ? "vem" : ""}"><b>Nível ${g.nivel}${g.nivel > d.nivel ? " (próximo)" : ""}</b> ${frase(g)}</li>`).join("")}</ol></details>` : ""}`;
}
let ganhosAbertos = false;
function por(app, el) {
  const a = app.actor; if (!el || a?.type !== "character" || !game.settings.get(MODULO, "magiasNaFicha")) return; const aba = el.querySelector('.tab[data-tab="spellcasting"] .tab[data-tab="known-spells"]') ?? el.querySelector('.tab[data-tab="spellcasting"]'); if (!aba) return;
  aba.querySelectorAll(":scope > .rotr-magias").forEach(x => x.remove()); const d = dadosDe(a); if (!d.origens.length && !d.listas.length) return;
  const caixa = document.createElement("section"), aberto = game.settings.get(MODULO, "magiasAberto"), mexe = a.isOwner && app.isEditable ? d.listas.filter(precisa).length : 0; caixa.className = `rotr-pericias rotr-magias${aberto ? "" : " fechado"}`;
  caixa.innerHTML = `<div class="rmg-topo"><div class="rp-titulo" data-mg-abre role="button" tabindex="0" aria-expanded="${aberto}"><i class="fa-solid ${aberto ? "fa-chevron-down" : "fa-chevron-right"}"></i> Contagem de magias</div>${etiquetas(d)}${mexe ? `<button type="button" data-mg-acertar data-tooltip="Põe na ficha os espaços do nível, em todas as listas. O que está preparado continua."><i class="fa-solid fa-wand-magic-sparkles"></i> Acertar os espaços</button>` : ""}</div>${aberto ? painel(a, d, app.isEditable) : ""}`; aba.prepend(caixa);
  const erro = (x) => console.error("rotr | magias", x); caixa.querySelector("[data-mg-ganhos]")?.addEventListener("toggle", (e) => { ganhosAbertos = e.target.open; });
  caixa.addEventListener("change", (e) => { const t = e.target, f = guardado(a); e.stopPropagation(); const feito = mudaNivel(a, d, t) ?? mudaLivro(a, d, t); if (feito) return void feito.catch(erro); if (t.dataset.mgOrigem) return void gravar(a, { listas: { ...f.listas, [t.dataset.mgOrigem]: t.value } }).catch(erro); if (t.dataset.mgSoma) { const sem = { ...f.sem }; if (t.checked) delete sem[t.dataset.mgSoma]; else sem[t.dataset.mgSoma] = true; gravar(a, { sem }).catch(erro); } });
  const clique = async (e) => {
    const b = (s) => e.target.closest(s); if (b("[data-mg-abre]")) { await game.settings.set(MODULO, "magiasAberto", !game.settings.get(MODULO, "magiasAberto")); return app.render(); }
    let x = cliqueNivel(a, e) ?? cliqueLivro(a, d, e); if (x) return x; if (b("[data-mg-acertar]")) return acertar(a); if ((x = b("[data-mg-fora]"))) return anotar(a, dadosDe(a).listas.find(l => l.id === x.dataset.mgFora)); if ((x = b("[data-mg-tirar]"))) { const fora = { ...guardado(a).fora }; delete fora[x.dataset.mgTirar]; return gravar(a, { fora }); }
  };
  ligarLivro(a, d, caixa); caixa.addEventListener("click", (e) => { if (e.target.closest("[data-mg-abre], button, a")) { e.stopPropagation(); clique(e).catch(erro); } }); caixa.addEventListener("keydown", (e) => { if (["Enter", " "].includes(e.key) && e.target.matches("[role=button]")) { e.preventDefault(); clique(e).catch(erro); } });
}
export function registrarMagias() {
  registrarNiveis(); registrarLivro(); const refaz = () => { for (const a of game.actors) if (a.type === "character") a.render(false); };
  game.settings.register(MODULO, "magiasNaFicha", { name: "Contagem de magias na ficha", hint: "No alto da aba de magias: quantos espaços, truques e magias conhecidas cabem no nível, o que falta e o que passou.", scope: "client", config: true, type: Boolean, default: true, onChange: refaz });
  game.settings.register(MODULO, "magiasAberto", { scope: "client", config: false, type: Boolean, default: false });
  Hooks.on("renderCharacterSheetPF2e", (app, html) => { try { por(app, html instanceof HTMLElement ? html : html?.[0]); } catch (e) { console.warn("rotr | contagem de magias", e); } });
}
