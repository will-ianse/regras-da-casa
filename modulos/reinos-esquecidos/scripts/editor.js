// =============================================================================
// Reinos Esquecidos — editar divindades e povos na própria página do guia.
// O que o Mestre muda fica no ajuste "meus" ({ deuses: { id: campos }, povos: { id: campos } }),
// por cima do que vem no módulo: atualização não apaga, e dá para voltar ao original.
// =============================================================================
import { ID, PANTEOES, TENDENCIAS, dadosDivindade, descricaoPovo, diferenca, emblemaDe, lerDescricao, magiasDe, mudancasDaFicha, periciasDe, armasDe } from "./regras.js";
import { D, ajuste, guardar, juntarMinhas, nove, nomeDominio, nomePericia, nomeAtributo, nomeArma } from "./dados.js";
import { pack, docDa } from "./divindades.js";
import { packPovos, docDoPovo } from "./povos.js";

const h = (s) => foundry.utils.escapeHTML(String(s ?? "")), op = (p) => ({ pack: p.collection, reinos: true });
const SAN = [["", "Nenhuma"], ["can|holy,unholy", "Pode escolher sagrado ou profano"], ["can|holy", "Pode ser sagrado"], ["can|unholy", "Pode ser profano"], ["must|holy", "Deve ser sagrado"], ["must|unholy", "Deve ser profano"]];
const DIVINDADE = [["texto", "Como é", 5], ["areas", "Áreas de interesse", 2], ["editos", "Éditos", 3], ["anatemas", "Anátemas", 3], ["simbolo", "Símbolo", 2], ["animal", "Animal sagrado", 1], ["cores", "Cores sagradas", 1], ["nota", "Para o jogador", 3]];
const POVO = [["texto", "Como são", 5], ["onde", "Onde vivem", 2], ["linguas", "Línguas", 1], ["idade", "Idade", 1], ["nomes", "Nomes", 3], ["nota", "Para o jogador", 3]];
const meus = () => { const m = foundry.utils.deepClone(ajuste("meus") ?? {}); m.deuses ??= {}; m.povos ??= {}; return m; };
const gravar = async (m) => { await guardar("meus", m); juntarMinhas(); };
const semCodigo = (t) => (/<(?!\/?p\b)/i.test(t ?? "") ? t : (t ?? "").replace(/<\/p>\s*<p[^>]*>/gi, "\n").replace(/<\/?p[^>]*>/gi, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")), comCodigo = (t) => (!t.trim() ? "" : /<\w/.test(t) ? t : t.trim().split(/\n+/).map(x => `<p>${h(x)}</p>`).join(""));

export const novaDivindade = () => ({ id: `minha-${foundry.utils.randomID(8).toLowerCase()}`, nova: true, nome: "", titulo: "", panteao: "mesa", grau: "Menor", tend: "N", areas: "", editos: "", anatemas: "", simbolo: "", animal: "", cores: "", texto: "", nota: "", extra: "", san: null, fonte: ["heal", "harm"], atributos: ["wis"], pericias: [], armas: [], dominios: [], alternativos: [], magiasMinhas: {}, img: "icons/svg/angel.svg", busca: "" });
/** Cópia para mexer, com as listas já resolvidas. */
export const rascunhoDeus = (d, img) => ({ ...foundry.utils.deepClone(d), pericias: periciasDe(d), armas: armasDe(d), magiasMinhas: magiasDe(d, nove()), img: img ?? d.img ?? emblemaDe(d.id), _antes: img });

let magias = null; // índice das magias, montado na primeira busca
/** O nome na língua da mesa, se o módulo de tradução tiver. */
const nomeMagia = (n) => game.modules.get("rotr-sistemas-casa")?.api?.traducao?.nome?.(n) ?? n;
const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
async function acharMagias(t, grau) {
  magias ??= [...await game.packs.get("pf2e.spells-srd").getIndex({ fields: ["system.level.value", "system.traits.value"] })].filter(i => !["cantrip", "focus"].some(x => i.system?.traits?.value?.includes(x)));
  const q = limpo(t).split(/\s+/).filter(Boolean); return magias.filter(i => i.system.level.value <= grau && q.every(x => limpo(`${i.name} ${nomeMagia(i.name)} ${i.originalName ?? i.flags?.babele?.originalName ?? ""}`).includes(x))).sort((a, b) => b.system.level.value - a.system.level.value || a.name.localeCompare(b.name)).slice(0, 12);
}

/** Monta o formulário dentro do painel. Devolve ler(): o rascunho com o que está na tela. */
export function montarEditor(el, d, tipo) {
  const deus = tipo === "deus", campos = deus ? DIVINDADE : POVO, opc = (l, v) => l.map(([k, n]) => `<option value="${h(k)}" ${k === v ? "selected" : ""}>${h(n)}</option>`).join("");
  const lista = (k, rot, nomes) => `<div class="re-campo"><span>${rot}</span><div class="re-lista" data-lista="${k}"></div><select data-soma="${k}"><option value="">Acrescentar…</option>${nomes.map(([v, n]) => `<option value="${h(v)}">${h(n)}</option>`).join("")}</select></div>`;
  const ord = (o, f) => Object.keys(o ?? {}).map(k => [k, f(k)]).sort((a, b) => a[1].localeCompare(b[1], "pt")), P = CONFIG.PF2E, dom = ord(P.deityDomains, nomeDominio), nomes = { atributos: nomeAtributo, pericias: nomePericia, armas: nomeArma, dominios: nomeDominio, alternativos: nomeDominio };
  el.innerHTML = `<form class="re-form" autocomplete="off">${deus ? `<div class="re-topo"><button type="button" data-img data-tooltip="Trocar a imagem"><img src="${h(d.img)}" alt=""></button><div><label class="re-campo"><span>Nome</span><input name="nome" value="${h(d.nome)}" required></label><label class="re-campo"><span>Título</span><input name="titulo" value="${h(d.titulo)}"></label></div></div>
      <div class="re-dois"><label class="re-campo"><span>Panteão</span><select name="panteao">${opc(Object.entries(PANTEOES), d.panteao)}</select></label><label class="re-campo"><span>Tendência</span><select name="tend">${opc(Object.entries(TENDENCIAS), d.tend)}</select></label><label class="re-campo"><span>Poder</span><input name="grau" value="${h(d.grau)}"></label><label class="re-campo"><span>Outros nomes, para a busca</span><input name="busca" value="${h(d.busca)}"></label></div>` : `<label class="re-campo"><span>Nome</span><input name="nome" value="${h(d.nome)}" required></label>`}
    ${campos.map(([k, n, l]) => `<label class="re-campo"><span>${n}</span>${l > 1 ? `<textarea name="${k}" rows="${l}">${h(d[k])}</textarea>` : `<input name="${k}" value="${h(d[k])}">`}</label>`).join("")}<label class="re-campo"><span>Texto a mais (opcional)</span><textarea name="extra" rows="2">${h(semCodigo(d.extra))}</textarea></label>
    ${deus ? `<h4>Na ficha</h4><div class="re-dois"><label class="re-campo"><span>Santificação</span><select name="san">${opc(SAN, d.san ? `${d.san[0]}|${[...d.san[1]].sort().join(",")}` : "")}</select></label><div class="re-campo"><span>Fonte divina</span><div class="re-marcas"><label><input type="checkbox" name="fonte" value="heal" ${d.fonte.includes("heal") ? "checked" : ""}> Cura</label><label><input type="checkbox" name="fonte" value="harm" ${d.fonte.includes("harm") ? "checked" : ""}> Dano</label></div></div></div>
      ${lista("atributos", "Atributo", ord(P.abilities, nomeAtributo))}${lista("pericias", "Perícia", ord(P.skills, nomePericia))}${lista("armas", "Arma predileta", ord(P.baseWeaponTypes, nomeArma))}${lista("dominios", "Domínios", dom)}${lista("alternativos", "Domínios alternativos", dom)}
      <div class="re-campo"><span>Magias de clérigo, uma por círculo</span><div class="re-magias"></div><small>Procure pelo nome ou arraste a magia para a linha.</small></div>
      <label class="re-marca"><input type="checkbox" name="fora" ${d.fora ? "checked" : ""}> Esconder dos jogadores e das listas</label>${d.nova && !D.divindades.some(x => x.id === d.id) ? "" : `<label class="re-marca"><input type="checkbox" name="fichas" checked> Atualizar também os personagens que já seguem esta divindade</label>`}` : ""}</form>`;
  const f = el.querySelector("form"); f.addEventListener("submit", (e) => e.preventDefault()); if (!deus) return () => ({ ...d, ...lerTextos(f, campos) });
  const desenhar = (k) => { f.querySelector(`[data-lista="${k}"]`).innerHTML = d[k].map(v => `<span>${h(nomes[k](v))}<a data-tira="${h(v)}" data-de="${k}" aria-label="Tirar" data-tooltip="Tirar">×</a></span>`).join(""); };
  for (const k of Object.keys(nomes)) desenhar(k);
  for (const s of f.querySelectorAll("[data-soma]")) s.addEventListener("change", () => { const k = s.dataset.soma; if (s.value && !d[k].includes(s.value)) d[k].push(s.value); s.value = ""; desenhar(k); });
  f.addEventListener("click", (e) => { const a = e.target.closest("[data-tira]"); if (a) { const k = a.dataset.de; d[k] = d[k].filter(v => v !== a.dataset.tira); desenhar(k); } });
  f.querySelector("[data-img]").addEventListener("click", () => new foundry.applications.apps.FilePicker.implementation({ type: "image", current: d.img, callback: (p) => { d.img = p; f.querySelector("[data-img] img").src = p; } }).render(true));
  const cx = f.querySelector(".re-magias"), linha = async (g) => { const u = d.magiasMinhas[g], li = cx.querySelector(`[data-g="${g}"]`), i = u ? await fromUuid(u) : null; li.querySelector("b").textContent = `${g}º`; const inp = li.querySelector("input"); inp.value = (i ? nomeMagia(i.name) : null) ?? (u ? "magia não encontrada" : ""); li.querySelector("a").hidden = !u; };
  cx.innerHTML = Array.from({ length: 9 }, (_, i) => `<div data-g="${i + 1}"><b></b><input type="search" placeholder="nenhuma"><a hidden aria-label="Tirar a magia" data-tooltip="Tirar">×</a><ul hidden></ul></div>`).join("");
  for (const li of cx.children) {
    const g = Number(li.dataset.g), inp = li.querySelector("input"), ul = li.querySelector("ul"); let vez = 0; linha(g); const pôr = (u) => { if (u) d.magiasMinhas[g] = u; else delete d.magiasMinhas[g]; ul.hidden = true; linha(g); };
    inp.addEventListener("focus", () => inp.select()); inp.addEventListener("input", async () => { const n = ++vez, t = inp.value.trim(); if (t.length < 2) { ul.hidden = true; return; } const l = await acharMagias(t, g); if (n !== vez) return; ul.innerHTML = l.map(i => `<li data-u="${h(i.uuid)}">${h(nomeMagia(i.name))} <small>${i.system.level.value}º${nomeMagia(i.name) === i.name ? "" : ` · ${h(i.name)}`}</small></li>`).join("") || `<li>Nada com esse nome.</li>`; ul.hidden = false; });
    ul.addEventListener("pointerdown", (e) => { e.preventDefault(); const u = e.target.closest("[data-u]")?.dataset.u; if (u) pôr(u); }); inp.addEventListener("blur", () => { ul.hidden = true; vez++; linha(g); }); inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const u = ul.hidden ? null : ul.querySelector("[data-u]")?.dataset.u; if (u) pôr(u); } });
    li.querySelector("a").addEventListener("click", () => pôr(null)); li.addEventListener("dragover", (e) => e.preventDefault());
    li.addEventListener("drop", async (e) => { e.preventDefault(); e.stopPropagation(); let x; try { x = await fromUuid(JSON.parse(e.dataTransfer.getData("text/plain")).uuid); } catch { /* não era um item */ } if (x?.type !== "spell") return ui.notifications.warn("Arraste uma magia."); pôr(x.uuid); });
  }
  return () => { const s = f.elements.san.value, n = { ...d, ...lerTextos(f, campos), titulo: f.elements.titulo.value.trim(), panteao: f.elements.panteao.value, tend: f.elements.tend.value, grau: f.elements.grau.value.trim(), busca: f.elements.busca.value.trim(), san: s ? [s.split("|")[0], s.split("|")[1].split(",")] : null, fonte: [...f.querySelectorAll("[name=fonte]:checked")].map(x => x.value), fora: f.elements.fora.checked }; n._fichas = f.elements.fichas?.checked ?? false; return n; };
}
const lerTextos = (f, campos) => ({ nome: f.elements.nome.value.trim(), extra: comCodigo(f.elements.extra.value), ...Object.fromEntries(campos.map(([k]) => [k, f.elements[k].value.trim()])) });

// ---- guardar -----------------------------------------------------------------------------
const soCampos = (d) => { const { id, meu, _fichas, _antes, magias, antigas, pericia, arma, ...r } = d; return r; };
/** O que muda no item: troca as magias inteiras, senão as tiradas voltariam. */
const paraItem = (d) => { const x = dadosDivindade(d, { versao: D.versaoDivindades, nove: nove() }); return { ...x, system: { ...x.system, spells: foundry.data.operators.ForcedReplacement.create(x.system.spells) } }; };
export async function guardarDeus(n) {
  if (!n.nome) { ui.notifications.warn("Dê um nome à divindade."); return false; }
  const base = D.base.divindades.find(x => x.id === n.id), m = meus(); let campos = soCampos(n);
  if (base) { campos = diferenca({ ...soCampos(base), pericias: periciasDe(base), armas: armasDe(base), magiasMinhas: magiasDe(base, nove()), img: base.img ?? emblemaDe(base.id) }, campos); if (campos.img && (campos.img === emblemaDe(n.id) || campos.img === n._antes && !m.deuses[n.id]?.img)) delete campos.img; if (!campos.fora) delete campos.fora; }
  if (Object.keys(campos).length) m.deuses[n.id] = campos; else delete m.deuses[n.id];
  await gravar(m); await porNoCompendio(n.id, n._fichas, base && !campos.img && n.img === n._antes); return true;
}
/** Põe a divindade no compêndio (e nas fichas, se pedido) como está agora nos dados. */
async function porNoCompendio(id, fichas, mesmaImagem = false) {
  const d = D.divindades.find(x => x.id === id), p = pack(); if (!d || !p) return; const doc = await docDa(id), dados = paraItem(d); if (doc && mesmaImagem) dados.img = doc.img; const pasta = p.folders.find(f => f.name === PANTEOES[d.panteao]) ?? (await foundry.utils.getDocumentClass("Folder").createDocuments([{ name: PANTEOES[d.panteao], type: "Item", sorting: "a" }], { pack: p.collection }))[0];
  if (doc) await doc.update({ ...dados, folder: pasta?.id ?? null, [`flags.${ID}.mexido`]: false }, { reinos: true }); else await foundry.utils.getDocumentClass("Item").createDocuments([{ ...dadosDivindade(d, { versao: D.versaoDivindades, nove: nove() }), folder: pasta?.id ?? null }], op(p));
  if (!fichas) return; let n = 0; for (const a of game.actors) for (const i of a.itemTypes?.deity ?? []) if (i.getFlag(ID, "deus") === id) { await i.update({ name: dados.name, img: dados.img, system: dados.system }); n++; }
  if (n) ui.notifications.info(`${d.nome}: ${n} ${n === 1 ? "ficha atualizada" : "fichas atualizadas"}.`);
}
/** Volta ao que vem no módulo ou, se foi o Mestre que criou, apaga. */
export async function desfazerDeus(id) {
  const m = meus(), nova = m.deuses[id]?.nova; delete m.deuses[id]; await gravar(m); if (nova) await (await docDa(id))?.delete(); else await porNoCompendio(id, true);
}
export async function guardarPovo(n) {
  if (!n.nome) { ui.notifications.warn("Dê um nome ao povo."); return false; }
  const base = D.base.povos.find(x => x.id === n.id), m = meus(), campos = diferenca(base, soCampos(n)); if (Object.keys(campos).length) m.povos[n.id] = campos; else delete m.povos[n.id];
  await gravar(m); await povoNoCompendio(n.id); return true;
}
/** Só nome e texto: a parte de regras, depois da linha, fica como está no item. */
async function povoNoCompendio(id) {
  const p = D.povos.find(x => x.id === id), doc = p.tipo === "n" ? null : await docDoPovo(id); if (!doc) return; const [, ...regra] = doc._source.system.description.value.split(/<hr\s*\/?>/i);
  await doc.update({ name: p.nome, "system.description.value": [descricaoPovo(p), ...regra].join("<hr>") }, { reinos: true });
}
export async function desfazerPovo(id) { const m = meus(); delete m.povos[id]; await gravar(m); await povoNoCompendio(id); }

// ---- quem mexeu direto na ficha do compêndio ------------------------------------------------
/** Lê as mudanças da ficha para o ajuste, e o guia passa a mostrar a mesma coisa. */
export async function lerDaFicha(doc) {
  const id = doc.getFlag(ID, "deus"), povo = doc.getFlag(ID, "povo"), m = meus();
  if (id) {
    const base = D.base.divindades.find(x => x.id === id), eu = m.deuses[id]; if (!base && !eu?.nova) return;
    const campos = mudancasDaFicha(doc._source.system, { nome: doc.name, img: doc.img, base: base ?? { id, ...eu }, listas: base ? [magiasDe(base), magiasDe(base, D.nove), ...(base.antigas ?? [])] : [] });
    const fica = base ? { ...(eu?.panteao ? { panteao: eu.panteao } : {}), ...(eu?.busca ? { busca: eu.busca } : {}), ...(eu?.fora ? { fora: true } : {}), ...campos } : { ...eu, ...campos }; if (Object.keys(fica).length) m.deuses[id] = fica; else delete m.deuses[id];
  } else if (povo) {
    const base = D.base.povos.find(x => x.id === povo); if (!base) return; const { extra, ...t } = lerDescricao(doc._source.system.description.value.split(/<hr\s*\/?>/i)[0], ["texto", "onde", "linguas", "idade", "nomes", "nota"]);
    const campos = diferenca(base, { nome: doc.name, ...t, extra }); if (Object.keys(campos).length) m.povos[povo] = campos; else delete m.povos[povo];
  } else return;
  await gravar(m); if (id) await doc.update({ [`flags.${ID}.mexido`]: false }, { reinos: true });
}
/** Na primeira vez: traz o que o Mestre já tinha mudado à mão antes de existir o editor. */
export async function lerMexidas() {
  if (!game.users.activeGM?.isSelf || !pack()) return; for (const i of [...await pack().getIndex({ fields: [`flags.${ID}`] })]) if (i.flags?.[ID]?.mexido && i.flags[ID].deus) { const d = await pack().getDocument(i._id); await lerDaFicha(d); }
}
export function vigiarFichas() {
  Hooks.on("updateItem", (doc, mud, o, quem) => { if (quem !== game.user.id || !game.user.isGM || o.reinos || ![pack()?.collection, packPovos()?.collection].includes(doc.pack) || !["name", "img", "system"].some(k => k in mud)) return; lerDaFicha(doc).catch(e => console.error("reinos | ler a ficha", e)); });
}
