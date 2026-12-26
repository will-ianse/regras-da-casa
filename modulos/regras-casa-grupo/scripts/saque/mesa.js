// =============================================================================
// Saque — o que mexe no mundo. O Mestre prepara e libera cada corpo; os jogadores
// pegam pela janela, e o Mestre ativo confere e grava.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { bichoDe, morto, daCasa, pericias, rolar } from "../cozinha/mesa.js";
import { classificar, cdDoNivel, nomePt } from "../cozinha/regras.js";
import { personagensDe } from "../grupo/dados.js";
import * as R from "./regras.js";
const SOCKET = `module.${MODULO}`, esc = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k);
const qtdDe = (i) => Number(i.quantity ?? i.system?.quantity) || 0;

export const grupo = () => game.actors.party ?? null;
export const nivelDoGrupo = () => { const l = personagensDe(grupo() ?? { members: [] }).map(a => Number(a.level) || 1); return l.length ? Math.round(l.reduce((s, n) => s + n, 0) / l.length) : 1; };
/** Quem pode receber: o estoque do grupo e os personagens (o jogador, só os dele). */
export const destinos = (user = game.user) => [grupo(), ...personagensDe(grupo() ?? { members: [] }).filter(a => user.isGM || a.testUserPermission(user, "OWNER"))].filter(Boolean);
const saqueDe = (doc) => doc?.getFlag(MODULO, "saque") ?? null;
const ehLoja = (a) => a?.type === "loot" && a.system?.lootSheetType === "Merchant";

/** Um alvo: corpo (token de NPC caído) ou baú (ficha de saque). doc guarda as marcas. */
export function alvoDe(doc) {
  if (!doc) return null; const token = doc.documentName === "Token" ? doc : doc.isToken ? doc.token : null, a = token?.actor ?? (doc.documentName === "Actor" ? doc : null); if (!a) return null;
  if (a.type === "loot") return { uuid: token?.uuid ?? a.uuid, tipo: "bau", doc: a, a, token, nome: token?.name ?? a.name, img: a.img, aberto: !token?.hidden && (a.ownership?.default ?? 0) >= 1 };
  if (a.type !== "npc" || !token) return null; const f = saqueDe(token);
  return { uuid: token.uuid, tipo: "corpo", doc: token, a, token, nome: token.name, img: a.img && !/mystery-man|default-icons/.test(a.img) ? a.img : token.texture.src, aberto: !!f?.aberto, pronto: !!f, f };
}
/** O que aparece na lista: corpos caídos e baús da cena aberta. */
export function alvos() {
  const gm = game.user.isGM, l = (canvas.scene?.tokens ?? []).filter(t => t.actor && (morto(t) ? !daCasa(t.actor) : t.actor.type === "loot" && !ehLoja(t.actor))).map(alvoDe).filter(Boolean);
  return l.filter(x => gm || (x.aberto && !x.token?.hidden)).sort((x, y) => (x.tipo === "bau") - (y.tipo === "bau") || x.nome.localeCompare(y.nome));
}
export const podeAbrir = (x, user = game.user) => !!x && (user.isGM || (x.tipo === "corpo" ? x.aberto : x.a.testUserPermission(user, "LIMITED")));

/** Itens do alvo, prontos para a tela. */
export function conteudo(x, gm = game.user.isGM) {
  const fora = new Set(x.f?.fora ?? []), itens = [...x.a.items].filter(i => i.isOfType?.("physical") && qtdDe(i) > 0 && !i.system.containerId && !(i.type === "weapon" && i.system.category === "unarmed")).filter(i => gm || !fora.has(i.id)).map(i => {
    const ident = i.isIdentified !== false; return { chave: `i:${i.id}`, uuid: i.uuid, nome: i.name, img: i.img, qtd: qtdDe(i), preco: gm || ident ? precoDe(i) : null, total: gm || ident ? i.assetValue?.goldValue ?? precoDe(i) : null, fora: fora.has(i.id), dentro: i.type === "backpack" ? x.a.items.filter(c => c.system.containerId === i.id).length : 0, moeda: i.type === "treasure" && i.system.stackGroup === "coins" };
  });
  const gerados = (x.f?.itens ?? []).map(g => ({ chave: `g:${g.id}`, nome: g.nome, desc: g.desc, img: g.img, qtd: g.qtd ?? 1, preco: g.valor, total: (g.valor || 0) * (g.qtd ?? 1), gerado: true }));
  return { itens: [...itens, ...gerados], moedas: x.f?.moedas ?? null };
}
const precoDe = (i) => { const g = i.price?.value?.goldValue ?? i.system.price?.value?.goldValue; return Number.isFinite(g) ? g : null; };

/** Ações do corpo (essência, carne, couro), com o melhor do grupo para cada uma. */
export function acoesDe(x) {
  if (x.tipo !== "corpo") return []; const api = game.modules.get(MODULO).api ?? {}, b = bichoDe(x.a), c = classificar(b), pcs = personagensDe(grupo() ?? { members: [] }), r = [];
  const melhor = (para = "corte") => pcs.map(a => ({ a, p: pericias(a, para)[0] })).filter(z => z.p).sort((m, n) => n.p.mod - m.p.mod)[0], quem = (z) => z ? `Melhor chance: ${z.a.name}, ${z.p.nome} ${z.p.mod >= 0 ? "+" : ""}${z.p.mod}` : "";
  if (api.essencia) r.push({ id: "essencia", icone: "fa-gem", nome: "Extrair pedra", feito: !!x.token.getFlag(MODULO, "extraido"), dica: "Pede o teste de Extrair Essência no chat" });
  if (api.cozinha && !c.nao) r.push({ id: "carne", icone: "fa-drumstick-bite", nome: "Destrinchar", feito: !!x.token.getFlag(MODULO, "destrinchado"), trava: !!c.pensa && !x.token.getFlag(MODULO, "cozinhaLiberado"), cd: cdDoNivel(b.nivel), dica: quem(melhor()) });
  if (!ligada("saqueCouro")) return r;
  if (R.temPele(b, c.classe) && !(c.pensa && !b.tracos.includes("dragon"))) r.push({ id: "couro", icone: "fa-scroll", nome: "Esfolar", feito: !!x.token.getFlag(MODULO, "esfolado"), cd: cdDoNivel(b.nivel), dica: quem(melhor()) });
  if (!c.nao) for (const t of glandulasDe(b)) r.push({ id: `glandula:${t}`, icone: t === "poison" ? "fa-skull-crossbones" : "fa-vial", nome: R.GLANDULAS[t].curto, feito: !!x.token.getFlag(MODULO, "glandulas")?.[t], cd: cdDoNivel(b.nivel), dica: quem(melhor("glandula")) });
  return r;
}
/** Glândulas que valem a pena: veneno, sopro e golpe de energia. */
const glandulasDe = (b) => [...new Set([...(b.veneno ? ["poison"] : []), ...b.sopro, ...b.golpe])].filter(t => t in R.GLANDULAS);

// ---- Mestre: preparar e liberar ------------------------------------------------------------
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const quanto = () => R.QUANTO[cfg("saqueQuanto")] ?? R.QUANTO.pouco;
export const somaDoDia = () => { const s = cfg("saqueDia"); return s?.dia === hoje() ? { po: s.po ?? 0, pedras: s.pedras ?? 0 } : { po: 0, pedras: 0 }; };
/** Valor da Pedra de Essência que o corpo ainda pode dar. */
const pedraDe = (x) => { try { return x.token.getFlag(MODULO, "extraido") ? 0 : Number(game.modules.get(MODULO).api.essencia?.ler(x.token)?.pedra?.valor) || 0; } catch { return 0; } };
/** Sorteia moedas e bugigangas do corpo. O que estava preparado e não foi pego é trocado. pedido: o Mestre clicou em Sortear. */
export async function preparar(x, pedido = false) {
  if (!game.user.isGM || x.tipo !== "corpo") return;
  if (!pedido && !ligada("saqueSortear")) return x.doc.setFlag(MODULO, "saque", { aberto: x.f?.aberto ?? false, fora: x.f?.fora ?? [], itens: [], moedas: R.trocar(0) });
  const quanto = () => { const q = R.QUANTO[cfg("saqueQuanto")]; return pedido && !(q?.max > 0) ? R.QUANTO.pouco : q ?? R.QUANTO.pouco; }; // em "só o que está na ficha", o clique vale como "pouco"
  const b = bichoDe(x.a), tipo = R.tipoDe(b, classificar(b).classe), ja = new Set(alvos().filter(y => y.uuid !== x.uuid).flatMap(y => (y.f?.itens ?? []).map(i => i.nome)));
  const notavel = quanto().max > 0 && (tipo === "dragao" || b.nivel >= nivelDoGrupo() + 2), vagas = Math.max(quanto().max - ja.size, notavel ? 1 : 0);   // conta as que já estão nos outros corpos da cena
  const itens = R.bugigangasDe(tipo, b.nivel, cfg("saqueLugar"), R.lerLista(cfg("saqueMinhas")), Math.random, ja, vagas > 0 ? quanto().chance : 0, notavel).slice(0, Math.max(0, vagas)).map(i => ({ id: foundry.utils.randomID(8), qtd: 1, ...i, img: i.img || "icons/commodities/treasure/brooch-shield-grey.webp" }));
  await x.doc.setFlag(MODULO, "saque", { aberto: x.f?.aberto ?? false, fora: x.f?.fora ?? [], itens, moedas: R.trocar(R.moedasDe(tipo, b.nivel, nivelDoGrupo(), quanto().moedas, Math.random())) });
}
export async function liberar(lista, abrir = true) {
  if (!game.user.isGM) return; const novos = [];
  for (let x of lista) {
    if (x.tipo === "bau") { if (x.aberto !== abrir) { await x.a.update({ "ownership.default": abrir ? 1 : 0 }); if (abrir) novos.push(x); } continue; }
    if (x.aberto === abrir) continue; if (!x.pronto) { if (!abrir) continue; await preparar(x); x = alvoDe(await fromUuid(x.uuid)); }
    const conta = abrir && !x.f.contado; await x.doc.setFlag(MODULO, "saque", { ...x.f, aberto: abrir, contado: true }); if (abrir) novos.push(x);
    if (conta) await game.settings.set(MODULO, "saqueDia", { dia: hoje(), pedras: Math.round((somaDoDia().pedras + pedraDe(x)) * 100) / 100, po: Math.round((somaDoDia().po + R.emCobre(x.f.moedas) / 100 + x.f.itens.reduce((s, i) => s + (i.valor || 0) * (i.qtd || 1), 0)) * 100) / 100 });
  }
  if (novos.length) await ChatMessage.create({ speaker: { alias: "Saque" }, content: `<div class="rotr-saque-chat"><p><i class="fa-solid fa-sack"></i> Dá para revistar: <b>${novos.map(x => esc(x.nome)).join(", ")}</b>.</p><button type="button" data-rotr-saque="${novos[0].uuid}"><i class="fa-solid fa-hand"></i> Abrir o saque</button></div>` });
}
export async function mudarCorpo(x, fn) { const f = foundry.utils.deepClone(x.f ?? { aberto: false, fora: [], itens: [], moedas: {} }); fn(f); await x.doc.setFlag(MODULO, "saque", f); }
export async function porItem(x, item) {
  if (x.tipo === "bau") return x.a.createEmbeddedDocuments("Item", [item.toObject()]); const d = item.toObject(); delete d._id;
  return mudarCorpo(x, f => f.itens.push({ id: foundry.utils.randomID(8), nome: item.name, img: item.img, qtd: qtdDe(item) || 1, valor: precoDe(item) ?? 0, dados: d }));
}

// ---- Pedidos ----------------------------------------------------------------------------------
const mandar = (d) => { d = { ...d, uid: game.user.id }; if (game.users.activeGM?.isSelf) return executar(d); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, { tipo: "saque", ...d }); };
export const pegar = (x, chaves, destino, qtd = null) => mandar({ acao: "pegar", uuid: x.uuid, chaves, destino, qtd });
export const dividirMoedas = (x) => mandar({ acao: "dividir", uuid: x.uuid });
export const pedirEssencia = (x) => mandar({ acao: "essencia", uuid: x.uuid });
export async function esfolar(x, ator, pericia) {
  const b = bichoDe(x.a), r = await rolar(ator, pericia, cdDoNivel(b.nivel), `Esfolar: ${x.nome}`); if (r) return mandar({ acao: "couro", uuid: x.uuid, ator: ator.id, grau: r.grau });
}
export async function recolher(x, tipo, ator, pericia) {
  const b = bichoDe(x.a), r = await rolar(ator, pericia, cdDoNivel(b.nivel), `${R.GLANDULAS[tipo].curto}: ${x.nome}`); if (r) return mandar({ acao: "glandula", uuid: x.uuid, ator: ator.id, grau: r.grau, glandula: tipo });
}
let fila = Promise.resolve();
const executar = (d) => (fila = fila.catch(() => {}).then(() => ({ pegar: fazerPegar, dividir: fazerDividir, essencia: fazerEssencia, couro: fazerCouro, glandula: fazerGlandula })[d.acao]?.(d)).catch(e => { console.error("rotr | saque", e); ui.notifications.error(`Saque: ${e.message}`); }));
async function conferir(d) { const u = game.users.get(d.uid), x = alvoDe(await fromUuid(d.uuid)); return u && podeAbrir(x, u) ? { u, x } : null; }
const contar = (u, html) => ChatMessage.create({ speaker: { alias: "Saque" }, content: `<p class="rotr-saque-linha"><i class="fa-solid fa-sack"></i> ${html}</p>`, author: u.id });

function dadosGerado(g) {
  if (g.dados) return foundry.utils.mergeObject(foundry.utils.deepClone(g.dados), { system: { quantity: g.qtd ?? 1 } });
  return { name: g.nome, type: "treasure", img: g.img, system: { quantity: g.qtd ?? 1, bulk: { value: 0 }, price: { value: R.trocar((g.valor || 0) * 100) }, description: { value: `<p><em>${esc(g.desc)}</em></p>` } }, flags: { [MODULO]: { bugiganga: true } } };
}
async function fazerPegar(d) {
  const q = await conferir(d), alvo = game.actors.get(d.destino); if (!q || !alvo || !destinos(q.u).some(a => a.id === alvo.id)) return;
  const { x, u } = q, c = conteudo(x, false), quero = d.chaves === "tudo" ? [...c.itens.map(i => i.chave), "moedas"] : [].concat(d.chaves), nomes = [];
  for (const k of quero) {
    if (k === "moedas") { if (R.emCobre(x.f?.moedas)) { await alvo.inventory.addCurrency(x.f.moedas); nomes.push(R.textoMoedas(x.f.moedas)); x.f.moedas = { gp: 0, sp: 0, cp: 0 }; } continue; }
    const i = c.itens.find(z => z.chave === k); if (!i) continue; const n = quero.length === 1 && d.qtd ? Math.min(i.qtd, Math.max(1, Math.floor(d.qtd))) : i.qtd;
    if (k[0] === "i") await x.a.transferItemToActor(alvo, x.a.items.get(k.slice(2)), n, undefined, false);
    else { const g = x.f.itens.find(z => z.id === k.slice(2)); await alvo.createEmbeddedDocuments("Item", [{ ...dadosGerado({ ...g, qtd: n }) }]); if (n >= (g.qtd ?? 1)) x.f.itens = x.f.itens.filter(z => z !== g); else g.qtd -= n; }
    nomes.push(`${n > 1 ? `${n}× ` : ""}${esc(i.nome)}`);
  }
  if (x.tipo === "corpo") await x.doc.setFlag(MODULO, "saque", x.f);
  if (nomes.length) return contar(u, `<b>${esc(alvo.id === grupo()?.id ? "Estoque do grupo" : alvo.name)}</b> fica com ${nomes.join(", ")} <small>(${esc(x.nome)})</small>.`);
}
async function fazerDividir(d) {
  const q = await conferir(d); if (!q || !R.emCobre(q.x.f?.moedas)) return; const pcs = personagensDe(grupo() ?? { members: [] }); if (!pcs.length) return ui.notifications.warn("Não há personagens na ficha do grupo.");
  const partes = R.dividir(q.x.f.moedas, pcs.length); for (const [i, a] of pcs.entries()) if (R.emCobre(partes[i])) await a.inventory.addCurrency(partes[i]);
  const texto = R.textoMoedas(q.x.f.moedas); await q.x.doc.setFlag(MODULO, "saque", { ...q.x.f, moedas: { gp: 0, sp: 0, cp: 0 } }); return contar(q.u, `${texto} de ${esc(q.x.nome)}, dividido entre ${pcs.map(a => esc(a.name)).join(", ")}.`);
}
async function fazerEssencia(d) { const q = await conferir(d); if (q?.x.token) return game.modules.get(MODULO).api.essencia?.solicitar([q.x.token], { solicitante: q.u.character?.name ?? q.u.name, usuarioId: q.u.id }); }
async function fazerCouro(d) {
  const q = await conferir(d), a = game.actors.get(d.ator), p = grupo(); if (!q?.x.token || !a || !p || !(q.u.isGM || a.testUserPermission(q.u, "OWNER")) || q.x.token.getFlag(MODULO, "esfolado")) return;
  const b = bichoDe(q.x.a), grau = Math.min(3, Math.max(0, Number(d.grau) || 0)); if (!R.temPele(b, classificar(b).classe)) return; await q.x.token.setFlag(MODULO, "esfolado", { por: a.id, grau });
  const n = R.couroDe(b.tamanho, grau, quanto().couro), bicho = nomePt(q.x.a.name).nome; if (!n.pele && !n.retalho) return contar(q.u, `<b>${esc(a.name)}</b> rasga a pele de ${esc(bicho)}. Não sobra nada que preste.`);
  const mat = R.materialDaPele(b), pack = mat && game.packs.get("rotr-durabilidade.materiais"), criar = []; let nome = `pele de ${bicho}`;
  if (pack) for (const [forma, qt] of Object.entries(n)) { if (!qt) continue; const doc = (await pack.getDocuments()).find(z => z.flags?.["rotr-durabilidade"]?.compendio?.chave === `${mat}:${forma}`); if (doc) { const o = doc.toObject(); delete o._id; o.system.quantity = qt; criar.push(o); } }
  if (!criar.length) criar.push({ name: `Pele de ${bicho}`, type: "treasure", img: b.tracos.includes("dragon") ? "icons/commodities/leather/scales-green.webp" : "icons/commodities/leather/fur-pelt-brown.webp", system: { quantity: 1, bulk: { value: n.pele || 0.1 }, price: { value: R.trocar(R.precoPele(b.nivel, b.tamanho) * [0, 0.5, 1, 1.5][grau] * 100) }, description: { value: "<p>Pele comum. Um curtidor compra.</p>" } } }); else nome = criar.map(o => `${o.system.quantity}× ${o.name}`).join(" e ");
  for (const o of criar) { const igual = p.items.find(i => i.name === o.name && i.type === "treasure" && precoDe(i) === precoDe({ system: { price: { value: { goldValue: R.emCobre(o.system.price.value) / 100 } } } })); if (igual) await igual.update({ "system.quantity": qtdDe(igual) + o.system.quantity }); else await p.createEmbeddedDocuments("Item", [o]); }
  return contar(q.u, `<b>${esc(a.name)}</b> ${["", "aproveita o que dá", "tira a pele limpa", "tira a pele inteira, sem um furo"][grau]}: ${esc(nome)} no estoque do grupo.`);
}
async function fazerGlandula(d) {
  const q = await conferir(d), a = game.actors.get(d.ator), p = grupo(), t = d.glandula, G = R.GLANDULAS[t]; if (!q?.x.token || !a || !p || !G || !(q.u.isGM || a.testUserPermission(q.u, "OWNER")) || q.x.token.getFlag(MODULO, "glandulas")?.[t]) return;
  const b = bichoDe(q.x.a); if (classificar(b).nao || !glandulasDe(b).includes(t)) return; const grau = Math.min(3, Math.max(0, Number(d.grau) || 0)), bicho = nomePt(q.x.a.name).nome, cd = cdDoNivel(b.nivel); await q.x.token.setFlag(MODULO, "glandulas", { [t]: { por: a.id, grau } });
  const n = R.dosesDe(b.tamanho, grau); if (!n) return contar(q.u, `<b>${esc(a.name)}</b> fura a glândula de ${esc(bicho)}. ${t === "poison" ? `O veneno espirra: @Check[fortitude|dc:${cd}] ou fica enjoado 1.` : `Espirra em quem está perto: @Check[reflex|dc:${cd}|basic] contra @Damage[${1 + Math.floor(Math.max(0, b.nivel) / 5)}d6[${t}]].`}`);
  const molde = R.moldeDe(t, b.nivel, q.x.a.name), pack = game.packs.get("pf2e.equipment-srd"), e = (await pack.getIndex()).find(i => i.name === molde), o = e ? (await pack.getDocument(e._id)).toObject() : null; if (!o) return ui.notifications.error(`Saque: não achei "${molde}" no compêndio do PF2e.`);
  const nome = `${G.item} ${bicho}`, preco = Math.max(5, Math.round(R.emCobre(o.system.price?.value) / 4)); delete o._id; foundry.utils.mergeObject(o, { name: nome, system: { quantity: n, price: { value: { pp: 0, ...R.trocar(preco) } }, identification: { unidentified: { name: "" } } }, flags: { [MODULO]: { glandula: { tipo: t, criatura: q.x.a.name, nivel: b.nivel } } } });
  o.system.description.value = `<p><em>Tirado de ${esc(bicho)}. Ainda bruto: vale um quarto do preparado e funciona como ${esc(molde)}.</em></p>${o.system.description.value}`;
  const igual = p.items.find(i => i.name === nome && i.getFlag(MODULO, "glandula")?.nivel === b.nivel); if (igual) await igual.update({ "system.quantity": qtdDe(igual) + n }); else await p.createEmbeddedDocuments("Item", [o]);
  return contar(q.u, `<b>${esc(a.name)}</b> ${["", "salva um pouco", "retira com cuidado", "retira tudo, sem perder uma gota"][grau]}: ${n}× ${esc(nome)} no estoque do grupo.`);
}
export function ouvir() { game.socket.on(SOCKET, (p) => { if (p?.tipo === "saque" && game.users.activeGM?.isSelf) executar(p); }); }
