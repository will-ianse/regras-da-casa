// =============================================================================
// Mapa de viagem — contas puras (sem Foundry): terreno em quadradinhos, estradas
// como rede exata, a rota mais rápida entre os pontos e onde o grupo acampa.
// =============================================================================
import { abrir as abrirGrade } from "../../../rotr-sistemas-casa/scripts/viagem/reconhecer.js";
import { aguaLarga, aguaPerto, correnteza } from "./rios.js";
/** Terrenos: fator de velocidade do PF2e (difícil = metade, muito difícil = um terço, 0 = não passa a pé). */
export const TERRENOS = {
  planicie: { nome: "Planície, campo", fator: 1, cor: "#c9d36a" },
  colina: { nome: "Colinas", fator: 1 / 2, cor: "#c79a55" },
  floresta: { nome: "Floresta", fator: 1 / 2, cor: "#3f9a4d" },
  deserto: { nome: "Deserto", fator: 1 / 2, cor: "#ecc46a" },
  neve: { nome: "Neve, gelo", fator: 1 / 2, cor: "#bfe3f5" },
  pantano: { nome: "Pântano", fator: 1 / 3, cor: "#6b7a3a" },
  montanha: { nome: "Montanhas", fator: 1 / 3, cor: "#9a8f8a" },
  selva: { nome: "Mata fechada, selva", fator: 1 / 3, cor: "#1f6b3a" },
  agua: { nome: "Água (só de barco)", fator: 0, cor: "#3c86d6", agua: true },
  barreira: { nome: "Não dá para passar", fator: 0, cor: "#d0453a" }
};
export const CAMINHOS = {
  estrada: { nome: "Estrada", cor: "#ffc24a", dica: "Anda sempre em velocidade normal." },
  trilha: { nome: "Trilha", cor: "#e08a4a", dica: "Um degrau melhor que o terreno em volta." },
  rio: { nome: "Rio ou rota de barco", cor: "#56b4ff", dica: "Só vale para quem viaja de barco." }
};
const FABRICA = Object.fromEntries(Object.entries(TERRENOS).map(([k, t]) => [k, t.fator]));
export const CLASSES = { normal: ["Normal", 1], dificil: ["Difícil", 1 / 2], muito: ["Muito difícil", 1 / 3] };
export const classeDe = (f) => Object.keys(CLASSES).find(k => Math.abs(CLASSES[k][1] - f) < 1e-6) ?? "normal";
/** O Mestre muda a classe de cada terreno: { id: "normal" | "dificil" | "muito" }. O que não estiver na lista volta ao de fábrica. */
export function ajustarTerrenos(m = {}) { for (const [k, t] of Object.entries(TERRENOS)) if (FABRICA[k]) t.fator = CLASSES[m[k]]?.[1] ?? FABRICA[k]; }
export const deFabrica = (k) => classeDe(FABRICA[k]);
const DEGRAU = (f) => f >= 1 / 2 - 1e-9 ? 1 : 1 / 2; // a trilha melhora um degrau
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Fila de prioridade (custo, nó). */
class Fila {
  c = []; n = [];
  get vazia() { return !this.c.length; }
  por(c, n) { const C = this.c, N = this.n; let i = C.length; while (i) { const p = (i - 1) >> 1; if (C[p] <= c) break; C[i] = C[p]; N[i] = N[p]; i = p; } C[i] = c; N[i] = n; }
  tirar() {
    const C = this.c, N = this.n, r = [C[0], N[0]], c = C.pop(), n = N.pop(), t = C.length; if (!t) return r;
    let i = 0; for (;;) { let f = 2 * i + 1; if (f >= t) break; if (f + 1 < t && C[f + 1] < C[f]) f++; if (C[f] >= c) break; C[i] = C[f]; N[i] = N[f]; i = f; }
    C[i] = c; N[i] = n; return r;
  }
}

/** Pinta um polígono na grade (linha a linha). */
function encher(g, W, H, pts, valor) {
  for (let y = 0; y < H; y++) {
    const xs = [], yy = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; if ((ay > yy) !== (by > yy)) xs.push(ax + (yy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); x++) g[y * W + x] = valor;
  }
}

/** Prepara o mapa. area: { x, y, w, h } da cena; base: terreno do que não foi pintado. */
export function preparar({ area, regioes = [], caminhos = [], base = "planicie", grade = null, detalhe = 400 }) {
  const cel = Math.max(area.w, area.h) / detalhe, W = Math.max(1, Math.ceil(area.w / cel)), H = Math.max(1, Math.ceil(area.h / cel));
  const nomes = Object.keys(TERRENOS), g = new Uint8Array(W * H).fill(Math.max(0, nomes.indexOf(base)));
  if (grade?.d) { const T = abrirGrade(grade.d, grade.w * grade.h), de = grade.nomes.map(n => Math.max(0, nomes.indexOf(n))); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = de[T[Math.min(grade.h - 1, Math.floor((y + 0.5) * cel / area.h * grade.h)) * grade.w + Math.min(grade.w - 1, Math.floor((x + 0.5) * cel / area.w * grade.w))]] ?? 0; } // terrenos reconhecidos; o pintado à mão fica por cima
  for (const r of regioes) encher(g, W, H, r.pts.map(([x, y]) => [(x - area.x) / cel, (y - area.y) / cel]), Math.max(0, nomes.indexOf(r.terreno)));
  const terrenoEm = (x, y) => { const i = Math.min(W - 1, Math.max(0, Math.floor((x - area.x) / cel))), j = Math.min(H - 1, Math.max(0, Math.floor((y - area.y) / cel))); return nomes[g[j * W + i]]; };
  return { area, cel, W, H, g, nomes, caminhos, terrenoEm };
}

const VIZ = []; for (const [x, y] of [[1, 0], [0, 1], [1, 1], [1, -1], [2, 1], [1, 2], [2, -1], [1, -2]]) VIZ.push([x, y], [-x, -y]);

/** A rota mais rápida que passa pelos pontos, ou null. via: "terra" | "agua" | "ar". */
export function calcularRota(m, pontos, { via = "terra", preferirEstrada = false, rio = null } = {}) {
  if (pontos.length < 2) return null;
  const pts = [pontos[0]], segs = [];
  const por = (p, s) => { const u = pts.at(-1), px = dist(u, p); if (px < 1e-6) return; pts.push(p); segs.push({ px, ...s }); };
  if (via === "ar") { for (const p of pontos.slice(1)) por(p, { fator: 1, nome: "Pelo ar", tipo: "ar" }); return { pts, segs }; }
  const { W, H, cel, area, g, nomes } = m, NC = W * H;
  const fat = nomes.map(n => via === "agua" ? (TERRENOS[n].agua ? 1 : 0) : TERRENOS[n].fator), larga = via === "agua" ? aguaLarga(m).L : null, F = (i) => larga && !larga[i] && fat[g[i]] ? (rioEm.has(i) ? 0 : 1) : fat[g[i]]; // de barco: o quadradinho de água em cima de um rio traçado é o rio, com a correnteza dele
  const rioEm = new Set(); if (larga) for (const c of m.caminhos) if (c.tipo === "rio") for (let k = 1; k < c.pts.length; k++) { const a = c.pts[k - 1], b = c.pts[k], n = Math.ceil(dist(a, b) / cel) + 1; for (let t = 0; t <= n; t++) { const x = Math.floor((a[0] + (b[0] - a[0]) * t / n - area.x) / cel), y = Math.floor((a[1] + (b[1] - a[1]) * t / n - area.y) / cel); for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (i >= 0 && j >= 0 && i < W && j < H) rioEm.add(j * W + i); } }
  const corre = larga && rio ? correnteza(m) : null;
  const centro = (i) => [area.x + (i % W + 0.5) * cel, area.y + (Math.floor(i / W) + 0.5) * cel];
  // nós das estradas, repartidas em pedaços curtos
  const pontas = new Set(), nos = [], arestas = [], liga = (a, b, c, s, c2 = c, s2 = s) => { (arestas[a] ??= []).push([b, c, s]); (arestas[b] ??= []).push([a, c2, s2]); };
  for (const [ic, c] of m.caminhos.entries()) {
    let corrido = 0;
    if ((c.tipo === "rio") !== (via === "agua")) continue;
    let ant = null;
    c.pts.forEach((p, k) => {
      const de = k ? c.pts[k - 1] : null, n = de ? Math.max(1, Math.ceil(dist(de, p) / (cel * 1.5))) : 1;
      for (let j = 1; j <= n; j++) {
        const q = de ? [de[0] + (p[0] - de[0]) * j / n, de[1] + (p[1] - de[1]) * j / n] : p, id = nos.push(q) - 1; if (larga && (!k || (k === c.pts.length - 1 && j === n))) pontas.add(id);
        if (ant !== null && corre) {
          const px = dist(nos[ant], q), h0 = corre.altura(ic, corrido), h1 = corre.altura(ic, corrido + px); corrido += px;
          const um = (desce) => { const f = desce === null ? rio.parado : desce ? rio.abaixo : rio.acima; return { fator: f, rel: f / rio.parado, nome: [c.nome, desce === null || rio.abaixo === rio.acima ? (c.nome ? "" : "Rio, água parada") : c.nome ? (desce ? "rio abaixo" : "rio acima") : desce ? "Rio abaixo" : "Rio acima"].filter(Boolean).join(", "), tipo: "rio" }; };
          const s = um(h0 === null || h1 === null || h0 === h1 ? null : h0 > h1), v = um(h0 === null || h1 === null || h0 === h1 ? null : h0 < h1); liga(ant, id, px / s.fator, s, px / v.fator, v);
        } else if (ant !== null) { const meio = [(q[0] + nos[ant][0]) / 2, (q[1] + nos[ant][1]) / 2], f = c.tipo === "trilha" ? DEGRAU(TERRENOS[m.terrenoEm(...meio)].fator) : 1; liga(ant, id, dist(nos[ant], q) / f, { fator: f, nome: c.nome || CAMINHOS[c.tipo].nome, tipo: c.tipo, terreno: m.terrenoEm(...meio) }); }
        ant = id;
      }
    });
  }
  const balde = new Map(), chave = (p) => `${Math.floor((p[0] - area.x) / cel)}|${Math.floor((p[1] - area.y) / cel)}`;
  nos.forEach((p, i) => { const k = chave(p); if (!balde.has(k)) balde.set(k, []); balde.get(k).push(i); });
  const nosPerto = (p, r) => { const o = [], n = Math.ceil(r / cel), a = Math.floor((p[0] - area.x) / cel), b = Math.floor((p[1] - area.y) / cel); for (let y = b - n; y <= b + n; y++) for (let x = a - n; x <= a + n; x++) for (const i of balde.get(`${x}|${y}`) ?? []) if (dist(nos[i], p) <= r) o.push(i); return o; };
  const celulas = (p, r) => { const o = [], a = Math.floor((p[0] - area.x) / cel), b = Math.floor((p[1] - area.y) / cel); for (let y = Math.max(0, b - r); y <= Math.min(H - 1, b + r); y++) for (let x = Math.max(0, a - r); x <= Math.min(W - 1, a + r); x++) { const i = y * W + x; if (F(i)) o.push(i); } return o; };
  const fora = preferirEstrada ? 2.5 : 1, tot = NC + nos.length + 1;
  // encruzilhadas: caminhos diferentes que se encostam
  const juntas = nos.map((p, i) => nosPerto(p, cel * (pontas.has(i) ? 2.6 : 0.8)).filter(j => j !== i)); // a linha do rio costuma parar um pouco antes da foz ou do outro rio
  for (const i of pontas) for (const j of juntas[i]) if (!juntas[j].includes(i)) juntas[j].push(i);

  for (let k = 1; k < pontos.length; k++) {
    const A = pontos[k - 1], B = pontos[k], custo = new Float64Array(tot).fill(Infinity), veio = new Int32Array(tot).fill(-1), porOnde = new Array(nos.length), FIM = tot - 1, fila = new Fila();
    const tentar = (de, para, c) => { if (c < custo[para] - 1e-9) { custo[para] = c; veio[para] = de; fila.por(c, para); return true; } return false; };
    // o ponto pode estar num lugar que não passa (porto, ilha): entra pela borda mais próxima
    const entradas = (p) => { for (const r of [1, 3, 6]) { const c = celulas(p, r), n = nosPerto(p, cel * (r + 0.6)); if (c.length || n.length) return [...c.map(i => [i, dist(centro(i), p) / F(i) * fora]), ...n.map(i => [NC + i, dist(nos[i], p) * fora])]; } return []; };
    const saida = new Map(entradas(B)), chega = entradas(A); if (!saida.size || !chega.length) return null;
    for (const [i, c] of chega) tentar(-2, i, c);
    // vão direto, sem quadradinho no meio
    if (dist(A, B) < cel * 2) tentar(-2, FIM, dist(A, B) / Math.max(1 / 3, fat[nomes.indexOf(m.terrenoEm(...A))]));
    while (!fila.vazia) {
      const [c, u] = fila.tirar(); if (c > custo[u] + 1e-9) continue; if (u === FIM) break;
      if (saida.has(u)) tentar(u, FIM, c + saida.get(u));
      if (u < NC) {
        const x = u % W, y = (u / W) | 0, fu = F(u);
        for (const [dx, dy] of VIZ) {
          const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const v = b * W + a, fv = F(v); if (!fv) continue;
          let inv = (1 / fu + 1 / fv) / 2;
          if (Math.abs(dx) + Math.abs(dy) === 3) { const p1 = F((y + Math.trunc(dy / 2)) * W + x + Math.trunc(dx / 2)), p2 = F((b - Math.trunc(dy / 2)) * W + a - Math.trunc(dx / 2)); if (!p1 || !p2) continue; inv = (1 / fu + 1 / fv + 1 / p1 + 1 / p2) / 4; }
          else if (dx && dy && (!F(y * W + a) || !F(b * W + x))) continue;
          tentar(u, v, c + Math.hypot(dx, dy) * cel * inv * fora);
        }
        for (const i of nosPerto(centro(u), cel * (larga ? 3 : 0.8))) if (!larga || pontas.has(i) || dist(centro(u), nos[i]) < cel * 0.8) tentar(u, NC + i, c + dist(centro(u), nos[i]) / fu * fora);
      } else {
        const i = u - NC, p = nos[i];
        for (const [j, cj, s] of arestas[i] ?? []) if (tentar(u, NC + j, c + cj)) porOnde[j] = s;
        for (const j of juntas[i]) if (tentar(u, NC + j, c + dist(p, nos[j]))) porOnde[j] = larga ? porOnde[i] ?? { fator: rio?.parado ?? 1, rel: 1, nome: "Rio", tipo: "rio" } : null;
        for (const v of celulas(p, pontas.has(i) ? 3 : 1)) if (tentar(u, v, c + dist(p, centro(v)) / F(v) * fora)) { /* saiu da estrada */ }
      }
    }
    if (custo[FIM] === Infinity) return null;
    const cam = []; for (let u = FIM; u !== -2; u = veio[u]) cam.push(u); cam.reverse();
    // pedaços fora da estrada são esticados em linha reta sempre que não fica mais lento
    let solto = [pts.at(-1)];
    const custoReto = (a, b) => { const d = dist(a, b), n = Math.max(1, Math.ceil(d / (cel / 2))); let s = 0; for (let t = 0; t < n; t++) { const f = fat[nomes.indexOf(m.terrenoEm(a[0] + (b[0] - a[0]) * (t + 0.5) / n, a[1] + (b[1] - a[1]) * (t + 0.5) / n))]; if (!f) return Infinity; s += d / n / f; } return s; };
    const soltar = () => {
      for (let i = 0; i < solto.length - 1;) {
        let j = i + 1, somado = custoReto(solto[i], solto[i + 1]), acum = somado;
        for (let q = i + 2; q < solto.length; q++) { acum += custoReto(solto[q - 1], solto[q]); const r = custoReto(solto[i], solto[q]); if (r < Infinity && r <= (acum === Infinity ? Infinity : acum * 1.01)) j = q; }
        // reparte pelo terreno que atravessa
        const a = solto[i], b = solto[j], n = Math.max(1, Math.ceil(dist(a, b) / (cel / 2))); let ult = null, ini = 0;
        const em = (t) => [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n];
        for (let t = 0; t <= n; t++) { const nome = t < n ? m.terrenoEm(...em(t + 0.5)) : null; if (nome === ult) continue; if (ult !== null) por(em(t), { fator: fat[nomes.indexOf(ult)] || 1, nome: via === "agua" ? "Mar ou lago" : TERRENOS[ult].nome, tipo: "fora", terreno: ult }); ult = nome; ini = t; }
        i = j;
      }
    };
    for (const u of cam) {
      if (u === FIM) { solto.push(B); continue; }
      if (u < NC) { solto.push(centro(u)); continue; }
      const s = veio[u] >= NC && veio[u] < FIM ? porOnde[u - NC] : null, p = nos[u - NC];
      if (!s) { solto.push(p); continue; }
      soltar(); por(p, s); solto = [p];
    }
    soltar();
  }
  return { pts, segs };
}

/** Distância e tempo. escala: milhas por px; mph: milhas por hora em terreno normal. Trechos seguidos iguais se juntam. */
export function resumo(rota, escala, mph) {
  const trechos = []; let mi = 0, horas = 0;
  for (const s of rota.segs) {
    const d = s.px * escala, h = mph > 0 ? d / (mph * s.fator) : 0; mi += d; horas += h;
    const u = trechos.at(-1); if (u && u.nome === s.nome && u.tipo === s.tipo && u.fator === s.fator) { u.milhas += d; u.horas += h; } else trechos.push({ nome: s.nome, tipo: s.tipo, fator: s.fator, ...(s.rel ? { rel: s.rel } : {}), milhas: d, horas: h });
  }
  return { milhas: mi, horas, trechos: enxugar(trechos) };
}
/** Lasquinhas (menos de 1% da viagem) entram no trecho vizinho, para a lista ficar curta. */
function enxugar(l) {
  const total = l.reduce((s, t) => s + t.milhas, 0), o = [];
  for (const t of l) {
    const u = o.at(-1);
    if (u && (t.milhas < total * 0.01 || u.nome === t.nome && u.tipo === t.tipo)) { u.milhas += t.milhas; u.horas += t.horas; }
    else if (u && u.milhas < total * 0.01) o[o.length - 1] = { ...t, milhas: t.milhas + u.milhas, horas: t.horas + u.horas };
    else o.push({ ...t });
  }
  return o;
}

/** Ponto da rota depois de tantas horas andando. */
export function pontoEm(rota, escala, mph, horas) {
  let h = horas; for (let i = 0; i < rota.segs.length; i++) { const s = rota.segs[i], t = s.px * escala / (mph * s.fator); if (h <= t) { const k = t ? h / t : 0, a = rota.pts[i], b = rota.pts[i + 1]; return { i, p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] }; } h -= t; }
  return { i: rota.segs.length - 1, p: rota.pts.at(-1) };
}
/** Onde cada dia de viagem termina (menos o último, que é a chegada). */
export function acampamentos(rota, escala, mph, horasDia) {
  const { horas } = resumo(rota, escala, mph), o = []; if (!(mph > 0) || horasDia >= 24) return o;
  for (let d = 1; d * horasDia < horas - 0.05 && d < 400; d++) o.push({ dia: d, p: pontoEm(rota, escala, mph, d * horasDia).p });
  return o;
}

/** O que cada terreno faz com a velocidade, no passo escolhido: [{ nome, cor, kmh, kmDia, cem (horas para 100 km), nota }]. */
export function tabelaDeTerrenos(via, mph, horasDia, rio = null) {
  const kmh = mph * 1.609, l = (nome, cor, f, nota, rel = f) => ({ nome, cor, kmh: kmh * rel, kmDia: kmh * f * horasDia, cem: f > 0 && kmh > 0 ? 100 / (kmh * f) : Infinity, nota });
  if (via === "ar") return [l("Pelo ar", "#9aa0ac", 1, "o terreno embaixo não importa")];
  if (via === "agua") return [l("Mar ou lago", TERRENOS.agua.cor, 1, "velocidade do barco"), l("Rio abaixo", CAMINHOS.rio.cor, rio?.abaixo ?? 1, "a água empurra", rio ? rio.abaixo / rio.parado : 1), l("Rio acima", "#2f6fa8", rio?.acima ?? 1, rio?.puxado ? "a água é mais forte que o barco: vai puxado da margem" : "a água segura", rio ? rio.acima / rio.parado : 1)];
  const modo = (f) => f === 1 ? "velocidade normal" : f > 0.4 ? "metade da velocidade" : f ? "um terço da velocidade" : "", o = [l("Estrada", CAMINHOS.estrada.cor, 1, "velocidade normal em qualquer terreno")];
  for (const t of Object.values(TERRENOS)) if (t.fator) o.push({ id: Object.keys(TERRENOS).find(k => TERRENOS[k] === t), ...l(t.nome, t.cor, t.fator, modo(t.fator)), trilha: DEGRAU(t.fator) > t.fator ? kmh * DEGRAU(t.fator) : 0 }); return o;
}

/** Diminui os pontos de uma linha sem mudar o desenho. */
export function simplificar(pts, eps) {
  if (pts.length < 3) return pts; const fica = new Uint8Array(pts.length); fica[0] = fica[pts.length - 1] = 1; const pilha = [[0, pts.length - 1]];
  while (pilha.length) { const [a, b] = pilha.pop(), [x0, y0] = pts[a], [x1, y1] = pts[b], L = Math.hypot(x1 - x0, y1 - y0); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = L ? Math.abs((x1 - x0) * (y0 - pts[i][1]) - (x0 - pts[i][0]) * (y1 - y0)) / L : Math.hypot(pts[i][0] - x0, pts[i][1] - y0); if (d > m) { m = d; k = i; } } if (m > eps) { fica[k] = 1; pilha.push([a, k], [k, b]); } }
  return pts.filter((_, i) => fica[i]);
}

/**
 * Segue uma linha do desenho (estrada, rio) de a até b. img: { data, width, height }; pontos em px da imagem.
 * O clique costuma cair em cima da bolinha da cidade: as cores que destoam do fundo em volta dos dois pontos
 * são candidatas, e fica a que liga um ao outro com menos falha.
 */
export function seguirLinha(img, a, b) {
  const { data: D, width: W, height: H } = img, lim = (v, m) => Math.min(m - 1, Math.max(0, Math.round(v)));
  const dif = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), cor = (i) => [D[i * 4], D[i * 4 + 1], D[i * 4 + 2]];
  const A = [lim(a[0], W), lim(a[1], H)], B = [lim(b[0], W), lim(b[1], H)], ini = A[1] * W + A[0], fim = B[1] * W + B[0];
  const emVolta = ([x0, y0]) => {
    const R = 34, l = []; for (let y = Math.max(0, y0 - R); y <= Math.min(H - 1, y0 + R); y++) for (let x = Math.max(0, x0 - R); x <= Math.min(W - 1, x0 + R); x++) if (Math.hypot(x - x0, y - y0) <= R) l.push(cor(y * W + x));
    const fundo = [0, 1, 2].map(k => l.map(c => c[k]).sort((p, q) => p - q)[l.length >> 1]), g = [];
    const m = new Map(); for (const c of l) { if (dif(c, fundo) < 32) continue; const k = c.map(v => v >> 4).join(); const u = m.get(k) ?? { n: 0, s: [0, 0, 0] }; u.n++; c.forEach((v, i) => { u.s[i] += v; }); m.set(k, u); }
    for (const u of [...m.values()].sort((p, q) => q.n - p.n)) { const c = u.s.map(v => v / u.n), v = g.find(x => dif(x.c, c) < 30); if (v) v.n += u.n; else g.push({ c, n: u.n }); }
    return g.filter(x => x.n > 4);
  };
  const ga = emVolta(A), gb = emVolta(B), par = ga.map(x => ({ c: x.c, n: Math.min(x.n, Math.max(0, ...gb.filter(y => dif(x.c, y.c) < 45).map(y => y.n))) })).filter(x => x.n > 0).sort((p, q) => q.n - p.n).slice(0, 5);
  const cores = (par.length ? par : [...ga.slice(0, 2), ...gb.slice(0, 2)]).map(x => x.c); if (!cores.length) return [a, b];
  let melhor = null;
  for (const c0 of cores) {
    const custo = new Float64Array(W * H).fill(Infinity), veio = new Int32Array(W * H).fill(-1), fila = new Fila(), teto = melhor?.custo ?? Infinity;
    const peso = (i) => { const x = D[i * 4] - c0[0], y = D[i * 4 + 1] - c0[1], z = D[i * 4 + 2] - c0[2]; return 1 + Math.min(30, (x * x + y * y + z * z) / 260); };
    custo[ini] = 0; fila.por(0, ini);
    while (!fila.vazia) {
      const [c, u] = fila.tirar(); if (u === fim || c > teto) break; if (c > custo[u]) continue; const x = u % W, y = (u / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const p = x + dx, q = y + dy; if (p < 0 || q < 0 || p >= W || q >= H) continue; const v = q * W + p, n = c + peso(v) * (dx && dy ? 1.414 : 1); if (n < custo[v]) { custo[v] = n; veio[v] = u; fila.por(n, v); } }
    }
    if (custo[fim] < teto) melhor = { custo: custo[fim], veio };
  }
  const o = []; for (let u = fim; u !== -1; u = melhor.veio[u]) o.push([u % W + 0.5, ((u / W) | 0) + 0.5]);
  // sem linha para seguir (quase tudo falha): vai reto
  if (melhor.custo > Math.hypot(A[0] - B[0], A[1] - B[1]) * 14) return [a, b];
  return simplificar(o.reverse(), 1.2);
}
export const milhasTxt = (mi) => { const f = (v) => v >= 20 ? Math.round(v).toLocaleString("pt-BR") : (Math.round(v * 10) / 10).toLocaleString("pt-BR"); return `${f(mi * 1.609)} km (${f(mi)} mi)`; };

/** A viagem dia a dia. seguras(i): horas do dia i antes de cansar. parar: descansa em vez de seguir cansado. → [{ h, seguras, cansado }] */
export function jornada({ horas, horasDia, seguras = () => 24, parar = false }) {
  const o = []; let falta = horas; for (let i = 0; i < 400 && falta > 0.01; i++) { const s = seguras(i), h = Math.min(falta, parar ? Math.min(horasDia, s) : horasDia); if (!(h > 0)) break; o.push({ h, seguras: s, cansado: h > s + 1e-6 }); falta -= h; } return o;
}
/** Onde cada dia da jornada termina (menos a chegada). */
export function paradas(rota, escala, mph, dias) { let t = 0; return dias.slice(0, -1).map((d, i) => ({ dia: i + 1, p: pontoEm(rota, escala, mph, t += d.h).p, ...(d.cansado ? { cansado: true } : {}) })); }
/** O terreno e o caminho que mais aparecem entre duas horas da viagem. */
export function trechoEntre(rota, escala, mph, de, ate) {
  const n = {}, c = {}; let t = 0; for (const s of rota.segs) { const h = s.px * escala / (mph * s.fator), d = Math.min(ate, t + h) - Math.max(de, t); if (d > 0) { if (s.terreno) n[s.terreno] = (n[s.terreno] ?? 0) + d; c[s.tipo] = (c[s.tipo] ?? 0) + d; } t += h; if (t >= ate) break; }
  const m = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; return { terreno: m(n), caminho: m(c) };
}
/** Quantas milhas da rota ficaram para trás em tantas horas de viagem. */
export function caminhado(rota, escala, mph, horas) { let t = 0, m = 0; for (const s of rota.segs) { const mi = s.px * escala, h = mi / (mph * s.fator); if (t + h >= horas) return m + (h > 0 ? mi * (horas - t) / h : 0); t += h; m += mi; } return m; }
