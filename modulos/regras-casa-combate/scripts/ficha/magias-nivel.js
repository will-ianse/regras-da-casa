// Contagem de magias: em que nível cada magia do repertório (ou do livro) foi escolhida, e as trocas de cada nível.
// O registro é sozinho: a magia nova ocupa a vaga do nível, e apagar uma antiga e pôr outra do mesmo ranque vira a troca do nível.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { vagasPorNivel, vagasDoLivro, distribuir, niveisPossiveis, mudarNivel, anotarTrocas } from "./magias-regras.js";
import { dadosDe, nivelANivel, guardado, gravar } from "./magias.js";
import { ehDoDia, simples } from "./magias-livro.js";

const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), pt = (n) => game.modules.get(MODULO)?.api?.traducao?.nome?.(n) ?? n;
const RQ = (r) => r ? `${r}º` : "Truques";
/** A lista da classe com repertório ou livro, as vagas de cada nível e as magias. null quando a classe prepara da lista inteira. */
function contexto(a, d = dadosDe(a)) {
  const l = d.listas.find(l => l.origem?.id === "classe" && (l.magias || l.livro)); if (!l) return null; const n = nivelANivel(a), livro = !!l.livro; if (!n.length || !livro && n.some(x => !x.m)) return null;
  const vagas = livro ? vagasDoLivro(n.map(x => x.livro)) : vagasPorNivel(n.map(x => x.m)); if (!livro) for (const f of l.fora) if (f.q > 0 && f.t !== "espaco") for (let k = 0; k < f.q; k++) vagas.push({ nivel: 0, r: f.r });
  return { l, livro, vagas, magias: l.magiasDaFicha.map(simples), est: guardado(a) };
}
let abertos = false;
export function niveisHtml(a, d, pode) {
  const c = contexto(a, d); if (!c) return ""; const { vagas, sobra } = distribuir(c.vagas, c.magias, c.est.quando), nome = new Map(c.magias.map(m => [m.id, m])), niveis = [...new Set(vagas.map(v => v.nivel))].sort((x, y) => (x || 99) - (y || 99));
  const uma = (v) => { const m = nome.get(v.id), ns = niveisPossiveis(c.vagas, m.r).filter(Boolean); return `<span class="rmg-magia">${h(pt(m.nome))}${c.livro && m.r ? ` <small>${m.r}º</small>` : ""}${pode && v.nivel && ns.length > 1 ? `<select data-mg-quando="${m.id}" aria-label="Nível em que ${h(m.nome)} foi escolhida" data-tooltip="Nível em que foi escolhida">${ns.map(n => `<option value="${n}" ${n === v.nivel ? "selected" : ""}>nv ${n}</option>`).join("")}</select>` : ""}</span>`; };
  const linha = (n) => {
    const l = vagas.filter(v => v.nivel === n), rs = c.livro ? [[0, l.filter(v => v.r === 0)], [null, l.filter(v => v.r === null)]] : [...new Set(l.map(v => v.r))].map(r => [r, l.filter(v => v.r === r)]), tr = Object.entries(c.est.trocas).filter(([, t]) => t.nivel === n);
    const grupos = rs.filter(([, g]) => g.length).map(([r, g]) => { const cheias = g.filter(v => v.id), f = g.length - cheias.length; return `<div><i>${r === null ? "Magias" : RQ(r)}</i> ${cheias.map(uma).join(" ")}${f ? ` <em>${f === 1 ? "falta" : "faltam"} ${f}</em>` : ""}</div>`; }).join("");
    return `<li><b>${n ? `Nível ${n}` : "Por fora"}</b>${grupos}${tr.map(([id, t]) => `<div class="rmg-troca"><i class="fa-solid fa-right-left"></i> Troca: saiu ${h(pt(t.saiu))}, entrou ${h(pt(t.entrou))}${pode ? ` <a data-mg-troca="${h(id)}" role="button" tabindex="0" data-tooltip="Apagar esta anotação" aria-label="Apagar esta anotação"><i class="fa-solid fa-xmark"></i></a>` : ""}</div>`).join("")}${tr.length > 1 ? `<div class="rp-nota">A classe dá 1 troca por nível. As outras contam como retreino.</div>` : ""}</li>`;
  };
  const saiu = Object.entries(c.est.saidas).map(([id, s]) => `<p class="rmg-saiu"><i class="fa-solid fa-right-left"></i> Saiu <b>${h(pt(s.nome))}</b>. Ponha outra magia ${s.r ? `de ${s.r}º ranque` : "(truque)"} no lugar para fechar a troca.${pode ? ` <a data-mg-saida="${h(id)}" role="button" tabindex="0">Não foi troca</a>` : ""}</p>`).join("");
  const resto = sobra.map(id => nome.get(id)).map(m => `${h(pt(m.nome))} (${m.r ? `${m.r}º` : "truque"})`).join(", ");
  return `${saiu}<details class="rmg-ganhos rmg-niveis" ${abertos ? "open" : ""}><summary>Magias por nível</summary><ol>${niveis.map(linha).join("")}</ol>${resto ? `<p class="rp-nota"><b>${c.livro ? "Aprendidas à parte:" : "Sem vaga no nível:"}</b> ${resto}.</p>` : ""}${c.livro ? "" : `<p class="rp-nota">Ao subir de nível, dá para trocar 1 magia por outra do mesmo ranque. Apague a antiga e ponha a nova: a troca fica anotada sozinha.</p>`}</details>`;
}
export function mudaNivel(a, _d, t) {
  const id = t.dataset.mgQuando; if (!id) return null; const c = contexto(a), m = c?.magias.find(m => m.id === id); if (!m) return null; return gravar(a, { quando: mudarNivel(distribuir(c.vagas, c.magias, c.est.quando), id, m.r, Number(t.value)) });
}
export function cliqueNivel(a, e) {
  const t = e.target.closest("[data-mg-troca]")?.dataset.mgTroca, s = e.target.closest("[data-mg-saida]")?.dataset.mgSaida, f = guardado(a); if (t) { const trocas = { ...f.trocas }; delete trocas[t]; return gravar(a, { trocas }); } if (s) { const saidas = { ...f.saidas }; delete saidas[s]; return gravar(a, { saidas }); } return null;
}
// ---- o registro sozinho -------------------------------------------------------------------------------------
const filas = new Map();
function chegou(item, tipo, quem) {
  const a = item.actor; if (quem !== game.user.id || a?.type !== "character" || a.pack || item.type !== "spell" || item.isFocusSpell || item.isRitual || ehDoDia(item)) return; const lista = item.system.location?.value; if (!lista || !a.items.has(lista)) return; // a lista inteira foi apagada
  const f = filas.get(a.uuid) ?? { a, l: [], t: 0 }; f.l.push({ tipo, lista, ...simples(item) }); clearTimeout(f.t); f.t = setTimeout(() => { filas.delete(a.uuid); anotar(a, f.l).catch(e => console.error("rotr | magias por nível", e)); }, 400); filas.set(a.uuid, f);
}
async function anotar(a, eventos) {
  const c = contexto(a); if (!c) return; const l = eventos.filter(e => e.lista === c.l.id), sairam = l.filter(e => e.tipo === "sai" && !c.magias.some(m => m.id === e.id)), entraram = l.filter(e => e.tipo === "entra" && c.magias.some(m => m.id === e.id)).map(e => e.id); if (!sairam.length && !entraram.length) return;
  const muitas = sairam.length > 3, r = anotarTrocas(c.est, { vagas: c.vagas, lista: c.magias, sairam: muitas ? [] : sairam, entraram, nivel: a.level, livro: c.livro }); await gravar(a, r); // mais de três de uma vez é faxina, não troca
  for (const [id, t] of Object.entries(r.trocas)) if (!c.est.trocas[id]) ui.notifications.info(`Troca de magia anotada no nível ${t.nivel}: saiu ${pt(t.saiu)}, entrou ${pt(t.entrou)}.`);
}
export function registrarNiveis() {
  Hooks.on("createItem", (i, _o, u) => chegou(i, "entra", u)); Hooks.on("deleteItem", (i, _o, u) => chegou(i, "sai", u));
  document.addEventListener("toggle", (e) => { if (e.target.matches?.(".rmg-niveis")) abertos = e.target.open; }, true);
}
