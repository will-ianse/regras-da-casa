// =============================================================================
// Conhecidos — importar lotes de NPCs (fichas + cartões)
// Duas entradas:
//   • importarLote("npcs-lote1")  → lê <pasta da campanha>/<lote>.json
//   • importarColando()           → janela para colar o JSON (ou escolher o arquivo),
//                                   com prévia antes de aplicar.
// Pode rodar quantas vezes quiser: não duplica fichas (procura pelo nome),
// só acrescenta fatos/laços novos, "quem conhece" nunca diminui, e só troca
// campos já preenchidos se o lote pedir em "sobrescrever".
// =============================================================================

import { campanha } from "../../../rotr-sistemas-casa/scripts/pontes.js";
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { lerNPC, todosNPCs, npcNovo, salvarNPCs, novoIdFato, acharAtorPorNome, mesmoNome } from "./dados.js";

const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const norm = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
const PADRAO = /mystery-man|default-icons|icons\/svg\//;
const CAMPOS_TEXTO = ["titulo", "aparencia", "personalidade", "historia", "area", "categoria", "deLonge", "apelido"];
const ATITUDES_OK = ["prestativa", "amistosa", "indiferente", "inamistosa", "hostil"];

/** Aceita o objeto do lote, uma lista de NPCs, ou texto com ```json ... ```. */
export function lerTextoLote(texto) {
  let t = String(texto ?? "").trim();
  const bloco = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (bloco) t = bloco[1].trim();
  const dados = JSON.parse(t);
  if (Array.isArray(dados)) return { pasta: "Conhecidos (importados)", npcs: dados };
  if (!Array.isArray(dados?.npcs)) throw new Error('O JSON precisa ter uma lista "npcs".');
  return dados;
}

/** Aplica (ou só simula) um lote. Devolve o relatório. */
export async function aplicarLote(dados, { simular = false, criarAlvos = true } = {}) {
  const rel = { basicos: [], criar: [], atualizar: [], fatos: 0, fatosAmpliados: 0, lacos: 0, campos: 0, semAlvo: [], semJogador: new Set(), avisos: [] };
  const usuarioPorNome = (n) => game.users.find(u => norm(u.name) === norm(n));
  const pastaNome = dados.pasta || "Conhecidos (importados)";
  const npcsLote = (dados.npcs ?? []).filter(e => e?.nome?.trim());
  if (npcsLote.length < (dados.npcs ?? []).length) rel.avisos.push("Entradas sem nome foram ignoradas.");

  let pasta = game.folders.find(f => f.type === "Actor" && f.name === pastaNome);
  if (!pasta && !simular) pasta = await Folder.create({ name: pastaNome, type: "Actor" });

  const idPorNome = new Map();
  // 1ª passada: fichas
  for (const e of npcsLote) {
    const forca = new Set(e.sobrescrever ?? []);
    let actor = acharAtorPorNome(e.nome);
    if (!actor) {
      rel.criar.push(e.nome);
      if (simular) { idPorNome.set(e.nome, `novo:${e.nome}`); continue; }
      const notas = `<p><strong>Aparência:</strong> ${esc(e.aparencia)}</p><p><strong>Personalidade &amp; Voz:</strong> ${esc(e.personalidade)}</p>`;
      const privadas = e.historia ? `<p><strong>História:</strong> ${esc(e.historia)}</p>` : "";
      actor = await Actor.create({
        name: e.nome, type: "npc", folder: pasta?.id, ...(e.img ? { img: e.img } : {}),
        flags: { [MODULO]: { importado: true } },
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED },
        prototypeToken: { name: e.nome, actorLink: true, disposition: 0, ...(e.img ? { texture: { src: e.img } } : {}) },
        system: {
          details: { level: { value: e.nivel ?? 0 }, blurb: e.titulo ?? "", publicNotes: notas, privateNotes: privadas },
          attributes: { hp: { value: e.pv ?? 10, max: e.pv ?? 10 } },
          traits: { rarity: "unique", value: e.tracos ?? ["human", "humanoid"] }
        }
      });
    } else {
      rel.atualizar.push(norm(actor.name) === norm(e.nome) ? e.nome : `${e.nome} → ${actor.name}`);
      const upd = {};
      if (forca.has("nome") && actor.name !== e.nome) { upd.name = e.nome; upd["prototypeToken.name"] = e.nome; }
      if (e.img && (forca.has("img") || PADRAO.test(actor.img ?? ""))) { upd.img = e.img; upd["prototypeToken.texture.src"] = e.img; }
      if (forca.has("nivel") && e.nivel != null) upd["system.details.level.value"] = e.nivel;
      if (forca.has("pv") && e.pv != null) { upd["system.attributes.hp.max"] = e.pv; upd["system.attributes.hp.value"] = e.pv; }
      if (forca.has("titulo") && e.titulo) upd["system.details.blurb"] = e.titulo;
      if ((forca.has("aparencia") && e.aparencia) || (forca.has("personalidade") && e.personalidade)) {
        const n0 = lerNPC(actor.id) ?? {};
        upd["system.details.publicNotes"] = `<p><strong>Aparência:</strong> ${esc(forca.has("aparencia") ? e.aparencia : n0.aparencia ?? e.aparencia)}</p><p><strong>Personalidade &amp; Voz:</strong> ${esc(forca.has("personalidade") ? e.personalidade : n0.personalidade ?? e.personalidade)}</p>`;
      }
      if (forca.has("historia") && e.historia) upd["system.details.privateNotes"] = `<p><strong>História:</strong> ${esc(e.historia)}</p>`;
      if (Object.keys(upd).length && !simular) await actor.update(upd);
    }
    idPorNome.set(e.nome, actor.id);
  }

  // Alvos de laço: PCs por nome, NPCs do lote, NPCs já no registro, qualquer ator
  const alvo = (nome) => {
    const pc = game.actors.find(a => a.type === "character" && norm(a.name) === norm(nome))
      ?? game.actors.find(a => a.type === "character" && ` ${norm(a.name)} `.includes(` ${norm(nome)} `));
    if (pc) return `pc:${pc.id}`;
    const doLote = [...idPorNome.entries()].find(([k]) => norm(k) === norm(nome));
    if (doLote) return `npc:${doLote[1]}`;
    const reg = Object.values(todosNPCs()).find(n => norm(n.nome) === norm(nome));
    if (reg) return `npc:${reg.id}`;
    const reg2 = Object.values(todosNPCs()).filter(n => mesmoNome(n.nome, nome) === 1);
    if (reg2.length === 1) return `npc:${reg2[0].id}`;
    const a = acharAtorPorNome(nome);
    return a ? `npc:${a.id}` : null;
  };
  const usuariosDe = (quem) => {
    const lista = Array.isArray(quem) ? quem : quem ? [quem] : [];
    const ids = [];
    for (const nome of lista) { const u = usuarioPorNome(nome); if (u) ids.push(u.id); else rel.semJogador.add(nome); }
    return ids;
  };

  // Alvos de laço que não existem em lugar nenhum: ficha básica (só o Mestre vê o cartão)
  const mapa = {};
  if (criarAlvos) {
    const faltam = [...new Set(npcsLote.flatMap(e => (e.lacos ?? []).map(l => l?.alvo).filter(Boolean)))].filter(nm => !alvo(nm));
    for (const nm of faltam) {
      rel.basicos.push(nm);
      if (simular) { idPorNome.set(nm, `novo:${nm}`); continue; }
      const a = await Actor.create({
        name: nm, type: "npc", folder: pasta?.id,
        flags: { [MODULO]: { importado: true } },
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.LIMITED },
        prototypeToken: { name: nm, actorLink: true, disposition: 0 },
        system: { details: { level: { value: 0 } }, attributes: { hp: { value: 10, max: 10 } }, traits: { rarity: "unique", value: ["human", "humanoid"] } }
      });
      idPorNome.set(nm, a.id);
      if (!lerNPC(a.id)) mapa[a.id] = { ...npcNovo(a.id, a), nome: nm };
    }
  }

  // 2ª passada: cartões
  for (const e of npcsLote) {
    const id = idPorNome.get(e.nome);
    const actor = game.actors.get(id);
    const existia = !!lerNPC(id);
    const n = foundry.utils.deepClone(lerNPC(id) ?? (actor ? npcNovo(id, actor) : { id, nome: e.nome }));
    n.nome = (new Set(e.sobrescrever ?? [])).has("nome") ? e.nome : (actor?.name ?? e.nome);
    const forca = new Set(e.sobrescrever ?? []);
    for (const c of CAMPOS_TEXTO) {
      if (!e[c]) continue;
      if (!n[c] || !existia) { n[c] = e[c]; if (existia) rel.campos++; }
      else if (forca.has(c) && n[c] !== e[c]) { n[c] = e[c]; rel.campos++; }
    }
    if (Number.isInteger(e.apelidoAte) && (n.apelidoAte == null || forca.has("apelidoAte"))) n.apelidoAte = e.apelidoAte;
    if (e.img && (!n.img || PADRAO.test(n.img) || forca.has("img"))) n.img = e.img;
    if (Array.isArray(e.categorias2) && e.categorias2.length) {
      const antes = (n.categorias2 ?? []).length;
      n.categorias2 = [...new Set([...(n.categorias2 ?? []), ...e.categorias2])].filter(c => c && c !== n.categoria);
      if (existia && n.categorias2.length !== antes) rel.campos++;
    }
    if (e.loja?.catalogo) { n.loja ??= {}; n.loja.catalogo = e.loja.catalogo; }
    if (e.atitude) {
      if (!ATITUDES_OK.includes(e.atitude)) rel.avisos.push(`${e.nome}: atitude "${e.atitude}" desconhecida (use ${ATITUDES_OK.join(", ")}).`);
      else if (!existia || forca.has("atitude") || !n.atitude) n.atitude = e.atitude;
    }
    // quem conhece (nunca diminui)
    n.revelado ??= { todos: false, nivelTodos: -1, usuarios: {} };
    n.revelado.usuarios ??= {};
    for (const [quem, nv] of Object.entries(e.revelado ?? {})) {
      const nivel = Math.max(0, Math.min(3, Number(nv) || 0));
      if (quem === "todos") { n.revelado.todos = true; n.revelado.nivelTodos = Math.max(n.revelado.nivelTodos ?? -1, nivel); continue; }
      const u = usuarioPorNome(quem);
      if (u) n.revelado.usuarios[u.id] = Math.max(n.revelado.usuarios[u.id] ?? -1, nivel);
      else rel.semJogador.add(quem);
    }
    // fatos: texto novo entra; texto que já existe ganha os jogadores novos que o sabem
    n.fatos ??= [];
    for (const f of e.fatos ?? []) {
      if (!f?.texto) continue;
      const todos = f.quem === "todos";
      const ids = todos ? [] : usuariosDe(f.quem);
      const igual = n.fatos.find(x => norm(x.texto) === norm(f.texto));
      if (igual) {
        let mudou = false;
        if (todos && !igual.todos) { igual.todos = true; mudou = true; }
        for (const uid of ids) if (!igual.todos && !(igual.usuarios ??= []).includes(uid)) { igual.usuarios.push(uid); mudou = true; }
        // no lote: "intimo" = pessoal (♥); "segredo" = fato secreto
        if (f.intimo && !igual.pessoal) { igual.pessoal = true; mudou = true; }
        if (f.segredo && !igual.intimo) { igual.intimo = true; mudou = true; }
        if (mudou) rel.fatosAmpliados++;
        continue;
      }
      n.fatos.push({ id: novoIdFato(), texto: f.texto, sessao: f.sessao ?? "", intimo: !!f.segredo, pessoal: !!f.intimo, todos, usuarios: ids, criado: Date.now() });
      rel.fatos++;
    }
    // laços (não repete o mesmo alvo+rótulo)
    n.relacoes ??= [];
    for (const l of e.lacos ?? []) {
      if (!l?.alvo || !l?.rotulo) continue;
      const a = alvo(l.alvo);
      if (!a) { rel.semAlvo.push(`${e.nome} → ${l.alvo}`); continue; }
      if (!n.relacoes.some(x => x.alvo === a && norm(x.rotulo) === norm(l.rotulo))) { n.relacoes.push({ alvo: a, rotulo: l.rotulo, intimo: !!l.intimo }); rel.lacos++; }
    }
    mapa[id] = n;
  }
  if (!simular) await salvarNPCs(mapa);
  return rel;
}

function relatorioHTML(rel, titulo) {
  const lst = (a) => a.length ? ` (${a.map(esc).join(", ")})` : "";
  return `<b>${esc(titulo)}</b><br>
    Fichas novas: ${rel.criar.length}${lst(rel.criar)}<br>
    ${rel.basicos.length ? `Fichas básicas para alvos de laço que não existiam: ${rel.basicos.length}${lst(rel.basicos)} <i>(confira se não é um PC com outro nome)</i><br>` : ""}
    Já existiam (cartão atualizado): ${rel.atualizar.length}${lst(rel.atualizar)}<br>
    Fatos novos: ${rel.fatos}${rel.fatosAmpliados ? ` · fatos que mais jogadores passam a saber: ${rel.fatosAmpliados}` : ""}<br>
    Laços novos: ${rel.lacos}${rel.campos ? ` · campos preenchidos/trocados: ${rel.campos}` : ""}
    ${rel.semAlvo.length ? `<br><span style="color:#c0392b">Laços sem alvo (ator não encontrado): ${rel.semAlvo.map(esc).join("; ")}</span>` : ""}
    ${rel.semJogador.size ? `<br><span style="color:#c0392b">Jogadores não encontrados (confira o nome do usuário): ${[...rel.semJogador].map(esc).join(", ")}</span>` : ""}
    ${rel.avisos.length ? `<br>${rel.avisos.map(esc).join("<br>")}` : ""}`;
}

async function concluir(dados, rotulo) {
  const rel = await aplicarLote(dados);
  ChatMessage.create({ content: relatorioHTML(rel, `Importação "${rotulo}"`), whisper: game.users.filter(u => u.isGM).map(u => u.id) });
  ui.notifications.info(`Importação concluída: ${rel.criar.length + rel.basicos.length} fichas novas, ${rel.criar.length + rel.atualizar.length} cartões.`);
  return rel;
}

/** Lote salvo na pasta dados/ do módulo. */
export async function importarLote(lote) {
  if (!game.user.isGM) return ui.notifications.warn("Só o Mestre importa NPCs.");
  const resp = await fetch(`${campanha.pasta}/${lote}.json`);
  if (!resp.ok) return ui.notifications.error(`Lote "${lote}" não encontrado.`);
  return concluir(await resp.json(), lote);
}

/** Janela: colar o JSON (ou escolher o arquivo), ver a prévia e aplicar. */
export async function importarColando() {
  if (!game.user.isGM) return ui.notifications.warn("Só o Mestre importa NPCs.");
  const { DialogV2 } = foundry.applications.api;
  const texto = await DialogV2.wait({
    window: { title: "Importar NPCs", icon: "fa-solid fa-file-import" },
    position: { width: 620 },
    content: `<p>Cole aqui o JSON do lote (pode ser a resposta inteira do Claude com o bloco <code>\`\`\`json</code>) ou escolha o arquivo .json.</p><p><a class="rotr-guia-link" data-guia-ia="npcs"><i class="fa-solid fa-robot"></i> Como pedir isto para uma IA</a></p>
      <textarea name="json" rows="16" style="width:100%;font-family:monospace;font-size:12px" placeholder='{ "pasta": "Conhecidos (importados)", "npcs": [ ... ] }'></textarea>
      <p><input type="file" name="arquivo" accept=".json,.txt,application/json"></p>`,
    buttons: [
      { action: "previa", label: "Ver prévia", icon: "fa-solid fa-eye", default: true,
        callback: async (ev, btn) => {
          const f = btn.form.elements.arquivo.files?.[0];
          return f ? await f.text() : btn.form.elements.json.value;
        } },
      { action: "cancelar", label: "Cancelar", icon: "fa-solid fa-xmark" }
    ],
    rejectClose: false
  });
  if (!texto || texto === "cancelar") return;
  let dados;
  try { dados = lerTextoLote(texto); }
  catch (e) { return ui.notifications.error(`JSON inválido: ${e.message}`); }
  const prev = await aplicarLote(dados, { simular: true });
  const ok = await DialogV2.confirm({
    window: { title: "Prévia da importação" },
    position: { width: 560 },
    content: `<p>${relatorioHTML(prev, `${dados.npcs.length} NPC(s) no lote`)}</p><p>Aplicar?</p>`,
    rejectClose: false
  });
  if (ok) return concluir(dados, "colado");
}
