// =============================================================================
// Traços dos materiais: o item ganha o traço do material (só na ficha pronta, nada
// é gravado no item), e a arma de adamante ignora parte da Dureza do alvo.
// =============================================================================
import { MOD, NOME_GRAU, ORDEM_GRAU, TIPOS } from "./constantes.js";
import { tabela, prefixoDe, materialDoItem } from "./materiais.js";
import { defEfeito } from "./efeitos-materiais.js";
import { ler, gerenciado, ehQuebrado } from "./calculo.js";
import { DUREZA_IGNORADA, durezaRestante } from "./tracos-regras.js";

const slugDe = (m) => `rdur-mat-${prefixoDe(m)}`;
const nomeCurto = (m) => String(m.base).replace(/\s*[(/].*$/, "");

/** Registra (ou atualiza) os traços nas listas do PF2e, com a explicação por grau. */
export function registrarTracos() {
  const C = CONFIG.PF2E; if (!C?.traitsDescriptions) return;
  const grupos = new Map(); for (const m of tabela()) if (!m.comum) { const s = slugDe(m); if (!grupos.has(s)) grupos.set(s, []); grupos.get(s).push(m); }
  for (const [s, l] of grupos) {
    l.sort((a, b) => ORDEM_GRAU.indexOf(a.grau) - ORDEM_GRAU.indexOf(b.grau));
    const partes = l.map(m => { const t = defEfeito(m.id)?.texto ?? {}; const x = [t.arma && `Arma: ${t.arma}`, t.armadura && `Armadura: ${t.armadura}`].filter(Boolean).join(" "); return x && `${NOME_GRAU[m.grau] ?? m.grau}. ${x}`; }).filter(Boolean);
    for (const k of ["weaponTraits", "armorTraits", "shieldTraits", "damageTraits", "npcAttackTraits", "actionTraits"]) if (C[k]) C[k][s] = nomeCurto(l[0]);
    C.traitsDescriptions[s] = `${l[0].base}. ${l.some(m => m.menosVolume) ? "Volume 1 a menos (1 vira L). " : ""}${partes.join(" ") || "Muda a Dureza e os PV do item."}`;
  }
}
/** Fim do prepareDerivedData: põe o traço do material no item. */
export function porTraco(item) {
  try {
    const v = item.system?.traits?.value; if (!Array.isArray(v) || !TIPOS.includes(item.type)) return;
    const m = materialDoItem(item); if (!m || m.comum) return;
    const s = slugDe(m); if (!v.includes(s)) item.system.traits.value = [...v, s];
  } catch (e) { console.warn(`${MOD} | traço de ${item?.name}`, e); }
}

/** Quanta Dureza este ataque ignora: arma de adamante inteira (ou a arma ligada ao ataque do NPC). */
export function durezaIgnorada(item) {
  const arma = item?.type === "weapon" ? item : item?.type === "melee" ? item.linkedWeapon : null;
  if (!arma || !gerenciado(arma)) return 0;
  const m = materialDoItem(arma); if (!m || prefixoDe(m) !== "adamante" || ehQuebrado(ler(arma))) return 0;
  return DUREZA_IGNORADA[m.grau] ?? 0;
}

/**
 * Dano no alvo: a Dureza (do alvo e do escudo que bloqueia) fica menor só durante a conta do PF2e.
 * O PF2e já corta a Dureza pela metade no adamante; as duas coisas não somam, então essa metade sai.
 */
async function aplicarComAdamante(seguir, args) {
  const q = durezaIgnorada(args?.item), dano = args?.damage;
  if (!q || args.final || !dano || (typeof dano === "number" ? dano : dano.total) <= 0) return seguir(args);
  const escudo = this.attributes?.shield, dAlvo = Number(this.hardness) || 0, dEscudo = args.shieldBlockRequest ? Number(escudo?.hardness) || 0 : 0;
  if (!dAlvo && !dEscudo) return seguir(args);
  const tirou = (dAlvo - durezaRestante(dAlvo, q)) + (dEscudo - durezaRestante(dEscudo, q)), solto = dano?.materials instanceof Set;
  try {
    if (dAlvo) Object.defineProperty(this, "hardness", { value: durezaRestante(dAlvo, q), configurable: true });
    if (dEscudo) escudo.hardness = durezaRestante(dEscudo, q);
    const conta = seguir({ ...args, breakdown: [...(args.breakdown ?? []), `Adamante: ignora ${tirou} de Dureza`] });
    // fraquezas e resistências já foram lidas; daqui em diante, sem a metade do PF2e
    if (solto) { const sem = new Set(dano.materials); sem.delete("adamantine"); Object.defineProperty(dano, "materials", { value: sem, configurable: true }); }
    return await conta;
  } finally {
    if (dAlvo) delete this.hardness;
    if (dEscudo) escudo.hardness = dEscudo;
    if (solto) delete dano.materials;
  }
}
export function registrarAdamante() {
  const classes = CONFIG.PF2E?.Actor?.documentClasses ?? {}, tipos = ["character", "npc", "familiar", "hazard", "vehicle"].filter(t => typeof classes[t]?.prototype?.applyDamage === "function");
  if (game.modules.get("lib-wrapper")?.active && globalThis.libWrapper) {
    try { for (const t of tipos) libWrapper.register(MOD, `CONFIG.PF2E.Actor.documentClasses.${t}.prototype.applyDamage`, function (seguir, args) { return aplicarComAdamante.call(this, seguir, args); }, "WRAPPER"); return; } catch (e) { console.warn(`${MOD} | libWrapper`, e); }
  }
  let p = classes.character?.prototype; while (p && !Object.hasOwn(p, "applyDamage")) p = Object.getPrototypeOf(p);
  if (!p || p._rdurAdamante) return; p._rdurAdamante = true;
  const original = p.applyDamage; p.applyDamage = function (args) { return aplicarComAdamante.call(this, (a) => original.call(this, a), args); };
}
