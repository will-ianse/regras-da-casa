// =============================================================================
// D3 — Runas de propriedade × grau do material (spec v10 §3.1)
//   Baixo grau: até nível 8 · Padrão: até 15 · Alto: até 20
// Níveis, preços (po) e raridades das runas copiados do PF2e 8.7.2 (o sistema não os expõe).
// Formato: slug → [nível, preço, raridade]
// =============================================================================

import { MOD, NOME_GRAU, config } from "./constantes.js";
import { materialDoItem } from "./materiais.js";

export const NIVEL_RUNA = {"armor":{"acidResistant":[8,420,"common"],"advancing":[9,625,"common"],"aimAiding":[6,225,"common"],"antimagic":[15,6500,"uncommon"],"assisting":[5,125,"common"],"bitter":[9,135,"uncommon"],"coldResistant":[8,420,"common"],"convincing":[5,45,"common"],"deathless":[7,330,"uncommon"],"electricityResistant":[8,420,"common"],"energyAdaptive":[13,2600,"common"],"ethereal":[17,13500,"common"],"fireResistant":[8,420,"common"],"fortification":[12,2000,"common"],"glamered":[5,140,"common"],"gliding":[8,450,"common"],"greaterAcidResistant":[12,1650,"common"],"greaterAdvancing":[16,8000,"common"],"greaterColdResistant":[12,1650,"common"],"greaterConvincing":[8,450,"common"],"greaterDread":[18,21000,"uncommon"],"greaterElectricityResistant":[12,1650,"common"],"greaterFireResistant":[12,1650,"common"],"greaterFortification":[19,24000,"common"],"greaterInvisibility":[10,1000,"common"],"greaterMoonweave":[13,3000,"common"],"greaterQuenching":[10,1000,"common"],"greaterReady":[11,1200,"common"],"greaterShadow":[9,650,"common"],"greaterSlick":[8,450,"common"],"greaterStanching":[9,600,"uncommon"],"greaterSunweave":[11,1200,"common"],"greaterSwallowSpike":[12,1750,"common"],"greaterWinged":[19,35000,"common"],"immovable":[12,1800,"uncommon"],"implacable":[11,1200,"uncommon"],"invisibility":[8,500,"common"],"lesserDread":[6,225,"uncommon"],"magnetizing":[10,900,"common"],"majorConvincing":[16,9000,"common"],"majorMoonweave":[17,14000,"common"],"majorQuenching":[14,4500,"common"],"majorShadow":[17,14000,"common"],"majorSlick":[16,9000,"common"],"majorStanching":[13,2500,"uncommon"],"majorSunweave":[18,24000,"common"],"majorSwallowSpike":[16,19250,"common"],"malleable":[9,650,"common"],"misleading":[16,8000,"common"],"mobile":[5,60,"common"],"moderateDread":[12,1800,"uncommon"],"moonweave":[5,140,"common"],"portable":[9,660,"common"],"quenching":[6,250,"common"],"raiment":[5,140,"common"],"ready":[6,200,"common"],"rockBraced":[13,3000,"rare"],"safeguarding":[13,2600,"common"],"selfSealing":[7,320,"common"],"shadow":[5,55,"common"],"sidestepping":[13,3000,"uncommon"],"sinisterKnight":[8,500,"uncommon"],"sizeChanging":[7,350,"common"],"slick":[5,45,"common"],"soaring":[14,3750,"common"],"spellwatch":[13,3000,"common"],"stanching":[5,130,"uncommon"],"sunweave":[6,350,"common"],"swallowSpike":[6,200,"common"],"trueQuenching":[18,24000,"common"],"trueStanching":[17,12500,"uncommon"],"unnerving":[7,350,"common"],"winged":[13,2500,"common"]},"weapon":{"ancestralEchoing":[15,9500,"rare"],"anchoring":[10,900,"uncommon"],"ashen":[9,700,"common"],"astral":[8,450,"common"],"authorized":[3,50,"common"],"bane":[4,100,"uncommon"],"bloodbane":[8,475,"uncommon"],"bloodthirsty":[16,8500,"uncommon"],"bolkasBlessing":[5,160,"uncommon"],"brilliant":[12,2000,"common"],"called":[7,350,"common"],"coating":[9,700,"common"],"conducting":[7,300,"common"],"corrosive":[8,500,"common"],"crushing":[3,50,"uncommon"],"cunning":[5,140,"common"],"dancing":[13,2700,"uncommon"],"decaying":[8,500,"common"],"deathdrinking":[7,360,"rare"],"deflecting":[6,230,"common"],"demolishing":[6,225,"rare"],"disrupting":[5,150,"common"],"earthbinding":[5,125,"common"],"energizing":[6,250,"uncommon"],"energyVulnerability":[4,90,"common"],"extending":[9,700,"common"],"fanged":[2,30,"uncommon"],"fearsome":[5,160,"common"],"flaming":[8,500,"common"],"flickering":[6,250,"uncommon"],"flurrying":[7,360,"common"],"frost":[8,500,"common"],"ghostTouch":[4,75,"common"],"giantKilling":[8,450,"rare"],"greaterAnchoring":[18,22000,"uncommon"],"greaterAshen":[16,9000,"common"],"greaterAstral":[15,6000,"common"],"greaterBloodbane":[13,2800,"uncommon"],"greaterBolkasBlessing":[11,1400,"uncommon"],"greaterBrilliant":[18,24000,"common"],"greaterCorrosive":[15,6500,"common"],"greaterCrushing":[9,650,"uncommon"],"greaterDecaying":[15,6500,"common"],"greaterDisrupting":[14,4300,"uncommon"],"greaterEnergyVulnerability":[16,9000,"common"],"greaterExtending":[13,3000,"common"],"greaterFanged":[8,425,"uncommon"],"greaterFearsome":[12,2000,"common"],"greaterFlaming":[15,6500,"common"],"greaterFrost":[15,6500,"common"],"greaterGiantKilling":[15,6000,"rare"],"greaterHauling":[11,1300,"uncommon"],"greaterImpactful":[17,15000,"common"],"greaterKolssOath":[11,1400,"uncommon"],"greaterRooting":[11,1400,"common"],"greaterShock":[15,6500,"common"],"greaterThundering":[15,6500,"common"],"greaterTruddsStrength":[11,1400,"uncommon"],"grievous":[9,700,"common"],"hauling":[6,225,"uncommon"],"holy":[11,1400,"common"],"hopeful":[11,1200,"uncommon"],"hooked":[5,140,"rare"],"impactful":[10,1000,"common"],"impossible":[20,70000,"common"],"keen":[13,3000,"uncommon"],"kinWarding":[3,52,"uncommon"],"kolssOath":[5,160,"uncommon"],"majorFanged":[15,6000,"uncommon"],"majorRooting":[15,6500,"common"],"merciful":[4,70,"common"],"nightmare":[9,250,"uncommon"],"pacifying":[5,150,"uncommon"],"returning":[3,55,"common"],"rooting":[7,360,"common"],"serrating":[10,1000,"uncommon"],"shifting":[6,225,"common"],"shock":[8,500,"common"],"shockwave":[13,3000,"common"],"speed":[16,10000,"rare"],"spellStoring":[13,2700,"uncommon"],"swarming":[9,700,"common"],"thundering":[8,500,"common"],"truddsStrength":[5,160,"uncommon"],"trueRooting":[19,40000,"common"],"underwater":[3,50,"common"],"unholy":[11,1400,"common"],"vorpal":[17,15000,"rare"],"wounding":[7,340,"common"]}};

export const LIMITE_GRAU = { baixo: 8, padrao: 15, alto: 20 };

/** Nível máximo de runa de propriedade que o material do item aceita. */
export function limiteDeRunas(item) {
  const m = materialDoItem(item);
  if (m.comum && !config("comunsBaixoGrau", true)) return { limite: 20, material: m };
  return { limite: LIMITE_GRAU[m.grau] ?? 20, material: m };
}

const tabelaDo = (item) => item.type === "armor" ? NIVEL_RUNA.armor : item.type === "weapon" ? NIVEL_RUNA.weapon : null;

export function nomeRuna(item, slug) {
  const chave = item.type === "armor"
    ? `PF2E.ArmorPropertyRune${slug.charAt(0).toUpperCase()}${slug.slice(1)}`
    : `PF2E.WeaponPropertyRune.${slug}.Name`;
  const t = game.i18n.localize(chave);
  return t === chave ? slug : t;
}

export const nivelRuna = (item, slug) => tabelaDo(item)?.[slug]?.[0] ?? null;
export const dadosRuna = (tipo, slug) => { const r = NIVEL_RUNA[tipo]?.[slug]; return r ? { nivel: r[0], preco: r[1], raridade: r[2] } : null; };

/** Runas de propriedade gravadas (do dado salvo, não do preparado — quebrado esconde). */
export function runasGravadas(item) {
  const p = item._source?.system?.runes?.property ?? item.system?.runes?.property ?? [];
  return (Array.isArray(p) ? p : Object.values(p)).filter(Boolean);
}

/** Lista as runas com nível e se passam do limite. */
export function analisarRunas(item) {
  if (!tabelaDo(item)) return { limite: 20, runas: [], acima: [] };
  const { limite, material } = limiteDeRunas(item);
  const runas = runasGravadas(item).map(slug => {
    const nivel = nivelRuna(item, slug);
    return { slug, nome: nomeRuna(item, slug), nivel, acima: nivel != null && nivel > limite };
  });
  return { limite, material, runas, acima: runas.filter(r => r.acima) };
}

export const textoLimite = (a) => `${a.material ? `${a.material.base} (${NOME_GRAU[a.material.grau] ?? a.material.grau})` : "material"} aceita runas até o nível ${a.limite}`;

/** preUpdateItem: avisa ou bloqueia runas novas acima do grau. */
export function conferirRunasNovas(item, mudancas, opcoes) {
  if (opcoes?.rdur || !tabelaDo(item)) return;
  const nova = foundry.utils.getProperty(mudancas, "system.runes.property");
  if (nova == null) return;
  const lista = (Array.isArray(nova) ? nova : Object.values(nova)).filter(Boolean);
  const antes = new Set(runasGravadas(item));
  const { limite, material } = limiteDeRunas(item);
  const problemas = lista.filter(slug => !antes.has(slug) && (nivelRuna(item, slug) ?? 0) > limite);
  if (!problemas.length) return;
  const nomes = problemas.map(s => `${nomeRuna(item, s)} (nível ${nivelRuna(item, s)})`).join(", ");
  const regra = textoLimite({ limite, material });
  if (config("runasAcimaDoGrau", "bloquear") === "bloquear") {
    foundry.utils.setProperty(mudancas, "system.runes.property", lista.filter(s => !problemas.includes(s)));
    ui.notifications.warn(`${item.name}: ${nomes} não foi gravada — ${regra}.`);
  } else {
    ui.notifications.warn(`${item.name}: ${nomes} passa do limite — ${regra}.`);
  }
}
