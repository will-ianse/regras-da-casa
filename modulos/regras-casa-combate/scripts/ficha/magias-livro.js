// O livro de quem tem repertório: Polímata Esotérico (Bardo) e Evolução Arcana (Feiticeiro).
// As magias do repertório entram de graça; as outras, com Aprender Magia. Todo dia uma delas vira magia de assinatura
// (se já está no repertório) ou entra no repertório até o próximo descanso.
//  magias.livro = [{ uuid, nome, slug, r, img, minha }] ; magias.dia = { slug, nome, id, tipo: "assinatura" | "entra" }
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { LIVROS, APRENDER, topo } from "./magias-regras.js";
import { guardado, gravar, dadosDe } from "./magias.js";

const h = (t) => foundry.utils.escapeHTML(String(t ?? "")), pt = (n) => game.modules.get(MODULO)?.api?.traducao?.nome?.(n) ?? n, TRAD = { occult: "ocultista", arcane: "arcana" };
export const simples = (s) => ({ id: s.id, r: s.isCantrip ? 0 : Math.min(10, s.rank), nome: s.name, slug: s.slug ?? game.pf2e.system.sluggify(s.name) });
/** A magia que entrou só por hoje não conta no repertório. */
export function ehDoDia(s) { return !!s.flags?.[MODULO]?.livroDia; }
const talento = (a) => Object.keys(LIVROS).map(s => a.items.find(i => i.type === "feat" && i.slug === s)).find(Boolean) ?? null;
const daClasse = (d) => d.listas.find(l => l.origem?.id === "classe" && l.tipo === "spontaneous");
const ficha = (s) => ({ uuid: s.sourceId ?? s._stats?.compendiumSource ?? s.uuid, nome: s.name, slug: simples(s).slug, r: s.isCantrip ? 0 : s.baseRank ?? s.system.level.value, img: s.img });
/** O livro inteiro: o que está gravado mais o que está no repertório agora. */
function livroDe(a, d) { const g = guardado(a).livro, tem = new Set(g.map(x => x.slug)); return [...g, ...(daClasse(d)?.magiasDaFicha ?? []).map(ficha).filter(x => !tem.has(x.slug) && tem.add(x.slug)).map(x => ({ ...x, minha: true }))].sort((x, y) => x.r - y.r || pt(x.nome).localeCompare(pt(y.nome))); }
let aberto = false;
export function livroHtml(a, d, pode) {
  const t = talento(a), l = daClasse(d); if (!t || !l) return ""; const livro = livroDe(a, d), dia = guardado(a).dia, meu = new Set(l.magiasDaFicha.map(s => simples(s).slug)), max = topo(a.level), jaAssina = new Set(l.magiasDaFicha.filter(s => s.isCantrip || s.system.location?.signature).map(s => simples(s).slug)), escolha = livro.filter(x => x.r <= max && !jaAssina.has(x.slug)), trad = LIVROS[t.slug].trad;
  const grupos = [...new Set(livro.map(x => x.r))].map(r => `<li><b>${r ? `${r}º ranque` : "Truques"}</b><div>${livro.filter(x => x.r === r).map(x => `<span class="rmg-magia ${meu.has(x.slug) ? "tem" : ""}"><a data-mg-ver="${h(x.uuid)}">${h(pt(x.nome))}</a>${pode && !meu.has(x.slug) ? ` <a data-mg-livro-tira="${h(x.slug)}" role="button" tabindex="0" data-tooltip="Tirar do livro" aria-label="Tirar do livro"><i class="fa-solid fa-xmark"></i></a>` : ""}</span>`).join(" ")}</div></li>`).join("");
  const rs = dia ? "" : `<select data-mg-dia-r aria-label="Ranque" data-tooltip="Só vale para magia fora do repertório"><option value="0">no ranque dela</option>${Array.from({ length: max }, (_, i) => `<option value="${i + 1}">no ${i + 1}º ranque</option>`).join("")}</select><button type="button" data-mg-dia-usa>Usar hoje</button>`;
  return `<div class="rmg-livro" data-mg-solta><div class="rmg-dia"><i class="fa-solid fa-book-open"></i> <b>${h(pt(t.name))}</b> ${dia ? `<span>Hoje: <b>${h(pt(dia.nome))}</b>${dia.tipo === "assinatura" ? ", como magia de assinatura" : `, no repertório até descansar`}</span>${pode ? `<button type="button" data-mg-dia-tira>Trocar</button>` : ""}`
    : pode ? `<label>Magia do dia <select data-mg-dia><option value="">Escolher…</option>${escolha.map(x => `<option value="${h(x.slug)}">${x.r ? `${x.r}º` : "Truque"} · ${h(pt(x.nome))}${meu.has(x.slug) ? ": vira assinatura" : ""}</option>`).join("")}</select></label>${rs}` : `<span>Magia do dia: nenhuma</span>`}</div>
    <details class="rmg-ganhos rmg-livro-lista" ${aberto ? "open" : ""}><summary>O livro: ${livro.length} ${livro.length === 1 ? "magia" : "magias"}</summary><ol>${grupos}</ol><p class="rp-nota">O repertório entra de graça. ${pode ? `Para pôr outra, arraste a magia ${TRAD[trad]} do compêndio para cá e faça Aprender Magia (${LIVROS[t.slug].pericia}).` : ""}</p></details></div>`;
}
/** Uma magia arrastada para o quadro do livro entra no livro, não no repertório. */
export function ligarLivro(a, d, caixa) {
  const q = caixa.querySelector("[data-mg-solta]"); caixa.querySelector(".rmg-livro-lista")?.addEventListener("toggle", (e) => { aberto = e.target.open; }); if (!q) return;
  q.addEventListener("dragover", (e) => { e.preventDefault(); q.classList.add("sobre"); }); q.addEventListener("dragleave", (e) => { if (!q.contains(e.relatedTarget)) q.classList.remove("sobre"); });
  q.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); q.classList.remove("sobre"); let x; try { x = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; } if (x?.type === "Item" && a.isOwner) aprender(a, x.uuid).catch(err => { console.error("rotr | livro", err); ui.notifications.error(err.message); }); });
}
export async function aprender(a, uuid) {
  const s = await fromUuid(uuid), t = talento(a); if (s?.type !== "spell" || !t) return ui.notifications.warn("Só magias entram no livro."); if (s.isFocusSpell || s.isRitual) return ui.notifications.warn("Magia de foco e ritual não entram no livro.");
  const g = guardado(a).livro, x = ficha(s), { trad, pericia } = LIVROS[t.slug], [preco, cd] = APRENDER[Math.min(10, x.r)]; if (livroDe(a, dadosDe(a)).some(y => y.slug === x.slug)) return ui.notifications.info(`${pt(x.nome)} já está no livro.`);
  if (!(s.system.traits?.traditions ?? []).includes(trad) && !a.items.some(i => i.slug === "impossible-polymath") && !await foundry.applications.api.DialogV2.confirm({ window: { title: "Livro de magias" }, rejectClose: false, content: `<p><b>${h(pt(x.nome))}</b> não é da lista ${TRAD[trad]}. Pôr no livro mesmo assim?</p>` })) return;
  await gravar(a, { livro: [...g, x] }); ui.notifications.info(`${pt(x.nome)} entrou no livro. Aprender Magia: ${preco} po em materiais, ${Math.max(1, x.r)} h e um teste de ${pericia}, CD comum ${cd}.`);
}
async function escolher(a, d, slug, r) {
  const l = daClasse(d), x = livroDe(a, d).find(y => y.slug === slug); if (!l || !x) return; const tem = l.magiasDaFicha.filter(s => simples(s).slug === slug).sort((p, q) => p.rank - q.rank)[0];
  if (tem && !tem.isCantrip) { if (tem.system.location?.signature) return ui.notifications.info(`${pt(x.nome)} já é magia de assinatura. Escolha outra.`); await tem.update({ "system.location.signature": true }); return gravar(a, { dia: { slug, nome: x.nome, id: tem.id, tipo: "assinatura" } }); }
  if (tem) return ui.notifications.info("Truque do repertório não precisa disso: ele já sobe de ranque sozinho.");
  const fonte = await fromUuid(x.uuid); if (!fonte) return ui.notifications.warn("Não achei mais esta magia no compêndio."); const o = fonte.toObject(); delete o._id; const rk = Math.max(x.r, Number(r) || x.r);
  o.system.location = { value: l.id, ...(x.r && rk > x.r ? { heightenedLevel: rk } : {}) }; o.flags = foundry.utils.mergeObject(o.flags ?? {}, { [MODULO]: { livroDia: true } }); foundry.utils.setProperty(o, "_stats.compendiumSource", x.uuid);
  const [n] = await a.createEmbeddedDocuments("Item", [o]); if (n) await gravar(a, { dia: { slug, nome: x.nome, id: n.id, tipo: "entra" } });
}
/** Fim do dia: a magia do dia sai do repertório, ou deixa de ser assinatura. */
export async function limparDia(a) {
  const dia = guardado(a).dia, extras = a.items.filter(i => i.type === "spell" && ehDoDia(i)).map(i => i.id); if (!dia && !extras.length) return false;
  const s = dia?.tipo === "assinatura" ? a.items.get(dia.id) : null; if (s) await s.update({ "system.location.signature": false }); if (extras.length) await a.deleteEmbeddedDocuments("Item", extras); await gravar(a, { dia: null }); return true;
}
/** Escolher na caixa ainda não muda nada: quem confirma é o botão. */
export function mudaLivro(_a, _d, t) { return t.dataset.mgDiaR !== undefined || t.dataset.mgDia !== undefined ? Promise.resolve() : null; }
export function cliqueLivro(a, d, e) {
  if (e.target.closest("[data-mg-dia-usa]")) { const q = e.target.closest(".rmg-dia"), v = q.querySelector("[data-mg-dia]").value; return v ? escolher(a, d, v, q.querySelector("[data-mg-dia-r]").value) : Promise.resolve(ui.notifications.info("Escolha a magia do dia primeiro.")); }
  const v = e.target.closest("[data-mg-ver]")?.dataset.mgVer, t = e.target.closest("[data-mg-livro-tira]")?.dataset.mgLivroTira; if (v) return fromUuid(v).then(i => i?.sheet.render(true)); if (t) return gravar(a, { livro: guardado(a).livro.filter(x => x.slug !== t) }); if (e.target.closest("[data-mg-dia-tira]")) return limparDia(a); return null;
}
/** O que está no repertório fica guardado no livro: se sair numa troca, continua lá. */
const guardarRepertorio = foundry.utils.debounce(async (a) => { if (!talento(a)) return; const d = dadosDe(a), novas = livroDe(a, d).filter(x => x.minha); if (novas.length) await gravar(a, { livro: [...guardado(a).livro, ...novas.map(({ minha, ...x }) => x)] }); }, 900);
export function registrarLivro() {
  const mudou = (i, _o, u) => { if (u === game.user.id && i.actor?.type === "character" && !i.actor.pack && (i.type === "spell" && !ehDoDia(i) || i.type === "feat" && LIVROS[i.slug])) guardarRepertorio(i.actor); };
  Hooks.on("createItem", mudou); Hooks.on("preDeleteItem", (i) => { const a = i.actor; if (i.type !== "spell" || a?.type !== "character" || ehDoDia(i) || !talento(a) || guardado(a).livro.some(x => x.slug === simples(i).slug) || !daClasse(dadosDe(a))?.magiasDaFicha.some(s => s.id === i.id)) return; setTimeout(() => { if (!a.items.has(i.id)) gravar(a, { livro: [...guardado(a).livro, ficha(i)] }).catch(e => console.error("rotr | livro", e)); }, 1300); });
  Hooks.on("pf2e.restForTheNight", (a) => { if (a.isOwner) limparDia(a).then(s => { if (s && talento(a)) ui.notifications.info(`${a.name}: escolha a nova magia do dia em Contagem de magias.`); }).catch(e => console.error("rotr | livro", e)); });
}
