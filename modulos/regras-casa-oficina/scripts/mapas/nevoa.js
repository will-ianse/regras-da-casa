// =============================================================================
// Névoa da cena: o que os jogadores ainda não viram aparece preto (Foundry), numa
// textura neutra, ou com o próprio mapa apagado. Feita na memória de cada
// navegador, sem arquivo. Escolha por cena, na flag "nevoa".
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { fundo, novoCanvas } from "../../../rotr-sistemas-casa/scripts/mapas/fundo.js";

export const NEVOA_PADRAO = { tipo: "preto", luz: 30, borrao: 4 };
export const nevoaDe = (cena) => ({ ...NEVOA_PADRAO, ...(cena?.getFlag(MODULO, "nevoa") ?? {}) });
let folha = null, textura = null;

/** Textura neutra: pergaminho escuro com manchas; se repete sem emenda. */
function pintarNeutra(c, n) {
  const S = 512; c.width = c.height = S; const g = c.getContext("2d");
  let s = 7; const ale = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = `hsl(32 18% ${n.luz * 0.42}%)`; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const x = ale() * S, y = ale() * S, r = 20 + ale() * 95, claro = ale() > 0.5;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const m = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      m.addColorStop(0, claro ? `hsl(34 22% ${n.luz * 0.8}% / .16)` : "hsl(28 25% 3% / .2)"); m.addColorStop(1, "transparent");
      g.fillStyle = m; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
}
function pintar(n) {
  folha ??= novoCanvas(1, 1);
  if (n.tipo === "textura") return pintarNeutra(folha, n);
  const f = fundo(); if (!f) return;
  const k = Math.min(1, 1400 / Math.max(f.larg, f.alt)); folha.width = Math.round(f.larg * k); folha.height = Math.round(f.alt * k);
  const g = folha.getContext("2d"); g.filter = `grayscale(0.8) sepia(0.3) brightness(${n.luz / 100}) blur(${n.borrao}px)`;
  g.drawImage(f.img, 0, 0, folha.width, folha.height); g.filter = "none";
}

/** Encaixa a folha: o mapa apagado bem em cima do mapa; a neutra repetida na cena toda. */
function encaixar(n) {
  const v = canvas.visibility, o = v?.visibilityOverlay, u = v?.filter?.uniforms; if (!o || !u) return;
  if (n.tipo === "mapa") {
    const f = fundo(); if (!f) return;
    o.anchor.set(0); o.scale.set(1); o.position.set(f.x, f.y); o.width = f.larg; o.height = f.alt; u.dimensions = [f.larg, f.alt, f.larg, f.alt];
  } else {
    const d = canvas.dimensions; o.anchor.set(0); o.scale.set(1); o.position.set(0, 0); o.width = d.width; o.height = d.height; u.dimensions = [d.width, d.height, 512, 512];
  }
  u.backgroundColor = [1, 1, 1]; // a cor de fundo da cena não escurece a névoa
}

/** Muda a névoa que já está na tela sem redesenhar a cena (enquanto o Mestre mexe). */
export function preverNevoa(n) { if (!textura || !canvas.visibility?.visibilityOverlay) return; try { pintar(n); textura.baseTexture.setRealSize(folha.width, folha.height); textura.update(); encaixar(n); } catch (e) { console.warn("rotr | névoa", e); } }

export function registrarNevoa() {
  Hooks.on("canvasDraw", () => {
    textura = null; const n = nevoaDe(canvas.scene); if (n.tipo === "preto" || canvas.level?.fog?.src) return;
    folha = novoCanvas(8, 8); folha.getContext("2d").fillRect(0, 0, 8, 8); // o fundo ainda não está na tela: pinta no canvasReady
    textura = PIXI.Texture.from(folha, { mipmap: PIXI.MIPMAP_MODES.OFF }); textura.baseTexture.wrapMode = PIXI.WRAP_MODES[n.tipo === "mapa" ? "CLAMP" : "REPEAT"];
    canvas.sceneTextures.fogOverlay = textura;
  });
  Hooks.on("canvasReady", () => { if (textura) preverNevoa(nevoaDe(canvas.scene)); });
  Hooks.on("updateScene", (cena, d) => {
    const m = d.flags?.[MODULO]; if (!m || !("nevoa" in m) || cena.id !== canvas.scene?.id) return;
    const n = nevoaDe(cena); if ((n.tipo === "preto") !== !textura || (textura && textura.baseTexture.wrapMode !== PIXI.WRAP_MODES[n.tipo === "mapa" ? "CLAMP" : "REPEAT"])) canvas.draw(); else preverNevoa(n);
  });
}
