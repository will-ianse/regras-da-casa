// =============================================================================
// Olhar de perto: parar o mouse num token que não é seu mostra a imagem dele grande.
// Só mostra o que a pessoa já vê no mapa: a imagem do token; o retrato, para quem pode abrir a ficha.
// =============================================================================
import { MODULO } from "../essencia/config.js";
const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k); let caixa = null, espera = null, de = null;
const meuPersonagem = (t) => t.actor?.type === "character" || t.actor?.type === "party" || t.actor?.hasPlayerOwner;
/** Este token se mostra para mim? */
function serve(t) { const q = cfg("olharQuem"); if (q === "ninguem" || !cfg("olharLigado") || !t?.document?.texture?.src) return false; return game.user.isGM ? q === "todos" && !meuPersonagem(t) : !t.isOwner; }
function imagemDe(t) { const a = t.actor, src = t.document.texture.src, ring = t.document.ring; if (a?.img && !/default-icons|mystery-man/.test(a.img) && (game.user.isGM || a.testUserPermission(game.user, "LIMITED"))) return a.img; return ring?.enabled && ring.subject?.texture ? ring.subject.texture : src; }
const nomeDe = (t) => game.user.isGM || t.document.playersCanSeeName !== false ? t.document.name : "";
function mostrar(t) {
  esconder(); if (t.destroyed || !t.visible || !serve(t)) return; const src = imagemDe(t); de = t.id; caixa = document.createElement("div"); caixa.id = "rotr-olhar"; const video = /\.(webm|mp4|m4v)$/i.test(src);
  caixa.innerHTML = `${video ? `<video src="${h(src)}" autoplay loop muted></video>` : `<img src="${h(src)}" alt="">`}${nomeDe(t) ? `<b>${h(nomeDe(t))}</b>` : ""}`; document.body.append(caixa);
  const c = canvas.clientCoordinatesFromCanvas({ x: t.center.x + t.w / 2, y: t.center.y }), e = canvas.clientCoordinatesFromCanvas({ x: t.center.x - t.w / 2, y: t.center.y }), L = 300, x = c.x + 14 + L < innerWidth - 310 ? c.x + 14 : Math.max(8, e.x - 14 - L);
  caixa.style.left = `${x}px`; caixa.style.top = `${Math.max(8, Math.min(c.y - 150, innerHeight - 350))}px`;
}
function esconder() { clearTimeout(espera); caixa?.remove(); caixa = null; de = null; }
export function registrarOlharInit() {
  game.settings.register(MODULO, "olharQuem", { name: "Olhar de perto", hint: "Parar o mouse num token que não é seu mostra a imagem dele grande. O jogador vê só o que já aparece no mapa.", scope: "world", config: true, type: String, default: "todos", choices: { todos: "Jogadores e Mestre (o Mestre, nos tokens que não são do grupo)", jogadores: "Só os jogadores", ninguem: "Desligado" } });
  game.settings.register(MODULO, "olharLigado", { name: "Olhar de perto: na minha tela", hint: "Desligue se atrapalhar você.", scope: "client", config: true, type: Boolean, default: true, onChange: esconder });
  Hooks.on("hoverToken", (t, dentro) => { if (!dentro) { if (de === t.id || espera) esconder(); return; } esconder(); if (serve(t)) espera = setTimeout(() => { espera = null; if (t.hover) mostrar(t); }, 650); });
  for (const k of ["canvasPan", "canvasTearDown", "deleteToken", "renderTokenHUD", "controlToken"]) Hooks.on(k, esconder); document.addEventListener("pointerdown", esconder, true);
}
