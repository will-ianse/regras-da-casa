// =============================================================================
// Lista de lojas, por cidade. Mestre: marca as que o grupo conhece e abre ou fecha
// a cidade inteira (só as conhecidas abrem). Jogador: vê as abertas.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todasLojas, abertasAgora, conhecidasAgora, marcarConhecida, abrirFecharLoja, norm } from "./dados.js";
import { ehFavorita, ordenarLojas, favoritasDoUsuario, alternarFavoritaDoUsuario } from "./favoritos.js";
import { SEM_CIDADE, cidadesDasLojas, agruparPorCidade, abrirCidade, fecharCidade } from "./cidades-regras.js";
import { novaLoja } from "./editor.js";
const { DialogV2 } = foundry.applications.api;
const h = (t) => foundry.utils.escapeHTML(String(t ?? ""));

const nomesDosCadernos = () => { try { return (game.settings.get(MODULO, "cidades")?.cadernos ?? []).map(c => c.nome).filter(Boolean); } catch { return []; } };
export const cidades = (lojas = todasLojas()) => cidadesDasLojas(lojas, game.settings.get(MODULO, "lojasCidade") ?? {}, nomesDosCadernos());

/** Escolhe a cidade de uma ou de várias lojas. */
async function mudarCidade(ids, atual = "") {
  const todas = [...new Set([...nomesDosCadernos(), ...cidades().values()])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const r = await DialogV2.prompt({
    window: { title: ids.length > 1 ? `Cidade de ${ids.length} lojas` : "Cidade da loja", icon: "fa-solid fa-city" }, classes: ["rotr-dlg"], rejectClose: false,
    content: `<div class="form-group"><label>Cidade</label><input type="text" name="c" list="rotr-ll-cidades" value="${h(atual)}" placeholder="Escolha ou escreva uma nova" autofocus><datalist id="rotr-ll-cidades">${todas.map(c => `<option value="${h(c)}">`).join("")}</datalist></div><p class="hint">Vazio deixa em "Sem cidade".</p>`,
    ok: { label: "Gravar", callback: (ev, b) => ({ c: b.form.elements.c.value.trim() }) }
  });
  if (!r) return false;
  await game.settings.set(MODULO, "lojasCidade", { ...(game.settings.get(MODULO, "lojasCidade") ?? {}), ...Object.fromEntries(ids.map(id => [id, r.c])) }); return true;
}

/** Abre as conhecidas da cidade; se outra cidade tem lojas abertas, pergunta se fecha. */
export async function abrirLojasDaCidade(cidade) {
  const lojas = todasLojas(), cs = cidades(lojas), daqui = lojas.filter(l => cs.get(l.id) === cidade).map(l => l.id), abertas = abertasAgora(), conhecidas = conhecidasAgora();
  if (!daqui.some(id => conhecidas[id])) return ui.notifications.info("O grupo ainda não conhece nenhuma loja daqui. Marque o olho das que eles já visitaram.");
  const outras = [...new Set(lojas.filter(l => abertas[l.id] && cs.get(l.id) !== cidade).map(l => cs.get(l.id) || "Sem cidade"))]; let fechar = false;
  if (outras.length) {
    fechar = await DialogV2.wait({ window: { title: `Abrir as lojas de ${cidade}`, icon: "fa-solid fa-city" }, classes: ["rotr-dlg"], rejectClose: false,
      content: `<p>Ainda há lojas abertas em <b>${outras.map(h).join(", ")}</b>. Fechar essas para os jogadores?</p>`,
      buttons: [{ action: "sim", label: "Fechar as de lá", icon: "fa-solid fa-door-closed", default: true, callback: () => "sim" }, { action: "nao", label: "Deixar abertas", callback: () => "nao" }, { action: "x", label: "Cancelar", callback: () => null }] });
    if (fechar !== "sim" && fechar !== "nao") return;
  }
  await game.settings.set(MODULO, "lojasConhecidas", conhecidas);   // fixa o que se sabia, antes de fechar as outras
  await game.settings.set(MODULO, "lojasAbertas", abrirCidade(daqui, conhecidas, abertas, fechar === "sim"));
}
export async function fecharLojasDaCidade(cidade) {
  const lojas = todasLojas(), cs = cidades(lojas); await game.settings.set(MODULO, "lojasConhecidas", conhecidasAgora());
  await game.settings.set(MODULO, "lojasAbertas", fecharCidade(lojas.filter(l => cs.get(l.id) === cidade).map(l => l.id), abertasAgora()));
}

export async function listaDeLojas({ abrirLoja, exportarLojas }) {
  const gm = game.user.isGM, veAlguma = (c) => (c.secoes ?? []).some(s => !s.secreta || (s.visivelPara ?? []).includes(game.user.id));
  const ler = () => { const a = abertasAgora(); return todasLojas().filter(c => gm || (a[c.id] && veAlguma(c))); };
  const inicio = ler();
  if (!inicio.length && !gm) return ui.notifications.info("Nenhuma loja aberta no momento.");
  if (inicio.length === 1 && !gm) return abrirLoja(inicio[0].id);
  const filtro = { q: "", cat: "", so: false }, recolhidas = new Set(game.user.getFlag(MODULO, "lojasRecolhidas") ?? []); let escolhida = null;

  const linha = (c, abertas, conhecidas, favs, cs) => {
    const aberta = !!abertas[c.id], sabe = !!conhecidas[c.id], fav = ehFavorita(favs, c.id), cat = c.categoria || "Outras";
    return `<a class="rotr-ll-loja ${gm && !aberta ? "fechada" : ""}" data-escolher="${h(c.id)}">
      <i class="rotr-ll-fav ${fav ? "fa-solid on" : "fa-regular"} fa-star" data-faz="fav" data-tooltip="Favorita: fica no topo da cidade"></i>
      ${c.img ? `<img src="${h(c.img)}" alt="">` : `<i class="fa-solid fa-store"></i>`}
      <span><b>${h(c.nome)}</b><small>${h([c.dono, norm(c.local) !== norm(cs.get(c.id)) && c.local].filter(Boolean).join(" · "))}</small></span><em>${h(cat)}</em>
      ${gm ? `<i class="rotr-ll-bt fa-solid ${sabe ? "fa-eye on" : "fa-eye-slash"}" data-faz="sabe" data-tooltip="${sabe ? "O grupo conhece. Clique para desmarcar" : "O grupo ainda não conhece. Clique para marcar"}"></i>
      <i class="rotr-ll-bt fa-solid ${aberta ? "fa-door-open on" : "fa-door-closed"}" data-faz="porta" data-tooltip="${aberta ? "Aberta para os jogadores. Clique para fechar" : "Fechada. Clique para abrir só esta"}"></i>
      <i class="rotr-ll-bt fa-solid fa-city" data-faz="cidade" data-tooltip="Mudar a cidade"></i>` : ""}</a>`;
  };
  const corpo = () => {
    const lojas = ler(), abertas = abertasAgora(), conhecidas = gm ? conhecidasAgora() : {}, favs = favoritasDoUsuario(), cs = cidades(lojas), q = norm(filtro.q);
    const passa = (c) => (!filtro.cat || (filtro.cat === "_fav" ? ehFavorita(favs, c.id) : (c.categoria || "Outras") === filtro.cat)) && (!filtro.so || abertas[c.id]) && (!q || norm(`${c.nome} ${c.dono ?? ""} ${c.categoria ?? ""} ${c.local ?? ""} ${cs.get(c.id)}`).includes(q));
    const grupos = agruparPorCidade(lojas, cs, abertas), titulo = gm || grupos.length > 1;
    return grupos.map(({ cidade, lojas: l }) => {
      const vis = ordenarLojas(l.filter(passa), favs); if (!vis.length) return "";
      const n = l.filter(x => conhecidas[x.id]).length, ab = l.filter(x => abertas[x.id]).length, fechado = recolhidas.has(cidade) && !q && !filtro.cat && !filtro.so;
      return `<section data-cidade="${h(cidade)}">${titulo ? `<header class="rotr-ll-cidade"><a data-faz="recolher"><i class="fa-solid ${fechado ? "fa-chevron-right" : "fa-chevron-down"}"></i> <b>${h(cidade || "Sem cidade")}</b></a>${gm ? `<small>${l.length} ${l.length > 1 ? "lojas" : "loja"} · ${n} ${n === 1 ? "conhecida" : "conhecidas"} · ${ab} ${ab === 1 ? "aberta" : "abertas"}</small>${cidade === SEM_CIDADE ? `<button type="button" data-faz="por" data-tooltip="Pôr todas estas numa cidade"><i class="fa-solid fa-city"></i> Pôr numa cidade</button>` : `<button type="button" data-faz="abrir" data-tooltip="Abre para os jogadores as que o grupo conhece. As outras ficam fechadas" ${n ? "" : "disabled"}><i class="fa-solid fa-door-open"></i> Abrir conhecidas</button>`}<button type="button" data-faz="fechar" ${ab ? "" : "disabled"}><i class="fa-solid fa-door-closed"></i> Fechar todas</button>` : ""}</header>` : ""}${fechado ? "" : vis.map(c => linha(c, abertas, conhecidas, favs, cs)).join("")}</section>`;
    }).join("") || `<p class="rotr-ll-vazio">Nada com esse filtro.</p>`;
  };
  const cats = [...new Set(inicio.map(c => c.categoria || "Outras"))].sort();
  const r = await DialogV2.wait({
    window: { title: "Lojas", icon: "fa-solid fa-store", resizable: true }, classes: ["rotr-dlg", "rotr-lista-lojas"], position: { width: gm ? 660 : 520 },
    content: `<div class="rotr-ll-filtros"><input type="search" name="busca" placeholder="Procurar por nome, dono, tipo, cidade…" autofocus>${gm ? `<label class="rotr-marca"><input type="checkbox" name="soAbertas"> só abertas</label>` : ""}</div>
      <div class="rotr-ll-cats"><button type="button" data-cat-filtro="" class="on">Todas</button><button type="button" data-cat-filtro="_fav"><i class="fa-solid fa-star"></i> Favoritas</button>${cats.map(c => `<button type="button" data-cat-filtro="${h(c)}">${h(c)}</button>`).join("")}</div>
      <div class="rotr-dlg-lista rotr-ll-lista">${corpo()}</div>`,
    buttons: [...(gm ? [{ action: "_nova", label: "Nova loja", icon: "fa-solid fa-plus" }, { action: "_modelos", label: "Lojas prontas", icon: "fa-solid fa-shop" }, { action: "_diarios", label: "Conferir pelos diários", icon: "fa-solid fa-book-open" }, { action: "_exportar", label: "Exportar", icon: "fa-solid fa-file-export" }] : []), { action: "_fechar", label: "Fechar" }],
    render: (ev, dlg) => {
      const el = dlg.element ?? ev?.target?.element; if (!el) return; const lista = el.querySelector(".rotr-ll-lista");
      const refazer = () => { const y = lista.scrollTop; lista.innerHTML = corpo(); lista.scrollTop = y; };
      el.querySelector("[name=busca]").addEventListener("input", (e) => { filtro.q = e.target.value; refazer(); });
      el.querySelector("[name=busca]").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      el.querySelector("[name=soAbertas]")?.addEventListener("change", (e) => { filtro.so = e.target.checked; refazer(); });
      el.querySelectorAll("[data-cat-filtro]").forEach(b => b.addEventListener("click", () => { filtro.cat = b.dataset.catFiltro; el.querySelectorAll("[data-cat-filtro]").forEach(x => x.classList.toggle("on", x === b)); refazer(); }));
      let fila = Promise.resolve();   // cliques rápidos: um de cada vez, senão um grava por cima do outro
      lista.addEventListener("click", (e) => {
        const faz = e.target.closest("[data-faz]")?.dataset.faz, id = e.target.closest("[data-escolher]")?.dataset.escolher, cidade = e.target.closest("[data-cidade]")?.dataset.cidade;
        if (!faz && !id) return; e.preventDefault(); e.stopPropagation();
        if (!faz) { escolhida = id; return dlg.close(); }
        const doGrupo = () => { const l = ler(), cs = cidades(l); return l.filter(x => cs.get(x.id) === cidade).map(x => x.id); };
        fila = fila.then(async () => {
        if (faz === "fav") await alternarFavoritaDoUsuario(id);
        else if (faz === "recolher") { recolhidas.has(cidade) ? recolhidas.delete(cidade) : recolhidas.add(cidade); game.user.setFlag(MODULO, "lojasRecolhidas", [...recolhidas]); }
        else if (!gm) return;
        else if (faz === "sabe") await marcarConhecida(id, !conhecidasAgora()[id]);
        else if (faz === "porta") await abrirFecharLoja(id);
        else if (faz === "cidade") await mudarCidade([id], cidade);
        else if (faz === "por") await mudarCidade(doGrupo());
        else if (faz === "abrir") await abrirLojasDaCidade(cidade);
        else if (faz === "fechar") await fecharLojasDaCidade(cidade);
        if (lista.isConnected) refazer();
        }).catch(er => { console.error("rotr | lojas", er); ui.notifications.error("Não deu para gravar a mudança nas lojas."); });
      });
    },
    rejectClose: false
  });
  if (r === "_nova") return novaLoja();
  if (r === "_modelos") return (await import("./modelos.js")).janelaModelos();
  if (r === "_diarios") return (await import("./associar.js")).janelaAssociar();
  if (r === "_exportar") return exportarLojas();
  if (escolhida) abrirLoja(escolhida);
}
