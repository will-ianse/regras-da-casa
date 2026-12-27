// Anotações presas a um pino do mapa ou a um dia do calendário: nomes, permissões e a escolha.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNotas, lerOnde, chaveOnde, visiveis } from "./regras.js";
const { DialogV2 } = foundry.applications.api, h = (s) => foundry.utils.escapeHTML(String(s ?? "")), api = () => game.modules.get(MODULO).api ?? {};
export const notasDe = (u) => lerNotas(u?.getFlag(MODULO, "anotacoes"));
/** O lugar como está no mapa agora, ou null se o pino saiu. */
const lugarDe = (o) => game.scenes.get(o.cena)?.getFlag(MODULO, "viagem")?.lugares?.find(l => l.id === o.id) ?? null;
/** Pino escondido dos jogadores não aparece para eles nem pelas anotações dos outros. */
const mostra = (n) => game.user.isGM || n.autor === game.user.id || n.onde?.k !== "lugar" || !lugarDe(n.onde)?.oculto;
export const minhasVisiveis = () => visiveis(game.users.map(u => ({ id: u.id, notas: notasDe(u) })), game.user.id, game.user.isGM).filter(mostra);
const dataTexto = (iso) => { const c = api().calendario; if (c) return c.ler(iso); const [a, m, d] = iso.split("-"); return `${d}/${m}/${a}`; };
export const nomeOnde = (o) => o.k === "data" ? dataTexto(o.iso) : lugarDe(o)?.nome || o.nome || "Lugar que saiu do mapa";
/** O que a busca também procura: outros nomes do lugar e o mapa dele. */
export const extraOnde = (o) => o.k === "data" ? `${dataTexto(o.iso)} ${o.iso}` : [nomeOnde(o), ...(api().viagem?.nomesDoLugar?.(o.cena, o.id) ?? [])].join(" ");
export const mapaDe = (o) => { const s = o.k === "lugar" ? game.scenes.get(o.cena) : null; return s ? (game.user.isGM ? s.name : s.navName || s.name) : ""; };
export const podeIr = (o) => o.k === "data" ? !!api().calendario && (game.user.isGM || game.settings.get(MODULO, "calendarioJogadores")) : !!lugarDe(o) && !!api().viagem?.irAte;
export const ir = (o) => o.k === "data" ? api().calendario?.abrirEm(o.iso) : api().viagem?.irAte?.(o.cena, o.id);
export const de = (o) => { const k = chaveOnde(lerOnde(o)); return k ? minhasVisiveis().filter(n => chaveOnde(n.onde) === k) : []; };
/** Todas de uma vez, por chave: { "l:cena.id": [...], "d:AAAA-MM-DD": [...] }. */
export const porChave = () => { const r = {}; for (const n of minhasVisiveis()) { const k = chaveOnde(n.onde); if (k) (r[k] ??= []).push(n); } return r; };

/** Pergunta onde prender. Devolve um onde, null (geral) ou undefined (desistiu). */
export async function escolherOnde(atual) {
  const lugares = api().viagem?.lugaresAnotaveis?.() ?? [], cal = api().calendario, rotulo = (l) => `${l.nome} (${l.mapa})`, tipo = atual?.k ?? (lugares.length ? "lugar" : "data");
  if (!lugares.length && !cal) { ui.notifications.info("Não há mapa com lugares nem calendário nesta mesa."); return undefined; }
  const r = await DialogV2.wait({ window: { title: "Prender a anotação", icon: "fa-solid fa-thumbtack" }, classes: ["rotr-dlg", "rotr-cal-dlg"], position: { width: 480 }, rejectClose: false,
    content: `${lugares.length ? `<label class="rotr-marca"><input type="radio" name="k" value="lugar" ${tipo === "lugar" ? "checked" : ""}> Num lugar do mapa</label><div class="form-group"><label>Lugar</label><input type="text" name="lugar" list="rotr-lugares-nota" autocomplete="off" placeholder="Comece a escrever o nome" value="${atual?.k === "lugar" ? h(lugares.filter(l => l.cena === atual.cena && l.id === atual.id).map(rotulo)[0] ?? "") : ""}"><datalist id="rotr-lugares-nota">${lugares.map(l => `<option value="${h(rotulo(l))}">${h(l.outros.join(", "))}</option>`).join("")}</datalist></div>` : ""}${cal ? `<label class="rotr-marca"><input type="radio" name="k" value="data" ${tipo === "data" ? "checked" : ""}> Num dia do calendário</label><div class="form-group"><label>Dia</label><div class="form-fields">${cal.campos(atual?.k === "data" ? atual.iso : cal.hoje())}</div></div>` : ""}`,
    render: (ev, d) => { const f = d.element ?? ev.target.element, marca = (k) => { const x = f.querySelector(`[name=k][value=${k}]`); if (x) x.checked = true; }; f.querySelector("[name=lugar]")?.addEventListener("input", () => marca("lugar")); for (const n of ["dia", "mes", "ano"]) f.querySelector(`[name=${n}]`)?.addEventListener("input", () => marca("data")); },
    buttons: [{ action: "ok", label: "Prender", icon: "fa-solid fa-thumbtack", default: true, callback: (e, b) => { const f = b.form.elements, k = b.form.querySelector("[name=k]:checked")?.value; return k === "data" ? { k, iso: cal.lerCampos(f) } : { k, texto: f.lugar?.value.trim() ?? "" }; } }, ...(atual ? [{ action: "geral", label: "Deixar geral", icon: "fa-solid fa-link-slash", callback: () => "geral" }] : []), { action: "x", label: "Cancelar", callback: () => null }] });
  if (r === "geral") return null; if (!r?.k) return undefined;
  if (r.k === "data") { if (r.iso) return { k: "data", iso: r.iso }; ui.notifications.warn("Esse dia não existe nesse mês."); return undefined; }
  const t = r.texto.toLocaleLowerCase("pt"), l = lugares.find(x => rotulo(x).toLocaleLowerCase("pt") === t) ?? lugares.find(x => t && [x.nome, ...x.outros].some(n => n.toLocaleLowerCase("pt") === t));
  if (!l) { ui.notifications.warn("Não achei esse lugar. Escolha um nome da lista."); return undefined; } return { k: "lugar", cena: l.cena, id: l.id, nome: l.nome };
}
