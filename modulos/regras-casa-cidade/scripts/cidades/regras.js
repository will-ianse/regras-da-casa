// =============================================================================
// Caderno da Cidade — regras (lógica pura, testável fora do Foundry)
// =============================================================================

export const TIPOS = {
  loja: { nome: "Loja", icone: "fa-store", cor: "#b45309" },
  taverna: { nome: "Taverna / estalagem", icone: "fa-beer-mug-empty", cor: "#a16207" },
  templo: { nome: "Templo", icone: "fa-place-of-worship", cor: "#6d28d9" },
  governo: { nome: "Governo / guarda", icone: "fa-landmark", cor: "#1d4ed8" },
  casa: { nome: "Casa / residência", icone: "fa-house", cor: "#4d7c0f" },
  marco: { nome: "Marco / ruína", icone: "fa-monument", cor: "#57534e" },
  outro: { nome: "Outro", icone: "fa-location-dot", cor: "#7b1d1d" }
};
export const tipoDe = (id) => TIPOS[id] ?? TIPOS.outro;

/** "25. Serraria de Sandpoint" → { numero: 25, nome: "Serraria de Sandpoint" }. Sem número: numero null. */
export function numeroDoNome(nome) {
  const s = String(nome ?? "").trim();
  const m = s.match(/^(?:área|area|local|n[º°o]?)?\s*(\d{1,4})[a-z]?\s*[.:\-–—)]\s*(.+)$/i);
  if (m) return { numero: Number(m[1]), nome: m[2].trim() };
  return { numero: null, nome: s };
}

/** Ids de atores citados num texto (@UUID[Actor.id], @Actor[id], data-uuid="Actor.id"). */
export function atoresNoTexto(html) {
  const s = String(html ?? ""), ids = new Set();
  for (const re of [/@UUID\[Actor\.([A-Za-z0-9]{16})/g, /@Actor\[([A-Za-z0-9]{16})/g, /data-uuid="Actor\.([A-Za-z0-9]{16})"/g]) {
    for (const m of s.matchAll(re)) ids.add(m[1]);
  }
  return [...ids];
}

/** Ids de lojas citadas como @Loja[id]. */
export function lojasNoTexto(html) {
  return [...new Set([...String(html ?? "").matchAll(/@Loja\[([\w-]+)\]/g)].map(m => m[1]))];
}

/** Junta o automático com os ajustes do Mestre: (auto + mais) − menos, sem repetir, na ordem. */
export function juntar(auto = [], mais = [], menos = []) {
  const fora = new Set(menos);
  return [...new Set([...auto, ...mais])].filter(x => !fora.has(x));
}

/** O usuário conhece o local? (visaoMestre vê tudo) */
export function conhece(local, userId, visaoMestre = false) {
  if (visaoMestre) return true;
  const r = local?.revelado ?? {};
  return !!r.todos || (r.usuarios ?? []).includes(userId);
}

/** Locais em ordem: número (sem número por último), depois nome. */
export function ordenarLocais(locais = []) {
  return [...locais].sort((a, b) => (a.numero ?? 1e9) - (b.numero ?? 1e9) || String(a.nome).localeCompare(String(b.nome)));
}

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Busca: todas as palavras no número, nome ou nome curto. */
export function combina(local, termo) {
  const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const alvo = semAcento(`${local.numero ?? ""} ${local.nome} ${local.nomeCurto ?? ""} ${tipoDe(local.tipo).nome}`);
  return palavras.every(p => alvo.includes(p));
}

/** Limita um número entre a e b. */
export const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/** Zoom em volta de um ponto (cx, cy na tela): devolve a nova câmera {x, y, z}. */
export function zoomEm(cam, fator, cx, cy, min = 0.1, max = 6) {
  const z = limitar(cam.z * fator, min, max), k = z / cam.z;
  return { z, x: cx - (cx - cam.x) * k, y: cy - (cy - cam.y) * k };
}

/** Câmera que cabe a imagem (lw × lh) na área (aw × ah), centralizada. */
export function caber(lw, lh, aw, ah) {
  if (!lw || !lh || !aw || !ah) return { x: 0, y: 0, z: 1 };
  const z = Math.min(aw / lw, ah / lh);
  return { z, x: (aw - lw * z) / 2, y: (ah - lh * z) / 2 };
}

/**
 * Permissão de um diário a partir da "foto" de antes da primeira liberação.
 * foto = { default, usuarios: {id: nivel} }; nivelVer = OBSERVER (2).
 * Devolve o objeto ownership completo.
 */
export function permissaoLiberada(foto, revelado, nivelVer = 2) {
  const own = { default: foto?.default ?? 0, ...(foto?.usuarios ?? {}) };
  if (revelado?.todos) own.default = Math.max(own.default ?? 0, nivelVer);
  for (const id of revelado?.usuarios ?? []) own[id] = Math.max(own[id] ?? -1, nivelVer);
  return own;
}

/** Foto da permissão atual (para poder devolver depois). */
export function fotoPermissao(ownership = {}) {
  const { default: d = 0, ...usuarios } = ownership;
  return { default: d, usuarios };
}

export const ninguemConhece = (r) => !r?.todos && !(r?.usuarios ?? []).length;

export function cadernoNovo(id, nome) { return { id, nome: nome || "Nova cidade", mapa: "", locais: [] }; }

export function localNovo(id, { diarioUuid = "", nome = "", numero = null, tipo = "outro" } = {}) {
  return {
    id, diarioUuid, numero, nome, nomeCurto: "", tipo, x: null, y: null,
    auto: { pessoas: [], lojas: [] },
    pessoasMais: [], pessoasMenos: [], lojasMais: [], lojasMenos: [],
    revelado: { todos: false, usuarios: [] }, foto: null
  };
}

/** Tipo provável pelo nome do local. */
export function tipoPeloNome(nome) {
  const s = semAcento(nome);
  if (/catedral|templo|igreja|capela|santuario|altar/.test(s)) return "templo";
  if (/taverna|estalagem|hospedaria|bar\b|pub|dragao enferrujad|gatinha|casa de companhia|bordel/.test(s)) return "taverna";
  if (/loja|botica|ferraria|boutique|mercado|armaz|emporio|arsenal|estabulo|alfaiat|padaria|acougue|joalheri|oficina|serraria|curtume|moinho/.test(s)) return "loja";
  if (/prefeitura|guarnic|guarda|quartel|cadeia|prisao|camara|conselho|tribunal|farol/.test(s)) return "governo";
  if (/casa|mansao|residenc|chale|cabana|lar\b/.test(s)) return "casa";
  if (/ruina|torre|ponte|monumento|marco|cemiterio|praca|velha luz|old light/.test(s)) return "marco";
  return "outro";
}
