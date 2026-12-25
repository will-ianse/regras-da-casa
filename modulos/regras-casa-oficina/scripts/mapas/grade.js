// Alinhar a grade do Foundry com a que está desenhada no mapa. A imagem muda um tiquinho de tamanho, e tudo na cena vai junto.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { pixels } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";
import { encaixarGrade, acharGrade } from "./pecas-regras.js";
export const gradeAntes = (s) => s.getFlag(MODULO, "gradeAntes") ?? null;
const hoje = (s) => ({ width: s.width, height: s.height, shiftX: s.shiftX, shiftY: s.shiftY, size: s.grid.size, type: s.grid.type });

async function mudar(s, n) {
  if (s.getFlag(MODULO, "viagem")) throw new Error("este é um mapa de viagem; os lugares e estradas marcados sairiam do lugar.");
  const { size, type = CONST.GRID_TYPES.SQUARE, ...d } = n; await s.update({ ...d, grid: { size, type } }, { autoReposition: true });
  const t = s.tokens.map(k => ({ _id: k.id, ...k.getSnappedPosition({ x: k.x, y: k.y }) })).filter(p => { const k = s.tokens.get(p._id); return p.x !== k.x || p.y !== k.y; }).map(({ _id, x, y }) => ({ _id, x, y }));
  if (t.length) await s.updateEmbeddedDocuments("Token", t, { animate: false, teleport: true });
}
/** lado: px de um quadro do desenho; (x, y): um canto dele. Tudo em px da cena. */
export async function alinharCena(s, { lado, x, y }) {
  if (![CONST.GRID_TYPES.SQUARE, CONST.GRID_TYPES.GRIDLESS].includes(s.grid.type)) throw new Error("só alinho grade de quadrados; esta cena usa hexágonos.");
  if (!(lado > 5)) throw new Error("o quadro ficou pequeno demais."); const antes = gradeAntes(s) ?? hoje(s), d = s.dimensions;
  await mudar(s, encaixarGrade({ w: s.width, h: s.height, lado, px: x - d.sceneX, py: y - d.sceneY, minimo: CONST.GRID_MIN_SIZE ?? 50 })); await s.setFlag(MODULO, "gradeAntes", antes);
  ui.notifications.info(`Grade alinhada: quadros de ${s.grid.size} px. Se faltar um pouquinho, use as setas.`);
}
export async function empurrar(s, dx, dy) { const antes = gradeAntes(s) ?? hoje(s); await mudar(s, { ...hoje(s), shiftX: s.shiftX - dx, shiftY: s.shiftY - dy }); await s.setFlag(MODULO, "gradeAntes", antes); }
export async function desfazerGrade(s) { const a = gradeAntes(s); if (!a) return; await mudar(s, a); await s.unsetFlag(MODULO, "gradeAntes"); }
/** Procura a grade no desenho: { lado, x, y } em px da cena, ou null. */
export async function procurarGrade() { const p = pixels(); if (!p) throw new Error("Esta cena não tem imagem de fundo."); const a = acharGrade(p); return a && { lado: a.lado / p.k, x: a.x / p.k + p.x, y: a.y / p.k + p.y }; }
