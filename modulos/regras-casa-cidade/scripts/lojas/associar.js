// =============================================================================
// Lojas (Mestre): ler uma pasta de diários (ex.: Sandpoint), ver qual lugar já
// tem loja, qual falta, e criar ou ligar. O diário guarda a loja na flag `loja`.
// =============================================================================
import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todasLojas, esc } from "./dados.js";
import { PORTES, modeloDoNome, lojaDoNome } from "./modelos-regras.js";
import { carregarModelos, criarDeModelos } from "./modelos.js";
import { carregarPreparo } from "../diario/organizar.js";
import { pastasDeDiarios, diariosDaPasta, ligacoesAuto } from "../cidades/dados.js";
import { numeroDoNome, atoresNoTexto } from "../cidades/regras.js";
const { DialogV2 } = foundry.applications.api;

export function analisar(docs, lojas, local = "") {
  return docs.map(doc => {
    const { numero, nome } = numeroDoNome(doc.name), texto = doc.pages.map(p => p.text?.content ?? "").join("\n"), marcada = doc.getFlag(MODULO, "loja"), auto = ligacoesAuto(doc).lojas.find(id => lojas.some(l => l.id === id));
    const loja = lojas.find(l => l.id === marcada) ?? lojas.find(l => l.id === auto) ?? lojaDoNome(nome, lojas), ator = atoresNoTexto(texto).map(id => game.actors.get(id)).find(Boolean), modelo = modeloDoNome(nome);
    const dono = ator?.name ?? campanha.donos?.(nome, local) ?? "";
    return { doc, numero, nome, loja, ligada: !!marcada && loja?.id === marcada, modelo, dono, lojista: ator?.uuid ?? "", fora: doc.getFlag(MODULO, "semLoja") === true };
  }).sort((a, b) => (a.numero ?? 1e9) - (b.numero ?? 1e9) || a.nome.localeCompare(b.nome));
}

export async function janelaAssociar(pastaId = null) {
  if (!game.user.isGM) return; const pastas = pastasDeDiarios(); if (!pastas.length) return ui.notifications.info("Não há pastas de diários neste mundo. Ponha os diários da cidade numa pasta primeiro.");
  if (!pastaId) { const s = pastas.find(p => /sandpoint/i.test(p.nome)) ?? pastas[0], r = await DialogV2.prompt({ window: { title: "Conferir lojas pelos diários", icon: "fa-solid fa-book-open" }, rejectClose: false, content: `<p>Escolha a pasta da cidade. Leio cada diário e mostro quais lugares já têm loja e quais faltam.</p><div class="form-group"><label>Pasta</label><select name="p">${pastas.map(p => `<option value="${p.id}" ${p.id === s.id ? "selected" : ""}>${esc(p.nome)} (${p.qtd})</option>`).join("")}</select></div>`, ok: { label: "Ler", callback: (e, b) => b.form.elements.p.value } }); if (!r) return; pastaId = r; }
  const prep = await carregarPreparo(), pasta = game.folders.get(pastaId), modelos = await carregarModelos(), lojas = todasLojas(), local = pasta.name, l = analisar(diariosDaPasta(pasta), lojas, local); if (prep) for (const x of l) { x.pronta = prep.lojas.find(p => p.diario === x.doc.id) ?? null; if (!x.ligada && prep.ligar[x.doc.id]) x.loja = lojas.find(y => y.id === prep.ligar[x.doc.id]) ?? x.loja; else if (!x.ligada && x.pronta) x.loja = null; if (!x.ligada && prep.naoLoja.includes(x.doc.id)) { x.loja = null; x.modelo = null; } if (x.pronta) x.dono = x.pronta.dono; } if (!l.length) return ui.notifications.info("Essa pasta não tem diários.");
  const ms = modelos.map(m => [m.id, m.nome]), ls = lojas.map(x => [x.id, x.nome]).sort((a, b) => a[1].localeCompare(b[1])), escolha = (x) => x.ligada ? "" : x.fora ? "nao" : x.loja ? `l:${x.loja.id}` : x.pronta ? `p:${x.pronta.id}` : x.modelo ? `m:${x.modelo}` : "nao";
  const com = l.filter(x => x.loja), falta = l.filter(x => !x.loja && (x.pronta || x.modelo) && !x.fora);
  const linha = (x, i) => { const v = escolha(x); return `<div class="ra-linha ${x.loja ? "tem" : (x.pronta || x.modelo) && !x.fora ? "falta" : ""}"><span class="ra-nome">${x.numero ?? ""} ${esc(x.nome)}</span>${x.ligada ? `<span class="ra-ok"><i class="fa-solid fa-link"></i> ${esc(x.loja.nome)}</span>` : `<select name="e${i}"><option value="nao">Não é loja</option>${x.pronta ? `<optgroup label="Preparada para esta mesa"><option value="p:${esc(x.pronta.id)}" ${v === `p:${x.pronta.id}` ? "selected" : ""}>${esc(x.pronta.nome)}</option></optgroup>` : ""}<optgroup label="Criar uma loja pronta">${ms.map(([k, n]) => `<option value="m:${k}" ${v === `m:${k}` ? "selected" : ""}>${esc(n)}</option>`).join("")}</optgroup><optgroup label="Ligar a uma que já existe">${ls.map(([k, n]) => `<option value="l:${esc(k)}" ${v === `l:${k}` ? "selected" : ""}>${esc(n)}</option>`).join("")}</optgroup></select><input name="d${i}" value="${esc(x.dono)}" placeholder="Quem atende">`}</div>`; };
  const r = await DialogV2.wait({ window: { title: `Lojas de ${local}`, icon: "fa-solid fa-store" }, classes: ["rotr-dlg", "rotr-associar"], position: { width: 720 }, rejectClose: false,
    content: `<p><b>${com.length}</b> lugares já têm loja, <b>${falta.length}</b> parecem loja e ainda não têm, ${l.length - com.length - falta.length} não parecem loja. Confira e troque o que quiser.</p><div class="ra-topo"><label>Lugar <input name="local" value="${esc(local)}"></label><label>Tamanho <select name="porte">${Object.entries(PORTES).map(([k, p]) => `<option value="${k}" ${k === "vila" ? "selected" : ""}>${p.nome}</option>`).join("")}</select></label></div><div class="rotr-dlg-lista ra-lista">${l.map(linha).join("")}</div>`,
    buttons: [{ action: "ok", label: "Criar e ligar", icon: "fa-solid fa-check", default: true, callback: (e, b) => { const f = b.form.elements; return { local: f.local.value.trim(), porte: f.porte.value, l: l.map((x, i) => ({ v: f[`e${i}`]?.value ?? "", d: f[`d${i}`]?.value.trim() ?? "" })) }; } }, { action: "nao", label: "Cancelar" }] });
  if (!r?.l) return; const novas = [], mudam = [];
  for (const [i, e] of r.l.entries()) { const x = l[i]; if (e.v.startsWith("l:")) mudam.push([x.doc, e.v.slice(2)]); else if (e.v.startsWith("p:")) novas.push({ x, pronta: x.pronta, nome: x.pronta.nome, dono: e.d || x.pronta.dono, extra: { notasMestre: x.pronta.ganchos[0], ...(x.lojista && x.pronta.dono.split(" ").some(w => w.length > 4 && fromUuidSync(x.lojista)?.name?.includes(w)) ? { lojistaUuid: x.lojista } : {}) } }); else if (e.v.startsWith("m:")) novas.push({ x, modelo: e.v.slice(2), nome: x.nome, dono: e.d, extra: x.lojista && e.d === x.dono ? { lojistaUuid: x.lojista } : {} }); else if (e.v === "nao" && (x.modelo || x.pronta) && !x.fora) await x.doc.setFlag(MODULO, "semLoja", true); }
  if (novas.length) { const feitas = await criarDeModelos(novas, r); feitas.forEach((c, i) => mudam.push([novas[i].x.doc, c.id])); }
  for (const [doc, id] of mudam) await doc.update({ [`flags.${MODULO}.loja`]: id, ...(doc.getFlag(MODULO, "tipo") ? {} : { [`flags.${MODULO}.tipo`]: "lojas" }) });
  ui.notifications.info(`${novas.length} lojas criadas (fechadas) e ${mudam.length} diários ligados. No diário aparece o botão para abrir a loja.`); return { novas: novas.length, ligadas: mudam.length };
}
