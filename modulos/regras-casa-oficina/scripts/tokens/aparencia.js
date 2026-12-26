// Oficina de tokens — o que muda na ficha e no token além da imagem: figura que passa da borda (imagem maior que o
// quadrado) e o anel dinâmico do Foundry. O que cada arquivo pede fica anotado na hora de salvar.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
export const LARGO = 1.5; // quanto a imagem passa do quadrado quando a figura sai da borda
/** Opção do PF2e "escalar tokens pequenos". O nome dela já mudou de uma versão para outra: se não existir, vale o padrão (ligada). */
const autoescala = () => { for (const k of ["tokens.autoscale", "tokens"]) if (game.settings.settings.has(`pf2e.${k}`)) { const v = game.settings.get("pf2e", k); return (v?.autoscale ?? v) !== false; } return true; };
const decod = (s) => { try { return decodeURIComponent(String(s ?? "").split("?")[0]); } catch { return String(s ?? ""); } };
export const feitoDe = (src) => game.settings.get(MODULO, "tokensFeitos")?.[decod(src)] ?? null;
/** Anota (ou esquece) o que este arquivo pede. feito: { k, anel } ou null. */
export async function anotar(lista) { const t = foundry.utils.deepClone(game.settings.get(MODULO, "tokensFeitos")); for (const [src, f] of lista) if (f && (f.k !== 1 || f.anel)) t[decod(src)] = f; else delete t[decod(src)]; await game.settings.set(MODULO, "tokensFeitos", t); }
/** Efeitos do anel (os números do Foundry). */
export const EFEITOS = { pulso: ["Pulsar", 2], degrade: ["Degradê", 4], onda: ["Fundo em ondas", 8] };
/**
 * Os campos a gravar para usar esta imagem. doc: token da cena ou protótipo; tamanho: o tamanho da ficha ("sm", "med"…).
 * Imagem comum: só desfaz anel e escala que o token tenha de uma imagem anterior.
 */
export function aparencia(src, doc, tamanho) {
  const f = feitoDe(src), t = doc.texture ?? {}, base = tamanho === "sm" && autoescala() ? 0.8 : 1, sinal = (v) => v < 0 ? -1 : 1, o = {};
  const largo = doc.getFlag?.(MODULO, "largo") ?? doc.flags?.[MODULO]?.largo;
  if (f) { const k = f.k * base; Object.assign(o, { "texture.scaleX": sinal(t.scaleX) * k, "texture.scaleY": sinal(t.scaleY) * k, "flags.pf2e.autoscale": f.k === 1, [`flags.${MODULO}.largo`]: true }); }
  else if (largo || doc.ring?.enabled) Object.assign(o, { "texture.scaleX": sinal(t.scaleX) * base, "texture.scaleY": sinal(t.scaleY) * base, "flags.pf2e.autoscale": true, [`flags.${MODULO}.largo`]: false });
  if (f?.anel) Object.assign(o, { "ring.enabled": true, "ring.effects": 1 | (f.anel.efeitos ?? 0), "ring.colors.ring": f.anel.cor || null, "ring.colors.background": f.anel.fundo || null, "ring.subject.texture": src, "ring.subject.scale": f.k });
  else if (doc.ring?.enabled) o["ring.enabled"] = false;
  return o;
}
export const noProto = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`prototypeToken.${k}`, v]));
/** Guarda e devolve a aparência de antes. */
export const guardar = (p) => ({ sx: p.texture.scaleX, sy: p.texture.scaleY, auto: p.flags?.pf2e?.autoscale ?? true, anel: p.ring?.toObject?.() ?? foundry.utils.deepClone(p.ring) });
export const devolver = (v) => v ? { "prototypeToken.texture.scaleX": v.sx, "prototypeToken.texture.scaleY": v.sy, "prototypeToken.flags.pf2e.autoscale": v.auto, "prototypeToken.ring": v.anel, [`prototypeToken.flags.${MODULO}.largo`]: false } : {};
