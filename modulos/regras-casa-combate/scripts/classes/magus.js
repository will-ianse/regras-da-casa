// Magus — Spellstrike num clique (golpe e magia com a mesma rolagem), recarga e Arcane Cascade.
// Quem rola é a própria ficha: o golpe, a magia, o dano e o salvamento são os do PF2e.
import { acaoRapida } from "../../../rotr-sistemas-casa/scripts/acao-rapida.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { cabeNoGolpe, recarrega, desfecho, tiposDaCascata } from "./regras.js";
import { estado, valendo, combatenteDe, daVez } from "../acoes/contador.js";
import { penalidade } from "../acoes/regras.js";
import { rolarJuntos, marcarJuntos, salvou, PARTE } from "./juntos.js";
const { ApplicationV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? ""));
const GASTO = "spellstrikeGasto", CASCATA = "Compendium.pf2e.feat-effects.Item.fsjO5oTKttsbpaKl";
const acao = (a, slug) => a?.itemTypes?.action?.find(i => i.slug === slug) ?? null, ehMagus = (a) => a?.type === "character" && !!acao(a, "spellstrike");
const gasto = (a) => a.itemTypes.effect.find(e => e.getFlag(MODULO, GASTO)) ?? null, cascata = (a) => a.itemTypes.effect.find(e => e.slug === "stance-arcane-cascade") ?? null;
const ler = (s) => ({ tempo: s.system.time?.value, ataque: s.isAttack, salva: s.system.defense?.save?.statistic ?? null, foco: s.isFocusSpell, magus: s.traits.has("magus") });
const tipoDano = (t) => game.i18n.localize(CONFIG.PF2E.damageTypes[t] ?? t), arma = (a, slug, id) => a.system.actions.find(s => s.type === "strike" && s.item?.id === id && s.slug === slug);
const GRAUS = ["Falha crítica", "Falha", "Sucesso", "Sucesso crítico"], SALVA = { fortitude: "Fortitude", reflex: "Reflexos", will: "Vontade" };

const golpes = (a) => { const longe = a.itemTypes.feat.some(f => f.slug === "starlit-span"); return a.system.actions.filter(s => s.type === "strike" && s.ready && s.visible !== false && (longe || s.item?.isMelee)); };
/** Magias que dá para usar agora: { k, entrada, magia, rank, vaga, foco } */
async function magias(a, serve) {
  const l = [], pontos = a.system.resources?.focus?.value ?? 0;
  for (const e of a.spellcasting?.contents ?? []) {
    if (!e.getSheetData || e.isRitual || e.category === "ritual" || e.category === "items") continue; const d = await e.getSheetData();
    for (const g of d.groups ?? []) (g.active ?? []).forEach((x, i) => {
      if (!x?.spell || x.expended || !serve(ler(x.spell))) return; const foco = x.spell.isFocusSpell, truque = x.spell.isCantrip; if (foco && !truque && pontos < 1) return;
      if (!truque && !foco && g.uses && (e.isSpontaneous || e.isFlexible) && g.uses.value < 1) return; const rank = foco || truque ? x.spell.rank : Number(x.castRank ?? g.id) || x.spell.rank, k = `${e.id}|${x.spell.id}|${truque ? "t" : rank}`;
      const ja = l.find(y => y.k === k); if (ja) { ja.vezes++; return; } l.push({ k, entrada: e, magia: x.spell, rank, vaga: e.isPrepared && !truque ? i : undefined, truque, foco, vezes: 1 });
    });
  }
  return l;
}
/** Ataques já feitos neste turno, quando o contador de ações está ligado. */
function ataques(a) { const t = a.getActiveTokens(true, true)[0], c = valendo() && t ? combatenteDe(t.id, a.id) : null; return c && daVez(c) ? Math.min(2, penalidade(estado(c).log).ataques) : 0; }

/** As versões da magia (Ignition de perto e de longe). No golpe corpo a corpo, vale a de perto se ela existir. */
function variantes(s, perto) { if (!s.hasVariants) return [null]; const l = [...s.overlays.contents], m = perto && l.find(v => /melee|corpo a corpo/i.test(v.name ?? "")); return m ? [m] : l; }

// ---- a magia do turno (para a Arcane Cascade) ------------------------------------------------
const ultima = new Map(), agora = () => game.combat?.started ? `${game.combat.id}.${game.combat.round}.${game.combat.turn}` : null;
const doTurno = (a) => { const u = ultima.get(a.uuid); return u && (u.turno ? u.turno === agora() : !agora() && Date.now() - u.t < 60000) ? u.tipos : []; };
const tiposDe = (s) => [...new Set([...(s.damageKinds ? Object.values(s.system.damage ?? {}).map(d => d.type) : []), ...[...s.traits].filter(t => t in CONFIG.PF2E.damageTypes)])].filter(t => t && t !== "untyped");
async function conjurou(m) {
  const o = m.flags?.pf2e?.origin; if (o?.type !== "spell" || !(o.rollOptions ?? []).includes("origin:action:slug:cast-a-spell")) return;
  const s = m.item ?? await fromUuid(o.uuid), a = s?.actor; if (!ehMagus(a)) return; ultima.set(a.uuid, { tipos: tiposDe(s), turno: agora(), t: Date.now() });
  if (m.author?.isSelf && recarrega(ler(s)) && gasto(a)) { await gasto(a).delete(); ui.notifications.info(`${acao(a, "spellstrike").name} recarregado por ${s.name}.`); }
  for (const j of abertas.values()) if (j.actor === a) j.render();
}

// ---- fazer ------------------------------------------------------------------------------------
/** Uma mensagem só: a rolagem do ataque leva a magia junto (flag "magus"); os botões certos saem no desenho dela, conforme o resultado. */
async function golpear(a, { golpe, magia, vez }) {
  const alvo = game.user.targets.size === 1 ? game.user.targets.first() : null; if (!alvo?.actor) return ui.notifications.warn("Marque um alvo só (tecla T) antes do golpe.");
  const item = acao(a, "spellstrike"), v = golpe.variants[vez] ?? golpe.variants[0], s = magia.magia, l = ler(s), variam = Object.keys(s.system.damage ?? {}).length ? variantes(s, golpe.item.isMelee).map(x => x ? { id: x._id, nome: x.name ?? "" } : { id: "", nome: "" }) : [];
  const dados = { ator: a.uuid, golpe: golpe.slug, arma: golpe.item.id, nomeGolpe: golpe.label, vez, acao: item.name, magia: s.uuid, nomeMagia: s.name, castRank: s.computeCastRank?.(magia.rank) ?? magia.rank, alvo: alvo.document.uuid, nomeAlvo: alvo.name, cd: magia.entrada.statistic?.dc?.value ?? null, ataque: !!l.ataque, salva: l.ataque ? null : l.salva, basico: !!s.system.defense?.save?.basic, area: !!s.area, variam };
  const marca = Hooks.on("preCreateChatMessage", (m) => { const p = m.flags?.pf2e; if (p?.context?.type !== "attack-roll" || p.origin?.uuid !== golpe.item.uuid) return; Hooks.off("preCreateChatMessage", marca); m.updateSource({ [`flags.${MODULO}.magus`]: dados }); });
  let r; try { r = await v.roll({ target: alvo }); } finally { Hooks.off("preCreateChatMessage", marca); } if (!r) return; // cancelou a rolagem
  await magia.entrada.cast(s, { rank: magia.rank, message: false, ...(magia.vaga !== undefined ? { slotId: magia.vaga } : {}) }); ultima.set(a.uuid, { tipos: tiposDe(s), turno: agora(), t: Date.now() });
  if (!gasto(a)) await a.createEmbeddedDocuments("Item", [{ type: "effect", name: `${item.name} gasto`, img: item.img, system: { slug: "spellstrike-gasto", description: { value: "<p>Para usar de novo: 1 ação para recarregar, ou conjurar uma magia de confluência (conflux) de 1 ação ou mais.</p>" }, duration: { value: -1, unit: "unlimited", expiry: null, sustained: false }, tokenIcon: { show: true } }, flags: { [MODULO]: { [GASTO]: true } } }]);
}
/** Grau do golpe agora: muda com ponto heroico e com a Ajuda. */
const grauDe = (m) => { const g = ["criticalFailure", "failure", "success", "criticalSuccess"].indexOf(m.flags?.pf2e?.context?.outcome); return g < 0 ? null : g; };
function desenhar(m, el) {
  const d = m.getFlag(MODULO, "magus"); if (!d?.nomeMagia || m.isContentVisible === false) return; const onde = el.querySelector(".message-content"); if (!onde) return;
  onde.querySelectorAll("[data-action=strike-damage], [data-action=strike-critical]").forEach(b => { b.style.display = "none"; }); // os do golpe sozinho confundem: aqui só entra o que vale
  const grau = grauDe(m), fim = desfecho(grau, { ataque: d.ataque, salva: d.salva }), vs = fim.magia ? d.variam ?? [] : [], juntos = fim.golpe && vs.length > 0 && (d.ataque || d.basico), b = [], bt = (q, icone, t, x = "") => b.push(`<button type="button" data-magus="${q}"${x}><i class="fa-solid ${icone}"></i> ${t}</button>`);
  if (fim.salvamento) bt("salva", "fa-shield-halved", `${SALVA[d.salva] ?? h(d.salva)} do alvo${d.cd ? `, CD ${d.cd}` : ""}`);
  if (fim.golpe && !juntos) bt("golpe", "fa-sword", `Dano do golpe${grau === 3 ? " (crítico)" : ""}`);
  for (const v of vs) bt(juntos ? "juntos" : "magia", "fa-wand-sparkles", `${juntos ? `Dano do golpe e da magia${grau === 3 ? d.ataque ? " (crítico)" : " (golpe crítico)" : ""}` : "Dano da magia"}${v.nome && vs.length > 1 ? `: <span>${h(v.nome)}</span>` : ""}`, ` data-cast-rank="${d.castRank}"${v.id ? ` data-variante="${v.id}"` : ""}`);
  const notas = [fim.texto || "Sem resultado à vista: o Mestre diz se acertou.", juntos && fim.salvamento ? "Role primeiro o salvamento." : "", d.area && fim.magia ? "A área não vale: a magia afeta só este alvo." : ""].filter(Boolean).join(" ");
  const c = document.createElement("section"); c.className = "rotr-magus-cartao"; c.innerHTML = `<p><b>${h(d.acao)}</b> com <a class="content-link" draggable="true" data-link data-uuid="${h(d.magia)}" data-type="Item"><i class="fa-solid fa-wand-sparkles"></i><span>${h(d.nomeMagia)}</span></a></p><p>${notas}</p>${b.join("")}`; onde.append(c);
  for (const x of c.querySelectorAll("[data-magus]")) x.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); noCartao(e, m, { ...d, grau }).catch(err => console.error("rotr | magus", err)); });
}
/** Ponto heroico: o PF2e apaga a mensagem e cria outra; a magia vai junto. */
const apagadas = new Map();
function ligarNovaRolagem() {
  Hooks.on("deleteChatMessage", (m) => { const d = m.flags?.[MODULO]?.magus; if (d) apagadas.set(m.flags.pf2e?.origin?.uuid, { d, t: Date.now() }); });
  Hooks.on("preCreateChatMessage", (m) => { const p = m.flags?.pf2e; if (p?.context?.type !== "attack-roll" || !p.context.isReroll || m.flags?.[MODULO]?.magus) return; const g = apagadas.get(p.origin?.uuid); if (g && Date.now() - g.t < 10000) m.updateSource({ [`flags.${MODULO}.magus`]: g.d }); });
}
async function recarregar(a) {
  const e = gasto(a); if (!e) return; await e.delete();
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: a }), content: `<p><strong>Recarregar ${h(acao(a, "spellstrike").name)}</strong> <span class="action-glyph">1</span></p>` });
}
async function entrarCascata(a, tipo) {
  const item = acao(a, "arcane-cascade"); // mensagem nossa, sem o cartão da ação: com ele, o PF2e Automations põe a postura de novo e pergunta o dano outra vez
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: a }), content: `<p><strong>${h(item.name)}</strong> <span class="action-glyph">1</span> +dano de ${h(tipoDano(tipo).toLowerCase())}</p>` }); await a.deleteEmbeddedDocuments("Item", a.itemTypes.effect.filter(e => e.slug === "stance-arcane-cascade").map(e => e.id)); const ef = (await fromUuid(CASCATA)).toObject(); ef._stats = { ...ef._stats, compendiumSource: CASCATA };
  const c = ef.system.rules.find(r => r.key === "ChoiceSet"); if (c) c.selection = tipo; await a.createEmbeddedDocuments("Item", [ef]);
}
/** Botões do cartão. */
async function noCartao(ev, m, d) {
  const b = ev.currentTarget, a = await fromUuid(d.ator), alvo = await fromUuid(d.alvo); if (!a) return;
  if (b.dataset.magus === "salva") {
    const t = alvo?.actor; if (!t?.isOwner) return ui.notifications.warn("Quem rola este salvamento é o dono do alvo ou o Mestre."); const s = await fromUuid(d.magia);
    return t.saves[d.salva]?.roll({ dc: { value: d.cd, label: s?.name }, item: s, origin: a, token: alvo, traits: s ? [...s.traits] : [] });
  }
  if (!a.isOwner) return ui.notifications.warn("Este golpe não é seu."); const antes = [...game.user.targets].map(t => t.id); if (alvo?.object) canvas.tokens.setTargets?.([alvo.id]) ?? alvo.object.setTarget(true, { releaseOthers: true });
  try { if (b.dataset.magus === "juntos") {
    const g = arma(a, d.golpe, d.arma), s = await fromUuid(d.magia); if (!g || !s) return ui.notifications.warn("A arma ou a magia não está mais na ficha."); const q = d.salva ? salvou(m, alvo?.actor, d.salva) : null; if (d.salva && q == null) return ui.notifications.warn("Falta o salvamento do alvo. Role antes, para a magia entrar com o valor certo.");
    await rolarJuntos({ golpe: g, magia: s, castRank: d.castRank, variante: b.dataset.variante, alvo, vez: d.vez, evento: { ev, critico: d.grau === 3 }, ...(d.salva ? { parte: PARTE[q] } : { critico: d.grau === 3 }) });
  } else if (b.dataset.magus === "golpe") { const g = arma(a, d.golpe, d.arma); if (!g) return ui.notifications.warn("A arma do golpe não está mais na ficha."); await g[d.grau === 3 ? "critical" : "damage"]({ event: ev, target: alvo?.object, mapIncreases: d.vez }); } else { const s = await fromUuid(d.magia), v = b.dataset.variante; await (v ? s?.loadVariant({ castRank: d.castRank, overlayIds: [v] }) ?? s : s)?.rollDamage(ev); } }
  finally { if (antes.length && antes[0] !== alvo?.id) canvas.tokens.setTargets?.(antes); }
}

// ---- janela -------------------------------------------------------------------------------------
const abertas = new Map();
class Magus extends ApplicationV2 {
  static DEFAULT_OPTIONS = { classes: ["rotr-magus"], window: { icon: "fa-solid fa-wand-magic-sparkles", resizable: true }, position: { width: 440, height: "auto" } };
  constructor(a) { super({ id: `rotr-magus-${a.uuid.replaceAll(".", "-")}` }); this.actor = a; this.sel = {}; }
  get title() { return `Magus: ${this.actor.name}`; }
  async _renderHTML() {
    const a = this.actor, g = golpes(a), m = await magias(a, cabeNoGolpe), cf = await magias(a, recarrega), n = acao(a, "spellstrike").name, usado = gasto(a), arc = acao(a, "arcane-cascade"), nela = cascata(a), alvo = game.user.targets.size === 1 ? game.user.targets.first() : null, vez = this.sel.vez ?? ataques(a);
    this.lista = { g, m, cf }; const o = (v, t, on) => `<option value="${h(v)}" ${on ? "selected" : ""}>${[].concat(t).map(h).join("<!-- -->")}</option>`, tipos = tiposDaCascata(doTurno(a), Object.keys(CONFIG.PF2E.damageTypes));
    const nomeM = (x) => [x.magia.name, `${x.truque ? "" : x.foco ? " (foco)" : ` (${x.rank}º ranque${x.vezes > 1 ? `, ${x.vezes} usos` : ""})`}: ${x.magia.isAttack ? "usa a rolagem do golpe" : `salvamento de ${SALVA[x.magia.system.defense?.save?.statistic] ?? ""}`}`]; // nome num pedaço só dele: o módulo de Tradução troca nomes inteiros
    return `<div class="rm"><section><h3>${h(n)} <span class="action-glyph">2</span></h3>
      ${usado ? `<p class="rm-gasto">Já foi usado. Recarregue com 1 ação${cf.length ? " ou conjurando uma magia de confluência" : ""}.</p><div class="rm-l"><button type="button" data-faz="recarregar"><i class="fa-solid fa-rotate"></i> Recarregar <span class="action-glyph">1</span></button></div>`
      : !g.length ? `<p>Nenhuma arma pronta. Empunhe a arma na ficha.</p>` : !m.length ? `<p>Nenhuma magia disponível que sirva: precisa ser de 1 ou 2 ações, com ataque ou salvamento.</p>`
      : `<label>Arma<select name="golpe">${g.map((s, i) => o(i, [s.label, ` (${s.variants[vez]?.label ?? ""})`], i === this.sel.golpe)).join("")}</select></label><label>Magia<select name="magia">${m.map(x => o(x.k, nomeM(x), x.k === this.sel.magia)).join("")}</select></label>
        <label>Ataques que você já fez neste turno<select name="vez">${["Nenhum", "Um", "Dois ou mais"].map((t, i) => o(i, t, i === vez)).join("")}</select></label>
        <button type="button" class="rm-forte" data-faz="golpear"><i class="fa-solid fa-wand-magic-sparkles"></i> ${alvo ? `Golpear ${h(alvo.name)}` : "Marque um alvo e golpeie"}</button><p class="rm-nota">Gasta a magia mesmo se errar e conta como dois ataques.</p>`}</section>
      ${cf.length ? `<section><h3>Magias de confluência</h3><div class="rm-l">${cf.map((x, i) => `<button type="button" data-faz="confluir" data-i="${i}">${h(x.magia.name)} <span class="action-glyph">${h(parseInt(x.magia.system.time.value))}</span></button>`).join("")}</div></section>` : ""}
      ${arc ? `<section><h3>${h(arc.name)} <span class="action-glyph">1</span></h3><label>Tipo do dano a mais (+1)<select name="tipo">${tipos.map(t => o(t, tipoDano(t), tipos.length > 1 && t === tipos[1])).join("")}</select></label><div class="rm-l"><button type="button" data-faz="cascata">${nela ? "Entrar de novo" : "Entrar na postura"}</button>${nela ? `<button type="button" data-faz="sair">Sair da postura</button>` : ""}</div><p class="rm-nota">${nela ? "Você está na postura. " : ""}Força vale sempre; os outros são os da magia que você conjurou neste turno.</p></section>` : ""}</div>`;
  }
  _replaceHTML(r, c) { c.innerHTML = r; }
  _onFirstRender(c, o) {
    super._onFirstRender?.(c, o); const el = this.element, val = (n) => el.querySelector(`[name=${n}]`)?.value;
    el.addEventListener("change", (e) => { const t = e.target; if (t.name === "magia") this.sel.magia = t.value; else if (t.name === "golpe") this.sel.golpe = Number(t.value); else if (t.name === "vez") { this.sel.vez = Number(t.value); this.render(); } });
    el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-faz]"); if (!b || this.fazendo) return; this.fazendo = true; const a = this.actor, { g, m, cf } = this.lista;
      try {
        if (b.dataset.faz === "golpear") { const x = m.find(y => y.k === val("magia")), s = g[Number(val("golpe"))]; if (x && s) await golpear(a, { golpe: s, magia: x, vez: Number(val("vez")) }); this.sel.vez = undefined; }
        else if (b.dataset.faz === "recarregar") await recarregar(a); else if (b.dataset.faz === "confluir") { const x = cf[Number(b.dataset.i)]; await x.entrada.cast(x.magia, { rank: x.rank }); }
        else if (b.dataset.faz === "cascata") await entrarCascata(a, val("tipo")); else if (b.dataset.faz === "sair") await cascata(a)?.delete();
      } catch (err) { console.error("rotr | magus", err); ui.notifications.error("Não deu certo. O erro está no console (F12)."); } finally { this.fazendo = false; if (this.rendered) this.render(); }
    });
  }
  _onClose(o) { super._onClose(o); abertas.delete(this.actor.uuid); }
}
export function abrirMagus(a) { if (!ehMagus(a) || !a.isOwner) return null; let j = abertas.get(a.uuid); if (!j) abertas.set(a.uuid, j = new Magus(a)); return j.render({ force: true }); }

const reabrir = foundry.utils.debounce(() => { for (const j of abertas.values()) if (j.rendered && !j.fazendo) j.render(); }, 150);
export function registrarMagus() {
  acaoRapida({ id: "magus", nome: (a) => acao(a, "spellstrike")?.name ?? "Spellstrike", img: (a) => acao(a, "spellstrike")?.img, dica: "Golpe e magia juntos, recarga e Arcane Cascade.", vale: ehMagus, abrir: abrirMagus });
  Hooks.on("getActorSheetHeaderButtons", (f, botoes) => { if (ehMagus(f.actor) && f.actor.isOwner) botoes.unshift({ label: "Magus", class: "rotr-magus-abrir", icon: "fa-solid fa-wand-magic-sparkles", onclick: () => abrirMagus(f.actor) }); });
  Hooks.on("createChatMessage", (m) => { conjurou(m).catch(e => console.error("rotr | magus", e)); });
  Hooks.on("renderChatMessageHTML", (m, el) => { marcarJuntos(m, el); desenhar(m, el); }); ligarNovaRolagem();
  for (const n of ["targetToken", "updateActor", "createItem", "updateItem", "deleteItem", "updateCombat"]) Hooks.on(n, () => { if (abertas.size) reabrir(); });
  // fora da luta sempre há tempo para recarregar
  Hooks.on("deleteCombat", (c) => { if (game.users.activeGM?.isSelf) for (const x of c.combatants) if (ehMagus(x.actor)) gasto(x.actor)?.delete(); });
}
