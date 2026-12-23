// =============================================================================
// Zoom de imagens (substitui o z00m)
//  • Clique em imagens do chat, dos diários e do Livro da Casa → abre ampliada
//  • Alt + clique em qualquer outra imagem (fichas, itens, janelas)
//  • Roda do mouse: zoom no ponto do cursor • Arrastar: mover
//  • Duplo clique: alterna entre "caber na tela" e tamanho real • Esc: fechar
//  • Mestre: "Mostrar a todos" abre a mesma imagem para os jogadores
// =============================================================================

import { MODULO } from "../essencia/config.js";

const SOCKET = `module.${MODULO}`;
const AREAS_CLIQUE_SIMPLES = [
  ".chat-message .message-content",
  ".journal-page-content",
  ".journal-entry-content",
  ".journal-entry-page",
  ".rotr-livro .lv-pagina"
].join(", ");
const IGNORAR = ".ProseMirror, button, [data-action], .control-icon, #token-hud, .item-controls, .file-picker, .lv-miniaturas";

let aberto = null;
let aoEsc = null;

/** Garante que a janela (ex.: pop-out) conheça o CSS do módulo. */
function garantirEstilos(doc) {
  if (doc === document || doc.querySelector("[data-rotr-css], link[href*='rotr-sistemas-casa']")) return;
  const l = doc.createElement("link");
  l.rel = "stylesheet";
  l.href = `modules/${MODULO}/styles/rotr.css`;
  l.dataset.rotrCss = "1";
  doc.head.appendChild(l);
}

/**
 * Abre a imagem ampliada. `doc` é a janela onde ela deve aparecer: por padrão a
 * principal; num pop-out, passe o document do pop-out (ex.: elemento.ownerDocument).
 */
export function abrirImagem(src, { titulo = "", compartilhavel = true, doc = document } = {}) {
  fecharImagem();
  const win = doc.defaultView ?? window;
  garantirEstilos(doc);
  const raiz = doc.createElement("div");
  raiz.className = "rotr-zoom";
  raiz.innerHTML = `
    <div class="rz-palco"><img class="rz-img" src="${src}" alt="" draggable="false"></div>
    ${titulo ? `<div class="rz-titulo">${titulo}</div>` : ""}
    <div class="rz-barra">
      <button type="button" data-rz="menos" title="Diminuir"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
      <button type="button" data-rz="ajustar" title="Caber na tela"><i class="fa-solid fa-expand"></i></button>
      <button type="button" data-rz="real" title="Tamanho real (1:1)"><span>1:1</span></button>
      <button type="button" data-rz="mais" title="Aumentar"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
      ${game.user.isGM && compartilhavel ? `<button type="button" data-rz="mostrar" title="Mostrar a todos os jogadores"><i class="fa-solid fa-eye"></i> Mostrar a todos</button>` : ""}
      <button type="button" data-rz="fechar" title="Fechar (Esc)"><i class="fa-solid fa-xmark"></i></button>
    </div>`;
  doc.body.appendChild(raiz);

  const palco = raiz.querySelector(".rz-palco");
  const img = raiz.querySelector(".rz-img");
  const v = { escala: 1, x: 0, y: 0, ajuste: 1 };
  const aplicar = () => { img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.escala})`; };
  const ajustar = () => {
    const w = img.naturalWidth || 800, h = img.naturalHeight || 600;
    v.ajuste = Math.min((win.innerWidth * 0.92) / w, (win.innerHeight * 0.84) / h, 1.5);
    v.escala = v.ajuste; v.x = 0; v.y = 0; aplicar();
  };
  const zoomEm = (fator, cx = win.innerWidth / 2, cy = win.innerHeight / 2) => {
    const nova = Math.min(12, Math.max(0.1, v.escala * fator));
    const r = nova / v.escala;
    // mantém o ponto sob o cursor parado
    const ox = cx - win.innerWidth / 2, oy = cy - win.innerHeight / 2;
    v.x = ox - (ox - v.x) * r; v.y = oy - (oy - v.y) * r;
    v.escala = nova; aplicar();
  };
  img.addEventListener("load", ajustar, { once: true });
  if (img.complete) ajustar();

  palco.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomEm(ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX, ev.clientY); }, { passive: false });
  let arrasto = null;
  img.addEventListener("pointerdown", (ev) => { arrasto = { x: ev.clientX - v.x, y: ev.clientY - v.y }; img.setPointerCapture(ev.pointerId); img.classList.add("arrastando"); });
  img.addEventListener("pointermove", (ev) => { if (!arrasto) return; v.x = ev.clientX - arrasto.x; v.y = ev.clientY - arrasto.y; aplicar(); });
  img.addEventListener("pointerup", () => { arrasto = null; img.classList.remove("arrastando"); });
  img.addEventListener("dblclick", (ev) => {
    if (Math.abs(v.escala - v.ajuste) < 0.01) { v.escala = 1; v.x = 0; v.y = 0; aplicar(); }
    else ajustar();
    ev.stopPropagation();
  });
  palco.addEventListener("click", (ev) => { if (ev.target === palco) fecharImagem(); });
  raiz.querySelector(".rz-barra").addEventListener("click", (ev) => {
    const acao = ev.target.closest("[data-rz]")?.dataset.rz;
    if (acao === "menos") zoomEm(1 / 1.3);
    if (acao === "mais") zoomEm(1.3);
    if (acao === "ajustar") ajustar();
    if (acao === "real") { v.escala = 1; v.x = 0; v.y = 0; aplicar(); }
    if (acao === "fechar") fecharImagem();
    if (acao === "mostrar") {
      game.socket.emit(SOCKET, { tipo: "zoom-mostrar", src, titulo });
      ui.notifications.info("Imagem mostrada a todos.");
    }
  });
  aberto = raiz;
  // Esc fecha — escutado na janela onde a imagem está (principal ou pop-out)
  aoEsc = { doc, fn: (ev) => { if (ev.key === "Escape" && aberto) { fecharImagem(); ev.stopPropagation(); ev.preventDefault(); } } };
  doc.addEventListener("keydown", aoEsc.fn, true);
  win.requestAnimationFrame(() => raiz.classList.add("visivel"));
}

export function fecharImagem() {
  if (aoEsc) { aoEsc.doc.removeEventListener("keydown", aoEsc.fn, true); aoEsc = null; }
  if (!aberto) return;
  aberto.remove();
  aberto = null;
}

/** Há uma imagem ampliada aberta em alguma janela? */
export function imagemAberta() { return !!aberto?.isConnected; }

function aoClicar(ev) {
  if (ev.button !== 0) return;
  const img = ev.target.closest?.("img");
  if (!img || img.closest(".rotr-zoom") || img.closest(IGNORAR)) return;
  if (!game.settings.get(MODULO, "zoomImagens")) return;
  const r = img.getBoundingClientRect();
  if (r.width < 28 || r.height < 28) return;           // ícones pequenos
  const simples = !!img.closest(AREAS_CLIQUE_SIMPLES);
  if (!simples && !ev.altKey) return;                    // no resto, só com Alt
  if (simples && img.closest("a[href]") && !ev.altKey) return; // imagem que é link
  ev.preventDefault();
  ev.stopPropagation();
  ev.stopImmediatePropagation();
  abrirImagem(img.currentSrc || img.src, { titulo: img.alt || img.title || "", doc: img.ownerDocument });
}

export function registrarZoom() {
  game.settings.register(MODULO, "zoomImagens", {
    name: "Zoom de imagens",
    hint: "Clique em imagens do chat, dos diários e do Livro da Casa para ampliar (Alt + clique nas demais). Roda do mouse dá zoom, arrastar move, duplo clique alterna tamanho, Esc fecha. Pode substituir o módulo z00m.",
    scope: "client", config: true, type: Boolean, default: true
  });
  document.addEventListener("click", aoClicar, true);
}

export function registrarSocketZoom() {
  game.socket.on(SOCKET, (p) => { if (p?.tipo === "zoom-mostrar") abrirImagem(p.src, { titulo: p.titulo, compartilhavel: false }); });
}
