// =============================================================================
// Reinos Esquecidos — contas puras (sem Foundry), testadas em tests/
// =============================================================================
export const ID = "reinos-esquecidos", CASA = "rotr-sistemas-casa";
export const PANTEOES = {
  faerunico: "Panteão de Faerûn", anao: "Anões: os Morndinsamman", elfo: "Elfos: a Seldarine", drow: "Drow: a Seldarine Sombria", gnomo: "Gnomos: os Senhores da Colina Dourada",
  halfling: "Halflings: os Filhos de Yondalla", orc: "Orcs", mulhorandi: "Mulhorand", monstro: "Dragões, gigantes e outros povos"
};
export const GRUPOS_POVOS = { anoes: "Anões", elfos: "Elfos", gnomos: "Gnomos", halflings: "Halflings", humanos: "Povos humanos", orcs: "Orcs e gnolls", planares: "Tocados pelos planos", outros: "Outros povos" };
export const TENDENCIAS = { LB: "Leal e Bom", NB: "Neutro e Bom", CB: "Caótico e Bom", LN: "Leal e Neutro", N: "Neutro", CN: "Caótico e Neutro", LM: "Leal e Mau", NM: "Neutro e Mau", CM: "Caótico e Mau" };
const LADO = { holy: "sagrado", unholy: "profano" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function santificacao(s) {
  if (!s) return "Nenhuma"; const [modo, lados] = s;
  return modo === "must" ? `Deve ser ${LADO[lados[0]]}` : `Pode escolher ${lados.map(l => LADO[l]).join(" ou ")}`;
}
export const fonteDivina = (f) => f.map(x => ({ heal: "Cura", harm: "Dano" })[x]).join(" ou ");

// ---- Línguas -------------------------------------------------------------------
/** Traduções a pôr por cima das do sistema: { "PF2E.Actor…": nome, "REINOS.Lingua…": nome } (chaves chatas). */
export function rotulosDasLinguas({ novas, nomes }, idioma = "pt") {
  const i = idioma === "en" ? 1 : 0, out = {};
  for (const [k, v] of Object.entries(novas)) out[`REINOS.Lingua.${k}`] = v[i];
  for (const [k, v] of Object.entries(nomes)) out[`PF2E.Actor.Creature.Language.${k}`] = v[i];
  return out;
}
/** O ajuste de línguas do PF2e para Faerûn: o que não tem par nos Reinos fica indisponível. */
export function raridadesDeFaerun(todas, { novas, nomes }) {
  const out = { commonLanguage: null, uncommon: [], rare: [], secret: [], unavailable: [] };
  for (const k of todas) {
    if (k === "common") continue; const v = novas[k] ?? nomes[k];
    if (!v) out.unavailable.push(k); else if (v[2] && v[2] !== "common") out[v[2]].push(k);
  }
  for (const k of ["uncommon", "rare", "secret", "unavailable"]) out[k].sort();
  return out;
}
/** Lista para o guia: comuns primeiro, depois incomuns, mortas e secretas. */
export function guiaDasLinguas({ novas, nomes }, idioma = "pt") {
  const i = idioma === "en" ? 1 : 0, ordem = { common: 0, uncommon: 1, rare: 2, secret: 3 }, titulo = ["Todo mundo conhece", "Regionais e de outros povos", "Raras e línguas mortas", "Secretas"];
  const l = Object.entries({ ...nomes, ...novas }).map(([id, v]) => ({ id, nome: v[i], g: ordem[v[2] ?? "common"], escrita: v[3], onde: v[4] })).sort((a, b) => a.g - b.g || (a.id === "common" ? -1 : b.id === "common" ? 1 : a.nome.localeCompare(b.nome, "pt")));
  return titulo.map((t, g) => ({ titulo: t, linguas: l.filter(x => x.g === g) })).filter(x => x.linguas.length);
}

// ---- Divindades ------------------------------------------------------------------
export function descricaoDivindade(d) {
  const linha = (r, v) => (v ? `<p><strong>${r}</strong> ${esc(v)}</p>` : "");
  return `<p>${esc(d.texto)}</p>${linha("Título", d.titulo)}${linha("Áreas de interesse", d.areas)}${linha("Éditos", d.editos)}${linha("Anátemas", d.anatemas)}${linha("Símbolo religioso", d.simbolo)}${linha("Animal sagrado", d.animal)}${linha("Cores sagradas", d.cores)}`
    + `<hr>${linha("Panteão", PANTEOES[d.panteao])}${linha("Poder", d.grau)}${linha("Tendência (D&D 3.5)", TENDENCIAS[d.tend])}${d.nota ? `<p><em><strong>Para o jogador.</strong> ${esc(d.nota)}</em></p>` : ""}`;
}
/** As magias que o deus dá: as três do PF2e ou, no jeito do 3.5, uma por círculo (as do PF2e continuam no lugar delas). */
export const magiasDe = (d, nove = null) => ({ ...(nove?.[d.id] ?? {}), ...d.magias });
/** O emblema do módulo. O .svg do mesmo nome é a versão lisa, que as bênçãos e as fichas antigas usam. */
export const emblemaDe = (id) => `modules/${ID}/emblemas/${id}.webp`;
/** Imagem que a divindade de uma ficha deve ter; null se já está certa ou se foi o Mestre que escolheu. */
export function imagemNova(atual, d, sua) {
  const quer = sua || d.img || emblemaDe(d.id);
  const nosso = new RegExp(`modules/[\\w-]+/emblemas/${d.id}\\.(svg|webp)$`); // o de outro módulo nosso também
  return atual !== quer && nosso.test(atual ?? "") ? quer : null;
}
/** Item "deity" do PF2e. */
export function dadosDivindade(d, { img, versao = 1, nove = null } = {}) {
  return {
    name: d.nome, type: "deity", img: img || d.img || emblemaDe(d.id),
    system: {
      slug: `faerun-${d.id}`, category: "deity", description: { value: descricaoDivindade(d), gm: "" }, rules: [], traits: { otherTags: [`faerun-${d.panteao}`] },
      publication: { title: PANTEOES[d.panteao], authors: "", license: "OGL", remaster: false },
      sanctification: d.san ? { modal: d.san[0], what: [...d.san[1]] } : null, domains: { primary: [...d.dominios], alternate: [...d.alternativos] },
      font: [...d.fonte], attribute: [...d.atributos], skill: [d.pericia], weapons: [d.arma], spells: magiasDe(d, nove)
    },
    flags: { [ID]: { deus: d.id, versao } }
  };
}
/** Texto dos Reinos que vai na frente da regra do PF2e. */
export function descricaoPovo(p) {
  const l = (r, v) => (v ? `<p><strong>${r}</strong> ${esc(v)}</p>` : "");
  return `<p>${esc(p.texto)}</p>${l("Onde vivem", p.onde)}${l("Línguas", p.linguas)}${l("Idade", p.idade)}${l("Nomes", p.nomes)}${p.nota ? `<p><em><strong>Para o jogador.</strong> ${esc(p.nota)}</em></p>` : ""}`;
}
export function combinaPovo(p, texto) { const alvo = limpo([p.nome, p.onde, p.linguas, p.texto, GRUPOS_POVOS[p.grupo]].join(" ")); return limpo(texto).split(/\s+/).filter(Boolean).every(x => alvo.includes(x)); }
const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function combina(d, { texto = "", panteao = "", dominio = "", lado = "" } = {}) {
  if (panteao && d.panteao !== panteao) return false;
  if (dominio && !d.dominios.includes(dominio) && !d.alternativos.includes(dominio)) return false;
  if (lado === "sagrado" && !d.san?.[1].includes("holy")) return false;
  if (lado === "profano" && !d.san?.[1].includes("unholy")) return false;
  const alvo = limpo([d.nome, d.titulo, d.areas, d.simbolo, d.busca].join(" "));
  return limpo(texto).split(/\s+/).filter(Boolean).every(p => alvo.includes(p));
}
/** Imagens da pasta do Mestre → { idDaDivindade: caminho }. Vale "Selûne.png", "Moradin symbol.webp", "Garl.png", "The Red Knight.png". */
export function simbolosDaPasta(arquivos, divindades) {
  const chave = (s) => limpo(s).replace(/holy|symbols?|simbolos?|emblema|icon[e]?\b|\b(of|de|do|da|the|a|o)\b/g, " ").replace(/[^a-z]/g, ""), por = new Map();
  const curto = (d) => { const p = d.nome.split(" ")[0]; return p.length > 3 && divindades.filter(x => x.nome.startsWith(`${p} `) || x.nome === p).length === 1 ? chave(p) : ""; };
  for (const f of arquivos ?? []) { const nome = decodeURIComponent(f.split("/").pop()); if (/\.(png|jpe?g|webp|svg|avif|gif)$/i.test(nome)) por.set(chave(nome.replace(/\.[^.]+$/, "")), f); }
  const out = {}; for (const d of divindades) { const f = por.get(chave(d.id.replace(/-/g, " "))) ?? por.get(chave(d.nome)) ?? por.get(d.id === "cavaleira-vermelha" ? "redknight" : curto(d)); if (f) out[d.id] = f; }
  return out;
}

// ---- Livros ------------------------------------------------------------------------
/** Seção { t, a, r, n } de um capítulo em HTML, para quem não usa o módulo da casa. */
export function htmlDoCapitulo(sec) {
  let h = (sec?.t ?? []).map(x => (x[1].startsWith("§ ") ? `<h3>${esc(x[1].slice(2))}</h3>` : `<p>${esc(x[1])}</p>`)).join("");
  if (sec?.a?.length) h += `<h3>Acontecimentos</h3><ul>${sec.a.map(x => `<li>${x[2] ? `<strong>${esc(x[2])}</strong>: ` : ""}${esc(x[1])}</li>`).join("")}</ul>`;
  if (sec?.r?.length) h += `<h3>Relatos</h3>${sec.r.map(x => `<blockquote><p>${esc(x[1])}</p>${x[2] ? `<p><em>${esc(x[2])}</em></p>` : ""}</blockquote>`).join("")}`;
  if (sec?.n?.length) h += `<hr><p><strong>Para o jogador</strong></p>${sec.n.map(x => `<p><em>${esc(x[1])}</em></p>`).join("")}`;
  return h;
}
export const primeiraMaiuscula = maiuscula;
const ESCRITAS = { thorass: "Thorass", dethek: "Dethek", espruar: "Espruar", draconica: "Iokharic", celestial: "Celestial", infernal: "Infernal", abissal: "Barazhad", aquana: "Reanaarian", "tir'su": "Meroitic Demotic", "so com as maos": "Finger Alphabet", imaskari: "Olde Thorass", hamarfae: "Olde Espruar", elfica: "Espruar", aboleth: "Ar Ciela", necril: "High Drowic", druidica: "Jungle Slang", modron: "Maras Eye" };
/** A letra do módulo Polyglot que faz as vezes da escrita de Faerûn. null: língua sem escrita própria. */
export const fonteDaEscrita = (e) => ESCRITAS[String(e ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s*\(.*$/, "").trim()] ?? null;
