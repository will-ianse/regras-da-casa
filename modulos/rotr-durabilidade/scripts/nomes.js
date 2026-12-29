// =============================================================================
// Nome da arma, da armadura e do escudo com as runas e o material, no idioma de quem vê.
// O PF2e só faz isso se o nome gravado for idêntico ao nome comum do item naquele idioma;
// aqui funciona também com nome próprio e com ficha criada em outro idioma. Nada é gravado.
// =============================================================================
import { MOD, config } from "./constantes.js";
import { NIVEL_RUNA, nomeRuna } from "./runas.js";
import { materialDoItem } from "./materiais.js";
import { nomeProprio, montarNome, PALAVRAS } from "./nomes-regras.js";

const L = (k) => { const t = game.i18n.localize(k); return t === k ? "" : t; }, GOLPE = ["Striking", "Greater", "Major", "Mythic"], noPT = () => /^pt/i.test(game.i18n.lang), MATERIAIS = () => Object.values(CONFIG.PF2E.preciousMaterials ?? {}).map(L);
const INGLES = ["Striking", "Greater Striking", "Major Striking", "Mythic Striking", "Resilient", "Greater Resilient", "Major Resilient", "Mythic Resilient"], PORTUGUES = [...Object.values(PALAVRAS).flat(), "Impacto", "Impacto Maior", "Impacto Superior", "Resiliente", "Resiliente Maior", "Resiliente Superior", "Resiliente Mítico"], emIngles = (s) => s.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
/** Foundry em inglês com a nossa Tradução ligada: os pedaços do nome também saem em português. */
const tradutor = () => { try { const f = game.modules.get("rotr-sistemas-casa")?.api?.traducao?.nome; return f && f("Longsword") !== "Longsword" ? f : null; } catch { return null; } };
const parte = (t, f) => { if (!f || !t) return t; const x = f(t); if (x !== t) return x; const m = t.match(/^(Lesser|Moderate|Greater|Major|True) (.+)$/), y = m && f(`${m[2]} (${m[1]})`); return m && y !== `${m[2]} (${m[1]})` ? y.replace(/[()]/g, "") : t; };
const RESIL = ["Resiliente", "Resiliente Maior", "Resiliente Superior", "Resiliente Mítico"];
/** Troca, no português, a palavra da runa Striking em todo o PF2e. */
export function porPalavraGolpe() { if (!noPT()) return; const p = PALAVRAS[config("palavraGolpe", "golpeante")]; if (!p) return; GOLPE.forEach((k, i) => foundry.utils.setProperty(game.i18n.translations, `PF2E.Item.Weapon.Rune.Striking.${k}`, p[i])); foundry.utils.setProperty(game.i18n.translations, "PF2E.StrikingRuneLabel", `Runa ${p[0]}`); }
const doDois = (item, n, f) => !n ? "" : f ? (item.type === "weapon" ? PALAVRAS[config("palavraGolpe", "golpeante")] ?? PALAVRAS.golpeante : RESIL)[n - 1] : item.type === "weapon" ? L(`PF2E.Item.Weapon.Rune.Striking.${GOLPE[n - 1]}`) : L(["PF2E.ArmorResilientRune", "PF2E.ArmorGreaterResilientRune", "PF2E.ArmorMajorResilientRune", "PF2E.ArmorMythicResilientRune"][n - 1]);

let cacheTodas = null; const todas = (item) => { cacheTodas ??= {}; return cacheTodas[item.type] ??= [...Object.keys(NIVEL_RUNA[item.type] ?? {}).flatMap(s => [nomeRuna(item, s), emIngles(s)]), ...MATERIAIS(), "Silver", "Cold Iron", "Adamantine", "Mithral", "Dawnsilver", "Orichalcum"]; };
export const semRunasNoNome = (item) => !!item.getFlag?.(MOD, "nomeSimples");
/** Fim do preparo do item: põe as runas no nome mostrado. */
export function porNome(item) {
  try {
    const modo = config("nomeRunas", "tudo"); if (modo === "pf2e" || !["weapon", "armor", "shield"].includes(item.type) || item.isIdentified === false || item.isSpecific || !item._source?.name) return;
    const s = item.system, r = s.runes ?? {}, C = CONFIG.PF2E, slug = s.baseItem ?? item.baseType ?? "", rot = { ...C.baseWeaponTypes, ...C.baseShieldTypes, ...C.baseArmorTypes }[slug]; if (!slug || !rot) return; const f = noPT() ? null : tradutor(), pt = noPT() || !!f, base = parte(L(rot), f) || item._source.name;
    const props = (item._source.system.runes?.property ?? []).filter(Boolean).slice(0, 4), p = nomeProprio({ gravado: item._source.name, base, slug, fundamentais: [...INGLES, ...PORTUGUES], propriedades: props.flatMap(x => [nomeRuna(item, x), emIngles(x)]), todas: todas(item) });
    if (!p.base && (modo === "base" || semRunasNoNome(item))) { item.name = item._source.name; return; } const m = materialDoItem(item), pm = item._source.system.material?.type, material = pm && C.preciousMaterials[pm] && !(f && m && !m.comum) ? L(C.preciousMaterials[pm]) : m && !m.comum ? String(m.base).replace(/\s*[(/].*$/, "") : "";
    item.name = montarNome({ base: p.base ? base : p.nome, material: p.base ? material : "", fundamental: item.type === "shield" ? "" : doDois(item, Number(r.striking ?? r.resilient) || 0, f), propriedades: props.map(x => parte(nomeRuna(item, x), f)), potencia: Number(r.potency) || 0, pt }); if (s.identification?.identified) s.identification.identified.name = item.name;
  } catch (e) { console.warn(`${MOD} | nome de ${item?.name}`, e); }
}
export function registrarNomes(recalcular) {
  game.settings.register(MOD, "nomeRunas", { name: "Runas no nome do item", hint: "Só muda o que aparece; o nome gravado fica como está. Com nome próprio, \"Ceifadora\" vira \"Ceifadora Golpeante +1\". Dá para desligar em um item só, no painel da ficha dele.", scope: "world", config: true, type: String, default: "tudo", choices: { tudo: "Sempre, mesmo com nome próprio", base: "Só quando o item tem o nome comum", pf2e: "Como o PF2e faz" }, onChange: () => recalcular() });
  game.settings.register(MOD, "palavraGolpe", { name: "Nome da runa Striking em português", hint: "Vale para os nomes, as listas e as fichas, para quem usa o Foundry em português.", scope: "world", config: true, type: String, default: "golpeante", choices: { golpeante: "Golpeante", impactante: "Impactante", impacto: "de Impacto", potente: "Potente" }, onChange: () => { porPalavraGolpe(); recalcular(); } });
}
/** A Tradução carregou, foi ligada ou desligada: refaz os nomes sem gravar nada. */
export function refazerNomes() { const at = new Set([...game.actors, ...(canvas?.tokens?.placeables ?? []).map(t => t.actor).filter(Boolean)]); for (const i of [...game.items, ...[...at].flatMap(a => [...a.items])]) porNome(i); }
Hooks.on("rotrTraducaoMudou", refazerNomes);
