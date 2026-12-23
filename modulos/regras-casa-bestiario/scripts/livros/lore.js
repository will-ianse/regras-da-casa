// =============================================================================
// Livros — os textos: lore de dados/livros-lore.json (por livro, capítulo e cenário)
// ou o que o Mestre escreveu no criador. Também conta ao bestiário o que os livros dizem.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { secaoDoCenario, secaoVazia, lerTexto, chaveEstudo } from "./regras.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
let textos = null; const marcas = new Map();
export const cenario = () => { try { return game.settings.get(MODULO, "livrosCenario") || "golarion"; } catch { return "golarion"; } };

/** Os livros deste módulo e os de outros módulos ligados que tragam no module.json: flags["rotr-sistemas-casa"].livros = { livros, textos } */
export const fontesDeLivros = () => [{ mod: "regras-casa-bestiario", livros: "dados/livros.json", textos: "dados/livros-lore.json" }, ...game.modules.filter(m => m.active && m.id !== "regras-casa-bestiario" && m.flags?.[MODULO]?.livros?.livros).map(m => ({ mod: m.id, ...m.flags[MODULO].livros }))];

export async function carregarTextos() {
  const juntos = {};
  for (const f of fontesDeLivros()) {
    if (!f.textos) continue;
    try { Object.assign(juntos, (await (await fetch(`modules/${f.mod}/${f.textos}?v=${game.modules.get(f.mod)?.version}`)).json()).livros); } catch (e) { console.warn(`rotr | textos dos livros de ${f.mod}`, e); }
  }
  textos = juntos;
  for (const [id, b] of Object.entries(textos)) for (const cap of Object.keys(b.caps ?? {})) marcas.set(chaveEstudo(id, cap), { id, cap });
}
/** Seção do prefácio (cap = null) ou de um capítulo, já no cenário da mesa. `l` = flag do livro. */
export function textoDe(l, cap = null) {
  const meu = cap ? l?.caps?.find(c => c.id === cap)?.lore : l?.pre;
  if (typeof meu === "string") return lerTexto(meu);
  const b = textos?.[l?.id]; return secaoDoCenario(cap ? b?.caps?.[cap] : b?.pre ?? textos?.[b?.base]?.pre, cenario());
}
export function autorDe(l) {
  if (typeof l?.autor === "string") return l.autor;
  const b = textos?.[l?.id], a = b?.autor && Object.keys(b.autor).length ? b.autor : textos?.[b?.base]?.autor;
  return a?.[cenario() === "faerun" ? "F" : "G"] ?? a?.["*"] ?? "";
}
export function htmlDaSecao(sec, { curto = false } = {}) {
  if (secaoVazia(sec)) return "";
  const t = curto ? (sec.t ?? []).slice(0, 1) : sec.t ?? [];
  let h = t.map(x => (x[1].startsWith("§ ") ? `<h4 class="tm-sub">${esc(x[1].slice(2))}</h4>` : `<p>${esc(x[1])}</p>`)).join("");
  if (curto) return h;
  if (sec.a) h += `<h4>Acontecimentos</h4><ul class="tm-datas">${sec.a.map(x => `<li>${x[2] ? `<b>${esc(x[2])}</b>` : ""}<span>${esc(x[1])}</span></li>`).join("")}</ul>`;
  if (sec.r) h += `<h4>Relatos</h4>${sec.r.map(x => `<blockquote>${esc(x[1])}${x[2] ? `<cite>${esc(x[2])}</cite>` : ""}</blockquote>`).join("")}`;
  if (sec.n) h += `<aside class="tm-nota"><b><i class="fa-solid fa-circle-info"></i> Para o jogador</b>${sec.n.map(x => `<p>${esc(x[1])}</p>`).join("")}</aside>`;
  return h;
}
/** Para a aba Saber do bestiário: o que dizem os livros em que o grupo leu sobre a criatura. */
export async function saberDosLivros(e) {
  const out = [];
  for (const m of e?.lidoEm ?? []) {
    const r = marcas.get(m), b = r && textos[r.id];
    if (b) { const html = htmlDaSecao(secaoDoCenario(b.caps[r.cap], cenario())); if (html) out.push({ titulo: (cenario() === "faerun" && b.nf) || b.n || "", capitulo: b.cn?.[Number(r.cap.slice(1)) - 1] ?? "", html }); continue; }
    for (const d of game.packs.get("world.livros-da-casa")?.contents ?? []) {
      const l = d.getFlag(MODULO, "livro"), c = l?.caps?.find(x => chaveEstudo(l.id, x.id) === m), html = c && htmlDaSecao(textoDe(l, c.id));
      if (html) out.push({ titulo: d.name, capitulo: c.nome, html });
    }
  }
  return out;
}
