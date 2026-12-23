// =============================================================================
// Lojas prontas (Mestre): escolher modelos e o tamanho do lugar, e criar todas
// de uma vez. As contas ficam em modelos-regras.js; aqui, a janela e a gravação.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todasLojas, slugDe, esc, PACK_PADRAO } from "./dados.js";
import { PORTES, DE_COSTUME, montarLoja, nomeDeLoja, nomeDeDono } from "./modelos-regras.js";

const { DialogV2 } = foundry.applications.api;
let modelos = null;
export async function carregarModelos() {
  return modelos ??= (await (await fetch(`modules/regras-casa-cidade/dados/lojas-modelos.json?v=${game.modules.get(MODULO)?.version ?? ""}`)).json()).modelos;
}

/** Cria as lojas pedidas: [{ modelo, nome, dono }]. Nascem fechadas para os jogadores. */
export async function criarDeModelos(pedidos, { porte = "vila", local = "" } = {}) {
  const lista = await carregarModelos(), pack = game.packs.get(PACK_PADRAO);
  const indice = [...await pack.getIndex({ fields: ["system.slug", "system.level", "system.price", "system.traits", "system.category", "system.group", "system.usage", "type"] })];
  const lojas = foundry.utils.deepClone(game.settings.get(MODULO, "lojas") ?? {}), caixas = foundry.utils.deepClone(game.settings.get(MODULO, "caixas") ?? {});
  const ids = new Set([...todasLojas().map(l => l.id), ...Object.keys(lojas)]), feitas = [];
  for (const p of pedidos) {
    const m = p.pronta ?? lista.find(x => x.id === p.modelo); if (!m) continue;
    const base = slugDe([p.nome, local].filter(Boolean).join(" ")) || m.id; let id = base; while (ids.has(id)) id = `${base}-${foundry.utils.randomID(3).toLowerCase()}`;
    const r = montarLoja(m, { porte, local, nome: p.nome, dono: p.dono, id, indice, slugDe });
    if (r.faltam.length) console.warn(`${MODULO} | ${m.id}: o compêndio não tem`, r.faltam);
    for (const q of r.querLivros) { // a livraria vende os "Livros da casa" que cabem no lugar
      const pk = game.packs.get("world.livros-da-casa") ?? game.packs.find(x => x.collection.startsWith("world.") && /livros da casa/i.test(x.title)); if (!pk) continue;
      const l = [...await pk.getIndex({ fields: ["system.level", "system.price", "system.traits.rarity"] })].filter(b => (b.system?.level?.value ?? 0) <= q.nivel + 2 && (b.system?.traits?.rarity ?? "common") !== "rare").sort(() => Math.random() - 0.5).slice(0, q.n);
      r.loja.itens.push(...l.map(b => ({ id: `lv-${b._id.toLowerCase()}`, secao: q.secao, nome: b.name, tipo: "item", item: { uuid: `Compendium.${pk.collection}.Item.${b._id}`, nome: b.name }, estoque: 1, desc: "" }))); if (l.length && !r.loja.secoes.some(s => s.id === q.secao)) { const { livros, sorteia, achados, ...s } = m.secoes.find(s => s.id === q.secao); r.loja.secoes.unshift(s); }
    }
    Object.assign(r.loja, p.extra ?? {}); ids.add(id); lojas[id] = r.loja; caixas[id] = { ...r.caixa, marca: game.time.worldTime }; feitas.push(r.loja);
  }
  if (!feitas.length) return [];
  await game.settings.set(MODULO, "lojas", lojas); await game.settings.set(MODULO, "caixas", caixas);
  ui.notifications.info(`${feitas.length === 1 ? "Loja criada" : `${feitas.length} lojas criadas`}${local ? ` em ${local}` : ""}. Os jogadores só veem depois que você abrir a porta.`);
  return feitas;
}

export async function janelaModelos() {
  if (!game.user.isGM) return;
  const lista = await carregarModelos(), usados = todasLojas().map(l => l.nome);
  const sorteia = (m) => ({ nome: nomeDeLoja(m, usados), dono: nomeDeDono() });
  const locais = [...new Set(todasLojas().map(l => l.local).filter(Boolean))];
  const linhas = lista.map(m => { const s = sorteia(m); return `<div class="rotr-mod-linha" data-modelo="${m.id}">
      <label class="rotr-mod-marca"><input type="checkbox" name="m-${m.id}"><i class="fa-solid ${m.icone}"></i> ${esc(m.nome)}</label>
      <input type="text" name="n-${m.id}" value="${esc(s.nome)}" aria-label="Nome da loja">
      <input type="text" name="d-${m.id}" value="${esc(s.dono)}" aria-label="Quem atende">
      <button type="button" data-sortear="${m.id}" data-tooltip="Sortear outro nome e outro dono"><i class="fa-solid fa-dice"></i></button></div>`; }).join("");
  const r = await DialogV2.wait({
    window: { title: "Lojas prontas", icon: "fa-solid fa-shop" }, classes: ["rotr-dlg", "rotr-modelos"], position: { width: 720 },
    content: `<div class="rotr-mod-topo">
        <label>Lugar <input type="text" name="local" list="rotr-mod-locais" placeholder="ex.: Vau da Adaga"><datalist id="rotr-mod-locais">${locais.map(l => `<option value="${esc(l)}">`).join("")}</datalist></label>
        <label>Tamanho <select name="porte">${Object.entries(PORTES).map(([k, p]) => `<option value="${k}" ${k === "vila" ? "selected" : ""}>${p.nome}</option>`).join("")}</select></label>
        <button type="button" data-costume data-tooltip="Marca as lojas que um lugar deste tamanho costuma ter"><i class="fa-solid fa-city"></i> As de costume</button>
      </div>
      <p class="rotr-mod-dica" data-dica></p>
      <div class="rotr-dlg-lista rotr-mod-lista"><div class="rotr-mod-linha rotr-mod-cab"><span>Loja</span><span>Nome</span><span>Quem atende</span><span></span></div>${linhas}</div>`,
    buttons: [{ action: "criar", label: "Criar as marcadas", icon: "fa-solid fa-check", default: true, callback: (e, btn) => {
      const f = btn.form.elements;
      return { local: f.local.value.trim(), porte: f.porte.value, pedidos: lista.filter(m => f[`m-${m.id}`].checked).map(m => ({ modelo: m.id, nome: f[`n-${m.id}`].value.trim(), dono: f[`d-${m.id}`].value.trim() })) };
    } }, { action: "diarios", label: "Conferir pelos diários", icon: "fa-solid fa-book-open" }, { action: "nao", label: "Cancelar" }],
    render: (ev, dlg) => {
      const el = dlg.element ?? ev?.target?.element; if (!el) return;
      const dica = () => { const p = PORTES[el.querySelector("[name=porte]").value]; el.querySelector("[data-dica]").textContent = `Na prateleira, itens até o nível ${p.nivel}; até o ${p.nivel + 2}, por encomenda. As lojas nascem fechadas e você pode mudar tudo no editor.`; };
      dica(); el.querySelector("[name=porte]").addEventListener("change", dica);
      el.querySelector("[data-costume]").addEventListener("click", () => { const l = DE_COSTUME[el.querySelector("[name=porte]").value]; for (const m of lista) el.querySelector(`[name="m-${m.id}"]`).checked = l.includes(m.id); });
      el.querySelectorAll("[data-sortear]").forEach(b => b.addEventListener("click", () => {
        const m = lista.find(x => x.id === b.dataset.sortear), s = sorteia(m), n = el.querySelector(`[name="n-${m.id}"]`);
        if (m.nomes.length > 1) while (s.nome === n.value) s.nome = sorteia(m).nome;
        n.value = s.nome; el.querySelector(`[name="d-${m.id}"]`).value = s.dono; el.querySelector(`[name="m-${m.id}"]`).checked = true;
      }));
    },
    rejectClose: false
  });
  if (r === "diarios") return (await import("./associar.js")).janelaAssociar();
  if (!r || r === "nao") return;
  if (!r.pedidos.length) return ui.notifications.warn("Marque pelo menos uma loja.");
  const feitas = await criarDeModelos(r.pedidos, r);
  const { abrirLoja, escolherLoja } = await import("./janela.js");
  return feitas.length === 1 ? abrirLoja(feitas[0].id) : escolherLoja();
}
