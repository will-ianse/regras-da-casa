// =============================================================================
// Mapa de viagem — pinos clicáveis na cena. Passar o mouse mostra o nome e o
// resumo; clicar abre a descrição no Diário (aba "Mapas"). Sem texto, o Mestre
// pode escrever um na hora. Também: trazer descrições de um arquivo ou módulo.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { dadosDe, visiveis, areaDa, temMapa } from "./dados.js";
import { PINOS, SETAS, tipoDoPino, casar, conferir, pagina, norma } from "../../../rotr-sistemas-casa/scripts/viagem/lugares.js";
const { DialogV2 } = foundry.applications.api, esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));

export const pinosLigados = (s) => !!dadosDe(s).pinos;
const euVejo = () => { try { return game.settings.get(MODULO, "viagemPinos"); } catch { return true; } };
/** Tipos escondidos por este usuário (filtro da lista de lugares). */
export const filtro = new Set();
/** Outros nomes de cada lugar (o inglês, o antigo): os escritos no lugar e os que os módulos trazem. */
const apelidos = new Map();
export async function lerApelidos() { for (const f of fontes()) try { const j = await (await fetch(foundry.utils.getRoute(f.src))).json(); for (const l of j.lugares ?? []) if (l.outros?.length) juntarApelido(l.nome, l.outros); for (const [n, o] of Object.entries(j.nomes ?? {})) juntarApelido(n, o); } catch (e) { console.warn("rotr | nomes de lugares", e); } }
function juntarApelido(nome, outros) { const todos = [nome, ...outros]; for (const n of todos) apelidos.set(norma(n), [...new Set([...(apelidos.get(norma(n)) ?? []), ...todos])]); }
export const outrosNomes = (l) => [...new Set([...(l.outros ?? []), ...(apelidos.get(norma(l.nome)) ?? [])])].filter(n => norma(n) !== norma(l.nome));
/** Os outros nomes a partir da página do diário. */
export function nomesDaPagina(p) { const f = p.getFlag(MODULO, "lugar"), l = f && dadosDe(game.scenes.get(f.cena)).lugares.find(x => x.id === f.id); return outrosNomes(l ?? { nome: p.name }); }
/** O texto em que a busca procura. */
export const buscaDe = (l) => norma([l.nome, ...outrosNomes(l)].join(" "));
/** Com o painel traçando uma rota, o clique no pino escolhe o lugar em vez de abrir a descrição. fn(lugar) → true se usou. */
let desvio = null; export const desviarClique = (fn) => { desvio = fn; };
export const lerPagina = (l) => { const p = l.pagina ? fromUuidSync(l.pagina) : null; return p && (game.user.isGM || p.testUserPermission?.(game.user, "OBSERVER")) ? p : null; };

// ---- anotações presas aos lugares (parte do módulo da Cidade; sem ela, nada muda) ----
const notas = () => game.modules.get(MODULO).api?.anotacoes ?? null, ondeDe = (s, l) => ({ k: "lugar", cena: s.id, id: l.id, nome: l.nome });
export const notasDoLugar = (s, l) => l.cena ? 0 : notas()?.de(ondeDe(s, l)).length ?? 0;
export const anotarLugar = (s, id) => { const l = dadosDe(s).lugares.find(x => x.id === id); return l && notas()?.abrir({ onde: ondeDe(s, l) }); };
export const podeAnotar = () => !!notas();
/** Os lugares que este usuário pode escolher ao anotar, de todos os mapas que ele vê; o mapa aberto primeiro. */
export const lugaresAnotaveis = () => game.scenes.filter(s => temMapa(s) && podeIr(s)).sort((a, b) => (b.id === canvas.scene?.id) - (a.id === canvas.scene?.id)).flatMap(s => visiveis(dadosDe(s).lugares).filter(l => !l.cena).map(l => ({ cena: s.id, id: l.id, nome: l.nome, outros: outrosNomes(l), mapa: game.user.isGM ? s.name : s.navName || s.name })).sort((a, b) => a.nome.localeCompare(b.nome, "pt")));
export const nomesDoLugar = (cena, id) => { const l = dadosDe(game.scenes.get(cena)).lugares.find(x => x.id === id); return l ? [l.nome, ...outrosNomes(l)] : []; };

// ---- desenho -------------------------------------------------------------------------
const texturas = new Map(); let c = null, dica = null, mudo = false;
function glifo(icone) { const i = document.createElement("i"); i.className = icone.includes("fa-brands") ? icone : `fa-solid ${icone}`; i.style.cssText = "position:absolute;visibility:hidden"; document.body.append(i); const s = getComputedStyle(i, "::before"), r = { t: s.content.replace(/^["']|["']$/g, "").charAt(0), f: `${s.fontWeight || 900} 25px ${s.fontFamily}` }; i.remove(); return r; }
function textura(tipo, cheio, oculto, nota) {
  const k = `${tipo}|${cheio}|${oculto}|${nota}`; if (texturas.has(k)) return texturas.get(k); const p = PINOS[tipo], e = 2, cv = document.createElement("canvas"); cv.width = 56 * e; cv.height = 72 * e; const g = cv.getContext("2d"); g.scale(e, e);
  g.beginPath(); g.moveTo(28, 68); g.bezierCurveTo(22, 54, 5, 44, 5, 27); g.arc(28, 27, 23, Math.PI, 0); g.bezierCurveTo(51, 44, 34, 54, 28, 68); g.closePath();
  g.fillStyle = oculto ? "#6d717b" : p.cor; g.fill(); g.lineWidth = 3.5; g.strokeStyle = "#17130d"; g.stroke(); g.beginPath(); g.arc(28, 27, 17.5, 0, 7); g.fillStyle = cheio ? "#fff8e6" : "rgba(23,19,13,.32)"; g.fill();
  const q = glifo(p.icone); g.font = q.f.replace("25px", "20px"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = cheio ? (oculto ? "#50545e" : p.cor) : "#fff8e6"; g.fillText(q.t, 28, 28);
  if (nota) { g.beginPath(); g.arc(44.5, 11.5, 10, 0, 7); g.fillStyle = "#35d0ba"; g.fill(); g.lineWidth = 2.5; g.stroke(); const n = glifo("fa-feather-pointed"); g.font = n.f.replace("25px", "12px"); g.fillStyle = "#17130d"; g.fillText(n.t, 44.5, 12); }
  const t = PIXI.Texture.from(cv); texturas.set(k, t); return t;
}
/** A seta de uma passagem: disco com a flecha virada para onde se vai. */
function texturaSeta(dir, oculto) {
  const k = `seta|${dir}|${oculto}`; if (texturas.has(k)) return texturas.get(k); const e = 2, cv = document.createElement("canvas"); cv.width = cv.height = 72 * e; const g = cv.getContext("2d"); g.scale(e, e); g.translate(36, 36);
  g.beginPath(); g.arc(0, 0, 31, 0, 7); g.fillStyle = oculto ? "#6d717b" : PINOS.passagem.cor; g.fill(); g.lineWidth = 4; g.strokeStyle = "#17130d"; g.stroke(); g.rotate((SETAS[dir]?.[1] ?? 0) * Math.PI / 180);
  g.beginPath(); g.moveTo(0, -22); g.lineTo(17, -2); g.lineTo(7, -2); g.lineTo(7, 19); g.lineTo(-7, 19); g.lineTo(-7, -2); g.lineTo(-17, -2); g.closePath(); g.fillStyle = "#fff8e6"; g.fill(); g.lineWidth = 2; g.stroke();
  const t = PIXI.Texture.from(cv); texturas.set(k, t); return t;
}
/** A cena ativa e a que já está aberta valem mesmo sem permissão marcada nela. */
const podeIr = (s) => !!s && (game.user.isGM || s.active || s.id === canvas.scene?.id || s.testUserPermission(game.user, "LIMITED"));
/** Atravessa a passagem: abre o outro mapa na passagem de volta (ou no começo dele). todos: o Mestre leva a mesa inteira. */
export async function atravessar(l, todos = false) {
  const de = canvas.scene, s = game.scenes.get(l.cena); if (!s) return ui.notifications.warn(game.user.isGM ? "A cena desta passagem foi apagada. Mude o destino dela no Mapa de viagem." : "Esta passagem não leva a lugar nenhum agora."); if (!podeIr(s)) return ui.notifications.info("O Mestre ainda não abriu esse mapa para você.");
  if (todos && game.user.isGM) await s.activate(); if (canvas.scene?.id !== s.id) await s.view(); for (let i = 0; i < 100 && !(canvas.ready && canvas.scene?.id === s.id); i++) await new Promise(r => setTimeout(r, 100));
  const v = visiveis(dadosDe(s).lugares).filter(x => x.cena === de.id), volta = v.find(x => x.par === l.id) ?? v[0]; if (volta && canvas.scene?.id === s.id) await canvas.animatePan({ x: volta.x, y: volta.y, duration: 250 });
}
function balao() { if (dica?.isConnected) return dica; dica = document.createElement("div"); dica.id = "rotr-pino-dica"; document.body.append(dica); return dica; }
const some = () => { sobre?.(); sobre = null; if (dica) dica.style.display = "none"; };
/** O mapa ouve o mouse também por baixo das janelas: só vale quando o ponteiro está no mapa mesmo. */
let sobre = null; const noMapa = (ev) => !ev?.target || ev.target === canvas.app?.view;
window.addEventListener("pointermove", (ev) => { if (sobre && !noMapa(ev)) some(); }, { capture: true, passive: true });
function mostra(l, sp) {
  if (l.cena) { const b = balao(), r = sp.getBounds(), q = canvas.app.view.getBoundingClientRect(), s = game.scenes.get(l.cena); b.innerHTML = `<b>${esc(l.nome)}</b><small>${s ? `Abre o mapa ${esc(game.user.isGM ? s.name : s.navName || s.name)}` : "O mapa foi apagado"}${l.oculto ? ", escondida dos jogadores" : ""}</small>${podeIr(s) ? `<em>Clique para ir${game.user.isGM ? ". Shift + clique leva todos" : ""}</em>` : ""}`; b.style.display = "block"; b.style.left = `${Math.max(6, Math.min(innerWidth - b.offsetWidth - 6, q.left + r.x + r.width / 2 - b.offsetWidth / 2))}px`; const c = q.top + r.y - b.offsetHeight - 8; b.style.top = `${c > 6 ? c : q.top + r.bottom + 8}px`; return; }
  const b = balao(), p = lerPagina(l), r = sp.getBounds(), resumo = p?.getFlag(MODULO, "lugar")?.resumo; b.innerHTML = `<b>${esc(l.nome)}</b>${outrosNomes(l).length ? `<small>${esc(outrosNomes(l).join(", "))}</small>` : ""}<small>${esc(PINOS[tipoDoPino(l)].nome)}${l.oculto ? ", escondido dos jogadores" : ""}</small>${resumo ? `<p>${esc(resumo)}</p>` : ""}${notasDoLugar(canvas.scene, l) ? `<small><i class="fa-solid fa-feather-pointed"></i> ${notasDoLugar(canvas.scene, l)} ${notasDoLugar(canvas.scene, l) > 1 ? "anotações" : "anotação"}</small>` : ""}${p || destinos(canvas.scene, l).length ? `<em>${destinos(canvas.scene, l).length > 1 ? `Clique: ${destinos(canvas.scene, l).map(x => x.nome.toLowerCase()).join(", ")}` : p ? "Clique para ler" : "Clique para abrir"}</em>` : game.user.isGM ? "<em>Sem descrição. Clique para escrever</em>" : ""}${podeAnotar() ? "<em>Botão direito: anotar</em>" : ""}`;
  b.style.display = "block"; const q = canvas.app.view.getBoundingClientRect(), L = b.offsetWidth, A = b.offsetHeight; b.style.left = `${Math.max(6, Math.min(innerWidth - L - 6, q.left + r.x + r.width / 2 - L / 2))}px`; const cima = q.top + r.y - A - 8; b.style.top = `${cima > 6 ? cima : q.top + r.bottom + 8}px`;
}
const tamanho = () => { const z = canvas.stage.scale.x; return (z < 0.2 ? 24 : z < 0.35 ? 30 : 36) / 72 / z; };
export function apagarPinos() { some(); c?.destroy({ children: true }); c = null; }
/** Refaz os pinos (mudou a cena, os lugares ou o filtro). */
export function pintarPinos() {
  apagarPinos(); const s = canvas.scene; if (!canvas.ready || !s || !pinosLigados(s) || !euVejo()) return;
  c = canvas.interface.addChild(new PIXI.Container()); c.zIndex = 9990; c.eventMode = mudo ? "none" : "passive"; c.sortableChildren = true; const k = tamanho(), porLugar = notas()?.porChave() ?? {};
  for (const l of visiveis(dadosDe(s).lugares)) {
    const tipo = tipoDoPino(l); if (filtro.has(tipo)) continue; const sp = c.addChild(new PIXI.Sprite(l.cena ? texturaSeta(l.seta, !!l.oculto) : textura(tipo, !!lerPagina(l), !!l.oculto, !!porLugar[`l:${s.id}.${l.id}`])));
    sp.anchor.set(0.5, l.cena ? 0.5 : 68 / 72); sp.position.set(l.x, l.y); sp.scale.set(k / 2); sp.zIndex = l.y; sp.eventMode = "static"; sp.cursor = "pointer"; sp.lugar = l.id; let baixou = null;
    const larga = () => { if (sp.destroyed) return; sp.zIndex = l.y; sp.tint = 0xffffff; }, entra = (e) => { if (sobre === larga || !noMapa(e.nativeEvent)) return; some(); sobre = larga; sp.zIndex = 1e7; sp.tint = 0xffe9b0; mostra(l, sp); };
    sp.on("pointerover", entra); sp.on("pointermove", entra); sp.on("pointerout", () => { if (sobre === larga) some(); });
    let direito = null; sp.on("rightdown", (e) => { direito = [e.global.x, e.global.y]; }); sp.on("rightup", (e) => { const d = direito && Math.hypot(e.global.x - direito[0], e.global.y - direito[1]); direito = null; if (d === null || d >= 6 || l.cena || !podeAnotar()) return; some(); anotarLugar(s, l.id); });
    sp.on("pointerdown", (e) => { if (e.button) return; e.stopPropagation(); baixou = [e.global.x, e.global.y]; }); sp.on("pointerup", (e) => { if (!baixou) return; e.stopPropagation(); const d = Math.hypot(e.global.x - baixou[0], e.global.y - baixou[1]); baixou = null; if (d < 6) { some(); if (desvio?.(l)) return; if (l.cena) atravessar(l, e.shiftKey).catch(x => console.error("rotr | passagem", x)); else irAoLugar(s, l.id); } });
  }
}
export function escalarPinos() { if (!c) return; some(); const k = tamanho() / 2; for (const sp of c.children) sp.scale.set(k); }
// ---- para onde um lugar leva: descrição, Caderno da Cidade, mapa em outra cena -----------------
const cadernoDe = (l) => { try { return game.modules.get(MODULO).api?.cidades?.doLugar?.([l.nome, ...outrosNomes(l)]) ?? null; } catch { return null; } };
export function destinos(s, l) {
  const o = [], c = cadernoDe(l), m = l.mapa ? game.scenes.get(l.mapa) : null; if (lerPagina(l)) o.push({ nome: "Ler a descrição", icone: "fa-book-open", fazer: () => abrirPagina(lerPagina(l)) });
  if (c) o.push({ nome: `Caderno da Cidade${norma(c.nome) === norma(l.nome) ? "" : `: ${c.nome}`}`, icone: "fa-city", fazer: () => game.modules.get(MODULO).api.cidades.abrirCaderno(c.id) }); if (podeIr(m)) o.push({ nome: "Ir para o mapa da cidade", icone: "fa-diamond-turn-right", fazer: (ev) => atravessar({ id: l.id, cena: l.mapa }, ev?.shiftKey) });
  const n = notasDoLugar(s, l); if (n || !o.length && !game.user.isGM && podeAnotar()) o.push({ nome: n ? `Anotações (${n})` : "Anotar", icone: "fa-feather-pointed", fazer: () => anotarLugar(s, l.id) });
  return o;
}
let menu = null; const fechaMenu = () => { menu?.remove(); menu = null; };
/** Um destino só: abre direto. Mais de um: pergunta num menu ao lado do pino. */
export function irAoLugar(s, id) {
  fechaMenu(); const l = dadosDe(s).lugares.find(x => x.id === id); if (!l) return; if (l.cena) return atravessar(l); const o = destinos(s, l); if (o.length < 2) return o.length ? o[0].fazer() : abrirLugar(s, id);
  const c = canvas.clientCoordinatesFromCanvas({ x: l.x, y: l.y }); menu = document.createElement("div"); menu.id = "rotr-pino-menu"; menu.innerHTML = `<b>${esc(l.nome)}</b>${o.map((x, i) => `<button type="button" data-i="${i}"><i class="fa-solid ${x.icone}"></i> ${esc(x.nome)}</button>`).join("")}`; document.body.append(menu);
  menu.style.left = `${Math.max(6, Math.min(innerWidth - menu.offsetWidth - 6, c.x + 16))}px`; menu.style.top = `${Math.max(6, Math.min(innerHeight - menu.offsetHeight - 6, c.y - 40))}px`;
  menu.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; fechaMenu(); o[b.dataset.i].fazer(e); }); setTimeout(() => document.addEventListener("pointerdown", (e) => { if (!menu?.contains(e.target)) fechaMenu(); }, { once: true, capture: true }));
}
/** Leva o pino junto com o mouse enquanto ele é arrastado (só na tela). */
export function levarPino(id, x, y) { const sp = c?.children.find(k => k.lugar === id); if (sp) sp.position.set(x, y); }
/** Enquanto se marca o mapa ou traça rota, os pinos não atrapalham o clique. */
export function calarPinos(sim) { mudo = sim; if (c) c.eventMode = sim ? "none" : "passive"; if (sim) some(); }

// ---- abrir, escrever, achar ---------------------------------------------------------------
async function abrirPagina(p) { const d = game.modules.get(MODULO).api?.diario; return d?.abrir ? d.abrir(p) : p.parent.sheet.render(true, { pageId: p.id }); }
/** O diário deste mapa (cria se faltar). */
async function diarioDoMapa(s, nome) {
  const u = dadosDe(s).diario, d = u && await fromUuid(u); if (d) return d;
  const pasta = game.folders.find(f => f.type === "JournalEntry" && f.getFlag(MODULO, "mapas")) ?? await Folder.create({ name: "Mapas", type: "JournalEntry", flags: { [MODULO]: { mapas: true, tipo: "mapas" } } });
  const n = await JournalEntry.create({ name: nome || `Mapa: ${s.name}`, folder: pasta.id, flags: { [MODULO]: { tipo: "mapas" } } }); await s.setFlag(MODULO, "viagem", { ...dadosDe(s), diario: n.uuid }); return n;
}
async function ligar(s, id, uuid) { const v = foundry.utils.deepClone(dadosDe(s)), l = v.lugares.find(x => x.id === id); if (!l) return; if (uuid) l.pagina = uuid; else delete l.pagina; await s.setFlag(MODULO, "viagem", v); }
/** Cria a página do lugar no diário do mapa e abre para escrever. */
export async function escreverLugar(s, id) {
  const l = dadosDe(s).lugares.find(x => x.id === id); if (!l || !game.user.isGM) return; const d = await diarioDoMapa(s), [n] = await d.createEmbeddedDocuments("JournalEntryPage", [{ name: l.nome, type: "text", text: { content: "" }, flags: { [MODULO]: { lugar: { cena: s.id, id, resumo: "" } } } }]);
  await ligar(s, id, n.uuid); await abrirPagina(n); return game.modules.get(MODULO).api?.diario?.janela?.()?.editarPagina?.(n);
}
export async function abrirLugar(s, id) {
  const l = dadosDe(s).lugares.find(x => x.id === id); if (!l) return; if (l.cena) return atravessar(l); const p = lerPagina(l); if (p) return abrirPagina(p); if (!game.user.isGM) return ui.notifications.info(`Você ainda não sabe nada sobre ${l.nome}.`);
  const r = await DialogV2.wait({ window: { title: l.nome, icon: "fa-solid fa-map-pin" }, rejectClose: false, content: `<p>Este lugar ainda não tem descrição.</p><div class="form-group"><label>Página que já existe</label><input name="u" placeholder="Solte aqui a página ou o diário"></div>`,
    buttons: [{ action: "nova", label: "Escrever uma", icon: "fa-solid fa-pen", default: true }, { action: "ligar", label: "Usar a página", icon: "fa-solid fa-link", callback: (e, b) => b.form.elements.u.value.trim() || "vazio" }, { action: "nao", label: "Cancelar" }],
    render: (ev, d) => { const i = (d.element ?? ev.target.element).querySelector("[name=u]"); i.addEventListener("drop", (e) => { e.preventDefault(); try { const x = JSON.parse(e.dataTransfer.getData("text/plain")); if (/^JournalEntry/.test(x.type)) i.value = x.uuid; } catch { /* não era um diário */ } }); } });
  if (r === "nova") return escreverLugar(s, id);
  if (r === "vazio") return ui.notifications.warn("Solte uma página no campo primeiro."); if (typeof r === "string" && /^JournalEntry\./.test(r)) { let q = await fromUuid(r); if (q?.documentName === "JournalEntry") q = q.pages.contents.sort((a, b) => a.sort - b.sort)[0]; if (!q) return ui.notifications.warn("Não achei essa página."); await q.setFlag(MODULO, "lugar", { cena: s.id, id, resumo: q.getFlag(MODULO, "lugar")?.resumo ?? "" }); await ligar(s, id, q.uuid); return abrirPagina(q); }
}
/** Da página para o mapa: abre a cena e centraliza no pino. */
export const verNoMapa = (p) => irAte(p?.getFlag(MODULO, "lugar")?.cena, p?.getFlag(MODULO, "lugar")?.id);
export async function irAte(cena, id) {
  const f = { cena, id }, s = game.scenes.get(cena); if (!podeIr(s)) return ui.notifications.warn("O mapa deste lugar não está aberto para você."); if (canvas.scene?.id !== s.id) await s.view();
  const l = dadosDe(s).lugares.find(x => x.id === f.id); if (!l) return ui.notifications.warn("Este lugar não está mais no mapa."); await canvas.animatePan({ x: l.x, y: l.y, scale: Math.max(canvas.stage.scale.x, 0.5), duration: 500 }); return canvas.interface.createScrollingText?.({ x: l.x, y: l.y }, l.nome, { anchor: CONST.TEXT_ANCHOR_POINTS.TOP, fontSize: 60 });
}

// ---- trazer descrições --------------------------------------------------------------------------
/** Descrições que outros módulos trazem: flags["rotr-sistemas-casa"].lugares = ["dados/x.json"]. */
export const fontes = () => game.modules.filter(m => m.active && m.flags?.[MODULO]?.lugares).flatMap(m => [m.flags[MODULO].lugares].flat().map(a => ({ modulo: m.title, src: `modules/${m.id}/${a}?v=${m.version}` })));
/** j: { mapa, lugares: [...] }. jogadores: podem ler (menos os segredos). criar: pôr pino novo para quem tem "pos". */
export async function importarLugares(s, j, { jogadores = false, criar = true } = {}) {
  const r = conferir(j); if (!r.ok) throw new Error(r.erros[0]); const d = await diarioDoMapa(s, j.mapa ? `Mapa: ${j.mapa}` : null), v = foundry.utils.deepClone(dadosDe(s)), a = areaDa(s), pares = casar(v.lugares, r.lugares), sem = [];
  for (const x of pares) if (!x.pino) { if (criar && x.entrada.pos) { x.pino = { id: foundry.utils.randomID(8), nome: x.entrada.nome, oculto: false, x: Math.round(a.x + x.entrada.pos[0] * a.w), y: Math.round(a.y + x.entrada.pos[1] * a.h) }; v.lugares.push(x.pino); } else sem.push(x.entrada.nome); }
  const ids = new Map(); for (const x of pares) { const velha = x.pino?.pagina ? d.pages.get(String(x.pino.pagina).split(".").pop()) : d.pages.find(p => norma(p.name) === norma(x.entrada.nome)); x.velha = velha ?? null; x.pid = velha?.id ?? foundry.utils.randomID(); for (const n of [x.entrada.nome, ...(x.entrada.outros ?? [])]) ids.set(norma(n), x.pid); }
  for (const p of d.pages) for (const n of [p.name, ...nomesDaPagina(p)]) if (!ids.has(norma(n))) ids.set(norma(n), p.id); // lugares que vieram de outro arquivo
  const link = (n) => ids.has(norma(n)) ? `${d.uuid}.JournalEntryPage.${ids.get(norma(n))}` : null, novas = [], mudam = []; let ordem = Math.max(0, ...d.pages.map(p => p.sort));
  for (const x of pares) { const e = x.entrada, corpo = { name: e.nome, "text.content": pagina(e, { link, segredo: x.pid.slice(0, 8) }), flags: { [MODULO]: { lugar: { cena: s.id, id: x.pino?.id ?? "", resumo: e.resumo ?? "" } } } }; if (x.velha) mudam.push({ _id: x.pid, ...corpo }); else novas.push(foundry.utils.expandObject({ _id: x.pid, type: "text", sort: ordem += 100000, ...corpo })); if (x.pino) { x.pino.pagina = `${d.uuid}.JournalEntryPage.${x.pid}`; if (e.tipo) x.pino.tipo = e.tipo; } }
  if (novas.length) await d.createEmbeddedDocuments("JournalEntryPage", novas, { keepId: true }); if (mudam.length) await d.updateEmbeddedDocuments("JournalEntryPage", mudam); if (jogadores) await d.update({ "ownership.default": CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER });
  v.diario = d.uuid; v.pinos = true; await s.setFlag(MODULO, "viagem", v); return { novas: novas.length, mudaram: mudam.length, sem, erros: r.erros, diario: d };
}
export async function janelaImportar(s) {
  // de cada arquivo, quantos pinos sem texto ele preenche: o que mais ajuda já vem escolhido
  const fs = fontes(), pinos = dadosDe(s).lugares; for (const f of fs) try { const j = await (await fetch(foundry.utils.getRoute(f.src))).json(); f.nome = j.mapa ?? ""; f.novos = casar(pinos, conferir(j).lugares).filter(x => x.pino && !x.pino.pagina).length; } catch { f.novos = 0; }
  const melhor = fs.reduce((a, f, i) => f.novos > (fs[a]?.novos ?? 0) ? i : a, -1), r = await DialogV2.wait({ window: { title: "Trazer descrições de lugares", icon: "fa-solid fa-file-import" }, position: { width: 520 }, rejectClose: false, content: `${fs.length ? `<div class="form-group"><label>De um módulo</label><select name="f"><option value="">(nenhum)</option>${fs.map((f, i) => `<option value="${i}" ${i === melhor ? "selected" : ""}>${esc(f.nome || f.src.split("/").pop().split("?")[0])} (${f.novos} ${f.novos === 1 ? "pino" : "pinos"} sem texto)</option>`).join("")}</select></div>` : ""}<div class="form-group"><label>Ou cole o texto (JSON)</label></div><textarea name="t" rows="7" placeholder='{ "mapa": "O Norte", "lugares": [ … ] }'></textarea><div class="form-group"><label>Os jogadores podem ler (menos os segredos)</label><input type="checkbox" name="j"></div><p><a class="rotr-guia-link" data-guia-ia="lugares"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p><p class="hint">Os textos entram num diário deste mapa. Lugar que já tem texto deste arquivo é atualizado.</p>`,
    buttons: [{ action: "ok", label: "Trazer", icon: "fa-solid fa-check", default: true, callback: (e, b) => { const f = b.form.elements; return { t: f.t.value.trim(), f: f.f?.value ?? "", j: f.j.checked }; } }, { action: "nao", label: "Cancelar" }] });
  if (!r?.hasOwnProperty?.("t")) return;
  try { const j = r.t ? JSON.parse(r.t.replace(/^\s*```(?:json)?|```\s*$/g, "")) : r.f !== "" ? await (await fetch(foundry.utils.getRoute(fs[Number(r.f)].src))).json() : null; if (!j) return ui.notifications.warn("Escolha um módulo ou cole o texto."); const x = await importarLugares(s, j, { jogadores: r.j }); ui.notifications.info(`${x.novas} descrições novas${x.mudaram ? `, ${x.mudaram} atualizadas` : ""}.${x.sem.length ? ` Sem pino no mapa: ${x.sem.join(", ")}.` : ""}`, { permanent: !!x.sem.length }); for (const e of x.erros.slice(0, 4)) ui.notifications.warn(e); return x; } catch (e) { console.error("rotr | lugares", e); ui.notifications.error(`Não deu para trazer: ${e instanceof SyntaxError ? "o texto não é um JSON válido." : e.message}`); }
}
export const podeVerPinos = (s) => temMapa(s) && pinosLigados(s);
