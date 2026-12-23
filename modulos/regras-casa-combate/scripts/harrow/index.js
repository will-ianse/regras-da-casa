// =============================================================================
// Harrow (parte "harrow") — substitui o Harrowing Helper e a macro "Leitura Harrow".
// - Presságio do dia (Harrower Dedication): uma carta por dia, sem custo; sorteio
//   ou carta física (com o guia do baralho); usa o "Effect: Harrow Omen" do PF2e.
// - Conjurar com Harrow (Harrow Casting): carta + teste fixo CD 11; mostra o que o
//   naipe faz (reforçado se combina com o presságio); Chaves aplica o bônus.
// - Ritual Harrowing: alvos do grupo, CD e custo pelas regras, uma carta curinga
//   por alvo (mais com ranque maior); efeito do PF2e aplicado pelo Mestre ativo
//   (o jogador não precisa de permissão nas fichas dos outros).
// - No chat, ao lado de uma rolagem que a carta pode refazer, o ícone do naipe
//   refaz com um clique.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { NAIPES, naipe, naipePorNumero, SELETOR, SELETORES_COROAS, naipeServe, cdDoRitual, custoDoRitual, bonusDoGrau, NOME_GRAU, diaDoMundo, efeitoDoHarrowCasting } from "./regras.js";

const SOCKET = `module.${MODULO}`;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const souMestre = () => game.users.activeGM?.isSelf;
const { HandlebarsApplicationMixin, ApplicationV2, DialogV2 } = foundry.applications.api;

const UUID_PRESSAGIO = "Compendium.pf2e.feat-effects.Item.rp6hA52dWVwtuu5F";
const UUID_HARROWING = "Compendium.pf2e.spell-effects.Item.LfxwvZRwtrh8mQN0";
const ICONE = {
  shields: "systems/pf2e/icons/equipment/shields/specific-shields/reflecting-shield.webp",
  hammers: "systems/pf2e/icons/equipment/weapons/specific-magic-weapons/dwarven-thrower.webp",
  books: "systems/pf2e/icons/equipment/adventuring-gear/formula-book.webp",
  keys: "systems/pf2e/icons/equipment/held-items/key-steel-grey.webp",
  stars: "systems/pf2e/icons/spells/guiding-star.webp",
  crowns: "systems/pf2e/icons/equipment/worn-items/other-worn-items/crown-of-the-fire-eater.webp"
};

// ---- O que o personagem tem ---------------------------------------------------------
const temItem = (a, slug, nome) => a?.items?.some(i => i.slug === slug || i.system?.slug === slug || (nome && i.name?.toLowerCase() === nome.toLowerCase()));
export function harrowerDe(a) {
  return {
    dedicacao: temItem(a, "harrower-dedication", "Harrower Dedication"),
    casting: temItem(a, "harrow-casting", "Harrow Casting"),
    ritual: temItem(a, "harrowing", "Harrowing"),
    experiente: temItem(a, "experienced-harrower", "Experienced Harrower"),
    baralhoFino: a?.items?.some(i => /harrow deck/i.test(i.name) && /fine|fino/i.test(i.name)) ?? false,
    baralho: a?.items?.some(i => /harrow deck|baralho de harrow/i.test(i.name)) ?? false
  };
}
const ehHarrower = (a) => { const h = harrowerDe(a); return h.dedicacao || h.casting || h.ritual; };

/** Presságio ativo (efeito do PF2e ou o da macro antiga). */
export function pressagioDe(a) {
  const ef = a?.itemTypes?.effect?.find(e => e.getFlag(MODULO, "harrowOmen") || e.slug === "effect-harrow-omen" || e.flags?.world?.harrowOmenEffect);
  if (!ef) return null;
  const k = ef.getFlag(MODULO, "naipe") ?? ef.flags?.world?.harrowSuit ?? ef.system?.rules?.find(r => r.key === "ChoiceSet")?.selection ?? null;
  return { efeito: ef, naipe: naipe(k) };
}
const cartasDe = (a) => (a?.itemTypes?.effect ?? []).filter(e => e.getFlag(MODULO, "harrowing"));

// ---- Sorteio ----------------------------------------------------------------------------
async function sortearNaipe() {
  const r = await new Roll("1d6").evaluate();
  if (game.dice3d) { try { await game.dice3d.showForRoll(r, game.user, true); } catch {} }
  return { s: naipePorNumero(r.total), r: r.total };
}

function cartaoChat({ ator, titulo, s, sub, corpo }) {
  return `<div class="rotr-harrow-chat" style="--naipe:${s?.cor ?? "#8b5a2b"}">
    <header><span class="rh-ic"><i class="fa-solid ${s?.icone ?? "fa-diamond"}"></i></span>
      <div><h3>${esc(titulo)}</h3>${sub ? `<small>${sub}</small>` : ""}</div></header>${corpo ?? ""}</div>`;
}

// ---- Presságio do dia ---------------------------------------------------------------------
export async function tirarPressagio(ator, { naipeKey = null, forcar = false } = {}) {
  if (!ator?.isOwner) return ui.notifications.warn("Só quem controla o personagem tira o presságio dele.");
  const dia = diaDoMundo(game.time.worldTime);
  if (!forcar && ator.getFlag(MODULO, "harrowDia") === dia) {
    const ok = await DialogV2.confirm({ window: { title: "Presságio já tirado hoje" }, content: `<p>${esc(ator.name)} já tirou o presságio hoje. Tirar outro mesmo assim?</p><p class="rlc-dica">Pela regra é um por dia, nos preparativos diários.</p>` });
    if (!ok) return;
  }
  let s = naipe(naipeKey), rolado = null;
  if (!s) ({ s, r: rolado } = await sortearNaipe());
  const antigos = ator.itemTypes.effect.filter(e => e.getFlag(MODULO, "harrowOmen") || e.slug === "effect-harrow-omen" || e.flags?.world?.harrowOmenEffect).map(e => e.id);
  if (antigos.length) await ator.deleteEmbeddedDocuments("Item", antigos);
  const base = (await fromUuid(UUID_PRESSAGIO))?.toObject();
  const dados = base ?? { type: "effect", system: { rules: [] } };
  delete dados._id;
  dados.name = `Presságio Harrow: ${s.nome}`;
  dados.img = ICONE[s.key] ?? dados.img;
  dados.system.rules = (dados.system.rules ?? []).map(r => r.key === "ChoiceSet" ? { ...r, selection: s.key, adjustName: false } : r);
  dados.system.duration = { value: 1, unit: "days", expiry: "turn-start", sustained: false };
  dados.system.start = { value: game.time.worldTime, initiative: null };
  dados.flags = foundry.utils.mergeObject(dados.flags ?? {}, { [MODULO]: { harrowOmen: true, naipe: s.key, dia } });
  await ator.createEmbeddedDocuments("Item", [dados]);
  await ator.setFlag(MODULO, "harrowDia", dia);
  const h = harrowerDe(ator);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ator }),
    content: cartaoChat({ ator, s, titulo: `Presságio do dia: ${s.nome} (${s.sigla})`,
      sub: rolado ? `Sorteio (1d6 → ${rolado})` : "Carta escolhida (baralho físico)",
      corpo: `<p>${esc(ator.name)} tirou <b>${s.nome}</b>: é o presságio ativo pelas próximas 24 horas.</p>
        ${h.casting ? `<p>Conjurar com Harrow tirando <b>${s.nome}</b> tem o efeito reforçado.</p>` : ""}
        <p class="rh-dica">Com o presságio ativo, ${esc(ator.name)} pode usar a reação Evitar Destino Funesto.</p>` })
  });
}

// ---- Conjurar com Harrow ------------------------------------------------------------------
export async function conjurarComHarrow(ator, { naipeKey = null, ranque = 1 } = {}) {
  if (!ator?.isOwner) return ui.notifications.warn("Só quem controla o personagem conjura por ele.");
  const p = pressagioDe(ator);
  if (!p) return ui.notifications.warn("Conjurar com Harrow precisa de um presságio ativo.");
  let s = naipe(naipeKey), rolado = null;
  if (!s) ({ s, r: rolado } = await sortearNaipe());
  const fixo = await new Roll("1d20").evaluate();
  if (game.dice3d) { try { await game.dice3d.showForRoll(fixo, game.user, true); } catch {} }
  const passou = fixo.total >= 11;
  const reforcado = p.naipe?.key === s.key;
  const ef = efeitoDoHarrowCasting(s.key, ranque, reforcado);
  const botoes = [];
  if (s.key === "keys") botoes.push(`<button type="button" data-rh="chaves" data-ator="${ator.uuid}" data-bonus="${ef.bonus}"><i class="fa-solid fa-key"></i> Aplicar +${ef.bonus} em CA e salvamentos</button>`);
  if (ef.cura) botoes.push(`<p>@Damage[(${ef.cura})[healing]]{Rolar a cura (${ef.cura})}</p>`);
  if (!passou) botoes.push(`<button type="button" data-rh="perder" data-ator="${ator.uuid}"><i class="fa-solid fa-ban"></i> Tirar o presságio (fim do turno)</button>`);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ator }),
    content: cartaoChat({ ator, s, titulo: `Conjurar com Harrow: ${s.nome}${reforcado ? " ★" : ""}`,
      sub: `${rolado ? `Sorteio 1d6 → ${rolado}` : "Carta física"} · magia de ranque ${ranque}${reforcado ? " · combina com o presságio" : ""}`,
      corpo: `<p>${esc(ef.texto)}</p>
        <p class="rh-fixo ${passou ? "ok" : "falha"}">Teste fixo CD 11: <b>${fixo.total}</b> — ${passou ? "mantém o presságio." : `falhou: ${esc(ator.name)} perde o presságio (${p.naipe?.nome ?? "ativo"}) no fim do turno.`}</p>
        <p class="rh-dica">Vale se a próxima ação for Conjurar uma Magia.</p>${botoes.join("")}` })
  });
}

async function aplicarChaves(ator, bonus) {
  await ator.createEmbeddedDocuments("Item", [{
    name: `Conjurar com Harrow: Chaves (+${bonus})`, type: "effect", img: ICONE.keys,
    system: {
      duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false },
      start: { value: game.time.worldTime, initiative: game.combat?.combatant?.initiative ?? null },
      rules: [{ key: "FlatModifier", selector: "ac", type: "status", value: bonus }, { key: "FlatModifier", selector: "saving-throw", type: "status", value: bonus }],
      description: { value: "<p>Parte da mágica permanece, infundindo suas defesas.</p>" }
    },
    flags: { [MODULO]: { harrowChaves: true } }
  }]);
}

// ---- Ritual Harrowing ------------------------------------------------------------------------
/** Melhor perícia para o ritual: Saber de Cartomancia (treinado) ou Ocultismo (especialista). */
export function periciasDoRitual(ator) {
  const out = [];
  const lore = Object.values(ator.skills ?? {}).find(s => s.lore && /fortune|cartoman/i.test(`${s.slug} ${s.label}`));
  if (lore && lore.rank >= 1) out.push({ slug: lore.slug, nome: lore.label, mod: lore.mod });
  const occ = ator.skills?.occultism;
  if (occ && occ.rank >= 2) out.push({ slug: "occultism", nome: occ.label, mod: occ.mod });
  return out.sort((a, b) => b.mod - a.mod);
}

/**
 * Faz o ritual: rola o teste de cada carta (na máquina de quem conjura) e manda o
 * resultado para o Mestre ativo aplicar (cobrar, pôr os efeitos, avisar).
 * alvos: [{ id, naipes: [key|null por carta] }]
 */
export async function fazerRitual(ator, { alvos = [], ranque = 1, pericia = null, pagador = "conjurador", substituir = false } = {}) {
  if (!ator?.isOwner) return ui.notifications.warn("Só quem controla o personagem conduz o ritual.");
  const h = harrowerDe(ator);
  const stat = ator.skills?.[pericia] ?? ator.skills?.[periciasDoRitual(ator)[0]?.slug];
  if (!stat) return ui.notifications.warn("Para conduzir o ritual: Saber de Cartomancia treinado ou Ocultismo especialista.");
  const cd = cdDoRitual(ranque, h.experiente);
  const resultados = [];
  for (const al of alvos) {
    const alvo = game.actors.get(al.id);
    if (!alvo) continue;
    const cartas = [];
    for (const k of al.naipes) {
      const roll = await stat.roll({ dc: { value: cd }, skipDialog: true, extraRollOptions: ["action:harrowing", "harrowing-ritual"], label: `Ritual Harrowing — ${alvo.name}` });
      if (!roll) return;
      const nat = roll.dice?.[0]?.total ?? null;
      const g = Number.isInteger(roll.degreeOfSuccess) ? roll.degreeOfSuccess : null;
      let s = naipe(k), rolado = null;
      if (!s) ({ s, r: rolado } = await sortearNaipe());
      cartas.push({ naipe: s.key, grau: g ?? 2, total: roll.total, nat, rolado });
    }
    resultados.push({ id: alvo.id, custo: custoDoRitual(alvo.level, h), cartas });
  }
  pedir("harrow-ritual", { conjurador: ator.id, ranque, cd, pagador, substituir, resultados });
}

async function efeitoDaCarta(base, c, alvoNome) {
  const s = naipe(c.naipe), bonus = bonusDoGrau(c.grau);
  const dados = foundry.utils.deepClone(base);
  delete dados._id;
  const ficha = foundry.utils.randomID();
  const comFicha = (rules) => rules.map(r => (r?.key === "FlatModifier" && r.predicate?.includes("harrowing-reroll")) ? { ...r, predicate: [...r.predicate, `harrowing-reroll:${ficha}`] } : r);
  dados.name = `Harrowing: ${s.nome} (${bonus > 0 ? "+4" : bonus < 0 ? "−4" : "sem bônus"})`;
  dados.img = ICONE[s.key] ?? dados.img;
  dados.system.tokenIcon = { show: false };
  dados.flags = foundry.utils.mergeObject(dados.flags ?? {}, { [MODULO]: { harrowing: { naipe: s.key, bonus, ficha } }, pf2e: { rulesSelections: { degreeOfSuccess: bonus, suit: SELETOR[s.key] } } });
  let regras = (dados.system.rules ?? []).map(r => {
    if (r?.key !== "ChoiceSet") return r;
    if (r.flag === "degreeOfSuccess") return { ...r, selection: bonus, adjustName: false };
    if (r.flag === "suit") return { ...r, selection: SELETOR[s.key], adjustName: false };
    return r;
  });
  if (s.key === "crowns") {
    const mod = regras.find(r => r.key === "FlatModifier" && r.predicate?.includes("harrowing-reroll"));
    regras = regras.filter(r => !(r.key === "ChoiceSet" && r.flag === "suit") && r !== mod);
    if (mod) for (const sel of SELETORES_COROAS) regras.push({ ...mod, selector: sel, value: bonus });
  }
  dados.system.rules = comFicha(regras);
  dados.system.description = { value: `<p><b>Carta curinga — ${s.nome}</b> (${esc(s.ritual)}).</p><p>Depois de uma rolagem desse tipo, ${esc(alvoNome)} pode refazê-la uma vez${bonus ? ` com ${bonus > 0 ? "+4" : "−4"} de estado` : ""} e fica com o segundo resultado. No chat, clique no ícone do naipe ao lado da rolagem.</p>${dados.system.description?.value ?? ""}` };
  return dados;
}

async function executarRitual({ conjurador, ranque, cd, pagador, substituir, resultados, uid }) {
  const user = game.users.get(uid), ator = game.actors.get(conjurador);
  if (!ator || !(user?.isGM || ator.testUserPermission(user, "OWNER"))) return;
  const total = resultados.reduce((s, r) => s + (Number(r.custo) || 0), 0);
  // Cobrança (só o Mestre pode fazer sem cobrar)
  if (pagador === "nada" && !user?.isGM) pagador = "conjurador";
  if (total > 0 && pagador !== "nada") {
    const quem = pagador === "grupo" ? game.actors.party : ator;
    if (await quem?.inventory?.removeCurrency({ gp: Math.floor(total), sp: Math.round((total % 1) * 10) }) === false) {
      return avisar(uid, `${quem?.name ?? "Quem paga"} não tem ${total} po para os pigmentos e tintas do ritual. Nada foi feito.`);
    }
  }
  const base = (await fromUuid(UUID_HARROWING))?.toObject();
  if (!base) return avisar(uid, "Não achei o efeito \"Spell Effect: Harrowing\" no compêndio do PF2e.");
  const linhas = [];
  for (const r of resultados) {
    const alvo = game.actors.get(r.id);
    if (!alvo) continue;
    const antigas = cartasDe(alvo).map(e => e.id);
    const bloqueio = alvo.getFlag(MODULO, "harrowFalhaAte");
    const descr = r.cartas.map(c => `<span class="rh-carta" style="--naipe:${naipe(c.naipe).cor}"><i class="fa-solid ${naipe(c.naipe).icone}"></i> ${naipe(c.naipe).nome}</span> ${NOME_GRAU[c.grau]} (${c.total}${c.nat === 20 ? ", 20 natural" : c.nat === 1 ? ", 1 natural" : ""})`).join("<br>");
    if (Number.isFinite(bloqueio) && bloqueio > game.time.worldTime) { linhas.push(`<li><b>${esc(alvo.name)}</b>: o destino está fechado (falha crítica num harrowing há menos de um mês) — falha crítica automática.</li>`); continue; }
    if (antigas.length && !substituir) { linhas.push(`<li><b>${esc(alvo.name)}</b>: já está sob um harrowing (fica imune até gastar as cartas). Nada mudou.</li>`); continue; }
    if (antigas.length) await alvo.deleteEmbeddedDocuments("Item", antigas);
    const docs = [];
    for (const c of r.cartas) {
      if (c.grau === 0) continue;
      docs.push(await efeitoDaCarta(base, c, alvo.name));
    }
    if (r.cartas.some(c => c.grau === 0)) await alvo.setFlag(MODULO, "harrowFalhaAte", game.time.worldTime + 30 * 86400);
    if (docs.length) await alvo.createEmbeddedDocuments("Item", docs);
    linhas.push(`<li><b>${esc(alvo.name)}</b>${r.custo ? ` <small>(${r.custo} po)</small>` : ""}<br>${descr}${r.cartas.some(c => c.grau === 0) ? `<br><em>Falha crítica: essa carta não vale, e harrowings em ${esc(alvo.name)} falham por um mês.</em>` : ""}</li>`);
  }
  const quemPagou = total > 0 ? (pagador === "nada" ? "sem cobrança (Mestre)" : `${total.toLocaleString("pt-BR")} po pagos por ${esc(pagador === "grupo" ? game.actors.party?.name : ator.name)}`) : "sem custo";
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: ator }),
    content: cartaoChat({ ator, s: null, titulo: `Ritual Harrowing (ranque ${ranque})`, sub: `${esc(ator.name)} conduz · CD ${cd} · ${quemPagou}`,
      corpo: `<ul class="rh-lista">${linhas.join("")}</ul><p class="rh-dica">Cada carta curinga refaz uma rolagem do naipe, uma vez. Sucesso crítico: +4; sucesso: sem bônus; falha: −4 (melhor não usar). No chat, o ícone do naipe aparece ao lado das rolagens que ela pode refazer.</p>` })
  });
}

// ---- Socket ---------------------------------------------------------------------------------
function pedir(tipo, dados) {
  const p = { tipo, ...dados, uid: game.user.id };
  if (souMestre()) return executar(p);
  if (!game.users.activeGM) return ui.notifications.warn("O Mestre precisa estar conectado para pôr as cartas nas fichas dos outros.");
  game.socket.emit(SOCKET, p);
  ui.notifications.info("Pedido enviado ao Mestre.");
}
function avisar(uid, txt) {
  if (uid === game.user.id) return ui.notifications.warn(txt);
  ChatMessage.create({ content: `<p>${esc(txt)}</p>`, whisper: [uid] });
}
async function executar(p) {
  try { if (p.tipo === "harrow-ritual") return await executarRitual(p); }
  catch (e) { console.error(`${MODULO} | harrow`, e); avisar(p.uid, `O ritual não deu certo: ${e.message ?? e}`); }
}

// ---- Refazer pelo chat ----------------------------------------------------------------------
function slugDaRolagem(ctx) {
  const o = (ctx?.options ?? []).find(x => x.startsWith("check:statistic:") && !x.startsWith("check:statistic:base:"));
  return o ? o.slice("check:statistic:".length) : null;
}
async function refazer(ator, ef, ctx) {
  const info = ef.getFlag(MODULO, "harrowing");
  const args = { extraRollOptions: ["rotr-harrowing-refazer"] };
  // O bônus da carta entra direto (o predicado do efeito nem sempre liga sozinho na janela de rolagem)
  if (info.bonus) args.modifiers = [new game.pf2e.Modifier({ slug: `harrowing-${info.ficha}`, label: `Harrowing (${naipe(info.naipe).nome})`, type: "status", modifier: info.bonus })];
  if (ctx?.dc) args.dc = ctx.dc;
  let novaId = null;
  const gancho = Hooks.once("createChatMessage", (m) => { novaId = m.id; });
  let r = null;
  try {
    if (info.naipe === "hammers") {
      const golpes = ator.system?.actions ?? [];
      const g = golpes.find(a => (ctx?.identifier ?? "").includes(a.slug)) ?? golpes[0];
      if (!g) return ui.notifications.warn("Não achei o Golpe para refazer.");
      r = await g.variants[Math.min(ctx?.mapIncreases ?? 0, g.variants.length - 1)].roll(args);
    } else {
      const st = ator.getStatistic(slugDaRolagem(ctx) ?? "");
      if (!st) return ui.notifications.warn("Não sei qual teste refazer.");
      r = await st.check.roll(args);
    }
  } finally { if (!novaId) Hooks.off("createChatMessage", gancho); }
  if (!r) return false;
  const nova = game.messages.get(novaId), roll = nova?.rolls?.[0];
  if (roll) { const j = roll.toJSON(); j.options = { ...j.options, isReroll: true }; await nova.update({ rolls: [JSON.stringify(j)] }); }
  if (ator.items.get(ef.id)) await ef.delete();
  return true;
}

function aoRenderizarMensagem(msg, html) {
  try {
    // Botões dos cartões do harrow
    html.querySelectorAll?.("[data-rh]").forEach(b => b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const ator = await fromUuid(b.dataset.ator);
      if (!ator?.isOwner) return ui.notifications.warn("Só quem controla o personagem.");
      if (b.dataset.rh === "chaves") await aplicarChaves(ator, Number(b.dataset.bonus) || 1);
      if (b.dataset.rh === "perder") { const p = pressagioDe(ator); if (p) await p.efeito.delete(); }
      b.disabled = true;
    }));
    // Ícone de refazer ao lado de rolagens
    const ctx = msg.flags?.pf2e?.context, dom = ctx?.domains;
    if (!msg.isContentVisible || !Array.isArray(dom) || html.dataset.rhFeito) return;
    const ator = ChatMessage.getSpeakerActor(msg.speaker);
    if (!ator || !(game.user.isGM || ator.isOwner)) return;
    const cartas = cartasDe(ator).filter(e => naipeServe(e.getFlag(MODULO, "harrowing").naipe, dom));
    if (!cartas.length) return;
    html.dataset.rhFeito = "1";
    const linha = document.createElement("div");
    linha.className = "rotr-harrow-refazer";
    for (const ef of cartas) {
      const info = ef.getFlag(MODULO, "harrowing"), s = naipe(info.naipe);
      const b = document.createElement("a");
      b.className = `rh-badge ${info.bonus > 0 ? "mais" : info.bonus < 0 ? "menos" : ""}`;
      b.style.setProperty("--naipe", s.cor);
      b.innerHTML = `<i class="fa-solid ${s.icone}"></i>`;
      b.dataset.tooltip = `Refazer com a carta de ${s.nome} (${info.bonus > 0 ? "+4" : info.bonus < 0 ? "−4: piora!" : "sem bônus"})`;
      b.addEventListener("click", async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        if (b.dataset.ocupado) return;
        if (info.bonus < 0 && !(await DialogV2.confirm({ window: { title: "Carta com −4" }, content: `<p>Essa carta dá −4 na nova rolagem. Usar mesmo assim?</p>` }))) return;
        b.dataset.ocupado = "1";
        try { if (await refazer(ator, ef, ctx)) { b.remove(); if (!linha.childElementCount) linha.remove(); } }
        catch (e) { console.error(e); ui.notifications.error("Não consegui refazer (veja o console)."); }
        finally { delete b.dataset.ocupado; }
      });
      linha.append(b);
    }
    const cab = html.querySelector("header.message-header");
    cab ? cab.after(linha) : html.prepend(linha);
  } catch (e) { console.warn(`${MODULO} | harrow chat`, e); }
}

// ---- Janela -----------------------------------------------------------------------------------
const GUIA = `
  <p><b>Baralho de harrow:</b> o naipe da carta é o naipe.</p>
  <p><b>Baralho comum (52 cartas)</b>, pelo valor da carta: Ás ou 2 = Martelos · 3 ou 4 = Chaves · 5 ou 6 = Escudos · 7 ou 8 = Livros · 9 ou 10 = Estrelas · Valete ou Dama = Coroas · Rei ou Coringa = Bênção de Aeloria (escolha livre).</p>
  <p><b>Tarô</b> (Arcanos Maiores): 1–3 Martelos · 4–6 Chaves · 7–9 Escudos · 10–12 Livros · 13–15 Estrelas · 16–18 Coroas · 0, 19, 20 e 21 = escolha livre.</p>
  <p><b>Minimalista:</b> separe 6 cartas favoritas, uma por naipe, e embaralhe só essas.</p>`;

class JanelaHarrow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["rotr-harrow"], position: { width: 560, height: "auto" },
    window: { title: "Baralho Harrow", icon: "fa-solid fa-diamond", resizable: true },
    actions: {
      aba: JanelaHarrow.#aba, pressagio: JanelaHarrow.#pressagio, casting: JanelaHarrow.#casting, ritual: JanelaHarrow.#ritual,
      todos: JanelaHarrow.#todos
    }
  };
  static PARTS = { main: { template: `modules/regras-casa-combate/templates/harrow.hbs` } };

  constructor(ator, opts = {}) { super(opts); this.ator = ator; this.aba = opts.aba ?? null; }

  async _prepareContext() {
    const a = this.ator, h = harrowerDe(a), p = pressagioDe(a);
    const abas = [["pressagio", "fa-sun", "Presságio do dia", h.dedicacao], ["casting", "fa-wand-sparkles", "Conjurar com Harrow", h.casting], ["ritual", "fa-hand-sparkles", "Ritual Harrowing", h.ritual], ["guia", "fa-book-open", "Guia do baralho", true]].filter(x => x[3]);
    if (!this.aba || !abas.some(x => x[0] === this.aba)) this.aba = abas[0][0];
    const party = game.actors.party;
    const pericias = periciasDoRitual(a);
    const ranque = Number(this.ranque ?? 1);
    const membros = (party?.members ?? []).filter(m => m.type === "character");
    const lista = [...new Map([a, ...membros].map(m => [m.id, m])).values()];
    return {
      nome: a.name, img: a.img, aba: this.aba, abas: abas.map(([id, icone, nome]) => ({ id, icone, nome, ativa: id === this.aba })),
      naipes: NAIPES, pressagio: p ? { nome: p.naipe?.nome ?? "?", cor: p.naipe?.cor, icone: p.naipe?.icone } : null,
      tiradoHoje: a.getFlag(MODULO, "harrowDia") === diaDoMundo(game.time.worldTime), temBaralho: h.baralho,
      ranque, cd: cdDoRitual(ranque, h.experiente), experiente: h.experiente, baralhoFino: h.baralhoFino, pericias, gm: game.user.isGM,
      ouro: a.inventory?.coins?.goldValue ?? 0, ouroGrupo: party?.inventory?.coins?.goldValue ?? 0, nomeGrupo: party?.name,
      alvos: lista.map(m => ({ id: m.id, nome: m.name, img: m.img, nivel: m.level, custo: custoDoRitual(m.level, h), ocupado: cartasDe(m).length > 0, cartas: Array.from({ length: ranque }, (_, i) => i) })),
      guia: GUIA
    };
  }

  _onRender() {
    this.element.querySelector("[name=ranque]")?.addEventListener("change", (ev) => { this.ranque = Math.max(1, Math.min(10, Number(ev.target.value) || 1)); this.render(); });
  }

  static #aba(ev, el) { this.aba = el.dataset.aba; this.render(); }
  static async #pressagio(ev, el) { await tirarPressagio(this.ator, { naipeKey: el.dataset.naipe || null }); this.render(); }
  static async #casting(ev, el) {
    const ranque = Number(this.element.querySelector("[name=ranqueMagia]")?.value) || 1;
    await conjurarComHarrow(this.ator, { naipeKey: el.dataset.naipe || null, ranque });
  }
  static #todos(ev, el) { this.element.querySelectorAll("input[name=alvo]").forEach(c => { c.checked = el.checked; }); }
  static async #ritual() {
    const f = this.element;
    const ids = [...f.querySelectorAll("input[name=alvo]:checked")].map(c => c.value);
    if (!ids.length) return ui.notifications.warn("Marque pelo menos um alvo.");
    const alvos = ids.map(id => ({ id, naipes: [...f.querySelectorAll(`select[data-carta-de="${id}"]`)].map(s => s.value || null) }));
    const h = harrowerDe(this.ator);
    const total = ids.reduce((s, id) => s + custoDoRitual(game.actors.get(id)?.level, h), 0);
    const pagador = f.querySelector("[name=pagador]")?.value ?? "conjurador";
    const ok = await DialogV2.confirm({ window: { title: "Ritual Harrowing" },
      content: `<p>${ids.length} alvo(s), 1 hora por alvo. CD ${cdDoRitual(this.ranque ?? 1, h.experiente)}.</p><p>Custo: <b>${total} po</b> ${pagador === "nada" ? "(sem cobrança)" : `pago por ${esc(pagador === "grupo" ? game.actors.party?.name : this.ator.name)}`}.</p>` });
    if (!ok) return;
    await fazerRitual(this.ator, { alvos, ranque: this.ranque ?? 1, pericia: f.querySelector("[name=pericia]")?.value, pagador, substituir: !!f.querySelector("[name=substituir]")?.checked });
    this.render();
  }
}

/** Abre o baralho para um personagem (o do jogador, o token selecionado ou o primeiro harrower do grupo). */
export function abrir(ator = null) {
  ator ??= canvas.tokens?.controlled?.find(t => ehHarrower(t.actor))?.actor
    ?? (ehHarrower(game.user.character) ? game.user.character : null)
    ?? game.actors.find(a => a.type === "character" && a.isOwner && ehHarrower(a) && (game.user.isGM ? (game.actors.party?.members ?? []).includes(a) : true));
  if (!ator) return ui.notifications.warn("Nenhum personagem com o arquétipo Harrower ou o ritual Harrowing.");
  new JanelaHarrow(ator).render(true);
}

// ---- Registro -----------------------------------------------------------------------------------
export function registrarHarrowInit() {
  (foundry.applications.handlebars?.loadTemplates ?? globalThis.loadTemplates)([`modules/regras-casa-combate/templates/harrow.hbs`]);
}

/** A macro antiga "harrowing" (Leitura Harrow) passa a abrir o baralho do módulo; o texto antigo fica guardado. */
async function trocarMacroAntiga() {
  if (!souMestre()) return;
  for (const m of game.macros.filter(m => /harrow/i.test(m.name) && !m.getFlag(MODULO, "harrowAntiga") && /Leitura Harrow/.test(m.command ?? ""))) {
    await m.update({ command: `// Abre o Baralho Harrow das Regras da Casa (a macro antiga está guardada no flag harrowAntiga)\ngame.modules.get("${MODULO}").api.harrow.abrir();`, img: "icons/svg/card-joker.svg", [`flags.${MODULO}.harrowAntiga`]: m.command });
    console.log(`${MODULO} | macro ${m.name} agora abre o Baralho Harrow`);
  }
}

export function registrarHarrowReady() {
  game.socket.on(SOCKET, (p) => { if (typeof p?.tipo === "string" && p.tipo.startsWith("harrow-") && souMestre()) executar(p); });
  Hooks.on("renderChatMessageHTML", aoRenderizarMensagem);
  trocarMacroAntiga().catch(e => console.warn(e));
  return { abrir, tirarPressagio, conjurarComHarrow, fazerRitual, harrowerDe, pressagioDe };
}
