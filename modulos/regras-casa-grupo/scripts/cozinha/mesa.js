// =============================================================================
// Cozinha de monstros — o que mexe no mundo: corpos, ingredientes no estoque do
// grupo, pratos e o caderno de receitas. Jogador pede; o Mestre ativo grava.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { classificar, rende, CLASSES, METODOS, FRESCO, cdDoNivel, cdDoPrato, servem, prato, chaveDe, acharReceita, nomeDoIngrediente, nomePt, precoDaPorcao, MINUTOS, efeitoDe } from "./regras.js";
import { criarParaLevar, estragou, feitoEfetivo, textoValidade } from "../pontes/lojas-levar.js";
import { aplicarEfeito } from "../pontes/lojas-pedidos.js";
import { companheirosDe } from "../grupo/dados.js";
const SOCKET = `module.${MODULO}`, esc = (t) => foundry.utils.escapeHTML(String(t ?? ""));

export const estoque = () => game.actors.party ?? null;
export const caderno = () => game.settings.get(MODULO, "cozinhaReceitas") ?? {};
export const podeJogador = () => game.user.isGM || game.settings.get(MODULO, "cozinhaJogadores");
export const cozinheiros = () => { const m = (estoque()?.members ?? []).filter(a => a.type === "character"), l = m.length ? m : game.actors.filter(a => a.type === "character" && a.hasPlayerOwner); return game.user.isGM ? l : l.filter(a => a.isOwner); };

/** O bicho, do jeito que as regras entendem. */
export function bichoDe(a) {
  const s = a.system ?? {}, energia = new Set(), golpe = new Set(), itens = a.items ?? []; let veneno = false;
  for (const i of itens) {
    const t = i.system?.traits?.value ?? [], d = i.system?.description?.value ?? ""; if (t.includes("poison") || Object.values(i.system?.damageRolls ?? {}).some(x => x.damageType === "poison")) veneno = true;
    if (/breath|sopro/i.test(i.name)) for (const e of ["fire", "cold", "electricity", "acid", "sonic", "poison"]) if (t.includes(e) || new RegExp(`\\[${e}\\]|,\\s*${e}|${e} damage`).test(d)) energia.add(e);
  }
  for (const i of itens) if (i.type === "melee") for (const x of Object.values(i.system?.damageRolls ?? {})) if (["acid", "fire", "cold", "electricity", "sonic"].includes(x.damageType)) golpe.add(x.damageType);
  const lista = (l) => (l ?? []).map(x => x.type); const sp = a.movement?.speeds ?? {}, voa = !!(sp.fly ?? s.attributes?.speed?.otherSpeeds?.some?.(x => x.type === "fly"));
  return { nome: a.name, tracos: s.traits?.value ?? [], nivel: Number(s.details?.level?.value ?? 0), int: s.abilities?.int?.mod, tamanho: s.traits?.size?.value ?? "med", imune: lista(s.attributes?.immunities), sopro: [...energia], golpe: [...golpe], voa, veneno };
}
export const morto = (t) => { const hp = t.actor?.system?.attributes?.hp?.value; return t.actor?.type === "npc" && ((typeof hp === "number" && hp <= 0) || !!t.actor.statuses?.has?.("dead")); };
/** Gente da casa não vai para a panela: montarias, companheiros, familiares, fichas de jogador e aliados do grupo. */
export const daCasa = (a) => { const amigos = game.actors.filter(x => x.type === "party").flatMap(p => companheirosDe(p).map(c => c.actorId)); return a.hasPlayerOwner || a.system?.details?.alliance === "party" || amigos.includes(a.id) || amigos.includes(a.token?.actorId); };
/** Corpos da cena aberta, com o que dá para fazer com cada um. */
export function corpos() {
  return (canvas.scene?.tokens ?? []).filter(t => morto(t) && !daCasa(t.actor) && (game.user.isGM || !t.hidden)).map(t => {
    const b = bichoDe(t.actor), c = classificar(b), feito = t.getFlag(MODULO, "destrinchado"), liberado = !!t.getFlag(MODULO, "cozinhaLiberado");
    return { id: t.id, uuid: t.uuid, nome: t.name, img: t.texture.src, b, ...c, feito: !!feito, liberado, trava: !!c.pensa && !liberado, cd: cdDoNivel(b.nivel), porcoes: rende(b.tamanho, 2), minutos: MINUTOS[b.tamanho] ?? 20 };
  });
}
/** Ingredientes no estoque do grupo. */
export function ingredientes() {
  return (estoque()?.items ?? []).filter(i => i.getFlag(MODULO, "ingrediente") && Number(i.quantity ?? i.system.quantity) > 0).map(i => {
    const f = i.getFlag(MODULO, "ingrediente"); return { id: i.id, nome: i.name, img: i.img, qtd: Number(i.quantity ?? i.system.quantity), ...f, podre: estragou(feitoEfetivo(f), FRESCO, game.time.worldTime), validade: textoValidade(feitoEfetivo(f), FRESCO, game.time.worldTime), faz: efeitoDe(f.classe, f.nivel, f.elemento).texto.join("; ") };
  });
}
export const temUtensilios = (a) => [estoque(), a, ...cozinheiros()].filter(Boolean).some(x => x.items.some(i => /^(cookware|mess-kit)/.test(i.system?.slug ?? "") || /utens[ií]lios de cozinha|cookware|panela/i.test(i.name)));

/** Perícias que servem: a melhor entre as possíveis fica marcada. */
export function pericias(a, para) {
  const base = para === "corte" ? ["survival", "nature"] : para === "glandula" ? ["survival", "nature", "crafting", "medicine"] : ["crafting", "survival"], saber = ["corte", "glandula"].includes(para) ? /hunt|butcher|ca[cç]a|a[cç]oug/i : /cook|cozin|culin|baker|gastro|chef|taver/i;
  const l = Object.entries(a?.skills ?? {}).filter(([k, s]) => base.includes(k) || (s.lore && (saber.test(k) || saber.test(s.label ?? "")))).map(([id, s]) => ({ id, nome: s.label, mod: s.check?.mod ?? s.mod ?? 0 })).sort((x, y) => y.mod - x.mod); return l;
}
export async function rolar(ator, pericia, cd, rotulo) {
  const r = await ator.skills[pericia]?.roll({ dc: { value: cd }, label: rotulo, title: rotulo, extraRollOptions: ["rotr:cozinha"] }); return r ? { grau: r.degreeOfSuccess ?? (r.total >= cd + 10 ? 3 : r.total >= cd ? 2 : r.total <= cd - 10 ? 0 : 1), total: r.total } : null;
}
const mandar = (d) => { if (game.users.activeGM?.isSelf) return gravar({ ...d, uid: game.user.id }); if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado."); game.socket.emit(SOCKET, { tipo: "cozinha", ...d, uid: game.user.id }); };

export async function destrinchar(uuid, ator, pericia, relogio) {
  const c = corpos().find(x => x.uuid === uuid); if (!c || c.nao || c.feito || c.trava) return; const r = await rolar(ator, pericia, c.cd, `Destrinchar: ${c.nome}`); if (!r) return;
  return mandar({ acao: "destrinchar", uuid, ator: ator.id, grau: r.grau, relogio });
}
export async function cozinhar({ lista, metodo, ator, pericia, nome, servir, relogio }) {
  const ings = ingredientes(), usa = lista.map(x => ({ ...ings.find(i => i.id === x.id), usar: x.qtd })).filter(i => i.nome && i.usar > 0); if (!usa.length) return;
  const { cd } = cdDoPrato(usa, metodo, { utensilios: temUtensilios(ator), conhecida: acharReceita(caderno(), usa[0].criatura, metodo)?.dominio ?? 0 }), r = await rolar(ator, pericia, cd, `Cozinhar: ${nome}`); if (!r) return;
  await mandar({ acao: "cozinhar", lista: usa.map(i => ({ id: i.id, qtd: i.usar })), metodo, ator: ator.id, nome, servir, grau: r.grau, relogio }); return true; // cancelou a rolagem: a panela fica como está
}

// ---- Mestre ativo ------------------------------------------------------------------------------
let fila = Promise.resolve();
const gravar = (d) => (fila = fila.catch(() => {}).then(() => ({ destrinchar: gravarCorte, cozinhar: gravarPrato })[d.acao]?.(d)).catch(e => { console.error("rotr | cozinha", e); ui.notifications.error(`Cozinha: ${e.message}`); }));
function conferir(d) {
  const u = game.users.get(d.uid), a = game.actors.get(d.ator), p = estoque(); if (!u || !a || !p) return null;
  if (!u.isGM && (!game.settings.get(MODULO, "cozinhaJogadores") || !a.testUserPermission(u, "OWNER"))) return null; return { u, a, p, grau: Math.min(3, Math.max(0, Number(d.grau) || 0)) };
}
const cartao = (a, titulo, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: a }), content: `<div class="rotr-cozinha-chat"><h3><i class="fa-solid fa-utensils"></i> ${esc(titulo)}</h3>${html}</div>` });

async function gravarCorte(d) {
  const q = conferir(d), t = await fromUuid(d.uuid); if (!q || !t?.actor || t.getFlag(MODULO, "destrinchado") || !morto(t)) return;
  const b = bichoDe(t.actor), c = classificar(b); if (c.nao || (c.pensa && !t.getFlag(MODULO, "cozinhaLiberado"))) return;
  await t.setFlag(MODULO, "destrinchado", { por: q.a.id, grau: q.grau }); const n = rende(b.tamanho, q.grau); if (d.relogio && q.u.isGM) await game.time.advance((MINUTOS[b.tamanho] ?? 20) * 60);
  if (!n) return cartao(q.a, `Destrinchar ${t.name}`, `<p>${esc(q.a.name)} fura o que não devia. A carne se perde.</p>${c.veneno ? `<p>E o veneno espirra: @Check[fortitude|dc:${cdDoNivel(b.nivel)}] para ${esc(q.a.name)} ou fica enjoado 1.</p>` : ""}`);
  const nome = nomeDoIngrediente(c.classe, t.actor.name), k = CLASSES[c.classe], veneno = c.veneno && q.grau < 3; // corte perfeito tira o veneno
  const igual = q.p.items.find(i => { const f = i.getFlag(MODULO, "ingrediente"); return f && i.name === nome && f.criatura === t.actor.name && f.nivel === b.nivel && f.veneno === veneno && Math.abs(feitoEfetivo(f) - game.time.worldTime) < 3600; });
  if (igual) await igual.update({ "system.quantity": Number(igual.quantity) + n });
  else await q.p.createEmbeddedDocuments("Item", [{ name: nome, type: "treasure", img: k.icone, system: { quantity: n, bulk: { value: 0.1 }, price: { value: ((c2) => ({ gp: Math.floor(c2 / 100), sp: Math.floor(c2 % 100 / 10), cp: c2 % 10 }))(precoDaPorcao(c.classe, b.nivel)) }, description: { value: `<p><em>${esc(k.sabor)}</em></p><p><strong>Preparo.</strong> ${esc(k.preparo)}</p><p><strong>No prato:</strong> ${esc(efeitoDe(c.classe, b.nivel, c.elemento).texto.join("; "))}.${veneno ? " <strong>Venenoso:</strong> o caldo resolve; nos outros modos, a CD sobe 2." : ""}</p><p><small>Cru, dura ${FRESCO} h. Cozinhe na Cozinha do acampamento.</small></p>` } }, flags: { [MODULO]: { ingrediente: { classe: c.classe, nivel: b.nivel, elemento: c.elemento, veneno, criatura: t.actor.name, feitoEm: game.time.worldTime } } } }]);
  return cartao(q.a, `Destrinchar ${t.name}`, `<p>${esc(q.a.name)} ${["", "salva o que dá", "faz um corte limpo", "aproveita até o osso"][q.grau]}: <b>${n} ${n > 1 ? "porções" : "porção"}</b> de ${esc(nome.toLowerCase())} no estoque do grupo.</p>${veneno ? "<p>Cuidado: ainda tem veneno na carne.</p>" : ""}`);
}
async function gravarPrato(d) {
  const q = conferir(d); if (!q || !METODOS[d.metodo]) return; const ings = ingredientes(), usa = d.lista.map(x => ({ ...ings.find(i => i.id === x.id), usar: Math.floor(x.qtd) }));
  if (!usa.length || usa.some(i => !i.nome || !(i.usar > 0) || i.usar > i.qtd || i.podre)) return ui.notifications.warn("Cozinha: algum ingrediente acabou ou estragou.");
  const nome = String(d.nome || "Prato").slice(0, 80), total = usa.reduce((s, i) => s + i.usar, 0), sabida = acharReceita(caderno(), usa[0].criatura, d.metodo), na = sabida?.propria ? usa.map((i, n) => n ? i : { ...i, classe: sabida.classe ?? i.classe, elemento: sabida.elemento ?? i.elemento }) : usa, p = prato(na, d.metodo, q.grau, nome), n = servem(total, d.metodo), veneno = cdDoPrato(usa, d.metodo).veneno, cd = cdDoNivel(Math.max(...usa.map(i => i.nivel)));
  if (sabida?.sabor && q.grau >= 2) p.desc = `${METODOS[d.metodo].conta} ${sabida.sabor}`; if (sabida?.efeito && p.efeito) p.efeito.texto = `${p.efeito.texto} ${sabida.efeito}`; // o que o Mestre escreveu na receita
  const acabou = usa.filter(i => i.usar >= i.qtd).map(i => i.id), sobra = usa.filter(i => i.usar < i.qtd).map(i => ({ _id: i.id, "system.quantity": i.qtd - i.usar })); if (sobra.length) await q.p.updateEmbeddedDocuments("Item", sobra); if (acabou.length) await q.p.deleteEmbeddedDocuments("Item", acabou);
  if (d.relogio && q.u.isGM) await game.time.advance(3600);
  let linha = "", resto = n;
  if (d.servir) { const quem = (q.p.members ?? []).filter(a => a.type === "character").slice(0, n); if (p.efeito) for (const a of quem) await aplicarEfeito(a, p.efeito, null); resto = n - quem.length; if (quem.length) linha = `<p>Comem: ${quem.map(a => esc(a.name)).join(", ")}.</p>`; }
  if (resto > 0 && !p.ruim) { await criarParaLevar(q.p, null, { nome, desc: p.desc, efeito: p.efeito, validade: p.validade, img: p.img }, resto); const it = q.p.items.filter(i => i.name === nome && i.getFlag(MODULO, "levar")).at(-1); await it?.setFlag(MODULO, "levar.refeicao", true); linha += `<p>${resto} ${resto > 1 ? "porções guardadas" : "porção guardada"} no estoque do grupo.</p>`; }
  const antes = sabida, chave = Object.entries(caderno()).find(([, r]) => r === antes)?.[0] ?? (antes ? Object.entries(caderno()).find(([, r]) => r.criatura === antes.criatura && r.metodo === antes.metodo)?.[0] : null) ?? chaveDe(usa[0].criatura, d.metodo); let nova = "";
  if (q.grau >= 2) { const dominio = q.grau === 3 ? 2 : Math.max(1, antes?.dominio ?? 0); await game.settings.set(MODULO, "cozinhaReceitas", { ...caderno(), [chave]: { ...(antes ?? {}), nome: antes?.nome ?? nome, metodo: d.metodo, classe: antes?.propria ? antes.classe : usa[0].classe, nivel: Math.max(usa[0].nivel, antes?.nivel ?? -1), elemento: antes?.propria ? antes.elemento ?? null : usa[0].elemento ?? null, criatura: antes?.criatura ?? usa[0].criatura, dominio, vezes: (antes?.vezes ?? 0) + 1, por: antes?.por ?? q.a.name, nota: antes?.nota ?? "" } }); nova = !antes ? "<p><i class='fa-solid fa-book-open'></i> Receita nova no caderno.</p>" : dominio > (antes.dominio ?? 0) ? "<p><i class='fa-solid fa-star'></i> Receita dominada.</p>" : ""; }
  const mal = p.ruim ? `<p>${d.servir ? "Quem comeu faz" : "O cheiro já basta: quem provar faz"} @Check[fortitude|dc:${cd + (veneno ? 2 : 0)}] ou fica enjoado ${veneno ? 2 : 1}. O resto vai para o mato.</p>` : "";
  return cartao(q.a, nome, `<img src="${p.img}" alt=""><p><em>${esc(p.desc)}</em></p>${p.efeito ? `<p><b>${esc(p.efeito.texto)}</b> Por ${p.efeito.horas} h.</p>` : ""}${linha}${mal}${nova}`);
}
export const gravarCaderno = (c) => game.settings.set(MODULO, "cozinhaReceitas", c);
/** Muda (ou tira) uma receita. Se a criatura ou o modo mudarem, ela troca de página. */
export const mudarReceita = (chave, dados) => { const c = foundry.utils.deepClone(caderno()); if (!dados) delete c[chave]; else { const r = { ...c[chave], ...dados }; delete c[chave]; c[chaveDe(r.criatura, r.metodo)] = r; } return gravarCaderno(c); };
export function ouvir() { game.socket.on(SOCKET, (p) => { if (p?.tipo === "cozinha" && game.users.activeGM?.isSelf) gravar(p); }); }
export { nomePt };
