// =============================================================================
// Gatilhos de desgaste → cartão só para o Mestre, com o dano rolado e "Aplicar"
//   Arma: falha crítica no Golpe (opções: qualquer / só 1 natural / só no 1º ataque do turno)
//         dano = dados da arma (com golpe) + atributo, sem runas de propriedade, − Dureza
//   Armadura: acerto crítico sofrido → X% do dano (filtrando tipos), − Dureza
// =============================================================================

import { MOD, esc, ehGMAtivo, config, elemento } from "./constantes.js";
import { ler, gerenciado } from "./calculo.js";
import { aplicarDano } from "./estado.js";
import { formulaDeRolar } from "./formula.js";
import { durezaIgnorada } from "./tracos.js";

// ---- Frequência -------------------------------------------------------------------

function chaveFrequencia() {
  const modo = config("frequencia", "rodada");
  const c = game.combat;
  if (modo === "livre" || !c?.started) return null;
  if (modo === "encontro") return c.id;
  if (modo === "turno") return `${c.id}:${c.round}:${c.turn}`;
  return `${c.id}:${c.round}`;
}

/** true se o item ainda pode se desgastar agora (e já marca). */
async function podeDesgastar(item) {
  const k = chaveFrequencia();
  if (!k) return true;
  if (item.getFlag(MOD, "ultimoGatilho") === k) return false;
  await item.setFlag(MOD, "ultimoGatilho", k);
  return true;
}

const ataquesNoTurno = new Map();
function contarAtaque(message) {
  const c = game.combat;
  if (!c?.started) return 1;
  const k = `${c.id}:${c.round}:${c.turn}:${message.actor?.uuid ?? message.speaker?.actor}`;
  const n = (ataquesNoTurno.get(k) ?? 0) + 1;
  ataquesNoTurno.set(k, n);
  return n;
}

function d20Natural(message) {
  const dado = message.rolls?.[0]?.dice?.[0];
  if (!dado) return null;
  return dado.results?.find(r => r.active)?.result ?? dado.total ?? null;
}

// ---- Entrada (hook createChatMessage, só o Mestre ativo) -------------------------

export async function aoCriarMensagem(message) {
  if (!ehGMAtivo()) return;
  const ctx = message.flags?.pf2e?.context;
  if (!ctx) return;
  try {
    if (ctx.type === "attack-roll") {
      const n = contarAtaque(message);
      if (ctx.outcome === "criticalFailure") await gatilhoArma(message, n);
    } else if (ctx.type === "damage-roll") {
      const critico = ctx.outcome === "criticalSuccess" || message.rolls?.[0]?.options?.degreeOfSuccess === 3;
      if (critico) await gatilhoArmadura(message, ctx);
    }
  } catch (e) {
    console.error(`${MOD} | erro no gatilho de desgaste`, e);
  }
}

// ---- Soma do dano, filtrando tipos ---------------------------------------------------

export function tiposIgnorados() {
  return new Set(String(config("tiposIgnorados", "") ?? "").split(/[,;\s]+/).map(t => t.trim().toLowerCase()).filter(Boolean));
}

/** Soma as instâncias de dano que afetam itens. */
function somarDano(roll, { elementoImune = null } = {}) {
  const ignorados = tiposIgnorados();
  const ignorarPersistente = config("ignorarPersistente", true);
  let soma = 0;
  const contou = [], fora = [];
  const instancias = Array.isArray(roll?.instances) ? roll.instances : [];
  if (!instancias.length) { soma = Math.max(0, roll?.total ?? 0); contou.push(`${soma}`); }
  for (const inst of instancias) {
    const total = Math.max(0, Number(inst.total) || 0);
    const nome = game.i18n.localize(CONFIG.PF2E?.damageTypes?.[inst.type] ?? inst.type);
    if (inst.persistent && ignorarPersistente) fora.push(`${total} ${nome} persistente`);
    else if (ignorados.has(inst.type)) fora.push(`${total} ${nome}`);
    else if (elementoImune && inst.type === elementoImune) fora.push(`${total} ${nome} (Couro de Dragão)`);
    else { soma += total; contou.push(`${total} ${nome}`); }
  }
  return { soma, contou, fora };
}

function textoConta(pct, { soma, contou, fora }, parte) {
  return `${pct}% de ${soma} (${contou.map(esc).join(" + ") || "—"}) = <b>${parte}</b>`
    + (fora.length ? `<br><span class="rdur-fora">Ignorado: ${fora.map(esc).join(", ")}</span>` : "");
}

// ---- Arma ------------------------------------------------------------------------

const ClasseDano = () => CONFIG.Dice.rolls.find(r => r.name === "DamageRoll") ?? Roll;

/** Rola o dano normal (de acerto) do Golpe, com runas de propriedade, traços e o atributo certo. */
async function rolarDanoDoGolpe(ator, arma, message) {
  const golpes = ator.system?.actions ?? [];
  const golpe = golpes.find(g => g.item?.id === arma.id) ?? golpes.find(g => g.item?.uuid === message.flags?.pf2e?.origin?.uuid);
  try {
    const nomes = Object.fromEntries(Object.entries(CONFIG.PF2E?.damageTypes ?? {}).map(([k, v]) => [k, game.i18n.localize(v)]));
    const formula = formulaDeRolar(await golpe?.damage?.({ getFormula: true }), nomes);
    if (formula) return await new (ClasseDano())(formula).evaluate();
  } catch (e) {
    console.warn(`${MOD} | não leu a fórmula do Golpe de ${arma.name}; usando a fórmula simples`, e);
  }
  // plano B: dados da arma + Força (ou Destreza, se maior e a arma for acuidade)
  const forca = Number(ator.abilities?.str?.mod ?? 0), destreza = Number(ator.abilities?.dex?.mod ?? 0);
  const tracos = arma.system?.traits?.value ?? [];
  let mod = arma.isMelee || arma.isThrown ? forca : tracos.includes("propulsive") ? (forca > 0 ? Math.floor(forca / 2) : forca) : 0;
  if (tracos.includes("finesse") && destreza > mod) mod = destreza;
  const dados = Number(arma.system.damage?.dice) || 0, face = arma.system.damage?.die;
  let formula = face && dados ? `${dados}${face}` : `${Number(arma.system.damage?.modifier) || 1}`;
  if (mod) formula += ` ${mod > 0 ? "+" : "-"} ${Math.abs(mod)}`;
  return new Roll(formula).evaluate();
}

async function gatilhoArma(message, numeroDoAtaque) {
  if (!config("armaAtiva", true)) return;
  const ator = message.actor;
  if (ator?.type !== "character") return;
  const arma = message.item;
  if (arma?.type !== "weapon" || !arma.actor || !gerenciado(arma)) return;
  const modo = config("gatilhoArma", "critico");
  if (modo === "nat1" && d20Natural(message) !== 1) return;
  if (modo === "primeiro" && numeroDoAtaque !== 1) return;
  const d = ler(arma);
  if (d.pv <= 0) return;
  if (!(await podeDesgastar(arma))) return;

  const roll = await rolarDanoDoGolpe(ator, arma, message);
  const conta = somarDano(roll);
  const pct = Math.max(0, Number(config("percentualArma", 50)) || 0);
  const parte = Math.floor(conta.soma * pct / 100);
  await criarCartao({
    tipo: "arma", itemUuid: arma.uuid, item: arma.name, ator: ator.name,
    motivo: `Falha crítica no ataque${modo === "nat1" ? " (1 natural)" : ""} — dano rolado: ${roll.formula}`,
    calculo: textoConta(pct, conta, parte), rolado: parte, dureza: d.dureza,
    efetivo: Math.max(0, parte - d.dureza)
  });
}

// ---- Armadura --------------------------------------------------------------------

function resolverAlvo(ctx) {
  const ref = ctx.target?.actor;
  let alvo = typeof ref === "string" ? fromUuidSync(ref) : (ref instanceof Actor ? ref : null);
  if (!alvo && typeof ctx.target?.token === "string") alvo = fromUuidSync(ctx.target.token)?.actor ?? null;
  return alvo;
}

async function gatilhoArmadura(message, ctx) {
  if (!config("armaduraAtiva", true)) return;
  const alvo = resolverAlvo(ctx);
  if (alvo?.type !== "character") return;
  const armadura = alvo.wornArmor ?? alvo.itemTypes?.armor?.find(a => a.isEquipped);
  if (!armadura || !gerenciado(armadura)) return;
  const d = ler(armadura);
  if (d.pv <= 0) return;
  const roll = message.rolls?.find(r => Array.isArray(r.instances)) ?? message.rolls?.[0];
  if (!roll) return;
  const conta = somarDano(roll, { elementoImune: d.material?.dragao ? armadura.getFlag(MOD, "elementoDragao") : null });
  if (!conta.contou.length) return;               // só dano que não afeta itens
  if (!(await podeDesgastar(armadura))) return;

  const pct = Math.max(0, Number(config("percentualArmadura", 50)) || 0);
  const parte = Math.floor(conta.soma * pct / 100), ignora = durezaIgnorada(message.item);
  await criarCartao({
    tipo: "armadura", ignora, itemUuid: armadura.uuid, item: armadura.name, ator: alvo.name,
    motivo: `Acerto crítico de ${message.actor?.name ?? "um inimigo"}`,
    calculo: textoConta(pct, conta, parte), rolado: parte, dureza: Math.max(0, d.dureza - ignora),
    efetivo: Math.max(0, parte - Math.max(0, d.dureza - ignora))
  });
}

// ---- Cartão ----------------------------------------------------------------------

function htmlCartao(c) {
  const icone = c.tipo === "arma" ? "fa-burst" : "fa-shirt";
  let rodape;
  if (c.status === "aplicado") rodape = `<p class="rdur-resultado"><i class="fa-solid fa-check"></i> ${c.resultado}</p>`;
  else if (c.status === "descartado") rodape = `<p class="rdur-resultado rdur-descartado"><i class="fa-solid fa-xmark"></i> Descartado.</p>`;
  else if (c.efetivo <= 0) rodape = `<p class="rdur-resultado"><i class="fa-solid fa-shield"></i> A Dureza absorveu tudo — nada a aplicar.</p>`;
  else rodape = `<div class="rdur-botoes">
      <button type="button" data-rdur="aplicar"><i class="fa-solid fa-hammer"></i> Aplicar ${c.efetivo}</button>
      <button type="button" data-rdur="descartar"><i class="fa-solid fa-xmark"></i> Descartar</button>
    </div>`;
  return `<div class="rdur-cartao rdur-${c.status}">
    <header><i class="fa-solid ${icone}"></i> <strong>${esc(c.item)}</strong> <span>— ${esc(c.ator)}</span></header>
    <p class="rdur-motivo">${esc(c.motivo)}</p>
    <p class="rdur-conta">${c.calculo}<br>− Dureza ${c.dureza}${c.ignora ? ` (adamante ignora ${c.ignora})` : ""} → <b>${c.efetivo}</b> de dano no item</p>
    ${rodape}
  </div>`;
}

async function criarCartao(dados) {
  const c = { ...dados, status: "pendente" };
  await ChatMessage.create({
    content: htmlCartao(c),
    whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id),
    speaker: { alias: "Durabilidade" },
    flags: { [MOD]: { cartao: c } }
  });
}

async function resolverCartao(message, acao) {
  const c = foundry.utils.deepClone(message.getFlag(MOD, "cartao"));
  if (!c || c.status !== "pendente") return;
  if (acao === "descartar") {
    c.status = "descartado";
  } else {
    const item = await fromUuid(c.itemUuid);
    if (!item) return ui.notifications.warn("O item não existe mais.");
    const agora = ler(item);
    const efetivo = Math.max(0, c.rolado - Math.max(0, agora.dureza - (c.ignora ?? 0)));
    const r = await aplicarDano(item, efetivo);
    const mudou = r.antes.estado !== r.depois.estado;
    c.status = "aplicado";
    c.resultado = `${r.antes.pv} → <b>${r.depois.pv}</b>/${r.depois.max} PV`
      + (efetivo !== c.efetivo ? ` (Dureza atual ${agora.dureza})` : "")
      + (r.absorvido ? ` · ${r.absorvido} absorvido(s) pelos PV temporários` : "")
      + (mudou ? ` · <strong class="rdur-est-${r.depois.estado}">${r.depois.rotulo}</strong>` : "");
  }
  await message.update({ content: htmlCartao(c), [`flags.${MOD}.cartao`]: c });
}

export function aoRenderizarMensagem(message, html) {
  if (!message.getFlag?.(MOD, "cartao")) return;
  const raiz = elemento(html);
  raiz?.querySelectorAll("[data-rdur]").forEach(b => {
    if (!game.user.isGM) { b.remove(); return; }
    b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      raiz.querySelectorAll("[data-rdur]").forEach(x => (x.disabled = true));
      await resolverCartao(message, b.dataset.rdur);
    });
  });
}

