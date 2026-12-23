// Mapa de viagem — o que fica guardado na cena e a imagem do mapa.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { preparar, TERRENOS } from "./regras.js";

export const VAZIO = { escala: 0, base: "planicie", lugares: [], caminhos: [], regioes: [], grade: null };
export const dadosDe = (s) => ({ ...VAZIO, ...(s?.getFlag(MODULO, "viagem") ?? {}) });
export const temMapa = (s) => !!s?.getFlag(MODULO, "viagem");
export const rotaDe = (s) => s?.getFlag(MODULO, "rota") ?? null;
/** Milhas por px: a medida pelo Mestre ou a da grade da cena, se ela for em milhas ou km. */
export function escalaDe(s) {
  const d = dadosDe(s); if (d.escala > 0) return d.escala;
  const u = String(s?.grid?.units ?? "").trim().toLowerCase(), porQuadro = Number(s?.grid?.distance) / Number(s?.grid?.size);
  if (/^(mi|milhas?|miles?)\.?$/.test(u)) return porQuadro; if (/^(km|quil[oô]metros?|kilometers?|kilometres?)\.?$/.test(u)) return porQuadro / 1.609; return 0;
}
export const areaDa = (s) => { const d = s.dimensions; return { x: d.sceneX, y: d.sceneY, w: d.sceneWidth, h: d.sceneHeight }; };
/** O que este usuário pode ver (o Mestre vê tudo). */
export const visiveis = (l) => game.user.isGM ? l : l.filter(x => !x.oculto);
let pronto = null; // { chave, m }
export function mapaPronto(s) {
  const d = dadosDe(s), chave = `${s.id}|${JSON.stringify([d.base, d.regioes, d.caminhos, d.grade?.d])}`;
  if (pronto?.chave !== chave) pronto = { chave, m: preparar({ area: areaDa(s), regioes: d.regioes, grade: d.grade, caminhos: visiveis(d.caminhos), base: d.base in TERRENOS ? d.base : "planicie" }) };
  return pronto.m;
}
