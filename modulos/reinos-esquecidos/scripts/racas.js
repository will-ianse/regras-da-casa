// =============================================================================
// Reinos Esquecidos — o que aparece nas lupas da ficha (ancestralidade, herança e
// divindade). Só esconde na tela, com uma folha de estilo: nada é gravado nos compêndios.
// =============================================================================
import { ID, racaNaLista, motivoDaRaca } from "./regras.js";
import { D, ajuste, guardar } from "./dados.js";
import { packPovos } from "./povos.js";
import { pack } from "./divindades.js";

const indice = async (p, campo) => (p ? [...await p.getIndex({ fields: [campo] })] : []);
/** Tudo o que pode estar na lista: { chave, nome, uuid, tipo }. */
async function todas() {
  const f = `flags.${ID}.povo`, l = [];
  for (const [t, k] of [["a", "pf2e.ancestries"], ["h", "pf2e.heritages"]]) for (const i of await indice(game.packs.get(k), "system.slug")) l.push({ chave: `${t}:${i.system?.slug}`, nome: i.name, uuid: i.uuid, tipo: t });
  for (const i of await indice(packPovos(), f)) if (i.flags?.[ID]?.povo) l.push({ chave: `p:${i.flags[ID].povo}`, nome: i.name, uuid: i.uuid, tipo: "p" });
  return l;
}
export async function esconderNasLupas() {
  const fora = []; if (ajuste("esconderRacas")) for (const x of await todas()) if (!racaNaLista(x.chave, D.povos, D.semPar, ajuste("racasLista"))) fora.push(x.uuid);
  const sumidos = new Set(D.divindades.filter(d => d.fora).map(d => d.id)); if (sumidos.size) for (const i of await indice(pack(), `flags.${ID}.deus`)) if (sumidos.has(i.flags?.[ID]?.deus)) fora.push(i.uuid);
  let s = document.getElementById("reinos-lupas"); if (!s) { s = document.createElement("style"); s.id = "reinos-lupas"; document.head.append(s); }
  s.textContent = `${fora.length ? `${fora.map(u => `.abc-picker li[data-uuid="${u}"]`).join(",\n")} { display: none !important; }\n` : ""}.abc-picker[id*="heritage"] li[data-uuid^="Compendium.world.povos-de-faerun."] { order: -1; }`;
}
/** Mestre: caixinhas do que entra na lista. */
export async function escolherRacas() {
  const h = foundry.utils.escapeHTML, esc = ajuste("racasLista"), l = await todas(), usadas = new Set(["a:human", "a:elf", "a:dwarf", "a:gnome", "a:halfling", "a:orc"]);
  const linha = (x) => { const m = motivoDaRaca(x.chave, D.povos, D.semPar); return `<label><input type="checkbox" name="r" value="${h(x.chave)}" ${racaNaLista(x.chave, D.povos, D.semPar, esc) ? "checked" : ""}><span>${h(x.nome)}${m ? ` <small>${h(m)}</small>` : ""}</span></label>`; };
  const versateis = new Set((await indice(game.packs.get("pf2e.heritages"), "system.ancestry")).filter(i => !i.system?.ancestry).map(i => i.uuid)), por = (a, b) => a.nome.localeCompare(b.nome, "pt");
  const gr = [["Povos de Faerûn", l.filter(x => x.tipo === "p")], ["Ancestralidades do PF2e", l.filter(x => x.tipo === "a" && !usadas.has(x.chave))], ["Heranças que servem a qualquer povo", l.filter(x => x.tipo === "h" && versateis.has(x.uuid))]];
  const r = await foundry.applications.api.DialogV2.wait({ window: { title: "Raças da lista de escolha", icon: "fa-solid fa-people-group", resizable: true }, classes: ["reinos", "reinos-racas"], position: { width: 720, height: Math.min(window.innerHeight - 80, 720) }, rejectClose: false,
    content: `<p>Marcadas aparecem para escolher na ficha. Quem já tem uma raça continua com ela.</p><input type="search" name="busca" placeholder="Procurar pelo nome…" autocomplete="off">${gr.map(([t, x]) => `<h3>${t}</h3><div class="re-caixas">${x.sort(por).map(linha).join("")}</div>`).join("")}`,
    render: (ev, d) => { const el = d.element ?? ev.target.element, b = el.querySelector("[name=busca]"); b.addEventListener("input", () => { const t = b.value.trim().toLowerCase(); for (const x of el.querySelectorAll(".re-caixas label")) x.hidden = !!t && !x.innerText.toLowerCase().includes(t); }); b.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); }); },
    buttons: [{ action: "ok", label: "Guardar", icon: "fa-solid fa-check", default: true, callback: (e, b) => Object.fromEntries([...b.form.querySelectorAll("[name=r]")].map(x => [x.value, x.checked])) }, { action: "padrao", label: "Voltar ao que o módulo sugere", icon: "fa-solid fa-rotate-left" }, { action: "x", label: "Cancelar" }] });
  if (r === "padrao") return guardar("racasLista", {}); if (!r || typeof r !== "object") return;
  await guardar("racasLista", Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== racaNaLista(k, D.povos, D.semPar)))); // só o que o Mestre mudou
}
