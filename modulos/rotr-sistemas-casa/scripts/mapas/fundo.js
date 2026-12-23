// Oficina de mapas — acesso à imagem de fundo da cena aberta (para névoa, balde, ímã e remendo).
let cache = null; // { chave, dados } do desenho reduzido

/** Onde o fundo está na cena e a imagem dele: { img, w, h, x, y, larg, alt } ou null. */
export function fundo() {
  const b = canvas.primary?.background, t = b?.texture?.baseTexture, img = t?.resource?.source;
  if (!img || !t.realWidth) return null;
  return { img, w: t.realWidth, h: t.realHeight, x: b.position.x - b.width * (b.anchor?.x ?? 0), y: b.position.y - b.height * (b.anchor?.y ?? 0), larg: b.width, alt: b.height };
}

export const novoCanvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** Pixels do desenho reduzidos: { data, width, height, k (px da imagem reduzida por px da cena), x, y }. */
export function pixels(maximo = 1600) {
  const f = fundo(); if (!f) return null;
  const chave = `${canvas.scene.id}|${canvas.primary.background.texture.baseTexture.uid}`;
  if (cache?.chave === chave) return cache.dados;
  const k = Math.min(1, maximo / Math.max(f.larg, f.alt)), c = novoCanvas(f.larg * k, f.alt * k), g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high"; g.drawImage(f.img, 0, 0, c.width, c.height);
  const { data, width, height } = g.getImageData(0, 0, c.width, c.height); // imagem de site que não deixa ler: dá erro aqui
  cache = { chave, dados: { data, width, height, k, x: f.x, y: f.y } };
  return cache.dados;
}

/** Pedaço do desenho (retângulo da cena) na resolução original. */
export function recorte(r) {
  const f = fundo(); if (!f) return null;
  const kx = f.w / f.larg, ky = f.h / f.alt, c = novoCanvas(r.w * kx, r.h * ky);
  const g = c.getContext("2d"); g.drawImage(f.img, (r.x - f.x) * kx, (r.y - f.y) * ky, r.w * kx, r.h * ky, 0, 0, c.width, c.height);
  return c;
}
