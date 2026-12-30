// Quem fala no chat — contas puras (sem Foundry), testadas em testes/voz.
export const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const SEM_VOZ = new Set(["loot", "party", "hazard", "army"]);
/**
 * Quem pode ser escolhido. atores: [{ id, nome, img, tipo, dono, jogador }] ; tokens da cena: [{ id, nome, img, ator }].
 * O Mestre vê primeiro quem está na cena; os personagens dos jogadores ficam à parte, para não sair um por engano.
 */
export function opcoes({ mestre, atores, tokens, busca = "", limite = 40 }) {
  const q = limpo(busca), bate = (n) => q.split(/\s+/).every(p => limpo(n).includes(p)), por = new Map(atores.map(a => [a.id, a])), fala = (a) => a && a.dono && !SEM_VOZ.has(a.tipo), vistos = new Set();
  const naCena = []; for (const t of tokens) { const a = por.get(t.ator), k = `${t.ator}|${t.nome}`; if (!fala(a) || vistos.has(k) || !bate(t.nome)) continue; vistos.add(k); naCena.push({ v: `t:${t.id}`, ator: t.ator, nome: t.nome, img: t.img, jogador: a.jogador }); }
  const noMapa = new Set(naCena.map(x => x.ator)), resto = atores.filter(a => fala(a) && !noMapa.has(a.id) && bate(a.nome)).map(a => ({ v: `a:${a.id}`, ator: a.id, nome: a.nome, img: a.img, jogador: a.jogador }));
  const az = (l) => l.sort((a, b) => a.nome.localeCompare(b.nome, "pt")), g = [];
  if (!mestre) g.push({ nome: "Seus personagens", l: az([...naCena, ...resto]) });
  else {
    g.push({ nome: "Nesta cena", l: az(naCena.filter(x => !x.jogador)) });
    g.push({ nome: "Personagens dos jogadores", jogador: true, l: az([...naCena, ...resto].filter(x => x.jogador)) });
    g.push({ nome: "Outros", l: az(resto.filter(x => !x.jogador)) });
  }
  return g.filter(x => x.l.length).map(x => x.l.length > limite ? { ...x, l: x.l.slice(0, limite), mais: true } : x);
}
/** Assinatura da mensagem digitada. quem: null (a própria pessoa) ou { ator, token, nome }. */
export const assinatura = (quem, { cena = null, usuario }) => quem ? { scene: quem.token ? quem.cena ?? cena : null, token: quem.token ?? null, actor: quem.ator ?? null, alias: quem.nome } : { scene: cena, token: null, actor: null, alias: usuario };
/** O que foi digitado: "fala" (texto solto ou /ic), "gesto" (/em, /me) ou null (rolagem, sussurro, /ooc, macro: o Foundry resolve). */
export function tipoDeFala(texto) {
  const t = String(texto ?? "").replace(/<[^>]+>/g, " ").trim(), c = /^\/(\w+)(?=\s|$)/.exec(t)?.[1]?.toLowerCase();
  return !t.startsWith("/") ? "fala" : c === "ic" ? "fala" : ["em", "emote", "me"].includes(c) ? "gesto" : null;
}
/** Em que língua a pessoa fala: a que ela escolheu, se ainda a sabe; senão o Comum; null quando não sabe nem o Comum (fica como o Polyglot pôs). */
export const linguaDaFala = ({ escolhida, comum, sabe }) => escolhida && sabe(escolhida) ? escolhida : sabe(comum) ? comum : null;
