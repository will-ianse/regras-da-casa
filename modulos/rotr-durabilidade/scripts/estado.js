// =============================================================================
// Estado do item: aplicar dano, definir PV, reparar
// Escudos: os números do módulo substituem os do PF2e no prepareBaseData, para
// que o Bloqueio com Escudo use a Dureza e os PV da casa.
// =============================================================================

import { porTraco } from "./tracos.js";
import { porRunas } from "./runas-tracos.js";
import { porNome } from "./nomes.js";
import { MOD, TIPOS, ehGMAtivo, config } from "./constantes.js";
import { calcular, ler, gerenciado, ehRobusto, pvNoSistema, estadoDe, durezaNoEstado, ehQuebrado } from "./calculo.js";
import { ocultarMaterialDoPreco, aplicarMaterialNoPreco } from "./sistema.js";

/** Define o PV atual (0..máx). Não mexe nos PV temporários. */
export async function definirPV(item, pv) {
  const d = ler(item);
  if (!d) return null;
  const novo = Math.max(0, Math.min(d.max, Math.round(pv)));
  const upd = pvNoSistema(item) ? { "system.hp.value": novo } : { [`flags.${MOD}.dano`]: d.max - novo };
  await item.update(upd, { rdur: true });
  return ler(item);
}

/** Dano já com a Dureza descontada: os PV temporários absorvem primeiro. */
export async function aplicarDano(item, quanto) {
  const antes = ler(item);
  if (!antes) return null;
  let resto = Math.max(0, Math.floor(quanto));
  const absorvido = Math.min(antes.pvTemp, resto);
  resto -= absorvido;
  const novo = Math.max(0, antes.pv - resto);
  const upd = {};
  if (absorvido) upd[`flags.${MOD}.pvTemp`] = antes.pvTemp - absorvido;
  if (pvNoSistema(item)) upd["system.hp.value"] = novo;
  else upd[`flags.${MOD}.dano`] = antes.max - novo;
  await item.update(upd, { rdur: true });
  return { antes, depois: ler(item), absorvido, perdido: antes.pv - novo };
}

/** Dano bruto: desconta a Dureza atual (a menos que ignorarDureza) e aplica. */
export async function danificar(item, dano, { ignorarDureza = false } = {}) {
  const d = ler(item);
  if (!d) return null;
  return aplicarDano(item, Math.max(0, dano - (ignorarDureza ? 0 : d.dureza)));
}

export async function reparar(item, quanto = Infinity) {
  const d = ler(item);
  if (!d) return null;
  return definirPV(item, Math.min(d.max, d.pv + quanto));
}

// ---- Reforjar (serviço de ferreiro) --------------------------------------------------------

/** Preço de reforjar em peças de cobre: % do preço do item (escudos têm taxa própria). */
export function precoReforjarPC(item) {
  const preco = item?.system?.price?.value;
  const cp = Number(preco?.copperValue ?? 0);
  const taxa = item?.type === "shield" ? config("taxaReforjarEscudo", 25) : config("taxaReforjar", 50);
  return Math.max(0, Math.round(cp * (Number(taxa) || 0) / 100));
}

/** Reforja: o item destruído volta inteiro (PV máximos). PV temporários não voltam. */
export async function reforjar(item) {
  const d = ler(item);
  if (!d) return null;
  return definirPV(item, d.max);
}

export async function definirPVTemp(item, valor) {
  await item.update({ [`flags.${MOD}.pvTemp`]: Math.max(0, Math.floor(valor) || 0) }, { rdur: true });
  return ler(item);
}

/** Bem cuidado: PV temporários = pct% do máximo (não acumula; fica o maior). */
export async function bemCuidado(item, pct = 25) {
  const d = ler(item);
  if (!d || d.pv <= 0) return null;
  const novo = Math.ceil(d.max * pct / 100);
  if (novo > d.pvTemp) await definirPVTemp(item, novo);
  return ler(item);
}

// ---- Escudos ---------------------------------------------------------------------

function ajustarEscudo(item) {
  item._rdurEscudoQuebrado = false;
  try {
    if (!gerenciado(item) || ehRobusto(item)) return;
    const c = calcular(item);
    if (!c || c.oficial) return;
    item._rdurMaxPf2e = item.system.hp.max;      // máximo que o PF2e calculou (para a 1ª sincronização)
    const pv = Math.max(0, Math.min(c.max, Number(item._source.system.hp?.value) || 0));
    const { estado } = estadoDe(pv, c);
    item.system.hardness = durezaNoEstado(c, estado);
    item.system.hp.max = c.max;
    item.system.hp.brokenThreshold = c.lq;
    // Regra da casa: escudo quebrado ainda bloqueia, mas dá no máximo +1 de CA
    item._rdurEscudoQuebrado = estado === "quebrado";
  } catch (e) {
    console.warn(`${MOD} | não ajustou o escudo ${item?.name}`, e);
  }
}

// ---- Armas e armaduras quebradas: runas de propriedade e grupo desligados ---------------

function ajustarQuebrado(item) {
  try {
    item._rdurQuebrado = false;
    item._rdurGrupo = item.system.group ?? null;   // o material automático usa o grupo original
    if (!gerenciado(item)) return;
    const d = ler(item);
    if (!ehQuebrado(d)) return;
    item._rdurQuebrado = true;
    // Inscrição Perfeita (crítico ao gravar a runa): a runa continua funcionando com o item Quebrado
    const perfeitas = item.getFlag?.(MOD, "runasPerfeitas") ?? [];
    if (Array.isArray(item.system.runes?.property)) item.system.runes.property = item.system.runes.property.filter(r => perfeitas.includes(r));
    // sem grupo: arma perde a especialização crítica; armadura média/pesada perde a especialização de armadura
    if (item.type === "weapon" || ["medium", "heavy"].includes(item.system.category)) item.system.group = null;
  } catch (e) {
    console.warn(`${MOD} | não ajustou ${item?.name}`, e);
  }
}

// ---- Registro nas classes do PF2e ----------------------------------------------------------

function fimDaBase(item) {
  if (item.type === "shield") ajustarEscudo(item);
  ocultarMaterialDoPreco(item);
}

function fimDoDerivado(item) {
  aplicarMaterialNoPreco(item);
  porTraco(item);
  if (item.type === "shield") {
    if (item._rdurEscudoQuebrado) item.system.acBonus = Math.min(1, Number(item.system.acBonus) || 0);
  } else {
    ajustarQuebrado(item);
  }
  porRunas(item); porNome(item);
}

function descritorHerdado(proto, nome) {
  for (let p = Object.getPrototypeOf(proto); p; p = Object.getPrototypeOf(p)) {
    const d = Object.getOwnPropertyDescriptor(p, nome);
    if (d) return d;
  }
  return null;
}

let ganchosRegistrados = false;
export function registrarClasses() {
  let ok = true;
  for (const tipo of TIPOS) {
    const Classe = CONFIG.PF2E?.Item?.documentClasses?.[tipo];
    if (!Classe) { ok = false; continue; }
    const proto = Classe.prototype;
    if (proto._rdurPatch) continue;
    const base = proto.prepareBaseData, derivado = proto.prepareDerivedData;
    proto.prepareBaseData = function (...args) { const r = base.apply(this, args); fimDaBase(this); return r; };
    // finally: mesmo se o PF2e der erro no meio, o material escondido para o preço volta ao item
    proto.prepareDerivedData = function (...args) { try { return derivado.apply(this, args); } finally { fimDoDerivado(this); } };
    if (tipo === "shield") {
      const orig = Object.getOwnPropertyDescriptor(proto, "isBroken") ?? descritorHerdado(proto, "isBroken");
      if (orig?.get) Object.defineProperty(proto, "isBroken", {
        configurable: true,
        get() { return this._rdurEscudoQuebrado ? false : orig.get.call(this); }
      });
    }
    proto._rdurPatch = true;
  }
  if (ganchosRegistrados) return ok;
  ganchosRegistrados = true;

  // Bloqueio com Escudo (ou qualquer update no PV do escudo): PV temporários absorvem antes
  Hooks.on("preUpdateItem", (item, mudancas, opcoes) => {
    if (opcoes.rdur || item.type !== "shield" || !gerenciado(item) || ehRobusto(item)) return;
    const novo = foundry.utils.getProperty(mudancas, "system.hp.value");
    if (typeof novo !== "number") return;
    const antigo = item._source.system.hp.value;
    const perda = antigo - novo;
    const temp = Number(item.getFlag(MOD, "pvTemp")) || 0;
    if (perda <= 0 || !temp) return;
    const abs = Math.min(temp, perda);
    foundry.utils.setProperty(mudancas, "system.hp.value", antigo - (perda - abs));
    foundry.utils.setProperty(mudancas, `flags.${MOD}.pvTemp`, temp - abs);
  });

  Hooks.on("preUpdateItem", (item, mudancas, opcoes) => {
    if (opcoes.rdur || !TIPOS.includes(item.type)) return;
    // trocou o material no sistema (ou no pf2e-custom-materials): a escolha do painel volta ao automático
    // (a ficha do PF2e reenvia o material a cada edição; só conta se o valor mudou de fato)
    const g = foundry.utils.getProperty;
    const mudou = (campo) => { const v = g(mudancas, `system.material.${campo}`); return v !== undefined && (v || null) !== (g(item._source, `system.material.${campo}`) || null); };
    const mexeuMaterial = mudou("type") || mudou("grade") || foundry.utils.hasProperty(mudancas, "flags.pf2e-custom-materials");
    if (mexeuMaterial && item.getFlag(MOD, "material") && !foundry.utils.hasProperty(mudancas, `flags.${MOD}.material`)) {
      foundry.utils.setProperty(mudancas, `flags.${MOD}.material`, null);
    }
    // item quebrado: a ficha mostra runas de propriedade/grupo vazios; não deixar o formulário gravar isso
    if (item._rdurQuebrado && ehQuebrado(ler(item))) {
      let protegeu = false;
      const runas = foundry.utils.getProperty(mudancas, "system.runes");
      if (runas && "property" in runas) { delete runas.property; protegeu = true; }
      if (mudancas.system && "group" in mudancas.system) { delete mudancas.system.group; protegeu = true; }
      if (protegeu) console.info(`${MOD} | ${item.name} está quebrado: runas de propriedade e grupo não foram alterados.`);
    }
  });
  return ok;
}

/**
 * Mantém o PV gravado do escudo coerente quando o máximo muda (runas, material, tabela).
 * Ex.: escudo cheio que ganha uma runa continua cheio; um com 5 de dano continua com 5 de dano.
 */
export async function sincronizarEscudo(item) {
  if (item?.type !== "shield" || !gerenciado(item) || ehRobusto(item)) return;
  const max = item.system.hp.max;
  const registrado = item.getFlag(MOD, "maxRegistrado");
  const gravado = Number(item._source.system.hp.value) || 0;
  let novo;
  if (registrado == null) {
    const maxPf2e = item._rdurMaxPf2e || item._source.system.hp.max || max;
    novo = gravado >= maxPf2e ? max : Math.round(max * gravado / Math.max(1, maxPf2e));
  } else if (registrado !== max) {
    novo = gravado + (max - registrado);
  } else {
    if (gravado <= max) return;
    novo = max;
  }
  novo = Math.max(0, Math.min(max, novo));
  if (novo === gravado && registrado === max) return;
  await item.update({ "system.hp.value": novo, [`flags.${MOD}.maxRegistrado`]: max }, { rdur: true });
}

export function todosOsItens() {
  const itens = [...game.items];
  for (const a of game.actors) itens.push(...a.items);
  for (const cena of game.scenes) for (const t of cena.tokens) if (!t.actorLink && t.actor) itens.push(...t.actor.items);
  return itens.filter(i => TIPOS.includes(i.type));
}

export async function sincronizarTodosEscudos() {
  if (!ehGMAtivo()) return;
  for (const i of todosOsItens()) if (i.type === "shield") await sincronizarEscudo(i);
}

/** Recalcula tudo (depois de mudar a tabela ou uma opção). */
export async function recalcularTudo() {
  for (const a of game.actors) a.reset();
  for (const i of game.items) i.reset();
  for (const app of foundry.applications.instances?.values?.() ?? []) {
    if (app.document instanceof Item || app.document instanceof Actor) app.render?.();
  }
  for (const app of Object.values(ui.windows ?? {})) {
    if (app.object instanceof Item || app.object instanceof Actor) app.render?.(false);
  }
  await sincronizarTodosEscudos();
}
