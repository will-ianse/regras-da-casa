// =============================================================================
// Conhecidos — ferramentas do Mestre
//   • Duplicados: junta a ficha criada pelo importador com a que já existia
//     (ex.: "Abstalar Zantus" × "Padre Abstalar Zantus").
//   • Retratos: procura imagens com o nome do NPC numa pasta (e subpastas)
//     e aplica no cartão, na ficha e no token.
// =============================================================================

import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { todosNPCs, lerNPC, salvarNPCs, mesmoNome, palavras, retratoDoAtor, categoriasUsadas, salvarCategorias, CATEGORIA_GRUPO } from "./dados.js";

const { DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const PADRAO = /mystery-man|default-icons|icons\/svg\//;
const PASTA_IMPORT = "Conhecidos (importados)";

// ---- Duplicados ---------------------------------------------------------------

function criado(a) { return a?._stats?.createdTime ?? 0; }
function importado(a) { return !!a?.getFlag?.(MODULO, "importado") || a?.folder?.name === PASTA_IMPORT; }

/** Pares [fica, sai]: fichas de NPC com nomes iguais ou um contido no outro. */
export function acharDuplicados() {
  const reg = todosNPCs();
  const atores = game.actors.filter(a => a.type === "npc");
  const pal = new Map(atores.map(a => [a.id, palavras(a.name)]));
  const pares = [], vistos = new Set();
  // Só compara quem está na lista (cartão) com as demais fichas de NPC
  for (const a of atores.filter(x => reg[x.id])) {
    const A = pal.get(a.id);
    if (!A.length) continue;
    for (const b of atores) {
      if (b.id === a.id) continue;
      const B = pal.get(b.id);
      if (!B.length || !A.some(w => w.length >= 4 && B.includes(w))) continue;
      const m = mesmoNome(a.name, b.name);
      if (!m) continue;
      // Fica: a que não veio do importador; empate → a mais antiga
      let fica = a, sai = b;
      const ia = importado(a), ib = importado(b);
      if (ia && !ib) [fica, sai] = [b, a];
      else if (ia === ib && criado(b) < criado(a)) [fica, sai] = [b, a];
      const chave = [fica.id, sai.id].sort().join("|");
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      pares.push({ fica, sai, exato: m === 2 });
    }
  }
  return pares;
}

/** Junta o cartão `de` no cartão `para` (sem perder nada). */
function juntarCartoes(para, de) {
  const n = foundry.utils.deepClone(para);
  for (const k of ["titulo", "aparencia", "personalidade", "historia", "area", "categoria", "deLonge"]) if (!n[k] && de[k]) n[k] = de[k];
  if ((!n.img || PADRAO.test(n.img)) && de.img && !PADRAO.test(de.img)) n.img = de.img;
  n.categorias2 = [...new Set([...(n.categorias2 ?? []), ...(de.categorias2 ?? [])])].filter(c => c && c !== n.categoria);
  n.imagensExtras = [...new Set([...(n.imagensExtras ?? []), ...(de.imagensExtras ?? [])])].filter(s => s !== n.img);
  const ocultas = [...(n.imagensOcultas ?? [])];
  for (const o of de.imagensOcultas ?? []) if (!ocultas.some(x => x.src === o.src)) ocultas.push(o);
  n.imagensOcultas = ocultas.filter(o => n.imagensExtras.includes(o.src));
  if (de.morto) n.morto = true;
  // quem conhece: o maior nível
  n.revelado ??= { todos: false, nivelTodos: -1, usuarios: {} };
  const r = de.revelado ?? {};
  if (r.todos) { n.revelado.todos = true; n.revelado.nivelTodos = Math.max(n.revelado.nivelTodos ?? -1, r.nivelTodos ?? 1); }
  n.revelado.usuarios ??= {};
  for (const [u, v] of Object.entries(r.usuarios ?? {})) n.revelado.usuarios[u] = Math.max(n.revelado.usuarios[u] ?? -1, v);
  // fatos (texto igual → junta quem sabe)
  n.fatos ??= [];
  const norm = (t) => palavras(t).join(" ");
  for (const f of de.fatos ?? []) {
    const igual = n.fatos.find(x => norm(x.texto) === norm(f.texto));
    if (!igual) { n.fatos.push(f); continue; }
    igual.todos ||= f.todos; igual.intimo ||= f.intimo;
    igual.usuarios = [...new Set([...(igual.usuarios ?? []), ...(f.usuarios ?? [])])];
  }
  n.relacoes ??= [];
  for (const l of de.relacoes ?? []) if (!n.relacoes.some(x => x.alvo === l.alvo && x.rotulo === l.rotulo)) n.relacoes.push(l);
  for (const campo of ["notasPrivadas", "notasPublicas"]) {
    n[campo] ??= {};
    for (const [u, t] of Object.entries(de[campo] ?? {})) n[campo][u] = n[campo][u] ? (n[campo][u] === t ? t : `${n[campo][u]}\n\n${t}`) : t;
  }
  if (!n.loja?.catalogo && de.loja?.catalogo) n.loja = { ...(n.loja ?? {}), catalogo: de.loja.catalogo };
  return n;
}

export async function mesclarDuplicados() {
  if (!game.user.isGM) return;
  try { return await _mesclarDuplicados(); }
  catch (e) { console.error(`${MODULO} | duplicados`, e); ui.notifications.error(`Duplicados: ${e.message}`); }
}
async function _mesclarDuplicados() {
  ui.notifications.info("Procurando fichas duplicadas…");
  const pares = acharDuplicados();
  if (!pares.length) return ui.notifications.info("Nenhuma ficha duplicada encontrada.");
  const lado = (a, i, v, marcado) => `<label><input type="radio" name="f${i}" value="${v}" ${marcado ? "checked" : ""}> <b>${esc(a.name)}</b><br><small>${esc(a.folder?.name ?? "sem pasta")}${lerNPC(a.id) ? " · tem cartão" : ""}</small></label>`;
  const linhas = pares.map((p, i) => `
    <tr>
      <td><input type="checkbox" name="p${i}" checked></td>
      <td>${lado(p.fica, i, "a", true)}</td>
      <td>${lado(p.sai, i, "b", false)}</td>
    </tr>`).join("");
  const res = await DialogV2.wait({
    window: { title: "Fichas duplicadas", icon: "fa-solid fa-clone" },
    classes: ["rotr-dlg"],
    position: { width: 600 },
    content: `<p>Marque em cada par a ficha que <b>fica</b>. A outra é juntada nela: fatos, quem conhece, laços e anotações passam para a que fica, e os laços de outros cartões são redirecionados.</p>
      <div class="rotr-dlg-lista"><table class="rotr-dup"><tbody>${linhas}</tbody></table></div>
      <label><input type="checkbox" name="apagar" checked> Apagar a ficha que sai (sem isso, ela só perde o cartão)</label>`,
    buttons: [
      { action: "ok", label: "Juntar marcados", icon: "fa-solid fa-code-merge", default: true,
        callback: (ev, btn) => {
          const f = btn.form.elements;
          const marcados = pares.map((p, i) => {
            if (!f[`p${i}`]?.checked) return null;
            const fica = f[`f${i}`]?.value === "b" ? p.sai : p.fica;
            return { fica, sai: fica === p.fica ? p.sai : p.fica };
          }).filter(Boolean);
          return { marcados, apagar: f.apagar.checked };
        } },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!res || res === "cancelar" || !res.marcados.length) return;

  const reg = foundry.utils.deepClone(todosNPCs());
  const mapa = {}, apagar = [];
  for (const { fica, sai } of res.marcados) {
    const cFica = mapa[fica.id] ?? reg[fica.id];
    const cSai = mapa[sai.id] ?? reg[sai.id];
    let novo;
    if (cFica && cSai) novo = juntarCartoes(cFica, cSai);
    else if (cSai) novo = { ...foundry.utils.deepClone(cSai), id: fica.id, nome: fica.name, img: PADRAO.test(fica.img ?? "") ? cSai.img : retratoDoAtor(fica) };
    else novo = cFica;
    novo.nome = fica.name;
    mapa[fica.id] = novo;
    mapa[sai.id] = null;
    reg[fica.id] = novo; delete reg[sai.id];
    // Laços que apontavam para a ficha que sai
    for (const [id, n] of Object.entries(reg)) {
      if (!n?.relacoes?.some(l => l.alvo === `npc:${sai.id}`)) continue;
      const c = mapa[id] ?? foundry.utils.deepClone(n);
      c.relacoes = c.relacoes.map(l => l.alvo === `npc:${sai.id}` ? { ...l, alvo: `npc:${fica.id}` } : l)
        .filter((l, i, arr) => arr.findIndex(x => x.alvo === l.alvo && x.rotulo === l.rotulo) === i && l.alvo !== `npc:${id}`);
      mapa[id] = c; reg[id] = c;
    }
    // A ficha que fica ganha retrato/nível da que sai, se estiver no padrão
    const upd = {};
    if (PADRAO.test(fica.img ?? "") && sai.img && !PADRAO.test(sai.img)) { upd.img = sai.img; upd["prototypeToken.texture.src"] = sai.prototypeToken?.texture?.src || sai.img; }
    if (Object.keys(upd).length) await fica.update(upd);
    if (res.apagar) apagar.push(sai.id);
  }
  await salvarNPCs(mapa);
  if (apagar.length) await Actor.implementation.deleteDocuments(apagar);
  ui.notifications.info(`${res.marcados.length} duplicado(s) juntado(s)${apagar.length ? `; ${apagar.length} ficha(s) apagada(s)` : ""}.`);
}

// ---- Retratos ----------------------------------------------------------------

const VARIANTES = new Set(["token", "retrato", "escada", "corpo", "inteiro", "close", "cena", "sexy", "full", "portrait"]);
const TITULOS = new Set(["padre", "madre", "madame", "xerife", "prefeita", "prefeito", "sr", "sra", "senhor", "senhora", "dona", "dom", "mestre", "mestra", "capitao", "capita", "lady", "lord", "lorde", "sir", "irma", "irmao", "pai", "mae", "tio", "tia", "velho", "velha", "jovem", "lorde"]);
function distancia(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const FP = () => foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;

/** Lista recursiva de imagens. */
async function listarImagens(pasta, fonte = "data", prof = 0, saida = []) {
  if (prof > 5) return saida;
  let r;
  try { r = await FP().browse(fonte, pasta); } catch { return saida; }
  for (const f of r.files ?? []) if (/\.(png|jpe?g|webp|gif|avif)$/i.test(f)) saida.push(f);
  for (const d of r.dirs ?? []) await listarImagens(d, fonte, prof + 1, saida);
  return saida;
}

function infoArquivo(url) {
  const base = decodeURIComponent(url.split("/").pop()).replace(/\.[^.]+$/, "").replace(/\(\d+\)/g, " ");
  const ws = palavras(base).filter(w => !/^\d+$/.test(w));
  const variantes = ws.filter(w => VARIANTES.has(w));
  return { url, nucleo: ws.filter(w => !VARIANTES.has(w)), token: variantes.includes("token"), retrato: variantes.includes("retrato") || !variantes.length, oculto: variantes.includes("sexy") };
}

/** Para cada cartão de NPC, as imagens cujo nome bate com o dele. */
export async function sugerirRetratos(pasta) {
  const arquivos = (await listarImagens(pasta)).map(infoArquivo).filter(a => a.nucleo.length);
  const npcs = Object.values(todosNPCs()).filter(n => !n.pc);
  const nomes = new Map(npcs.map(n => [n.id, palavras(game.actors.get(n.id)?.name ?? n.nome)]));
  // palavra "forte" que só aparece no nome de um NPC (ex.: "marta" → Marta Freixo)
  const conta = new Map();
  for (const ws of nomes.values()) for (const w of new Set(ws)) conta.set(w, (conta.get(w) ?? 0) + 1);
  // Toda palavra do arquivo tem de ser do nome, um título (padre, madame…) ou um erro de digitação dele
  const explicada = (w, ws) => ws.includes(w) || TITULOS.has(w) || (w.length >= 4 && ws.some(x => x.length >= 4 && distancia(w, x) <= 2));
  const casa = (arq, ws) => {
    if (!ws.length || !arq.nucleo.every(w => explicada(w, ws))) return 0;
    if (ws.every(w => arq.nucleo.includes(w))) return 3;                                // nome inteiro no arquivo
    if (arq.nucleo.some(w => ws.includes(w))) return 2;                                 // parte do nome
    return 1;                                                                            // só com erro de digitação
    return 0;
  };
  const porNPC = new Map();
  for (const arq of arquivos) {
    const notas = npcs.map(n => [n, casa(arq, nomes.get(n.id))]).filter(([, s]) => s > 0);
    if (!notas.length) continue;
    const melhor = Math.max(...notas.map(([, s]) => s));
    const vencedores = notas.filter(([, s]) => s === melhor);
    if (vencedores.length !== 1) continue;                                               // ambíguo (ex.: "sonho-ameiko-savah")
    const [n] = vencedores[0];
    if (!porNPC.has(n.id)) porNPC.set(n.id, []);
    porNPC.get(n.id).push({ ...arq, nota: melhor });
  }
  const sugestoes = [];
  for (const [id, arqs] of porNPC) {
    const n = lerNPC(id);
    const rosto = arqs.filter(a => !a.token && !a.oculto).sort((a, b) => (b.retrato - a.retrato) || (b.nota - a.nota) || a.url.length - b.url.length);
    const retrato = rosto[0]?.url ?? null;
    const token = arqs.filter(a => a.token).sort((a, b) => a.url.length - b.url.length)[0]?.url ?? null;
    const extras = rosto.slice(1).map(a => a.url);
    if (!retrato && !token) continue;
    const atual = n.img;
    const daPasta = (u) => decodeURIComponent(u ?? "").startsWith(decodeURIComponent(pasta));
    const sobram = (n.imagensExtras ?? []).filter(u => daPasta(u) && u !== retrato && !extras.includes(u));
    sugestoes.push({ id, nome: n.nome, atual, retrato, token, extras, sobram, trocar: sobram.length > 0 || !!retrato && retrato !== atual && (!atual || PADRAO.test(atual) || !/^Imagens-das-mesas/i.test(decodeURIComponent(atual))) });
  }
  return sugestoes.sort((a, b) => a.nome.localeCompare(b.nome));
}

export async function aplicarRetratos(pastaPadrao = "Imagens-das-mesas-foundry") {
  if (!game.user.isGM) return;
  const pasta = game.settings.get(MODULO, "conhecidosPastaImagens") || pastaPadrao;
  ui.notifications.info(`Procurando imagens em "${pasta}"…`);
  const sug = await sugerirRetratos(pasta);
  if (!sug.length) return ui.notifications.warn(`Nenhuma imagem com nome de NPC encontrada em "${pasta}".`);
  const mini = (src) => src ? `<img src="${esc(src)}" style="width:44px;height:44px;object-fit:cover;border-radius:4px;vertical-align:middle">` : "—";
  const linhas = sug.map((s, i) => `<tr>
      <td><input type="checkbox" name="s${i}" ${s.trocar ? "checked" : ""}></td>
      <td><b>${esc(s.nome)}</b>${s.extras.length ? `<br><small>+${s.extras.length} outra(s) imagem(ns)</small>` : ""}${s.sobram.length ? `<br><small style="color:#b03a2e">tira ${s.sobram.length} miniatura(s) que não é dela/dele</small>` : ""}${s.token ? `<br><small>token próprio</small>` : ""}</td>
      <td>${mini(s.atual)}</td><td>→</td><td>${mini(s.retrato ?? s.token)}</td></tr>`).join("");
  const res = await DialogV2.wait({
    window: { title: "Retratos da pasta", icon: "fa-solid fa-image-portrait" },
    classes: ["rotr-dlg"],
    position: { width: 560 },
    content: `<p>Imagens encontradas pelo nome do arquivo. Marcadas: as que hoje usam a imagem padrão ou uma imagem de fora da pasta.</p>
      <label><input type="checkbox" name="extras" checked> Também acrescentar as outras imagens (ex.: “-escada”) como miniaturas do cartão</label>
      <div class="rotr-dlg-lista"><table class="rotr-dup"><tbody>${linhas}</tbody></table></div>`,
    buttons: [
      { action: "ok", label: "Aplicar marcados", icon: "fa-solid fa-check", default: true,
        callback: (ev, btn) => ({ marcados: sug.filter((s, i) => btn.form.elements[`s${i}`]?.checked), extras: btn.form.elements.extras.checked }) },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!res || res === "cancelar" || !res.marcados.length) return;
  const mapa = {};
  for (const s of res.marcados) {
    const n = foundry.utils.deepClone(lerNPC(s.id));
    const antigo = n.img;
    if (s.retrato) n.img = s.retrato;
    n.imagensExtras = (n.imagensExtras ?? []).filter(u => !s.sobram.includes(u));
    if (res.extras) {
      n.imagensExtras = [...new Set([...(n.imagensExtras ?? []), ...s.extras])].filter(x => x !== n.img);
      if (antigo && antigo !== n.img && !PADRAO.test(antigo) && !n.imagensExtras.includes(antigo)) n.imagensExtras.push(antigo);
    }
    mapa[s.id] = n;
    const a = game.actors.get(s.id);
    if (a) {
      const upd = {};
      if (s.retrato) upd.img = s.retrato;
      if (s.token || s.retrato) upd["prototypeToken.texture.src"] = s.token ?? s.retrato;
      await a.update(upd);
    }
  }
  await salvarNPCs(mapa);
  ui.notifications.info(`Retratos aplicados em ${res.marcados.length} cartão(ões).`);
}

export function registrarConfigFerramentas() {
  game.settings.register(MODULO, "conhecidosPastaImagens", {
    name: "Pessoas que conhecemos: pasta de retratos",
    hint: "Pasta (dentro de Data) onde o botão Retratos procura imagens com o nome dos NPCs, incluindo subpastas.",
    scope: "world", config: true, type: String, default: "Imagens-das-mesas-foundry"
  });
}

// ---- Categorias ---------------------------------------------------------------

export async function gerenciarCategorias() {
  if (!game.user.isGM) return;
  const reg = Object.values(todosNPCs());
  const conta = (c) => reg.filter(n => n.categoria === c || (n.categorias2 ?? []).includes(c)).length;
  const linha = (c) => `<li class="rcat" data-orig="${esc(c)}">
      <input type="text" value="${esc(c)}"> <small>${c ? conta(c) : 0}</small>
      <button type="button" data-mover="-1" title="Subir"><i class="fa-solid fa-arrow-up"></i></button>
      <button type="button" data-mover="1" title="Descer"><i class="fa-solid fa-arrow-down"></i></button>
      <button type="button" data-tirar title="Remover (quem estava nela vai para Outros)"><i class="fa-solid fa-trash"></i></button></li>`;
  const res = await DialogV2.wait({
    window: { title: "Categorias", icon: "fa-solid fa-layer-group" },
    position: { width: 460 },
    content: `<p>A ordem aqui é a ordem dos grupos na lista. “${CATEGORIA_GRUPO}” fica sempre no topo e “Outros” sempre no fim. Mudar o nome renomeia em todos os cartões.</p>
      <ol class="rotr-cats">${categoriasUsadas().map(linha).join("")}</ol>
      <p><button type="button" data-nova><i class="fa-solid fa-plus"></i> Nova categoria</button></p>`,
    render: (ev, dlg) => {
      const el = dlg.element ?? dlg;
      const lista = el.querySelector(".rotr-cats");
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        const li = b.closest("li");
        if (b.dataset.mover && li) {
          const irmao = b.dataset.mover === "-1" ? li.previousElementSibling : li.nextElementSibling;
          if (irmao) b.dataset.mover === "-1" ? lista.insertBefore(li, irmao) : lista.insertBefore(irmao, li);
        } else if (b.hasAttribute("data-tirar") && li) {
          li.classList.toggle("removida");
          li.querySelector("input").disabled = li.classList.contains("removida");
        } else if (b.hasAttribute("data-nova")) {
          lista.insertAdjacentHTML("beforeend", linha(""));
          lista.lastElementChild.querySelector("input").focus();
        }
      });
    },
    buttons: [
      { action: "ok", label: "Salvar", icon: "fa-solid fa-floppy-disk", default: true,
        callback: (ev, btn) => {
          const itens = [...btn.form.querySelectorAll(".rcat")].map(li => ({ orig: li.dataset.orig, nome: li.querySelector("input").value.trim(), fora: li.classList.contains("removida") }));
          return itens;
        } },
      { action: "cancelar", label: "Cancelar" }
    ],
    rejectClose: false
  });
  if (!Array.isArray(res)) return;
  const lista = [], renomear = {}, remover = [];
  for (const it of res) {
    if (it.fora || !it.nome) { if (it.orig) remover.push(it.orig); continue; }
    if (it.nome === CATEGORIA_GRUPO || it.nome === "Outros") continue;
    if (it.orig && it.orig !== it.nome) renomear[it.orig] = it.nome;
    if (!lista.includes(it.nome)) lista.push(it.nome);
  }
  await salvarCategorias(lista, { renomear, remover });
  ui.notifications.info("Categorias salvas.");
}
