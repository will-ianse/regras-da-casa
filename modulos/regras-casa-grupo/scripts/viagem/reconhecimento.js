// =============================================================================
// Mapa de viagem — reconhecer o mapa da cena: terrenos pela cor, estradas pelo
// traço, cidades e escala lidas pelo Gemini. Devolve em coordenadas da cena.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { areaDa } from "./dados.js";
import { TERRENOS } from "./regras.js";
import { dentro } from "../../../rotr-sistemas-casa/scripts/mapas/regras.js";
import { lab, limpar, espuma, compactar, abrir, simboloPerto } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
import { perguntar, temChave } from "../pontes/traducao-gemini.js";

/** A imagem original do mapa (mesmo que a cena esteja aliviada). */
async function imagem(s) {
  const n = s.levels.contents.find(l => l.background.src); if (!n) throw new Error("esta cena não tem imagem de fundo."); const src = s.getFlag(MODULO, "pesado")?.[n.id]?.original ?? n.background.src;
  const r = await fetch(/^(https?:|data:|blob:)/.test(src) ? src : foundry.utils.getRoute(src)).catch(() => null); if (!r?.ok) throw new Error("não consegui abrir a imagem do mapa."); return createImageBitmap(await r.blob());
}
function trabalhar(msg, img) {
  return new Promise((ok, no) => { const w = new Worker(foundry.utils.getRoute(`modules/regras-casa-grupo/scripts/viagem/trabalhador.js`), { type: "module" }); w.onmessage = ({ data }) => { w.terminate(); data.erro ? no(new Error(data.erro)) : ok(data); }; w.onerror = (e) => { w.terminate(); no(new Error(e.message || "o reconhecimento parou.")); }; w.postMessage({ ...msg, img }, [img]); });
}
const recorte = (img, x, y, w, h, W) => { const c = document.createElement("canvas"); c.width = W; c.height = Math.round(W * h / w); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, x, y, w, h, 0, 0, c.width, c.height); return c; };
const foto = (c) => ({ inlineData: { mimeType: "image/jpeg", data: c.toDataURL("image/jpeg", 0.9).split(",")[1] } }), S = (t, p) => ({ type: t, ...(p ?? {}) });

// ---- terrenos -------------------------------------------------------------------------------
/** Separa as cores do mapa e palpita o terreno de cada uma. Devolve { GW, GH, grupos, cores: [{ cor, terreno, foto, parte }] }. */
export async function verCores(s, avisar = () => {}, poli = null) {
  avisar("separando as cores…"); let img = await imagem(s), dentroDe = null;
  if (poli) { // só um pedaço: quadradinhos menores e cores escolhidas para ele
    const a = areaDa(s), kx = img.width / a.w, ky = img.height / a.h, xs = poli.map(p => p[0]), ys = poli.map(p => p[1]), x = Math.max(a.x, Math.min(...xs)), y = Math.max(a.y, Math.min(...ys)), w = Math.min(a.x + a.w, Math.max(...xs)) - x, h = Math.min(a.y + a.h, Math.max(...ys)) - y; if (w * kx < 80 || h * ky < 80) throw new Error("a área é pequena demais; use o Contorno."); const inteira = img; img = await createImageBitmap(inteira, Math.round((x - a.x) * kx), Math.round((y - a.y) * ky), Math.round(w * kx), Math.round(h * ky)); inteira.close(); dentroDe = { x, y, w, h, poli };
  }
  const r = await trabalhar({ op: "cores", ...(dentroDe ? { GW: Math.round(Math.max(40, Math.min(300, img.width / 15))), K: 14 } : {}) }, await createImageBitmap(img)), q = img.width / r.GW, total = r.GW * r.GH;
  const cores = r.info.map((g, i) => { const c = document.createElement("canvas"); c.width = 440; c.height = 110; const x = c.getContext("2d"); g.pontos.forEach(([a, b], k) => { const l = q * 8; x.drawImage(img, Math.max(0, Math.min(img.width - l, (a + 0.5) * q - l / 2)), Math.max(0, Math.min(img.height - l, (b + 0.5) * q - l / 2)), l, l, k * 110, 0, 108, 110); }); return { i, cor: `rgb(${g.cor.join()})`, parte: g.n / total, linha: g.grosso < 0.02, foto: c, terreno: g.grosso < 0.02 ? "" : palpite(g.cor, g.aspera) }; });
  const geral = recorte(img, 0, 0, img.width, img.height, 1500); img.close(); const v = { GW: r.GW, GH: r.GH, area: dentroDe, grupos: r.grupos, cores: cores.map(({ foto: f, ...c }) => ({ ...c, tela: f, foto: f.toDataURL("image/jpeg", 0.8) })) };
  /** O palpite pela cor aparece na hora; o do Gemini chega depois, e não mexe no que o Mestre já trocou. */
  v.conferir = temChave() ? () => nomearCores(v.cores, geral) : null; return v;
}
/** Sem o Gemini: um palpite só pela cor. */
function palpite([r, g, b], aspera) {
  const claro = (r + g + b) / 3; if (b > r + 9 && b >= g) return "agua"; if (claro > 208 && aspera > 10.5) return ""; if (g > r + 5 && g > b + 12) return claro < 190 ? "floresta" : "planicie";
  if (r >= g && g > b && r - b > 55 && claro > 170) return "deserto"; if (claro < 172 && g >= r) return "floresta"; if (claro < 205) return aspera > 9 || r - b < 30 ? "montanha" : "colina"; return "planicie";
}
async function nomearCores(cores, geral) {
  const l = cores.filter(c => !c.linha), f = document.createElement("canvas"); f.width = 520; f.height = l.length * 114; const g = f.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, f.width, f.height); g.fillStyle = "#000"; g.font = "bold 40px sans-serif"; l.forEach((c, k) => { g.fillText(String(c.i), 8, k * 114 + 70); g.drawImage(c.tela, 74, k * 114); });
  const tipos = [...Object.keys(TERRENOS).filter(t => t !== "barreira"), "linha", "fora"];
  const r = await perguntar([foto(geral), foto(f), { text: `A primeira imagem é um mapa de viagem inteiro. A segunda mostra amostras ampliadas dele: cada linha tem um número à esquerda e recortes de lugares do mapa com a mesma cor e textura. Diga que terreno cada número representa neste mapa, usando a legenda do mapa se houver. Opções: planicie (campo, pasto, mato ralo), colina, floresta, deserto (areia, pedra, árido), neve (gelo, geleira), pantano (charco, charneca), montanha, selva (mata tropical fechada), agua (mar, lago, água rasa), linha (só letras, bordas, estradas ou contornos, sem um terreno claro), fora (moldura ou legenda, fora do mapa). Olhe o centro de cada recorte.` }], S("ARRAY", { items: S("OBJECT", { properties: { numero: S("INTEGER"), terreno: S("STRING", { enum: tipos }) }, required: ["numero", "terreno"] }) }));
  for (const x of r ?? []) { const c = cores.find(y => y.i === x.numero); if (c && !c.linha && !c.mexido) c.terreno = x.terreno === "linha" ? "" : x.terreno === "fora" ? "barreira" : x.terreno in TERRENOS ? x.terreno : c.terreno; }
}
/** Cola um pedaço reconhecido na grade do mapa inteiro, só dentro do contorno. */
export function colarGrade(inteira, area, pedaco, { x, y, w, h, poli }, base) {
  const nomes = Object.keys(TERRENOS), g = inteira ?? { w: 500, h: Math.round(500 * area.h / area.w), nomes, d: null }, T = g.d ? abrir(g.d, g.w * g.h).map(v => Math.max(0, nomes.indexOf(g.nomes[v]))) : new Uint8Array(g.w * g.h).fill(Math.max(0, nomes.indexOf(base))), P = abrir(pedaco.d, pedaco.w * pedaco.h), cw = area.w / g.w, ch = area.h / g.h;
  for (let j = Math.max(0, Math.floor((y - area.y) / ch)); j < g.h && area.y + j * ch < y + h; j++) for (let i = Math.max(0, Math.floor((x - area.x) / cw)); i < g.w && area.x + i * cw < x + w; i++) { const X = area.x + (i + 0.5) * cw, Y = area.y + (j + 0.5) * ch; if (X < x || Y < y || X >= x + w || Y >= y + h || !dentro([X, Y], poli)) continue; T[j * g.w + i] = nomes.indexOf(pedaco.nomes[P[Math.floor((Y - y) / h * pedaco.h) * pedaco.w + Math.floor((X - x) / w * pedaco.w)]]); }
  return { w: g.w, h: g.h, nomes, d: compactar(T) };
}
/** O palpite de cada cor do pedaço, pelo que o mapa inteiro já diz ali: vale o terreno mais comum debaixo dela. */
export function palpitePelaGrade(v, inteira, area) {
  if (!inteira?.d || !v.area) return; const T = abrir(inteira.d, inteira.w * inteira.h), { x, y, w, h } = v.area, n = v.cores.map(() => ({}));
  for (let i = 0; i < v.GW * v.GH; i++) { const X = x + (i % v.GW + 0.5) / v.GW * w, Y = y + (((i / v.GW) | 0) + 0.5) / v.GH * h, t = inteira.nomes[T[Math.min(inteira.h - 1, Math.floor((Y - area.y) / area.h * inteira.h)) * inteira.w + Math.min(inteira.w - 1, Math.floor((X - area.x) / area.w * inteira.w))]], c = n[v.grupos[i]]; c[t] = (c[t] ?? 0) + 1; }
  n.forEach((c, i) => { const l = Object.entries(c).sort((a, b) => b[1] - a[1]), s = l.reduce((q, e) => q + e[1], 0); if (l.length && l[0][1] > s * 0.45) v.cores[i].terreno = l[0][0]; });
}
/** Tira as manchinhas que os nomes escritos e os símbolos deixam. */
export const alisar = (g) => ({ ...g, d: compactar(limpar(abrir(g.d, g.w * g.h), g.w, g.h, g.nomes.map((_, i) => i), { ciscos: 60, voltas: 4 })) });
/** Junta as cores nos terrenos escolhidos: o que se guarda na cena. */
export function montarGrade(v) { const nomes = Object.keys(TERRENOS), de = v.cores.map(c => c.terreno ? nomes.indexOf(c.terreno) : 255); return { w: v.GW, h: v.GH, nomes, d: compactar(espuma(limpar(v.grupos, v.GW, v.GH, de), v.GW, v.GH, nomes.indexOf("neve"), nomes.indexOf("agua"), v.GW * v.GH * 0.004)) }; }

// ---- estradas ----------------------------------------------------------------------------------
export async function verEstradas(s, cor, avisar = () => {}, rio = null) {
  avisar("seguindo as linhas do mapa…"); const img = await imagem(s), a = areaDa(s), kx = a.w / img.width * 2, ky = a.h / img.height * 2, r = await trabalhar({ op: "estradas", ...(cor ? { cor, tol: 70 } : {}), rio }, img);
  return { ...r, caminhos: r.caminhos.filter(c => !rio || c.tipo === "estrada").map(c => ({ tipo: rio ? "rio" : c.tipo, pts: c.pts.map(([x, y]) => [a.x + (x + 0.5) * kx, a.y + (y + 0.5) * ky].map(v => Math.round(v * 10) / 10)) })) };
}
/** Cor da linha mais escura perto de um clique, para mapas com estrada de outra cor. */
export async function corEm(s, p) { const img = await imagem(s), a = areaDa(s), x = (p[0] - a.x) / a.w * img.width, y = (p[1] - a.y) / a.h * img.height, c = recorte(img, x - 6, y - 6, 13, 13, 13), d = c.getContext("2d").getImageData(0, 0, 13, 13).data, l = []; for (let i = 0; i < 169; i++) l.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); const m = [0, 1, 2].map(k => l.map(v => v[k]).sort((u, v) => u - v)[84]), dif = (v) => Math.hypot(v[0] - m[0], v[1] - m[1], v[2] - m[2]); img.close(); const t = l.sort((u, v) => dif(v) - dif(u)).slice(0, 12); return dif(t[0]) < 30 ? null : [0, 1, 2].map(k => Math.round(t.reduce((q, v) => q + v[k], 0) / t.length)); }

/** A cor do rio perto do clique: a que mais se separa do fundo em volta. Devolve { cor, forte, fraco } (o quanto ela pode variar) ou null. */
export async function corDoRio(s, p) {
  const img = await imagem(s), a = areaDa(s), x = (p[0] - a.x) / a.w * img.width, y = (p[1] - a.y) / a.h * img.height, d = recorte(img, x - 48, y - 48, 96, 96, 32).getContext("2d").getImageData(0, 0, 32, 32).data; img.close();
  const c = Array.from({ length: 1024 }, (_, i) => { const r = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; return { r, l: lab(...r), m: Math.hypot(i % 32 - 15.5, ((i / 32) | 0) - 15.5) }; }), fundo = [0, 1, 2].map(k => c.map(v => v.l[k]).sort((u, v) => u - v)[512]), dif = (l) => Math.hypot((l[0] - fundo[0]) * 0.4, l[1] - fundo[1], l[2] - fundo[2]);
  const m = c.filter(v => v.m < 4).sort((u, v) => dif(v.l) - dif(u.l)).slice(0, 4), D = dif(m[1].l); if (D < 7) return null; return { cor: [0, 1, 2].map(k => Math.round(m.reduce((q, v) => q + v.r[k], 0) / m.length)), forte: Math.min(9, D * 0.42), fraco: Math.min(14, D * 0.62) };
}

/** Linhas reconhecidas que caem quase todas na água ou fora do mapa (legenda, barra de escala) não são estradas. */
export function semSobras(caminhos, mapa) {
  const r = mapa.cel * 2.4, agua = (x, y) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => ["agua", "barreira"].includes(mapa.terrenoEm(x + i, y + j))); // estrada de beira-mar encosta na água; só sai a que está mar adentro
  return caminhos.filter(c => { if (!c.auto || c.nome || c.tipo === "rio") return true; let n = 0, ruim = 0; for (let k = 1; k < c.pts.length; k++) { const [x0, y0] = c.pts[k - 1], [x1, y1] = c.pts[k], q = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 20)); for (let t = 0; t < q; t++) { n++; if (agua(x0 + (x1 - x0) * t / q, y0 + (y1 - y0) * t / q)) ruim++; } } return ruim < n * 0.7; });
}

// ---- cidades e escala --------------------------------------------------------------------------------
const PEDE = `Este é um pedaço de um mapa de campanha de fantasia. Liste todos os lugares marcados com um símbolo (cidade, porto, capital, fortaleza, ruína, templo, ponto de interesse). Para cada um: "nome" (junte as palavras quebradas em linhas; maiúsculas e minúsculas normais, com acentos), "tipo" (cidade, porto, capital, forte, ruina, templo, local) e "ponto" [y, x] do CENTRO DO SÍMBOLO, não do nome, de 0 a 1000. Não inclua regiões, reinos, mares, rios, florestas, montanhas nem pontes. Se o nome estiver cortado na beirada da imagem, pule. Não invente nada que não esteja escrito.`;
export async function verCidades(s, avisar = () => {}, sinal) {
  const img = await imagem(s), a = areaDa(s), L = Math.max(900, Math.min(1700, img.width / 3)), A = L * 0.82, passoX = L - 260, passoY = A - 220, ps = []; for (let y = 0; ; y += passoY) { const yy = Math.min(y, Math.max(0, img.height - A)); for (let x = 0; ; x += passoX) { const xx = Math.min(x, Math.max(0, img.width - L)); ps.push([xx, yy]); if (xx + L >= img.width - 1) break; } if (yy + A >= img.height - 1) break; }
  const m = await trabalhar({ op: "mascara" }, await createImageBitmap(img)), achou = []; let feitos = 0; const fila = ps.slice(), total = ps.length;
  let parou = ""; const pulou = []; const braco = async () => { let p; while (!parou && (p = fila.shift())) { let r = null; try { r = await perguntar([foto(recorte(img, p[0], p[1], L, A, Math.round(L))), { text: PEDE }], S("ARRAY", { items: S("OBJECT", { properties: { nome: S("STRING"), tipo: S("STRING"), ponto: S("ARRAY", { items: S("INTEGER") }) }, required: ["nome", "tipo", "ponto"] }) }), { sinal }); } catch (e) { pulou.push(p); if (e.para || e.name === "AbortError") parou = e.message; }
    for (const x of r ?? []) if (x.nome?.trim() && x.ponto?.length === 2) { const px = p[0] + x.ponto[1] / 1000 * L, py = p[1] + x.ponto[0] / 1000 * A, b = Math.min(px - p[0], p[0] + L - px, py - p[1], p[1] + A - py); achou.push({ nome: x.nome.trim().slice(0, 60), tipo: x.tipo, x: px, y: py, b }); } avisar(`lendo as cidades: ${++feitos} de ${total}`); } };
  await Promise.all([braco(), braco(), braco()]);
  const norma = (t) => t.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase(), o = []; for (const c of achou.sort((p, q) => q.b - p.b)) { // a mesma cidade em dois pedaços: vale a mais longe da beirada
    const q = simboloPerto(m.M, m.W, m.H, c.x / 2, c.y / 2); if (q) { c.x = q[0] * 2 + 1; c.y = q[1] * 2 + 1; } c.certo = !!q; const n = norma(c.nome); if (!n || o.some(d => { const D = Math.hypot(d.x - c.x, d.y - c.y), k = norma(d.nome); return D < 14 || D < 160 && (k === n || k.includes(n) || n.includes(k)); })) continue; o.push(c); }
  const r = o.map(c => ({ nome: c.nome, tipo: c.tipo, certo: c.certo, x: Math.round(a.x + c.x / img.width * a.w), y: Math.round(a.y + c.y / img.height * a.h) })); img.close(); return { lista: r, faltou: pulou.length + fila.length, total, motivo: parou }; // o que já foi lido vale, mesmo que o Gemini pare no meio
}
/** Pântanos quase nunca têm cor própria; o Gemini acha pelo nome e pelo desenho. Devolve { lista: [{ nome, x0, y0, x1, y1 }], faltou }. */
export async function verPantanos(s, avisar = () => {}) {
  const img = await imagem(s), a = areaDa(s), nx = Math.max(1, Math.min(4, Math.round(img.width / 2500))), ny = Math.max(1, Math.min(4, Math.round(img.height / 2400))), w = Math.min(img.width, img.width / nx * 1.15), h = Math.min(img.height, img.height / ny * 1.15), ps = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) ps.push([Math.min(img.width - w, i * img.width / nx), Math.min(img.height - h, j * img.height / ny)]);
  const total = ps.length, o = [], norma = (t) => t.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase(); let feitos = 0, faltou = 0, motivo = "";
  const braco = async () => { let p; while (!motivo && (p = ps.shift())) { try { const r = await perguntar([foto(recorte(img, p[0], p[1], w, h, 1600)), { text: `Pedaço de um mapa de fantasia. Liste só os pântanos, charcos e brejos com nome escrito no mapa (Pântano, Charco, Brejo, Lamaçal, Atoleiro, Marsh, Swamp, Bog, Mire, Fen). Para cada um: "nome" e "caixa" [ymin, xmin, ymax, xmax] de 0 a 1000 da ÁREA do pântano desenhada junto do nome. Lista vazia se não houver nenhum.` }], S("ARRAY", { items: S("OBJECT", { properties: { nome: S("STRING"), caixa: S("ARRAY", { items: S("INTEGER") }) }, required: ["nome", "caixa"] }) }));
    for (const z of r ?? []) { if (!z.nome?.trim() || z.caixa?.length !== 4) continue; const X = (v) => a.x + (p[0] + v / 1000 * w) / img.width * a.w, Y = (v) => a.y + (p[1] + v / 1000 * h) / img.height * a.h, c = { nome: z.nome.trim(), x0: X(z.caixa[1]), y0: Y(z.caixa[0]), x1: X(z.caixa[3]), y1: Y(z.caixa[2]) }; if (c.x1 <= c.x0 || c.y1 <= c.y0 || c.x1 - c.x0 > a.w / 6 || o.some(d => norma(d.nome) === norma(c.nome) && Math.hypot(d.x0 - c.x0, d.y0 - c.y0) < a.w / 20)) continue; o.push(c); } } catch (e) { faltou++; if (e.para || e.name === "AbortError") motivo = e.message; } avisar(`procurando os pântanos: ${++feitos} de ${total}`); } };
  await Promise.all([braco(), braco(), braco()]); img.close(); return { lista: o, faltou: faltou + ps.length, motivo };
}
/** Lê a barra de escala. Devolve { milhasPorPx, texto } ou null. */
export async function verEscala(s, avisar = () => {}) {
  avisar("procurando a barra de escala…"); const img = await imagem(s), a = areaDa(s), caixa = S("ARRAY", { items: S("INTEGER") });
  const r = await perguntar([foto(recorte(img, 0, 0, img.width, img.height, 2400)), { text: "Ache a barra de escala deste mapa (a régua que mostra quilômetros ou milhas). Devolva existe (true/false) e caixa [ymin, xmin, ymax, xmax] de 0 a 1000 em volta da barra inteira com os números." }], S("OBJECT", { properties: { existe: S("BOOLEAN"), caixa }, required: ["existe", "caixa"] }));
  if (!r?.existe || r.caixa?.length !== 4) { img.close(); return null; } const [y0, x0, y1, x1] = r.caixa.map((v, i) => v / 1000 * (i % 2 ? img.width : img.height)), mx = (x1 - x0) * 0.25 + 60, my = (y1 - y0) * 0.5 + 60, X = Math.max(0, x0 - mx), Y = Math.max(0, y0 - my), w = Math.min(img.width, x1 + mx) - X, h = Math.min(img.height, y1 + my) - Y;
  avisar("medindo a barra…"); const t = await perguntar([foto(recorte(img, X, Y, w, h, 1600)), { text: "Esta é a barra de escala de um mapa. Devolva: xzero = posição horizontal (0 a 1000) da ponta onde a barra começa (o zero); xfim = posição horizontal da ponta onde a barra termina; valor = o número escrito na ponta final; unidade = km ou milhas." }], S("OBJECT", { properties: { xzero: S("INTEGER"), xfim: S("INTEGER"), valor: S("NUMBER"), unidade: S("STRING", { enum: ["km", "milhas"] }) }, required: ["xzero", "xfim", "valor", "unidade"] })); const px = (t.xfim - t.xzero) / 1000 * w / img.width * a.w; img.close();
  if (!(px > 20) || !(t.valor > 0)) return null; return { milhasPorPx: (t.unidade === "km" ? t.valor / 1.609 : t.valor) / px, texto: `${t.valor} ${t.unidade}` };
}
