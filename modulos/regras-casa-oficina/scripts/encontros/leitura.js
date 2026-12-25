// Construtor de encontros — lê da ficha do PF2e as medidas que decidem o papel.
const FURTIVO = /sneak-attack|pack-attack|surprise-attack|ambush|backstab|nimble-stride|darting|skirmish|opportun(e|istic)-/, REACAO = /reactive-strike|attack-of-opportunity|shield-block|shield-wall|ferocity/, APOIO = /command|rally|inspir|bolster|battle-cry|warcry|leader|song|chant|encourag|coordinat/;
/** Média de uma fórmula simples: "2d6 + 4" → 11. */
export function media(f) { let t = 0; for (const [, s, n, d, k] of String(f ?? "").replace(/\s/g, "").matchAll(/([+-]?)(?:(\d+)d(\d+)|(\d+))/g)) t += (s === "-" ? -1 : 1) * (d ? n * (Number(d) + 1) / 2 : Number(k)); return t; }
const tracos = (i) => i.system?.traits?.value ?? [];
export function alcanceDe(i) { const r = i.system?.range; if (r?.increment || r?.max) return r.increment ?? r.max; const t = tracos(i).map(x => /^(?:range-increment|range|thrown)-(\d+)$/.exec(x)).find(Boolean); return t ? Number(t[1]) : 0; }
export function medir(a) {
  const s = a.system, itens = [...a.items], golpes = itens.filter(i => i.type === "melee"), v = s.movement?.speeds ?? {}, dano = (l) => Math.max(0, ...l.map(i => Object.values(i.system.damageRolls ?? {}).reduce((t, d) => t + media(d.damage), 0)));
  const longe = golpes.filter(i => alcanceDe(i)), perto = golpes.filter(i => !alcanceDe(i) || tracos(i).some(t => /^thrown/.test(t))), acoes = itens.filter(i => i.type === "action"), nomes = acoes.map(i => i.slug || i.name.slugify()).join(" "), magias = itens.filter(i => i.type === "spell" && !tracos(i).includes("ritual"));
  const truque = magias.filter(i => tracos(i).includes("cantrip")), util = truque.filter(i => tracos(i).some(t => ["attack", "composition", "healing"].includes(t)) || Object.keys(i.system.damage ?? {}).length);
  const texto = acoes.map(i => i.system.description?.value ?? "").join(" ");
  return { nivel: a.level ?? s.details.level.value, ca: s.attributes.ac?.value ?? 0, pv: s.attributes.hp?.max ?? 1, vel: Math.max(0, ...["land", "fly", "burrow", "climb", "swim"].map(k => v[k]?.value ?? 0)), voa: !!v.fly?.value, furt: a.skills?.stealth?.mod ?? s.skills?.stealth?.base ?? 0,
    perto: dano(perto), longe: dano(longe), alcance: Math.max(0, ...longe.map(alcanceDe)), magias: magias.length - truque.length, truques: util.length, apoio: magias.filter(i => tracos(i).includes("composition")).length + (APOIO.test(nomes) ? 1 : 0),
    furtivo: FURTIVO.test(nomes), reacao: REACAO.test(nomes), habLonge: /ranged Strikes?|range increment|@Template\[[^\]]*(cone|line)/i.test(texto) || /volley|breath|spit|hurl/.test(nomes), tropa: tracos(a).includes("troop") };
}
