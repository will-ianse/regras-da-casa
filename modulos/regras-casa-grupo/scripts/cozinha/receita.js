// Cozinha — a página do caderno por inteiro: criar, editar e trazer receitas de um livro.
import { CLASSES, METODOS, chaveDe, nomePt, nomeDoPrato, efeitoDe, ELEMENTO } from "./regras.js";
import { caderno, mudarReceita, gravarCaderno } from "./mesa.js";
const esc = (t) => foundry.utils.escapeHTML(String(t ?? "")), { DialogV2 } = foundry.applications.api;
const ops = (l, v) => l.map(([k, n]) => `<option value="${k}" ${String(k) === String(v ?? "") ? "selected" : ""}>${esc(n)}</option>`).join("");
/** Janela com todos os campos da receita. Devolve os dados ou null. */
export async function formularioReceita(r = {}, titulo = "Receita") {
  const g = (rot, campo, dica = "") => `<div class="form-group"><label>${rot}</label>${campo}${dica ? `<p class="hint">${dica}</p>` : ""}</div>`, txt = (n, rot, v, l = 2, ph = "") => `<div class="form-group stacked"><label>${rot}</label><textarea name="${n}" rows="${l}" placeholder="${esc(ph)}">${esc(v)}</textarea></div>`, c = CLASSES[r.classe] ?? CLASSES.fera;
  return DialogV2.prompt({
    window: { title: titulo, icon: "fa-solid fa-utensils", resizable: true }, classes: ["rotr-dlg"], position: { width: 560 }, rejectClose: false,
    content: `<div class="cz-form">${g("Nome do prato", `<input type="text" name="nome" value="${esc(r.nome)}" placeholder="em branco: o módulo dá o nome">`)}${g("Criatura", `<input type="text" name="criatura" value="${esc(r.criatura)}" placeholder="Owlbear" required>`, "O nome da ficha da criatura. É por ele que a panela reconhece a receita.")}
      <div class="cz-form2">${g("Modo", `<select name="metodo">${ops(Object.entries(METODOS).map(([k, m]) => [k, m.nome]), r.metodo ?? "brasa")}</select>`)}${g("Tipo de carne", `<select name="classe">${ops(Object.entries(CLASSES).map(([k, m]) => [k, m.nome]), r.classe ?? "fera")}</select>`)}${g("Nível", `<input type="number" name="nivel" min="-1" max="25" value="${Number(r.nivel ?? 1)}">`)}${g("Elemento", `<select name="elemento">${ops([["", "nenhum"], ...Object.entries(ELEMENTO)], r.elemento)}</select>`)}${g("Domínio", `<select name="dominio">${ops([[1, "Conhecida (CD −1)"], [2, "Dominada (CD −2)"]], r.dominio ?? 1)}</select>`)}${g("Descoberta por", `<input type="text" name="por" value="${esc(r.por)}">`)}</div>
      ${txt("efeito", "Efeito a mais (texto)", r.efeito, 2, "Aparece no cartão do prato, além do que a carne já dá")}${txt("preparo", "Preparo", r.preparo, 2, c.preparo)}${txt("sabor", "Sabor", r.sabor, 2, c.sabor)}${txt("nota", "Anotação", r.nota, 2)}</div>`,
    ok: { label: "Guardar", callback: (ev, b) => { const f = b.form.elements, v = (n) => f[n].value.trim(), d = { criatura: v("criatura") || "Criatura", metodo: v("metodo"), classe: v("classe"), nivel: Number(v("nivel")) || 0, elemento: v("elemento") || null, dominio: Number(v("dominio")), por: v("por"), efeito: v("efeito"), preparo: v("preparo"), sabor: v("sabor"), nota: v("nota") }; return { ...d, nome: v("nome") || nomeDoPrato(d.criatura, d.metodo) }; } }
  });
}
export async function editarReceita(id) { const r = caderno()[id], d = r && await formularioReceita(r, r.nome); if (d) return mudarReceita(id, { ...d, propria: true }); }
export async function novaReceita() { const d = await formularioReceita({}, "Receita nova"); if (d) return gravarCaderno({ ...caderno(), [chaveDe(d.criatura, d.metodo)]: { vezes: 0, propria: true, ...d } }); }
/** Traz receitas (de um livro) para o caderno. Quem já está lá não muda. Devolve os nomes das novas. (Mestre ativo) */
export async function aprenderReceitas(lista, por = "") { const c = foundry.utils.deepClone(caderno()), novas = []; for (const r of lista) { const k = chaveDe(r.criatura, r.metodo); if (c[k]) continue; c[k] = { vezes: 0, dominio: 1, por, nota: "", elemento: null, nivel: 1, propria: true, ...r }; novas.push(r.nome); } if (novas.length) await gravarCaderno(c); return novas; }
export const temReceita = (r) => !!caderno()[chaveDe(r.criatura, r.metodo)];
/** O que uma receita faz, em texto, e a figura do prato (para os livros). */
export const mostrarReceita = (r) => ({ faz: efeitoDe(r.classe, r.nivel, r.elemento).texto.join("; ") + (r.efeito ? `; ${r.efeito}` : ""), img: CLASSES[r.classe]?.prato, metodo: METODOS[r.metodo]?.nome, criatura: nomePt(r.criatura).nome });
