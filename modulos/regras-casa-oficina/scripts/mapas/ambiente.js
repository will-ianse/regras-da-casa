// Luz por tipo de cena: ao ar livre a cena segue o relógio (é o próprio PF2e que escurece);
// construção e subterrâneo têm a luz deles; interiores são regiões do Foundry que mudam a
// escuridão só ali dentro e seguram a chuva do lado de fora.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { TIPOS, LUZES, mudancas } from "./ambiente-regras.js";
export { TIPOS, LUZES };
export const tipoDe = (s) => s?.getFlag(MODULO, "ambiente") ?? "nada";
const marca = (r) => r.getFlag(MODULO, "ambiente"), efeitos = (luz) => [{ name: "Luz", type: "adjustDarknessLevel", system: { mode: LUZES[luz].mode, modifier: LUZES[luz].modifier } }, { name: "Sem chuva", type: "suppressWeather", system: {} }];
const regiao = (nome, pts, luz, tudo = false) => ({ name: nome, color: "#4a6fa5", visibility: 0, shapes: [{ type: "polygon", points: pts.flat().map(Math.round), hole: false }], behaviors: efeitos(luz), flags: { [MODULO]: { ambiente: { luz, ...(tudo ? { tudo } : {}) } } } });
export const interioresDe = (s) => s.regions.filter(r => marca(r) && !marca(r).tudo).map(r => ({ id: r.id, nome: r.name, luz: marca(r).luz, pts: (r.shapes[0]?.points ?? []).reduce((o, v, i) => (i % 2 ? o.at(-1).push(v) : o.push([v]), o), []) }));
/** Troca o tipo da cena. "nada" devolve a luz de antes. */
export async function porTipo(s, tipo) {
  if (!game.user.isGM || !(tipo in TIPOS)) return; const velho = tipoDe(s), antes = s.getFlag(MODULO, "luzAntes"), e = s._source.environment;
  const capas = s.regions.filter(r => marca(r)?.tudo).map(r => r.id); if (capas.length) await s.deleteEmbeddedDocuments("Region", capas);
  if (tipo === "nada") { if (antes) await s.update({ "flags.pf2e.syncDarkness": antes.segue, "environment.darknessLock": antes.trava, "environment.globalLight.enabled": antes.global, "environment.darknessLevel": antes.nivel }); await s.unsetFlag(MODULO, "ambiente"); return s.unsetFlag(MODULO, "luzAntes"); }
  // a região vem antes: tirar a chuva redesenha a cena, e uma região criada no meio disso dá erro
  if (TIPOS[tipo].cobre) { const d = s.dimensions, a = [d.sceneX, d.sceneY], b = [d.sceneX + d.sceneWidth, d.sceneY + d.sceneHeight]; await s.createEmbeddedDocuments("Region", [regiao("Construção com janelas", [a, [b[0], a[1]], b, [a[0], b[1]]], "janelas", true)]); }
  await s.update({ ...mudancas(tipo), [`flags.${MODULO}.ambiente`]: tipo, ...(velho === "nada" ? { [`flags.${MODULO}.luzAntes`]: { segue: s._source.flags?.pf2e?.syncDarkness ?? "default", trava: e.darknessLock, global: e.globalLight.enabled, nivel: e.darknessLevel } } : {}) });
  if (TIPOS[tipo].segue) await game.pf2e.worldClock.syncDarkness?.(s, { animate: false });
}
export async function novoInterior(s, pts, luz = "escuro") { const n = interioresDe(s).length + 1; return s.createEmbeddedDocuments("Region", [regiao(`Interior ${n}`, pts, luz)]); }
export async function mudarInterior(s, id, luz) { const r = s.regions.get(id), b = r?.behaviors.find(x => x.type === "adjustDarknessLevel"); if (!b) return; await b.update({ system: { mode: LUZES[luz].mode, modifier: LUZES[luz].modifier } }); return r.setFlag(MODULO, "ambiente", { luz }); }
export const tirarInterior = (s, id) => s.deleteEmbeddedDocuments("Region", [id]);
