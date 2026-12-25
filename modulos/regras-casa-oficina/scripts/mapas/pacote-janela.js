// Pacote do mapa — as duas janelas: levar e trazer. Entram pela aba Cenas e pela Oficina de mapas.
import { ligada } from "../../../rotr-sistemas-casa/scripts/partes.js";
import { resumo, montar, baixar, abrir, trazer, diariosDa } from "./pacote.js";
import { pesadoDe, mb } from "./pesado.js";
const D = () => foundry.applications.api.DialogV2, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), n = (q, um, mais) => `${q} ${q === 1 ? um : mais}`;
let ocupado = false;
async function trabalhar(texto, fn) {
  if (ocupado) return ui.notifications.warn("Já estou trabalhando num pacote. Espere terminar."); ocupado = true;
  const aviso = ui.notifications.info(`${texto}…`, { permanent: true, progress: true }); let i = 0; const diz = (t) => aviso.update?.({ message: `${texto}: ${t}`, pct: Math.min(0.95, ++i / 26) });
  try { return await fn(diz); } catch (e) { console.error("rotr | pacote do mapa", e); ui.notifications.error(`Pacote do mapa: ${e.message}`); return null; } finally { ocupado = false; ui.notifications.remove?.(aviso); }
}
export async function levarMapa(cena = canvas.scene) {
  if (!game.user.isGM || !cena) return; const r = await resumo(cena), leve = !!pesadoDe(cena), ds = diariosDa(cena);
  const op = await D().wait({ window: { title: "Levar para outra mesa", icon: "fa-solid fa-suitcase" }, classes: ["rotr-dlg"], position: { width: 500 }, rejectClose: false,
    content: `<p>Um arquivo .zip com a cena <b>${h(cena.name)}</b>, para outro Mestre abrir na mesa dele.</p><ul><li>${n(r.imagens, "imagem", "imagens")}, ${mb(r.bytes)}</li>${r.lugares ? `<li>${n(r.lugares, "lugar marcado", "lugares marcados")}, com estradas e terrenos</li>` : ""}${ds.map(j => `<li>Diário <b>${h(j.name)}</b>, ${n(j.pages.size, "página", "páginas")}</li>`).join("")}</ul>
      ${ds.length ? `<label class="rotr-marca"><input type="checkbox" name="segredos" checked> Levar também os textos que só o Mestre lê</label>` : ""}${leve && r.original ? `<label class="rotr-marca"><input type="checkbox" name="original"> Levar a imagem original (mais ${mb(r.original)}). Sem ela o mapa funciona igual, com os pedaços nítidos</label>` : ""}
      ${!leve && r.bytes > 20e6 ? `<p class="hint">Este mapa é pesado. Se usar "Aliviar" na Oficina de mapas antes, o pacote fica menor e abre mais rápido.</p>` : ""}${r.tokens ? `<p class="hint">Os tokens ficam aqui: as fichas deles não vão no pacote.</p>` : ""}${r.faltam.length ? `<p class="hint">Não achei ${n(r.faltam.length, "arquivo", "arquivos")}, e o mapa vai sem: ${h(r.faltam.slice(0, 3).join(", "))}</p>` : ""}${r.modulos.length ? `<p class="hint">Usa imagens de outros módulos, que não vão junto: ${h(r.modulos.join(", "))}.</p>` : ""}<p class="hint">Se a imagem é de um livro ou de outro artista, passe direto para quem vai usar, sem publicar.</p>`,
    buttons: [{ action: "ok", label: "Fazer o pacote", icon: "fa-solid fa-box", default: true, callback: (e, b) => { const f = b.form.elements; return { segredos: f.segredos?.checked ?? true, original: f.original?.checked ?? false }; } }, { action: "x", label: "Cancelar", callback: () => null }] });
  if (!op || typeof op !== "object") return; const p = await trabalhar("Fazendo o pacote", (diz) => montar(cena, op, diz)); if (!p) return; baixar(p); ui.notifications.info(`Pacote pronto: ${p.nome}, ${mb(p.blob.size)}. O navegador guarda na pasta de downloads.`); return p;
}
export async function receberPacote(arquivo) {
  const x = await trabalhar("Abrindo o pacote", () => abrir(arquivo)); if (!x) return null; const { p, jaTem } = x, tem = jaTem.cena || jaTem.diarios.length, bytes = p.arquivos.reduce((s, a) => s + (a.bytes ?? 0), 0), lug = p.cena.flags?.["rotr-sistemas-casa"]?.viagem?.lugares?.length ?? 0;
  const modo = await D().wait({ window: { title: "Trazer mapa", icon: "fa-solid fa-suitcase" }, classes: ["rotr-dlg"], position: { width: 500 }, rejectClose: false,
    content: `<p>Cena <b>${h(p.nome)}</b>${p.feito ? ` <small>(feito em ${h(p.feito.split("-").reverse().join("/"))})</small>` : ""}</p><ul><li>${n(p.arquivos.length, "arquivo", "arquivos")}, ${mb(bytes)}</li>${lug ? `<li>${n(lug, "lugar marcado", "lugares marcados")}</li>` : ""}${p.diarios.map(d => `<li>Diário <b>${h(d.name)}</b>, ${n(d.pages?.length ?? 0, "página", "páginas")}</li>`).join("")}</ul>
      ${lug && !ligada("viagem") ? `<p class="hint">Para ver os pinos e as estradas, ligue o módulo do Grupo (parte "Mapa de viagem").</p>` : ""}${x.faltaModulo.length ? `<p class="hint">Algumas imagens são de módulos que esta mesa não tem: ${h(x.faltaModulo.join(", "))}.</p>` : ""}
      ${tem ? `<p><b>Este mapa já está nesta mesa.</b> "Trocar" apaga o daqui (${h([jaTem.cena && `a cena ${jaTem.cena.name}`, ...jaTem.diarios.map(d => `o diário ${d.name}`)].filter(Boolean).join(", "))}), com o que você mudou nele, e põe o do pacote. "Cópia" deixa os dois.</p>` : ""}`,
    buttons: [...(tem ? [{ action: "copia", label: "Trazer como cópia", icon: "fa-solid fa-copy", default: true, callback: () => "copia" }, { action: "trocar", label: "Trocar", icon: "fa-solid fa-rotate", callback: () => "trocar" }] : [{ action: "novo", label: "Trazer", icon: "fa-solid fa-check", default: true, callback: () => "novo" }]), { action: "x", label: "Cancelar", callback: () => null }] });
  if (!["novo", "trocar", "copia"].includes(modo)) return null; const r = await trabalhar("Trazendo o mapa", (diz) => trazer(x, modo, diz)); if (!r) return null;
  ui.notifications.info(`Mapa trazido: ${r.cena.name}. Está na aba Cenas, escondido dos jogadores até você ativar.${r.tirados ? " Tirei ações automáticas de regiões que rodavam código." : ""}`); return r;
}
export function trazerMapa() { if (!game.user.isGM) return; const i = document.createElement("input"); i.type = "file"; i.accept = ".zip"; i.addEventListener("change", () => { if (i.files[0]) receberPacote(i.files[0]); }); i.click(); }
export function registrarPacote() {
  Hooks.on("getSceneContextOptions", (_a, l) => l.push({ label: "Levar para outra mesa", icon: "fa-solid fa-suitcase", visible: (li) => game.user.isGM && !!game.scenes.get(li.dataset.entryId), onClick: (_e, li) => levarMapa(game.scenes.get(li.dataset.entryId)) }));
  Hooks.on("renderSceneDirectory", (app, el) => { if (!game.user.isGM || app.collection !== game.scenes) return; const l = el.querySelector(".directory-header .header-actions"); if (!l || l.querySelector(".rotr-trazer")) return; const b = document.createElement("button"); b.type = "button"; b.className = "rotr-trazer"; b.innerHTML = `<i class="fa-solid fa-suitcase"></i><span>Trazer mapa</span>`; b.addEventListener("click", trazerMapa); l.append(b); });
}
