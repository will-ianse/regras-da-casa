// =============================================================================
// Imagens leves (WebP).
//  1. Toda imagem PNG ou JPG enviada pelo Foundry vira WebP antes de subir.
//  2. O Mestre converte as que o mundo já usa: grava a cópia .webp ao lado e troca o
//     endereço nas fichas, cenas, diários, itens, tabelas e compêndios do mundo. Os arquivos
//     antigos continuam na pasta (o Foundry não deixa um módulo apagar), e dá para voltar.
// =============================================================================
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { MAIOR_LADO, ehTrocavel, pngAnimado, novoNome, chave, doMestre, enderecos, mudancas, peso, compensa } from "./regras.js";
const { DialogV2 } = foundry.applications.api, h = (t) => foundry.utils.escapeHTML(String(t ?? "")), cfg = (k) => game.settings.get(MODULO, k);
const COLECOES = ["Actor", "Item", "JournalEntry", "Scene", "RollTable", "Macro", "Cards", "Playlist"], FP = () => foundry.applications.apps.FilePicker.implementation;
let enviarOriginal = null;

/** Imagem → WebP, ou null com o motivo quando não dá ou não compensa. */
export async function paraWebp(blob, qualidade = cfg("webpQualidade")) {
  if (!/^image\/(png|jpeg)$/.test(blob.type)) return { motivo: "não é PNG nem JPG" }; if (blob.type === "image/png" && pngAnimado(new Uint8Array(await blob.slice(0, 262144).arrayBuffer()))) return { motivo: "é animada" };
  const b = await createImageBitmap(blob); try { // já vem virada como a foto manda
    if (Math.max(b.width, b.height) > MAIOR_LADO) return { motivo: "é grande demais para WebP" }; const c = document.createElement("canvas"); c.width = b.width; c.height = b.height; c.getContext("2d").drawImage(b, 0, 0);
    const n = await new Promise(ok => c.toBlob(ok, "image/webp", Math.min(1, Math.max(.3, qualidade / 100)))); c.width = 0;
    if (n?.type !== "image/webp") return { motivo: "este navegador não grava WebP" }; return compensa(blob.size, n.size) ? { blob: n } : { motivo: "não ficaria mais leve" };
  } finally { b.close(); }
}
const pasta = async (fonte, p) => { try { return (await FP().browse(fonte, p)).files.map(f => decodeURIComponent(f.split("/").pop())); } catch { return []; } };
/** Na hora de enviar. notify: false é envio de outro módulo, que pode contar com o nome que deu: não mexe. */
function ligarEnvio() {
  const C = FP(); enviarOriginal = C.upload; if (C.upload.rotrWebp) return;
  const novo = async function (fonte, alvo, arquivo, corpo = {}, op = {}) {
    try {
      if (cfg("webpAuto") && op.notify !== false && arquivo instanceof File && ehTrocavel(arquivo.name)) {
        const r = await paraWebp(arquivo);
        if (r.blob) { const antes = arquivo.size, nome = novoNome(arquivo.name, fonte && typeof alvo === "string" ? await pasta(fonte, alvo) : []); arquivo = new File([r.blob], nome, { type: "image/webp" }); ui.notifications.info(`Imagem convertida para WebP: de ${peso(antes)} para ${peso(arquivo.size)}.`); }
      }
    } catch (e) { console.warn("rotr | webp: a imagem vai como veio", e); }
    return enviarOriginal.call(this, fonte, alvo, arquivo, corpo, op);
  };
  novo.rotrWebp = true; C.upload = novo;
}

// ---- as que o mundo já usa ----------------------------------------------------------------------
async function documentos(fn) {
  for (const t of COLECOES) for (const d of game.collections.get(t)?.contents ?? []) await fn(d, null);
  for (const u of game.users) await fn(u, null);
  for (const p of game.packs) if (p.metadata.packageType === "world") for (const d of await p.getDocuments()) await fn(d, p);
}
/** Map(chave → { p, usos: Set(nomes), n }) */
export async function levantar() { const m = new Map(); await documentos((d, p) => enderecos(d.toObject(), (x) => { if (!doMestre(x)) return; const k = chave(x), o = m.get(k) ?? { p: k, usos: new Set(), n: 0 }; o.n++; o.usos.add(p ? `${d.name} (${p.title})` : d.name); m.set(k, o); })); return m; }
/** Troca num documento e no que ele tem dentro. Token solto guarda a ficha dele em "delta". */
async function trocarEm(doc, mapa) {
  const src = doc.toObject(), dentro = Object.entries(doc.constructor.metadata.embedded ?? {}).filter(([, c]) => Array.isArray(src[c])); let n = 0; const so = { ...src }; for (const [, c] of dentro) delete so[c]; const delta = doc.documentName === "Token" ? so.delta : null; if (delta) delete so.delta; delete so._stats;
  const m = mudancas(so, mapa); if (m) { await doc.update(m, { render: false, reinos: true }); n++; }
  if (delta && !doc.actorLink && doc.actor) { const md = mudancas({ img: delta.img, system: delta.system, flags: delta.flags }, mapa); if (md) { await doc.actor.update(md, { render: false }); n++; } for (const i of delta.items ?? []) { const mi = mudancas(i, mapa), it = mi && doc.actor.items.get(i._id); if (it) { await it.update(mi, { render: false }); n++; } } }
  for (const [tipo, campo] of dentro) for (const f of src[campo] ?? []) { let tem = false; enderecos(f, (x) => { if (mapa.has(chave(x))) tem = true; }); if (!tem) continue; const x = doc.getEmbeddedCollection(tipo)?.get(f._id); if (x) n += await trocarEm(x, mapa); }
  return n;
}
export async function trocarNoMundo(mapa) {
  const r = { docs: 0, erros: [] }, abertos = [];
  try { await documentos(async (d, p) => { let tem = false; enderecos(d.toObject(), (x) => { if (mapa.has(chave(x))) tem = true; }); if (!tem) return; try { if (p?.locked) { await p.configure({ locked: false }); abertos.push(p); } if (await trocarEm(d, mapa)) r.docs++; } catch (e) { console.error(`rotr | webp: ${d.name}`, e); r.erros.push(d.name); } }); }
  finally { for (const p of abertos) await p.configure({ locked: true }); } return r;
}
const emFila = async (l, n, fn) => { const it = l[Symbol.iterator](); await Promise.all(Array.from({ length: n }, async () => { for (const x of it) await fn(x); })); };
const rota = (k) => foundry.utils.getRoute(k.split("/").map(encodeURIComponent).join("/"));

async function converter(l, aviso) {
  const mapa = new Map(), fora = []; let antes = 0, depois = 0, i = 0; const pastas = new Map();
  for (const x of l) { // uma de cada vez: mapas grandes pesam na memória
    aviso?.(++i, l.length, x.p); try {
      const blob = await (await fetch(rota(x.p))).blob(), tipo = /\.png$/i.test(x.p) ? "image/png" : "image/jpeg", r = await paraWebp(blob.type === tipo ? blob : new Blob([blob], { type: tipo })); if (!r.blob) { fora.push(`${x.p} (${r.motivo})`); continue; }
      const c = x.p.lastIndexOf("/"), dir = c < 0 ? "" : x.p.slice(0, c); if (!pastas.has(dir)) pastas.set(dir, await pasta("data", dir)); const nome = novoNome(x.p.slice(c + 1), pastas.get(dir)); pastas.get(dir).push(nome);
      const s = await enviarOriginal.call(FP(), "data", dir, new File([r.blob], nome, { type: "image/webp" }), {}, { notify: false }); if (!s?.path) throw new Error("o Foundry não gravou o arquivo"); mapa.set(x.p, chave(s.path)); antes += blob.size; depois += r.blob.size;
    } catch (e) { console.error(`rotr | webp: ${x.p}`, e); fora.push(`${x.p} (${e.message})`); }
  }
  const t = mapa.size ? await trocarNoMundo(mapa) : { docs: 0, erros: [] }; if (mapa.size) await game.settings.set(MODULO, "webpTrocas", [...(cfg("webpTrocas") ?? []).filter(([a]) => !mapa.has(a)), ...mapa]);
  return { mapa, fora, antes, depois, ...t };
}
/** Volta aos endereços antigos. Os arquivos antigos precisam estar na pasta. */
export async function voltar() {
  const l = cfg("webpTrocas") ?? []; if (!l.length) return ui.notifications.info("Nenhuma imagem deste mundo foi convertida por aqui."); const ok = []; await emFila(l, 6, async ([a, b]) => { if ((await fetch(rota(a), { method: "HEAD" }).catch(() => null))?.ok) ok.push([a, b]); });
  if (!ok.length) return ui.notifications.warn("Os arquivos antigos não estão mais na pasta: não dá para voltar."); if (!await DialogV2.confirm({ window: { title: "Voltar às imagens antigas" }, classes: ["rotr-dlg"], rejectClose: false, content: `<p>${ok.length} de ${l.length} imagens antigas ainda estão na pasta. O mundo volta a usar essas.</p>` })) return;
  const r = await trocarNoMundo(new Map(ok.map(([a, b]) => [b, a]))), fica = new Set(ok.map(x => x[0])); await game.settings.set(MODULO, "webpTrocas", l.filter(([a]) => !fica.has(a))); ui.notifications.info(`Pronto: ${r.docs} documentos voltaram a usar as imagens antigas.`); return r;
}
export async function abrirWebp() {
  if (!game.user.isGM) return; ui.notifications.info("Procurando as imagens que este mundo usa…"); const m = await levantar(), l = [...m.values()], feitas = (cfg("webpTrocas") ?? []).length;
  await emFila(l, 8, async (x) => { const r = await fetch(rota(x.p), { method: "HEAD" }).catch(() => null); x.t = r?.ok ? Number(r.headers.get("content-length")) || 0 : null; }); const ok = l.filter(x => x.t).sort((a, b) => b.t - a.t), some = l.filter(x => x.t == null);
  const total = ok.reduce((s, x) => s + x.t, 0), botoes = [...(ok.length ? [{ action: "ok", label: "Converter as marcadas", icon: "fa-solid fa-feather", callback: (e, b) => [...b.form.querySelectorAll("[name=m]:checked")].map(x => ok[Number(x.value)]) }] : []), ...(feitas ? [{ action: "voltar", label: "Voltar às antigas", icon: "fa-solid fa-rotate-left" }] : []), { action: "x", label: "Fechar", default: true }];
  const q = await DialogV2.wait({ window: { title: "Imagens leves (WebP)", icon: "fa-solid fa-feather", resizable: true }, classes: ["rotr-dlg", "rotr-copia", "rotr-mundo", "rotr-webp"], position: { width: 660 }, rejectClose: false,
    content: `${ok.length ? `<p>Este mundo usa <b>${ok.length}</b> imagens PNG e JPG suas, que somam <b>${peso(total)}</b>. A cópia em WebP fica ao lado de cada uma, e o mundo passa a usar a cópia.</p><p class="hint">O Foundry não deixa o módulo apagar as antigas. No fim, você baixa a lista delas e apaga na pasta quando tiver certeza. Imagens de outros mundos na mesma pasta não mudam.</p><p><label class="rotr-marca"><input type="checkbox" name="copia" checked><span>Baixar antes a cópia completa do mundo</span></label></p>
      <div class="rm2-topo"><input type="search" name="busca" placeholder="Procurar pelo nome…" autocomplete="off"><button type="button" data-todos="1">Marcar as da lista</button><button type="button" data-todos="">Desmarcar tudo</button></div><div class="rm2-lista">${ok.map((x, i) => `<label data-nome="${h(`${x.p} ${[...x.usos].join(" ")}`.toLowerCase())}" data-tooltip="${h(x.p)}"><input type="checkbox" name="m" value="${i}" checked><span>${h(x.p.split("/").pop())}<br><small>${h([...x.usos].slice(0, 3).join(", "))}${x.usos.size > 3 ? ` e mais ${x.usos.size - 3}` : ""}</small></span><em>${peso(x.t)}</em></label>`).join("")}</div>` : `<p>Este mundo não usa nenhuma imagem PNG ou JPG sua. Está tudo leve.</p>`}${some.length ? `<p class="hint">${some.length === 1 ? "Uma imagem não foi achada" : `${some.length} imagens não foram achadas`} na pasta: ${h(some.slice(0, 6).map(x => x.p.split("/").pop()).join(", "))}${some.length > 6 ? "…" : ""}</p>` : ""}`,
    render: (ev, d) => { const el = d.element ?? ev.target.element, linhas = [...el.querySelectorAll(".rm2-lista label")], b = el.querySelector("[name=busca]"); b?.addEventListener("input", () => { const t = b.value.trim().toLowerCase(); for (const x of linhas) x.hidden = !!t && !x.dataset.nome.includes(t); }); b?.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); }); for (const k of el.querySelectorAll("[data-todos]")) k.addEventListener("click", () => { for (const x of linhas) if (!x.hidden) x.querySelector("input").checked = !!k.dataset.todos; }); el.querySelector("[name=copia]")?.addEventListener("change", (e) => { semCopia = !e.target.checked; }); },
    buttons: botoes });
  if (q === "voltar") return voltar(); if (!Array.isArray(q)) return; if (!q.length) return ui.notifications.warn("Nada foi marcado.");
  if (!semCopia) await game.modules.get(MODULO).api.copia?.mundo?.salvar?.("_antes-do-webp"); semCopia = false;
  const nota = ui.notifications.info("Convertendo imagens…", { progress: true, permanent: true }), r = await converter(q, (i, n, p) => nota.update({ pct: i / n, message: `Convertendo ${i} de ${n}: ${p.split("/").pop()}` })); nota.remove();
  const lista = [...r.mapa.keys()], x = await DialogV2.wait({ window: { title: "Imagens convertidas", icon: "fa-solid fa-feather" }, classes: ["rotr-dlg"], position: { width: 520 }, rejectClose: false,
    content: `<p><b>${r.mapa.size}</b> de ${q.length} convertidas: de <b>${peso(r.antes)}</b> para <b>${peso(r.depois)}</b>. ${r.docs} fichas, cenas, diários e itens passaram a usar as novas.</p>${r.fora.length ? `<details><summary>${r.fora.length} ficaram como estavam</summary><ul>${r.fora.slice(0, 60).map(y => `<li>${h(y)}</li>`).join("")}</ul></details>` : ""}${r.erros.length ? `<p><b>Não consegui trocar em:</b> ${h(r.erros.slice(0, 12).join(", "))}. Estes continuam com a imagem antiga.</p>` : ""}<p>Confira o mundo antes de apagar as antigas da pasta.</p>`,
    buttons: [...(lista.length ? [{ action: "lista", label: "Baixar a lista das antigas", icon: "fa-solid fa-download" }] : []), { action: "x", label: "Fechar", default: true }] });
  if (x === "lista") foundry.utils.saveDataToFile(`Imagens que este mundo (${game.world.title}) não usa mais.\r\nAntes de apagar, veja se outro mundo usa a mesma pasta.\r\n\r\n${lista.join("\r\n")}\r\n`, "text/plain", `imagens-antigas_${game.world.id}.txt`); return r;
}
let semCopia = false;
export function registrarWebpInit() {
  const r = (k, o) => game.settings.register(MODULO, k, { scope: "world", config: true, ...o });
  r("webpAuto", { name: "Imagens leves: converter ao enviar", hint: "Toda imagem PNG ou JPG enviada pelo Foundry vira WebP. As animadas e as que não ficariam mais leves vão como vieram.", type: Boolean, default: true });
  r("webpQualidade", { name: "Imagens leves: qualidade", hint: "90 quase não se distingue do original. Menos que 75 começa a aparecer.", type: Number, range: { min: 50, max: 100, step: 5 }, default: 90 });
  r("webpTrocas", { config: false, type: Array, default: [] });
  Hooks.on("getSceneControlButtons", (c) => { const g = c.tokens; if (g?.tools && game.user.isGM) g.tools.rotrWebp = { name: "rotrWebp", title: "Imagens leves (converter para WebP)", icon: "fa-solid fa-feather", button: true, visible: true, order: Object.keys(g.tools).length, onChange: () => abrirWebp().catch(e => { console.error("rotr | webp", e); ui.notifications.error(e.message); }) }; });
}
export function registrarWebpReady() { ligarEnvio(); return { abrir: abrirWebp, voltar, levantar, trocar: trocarNoMundo, converter }; }
