// Chamar com @ — contas puras: quem pode ser chamado, quem o texto chamou e o que o aviso diz.
export const limpo = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const LETRA = /[\p{L}\p{N}_]/u;

/** usuarios: [{ id, nome, mestre, ativo, personagem, img }]. Cada alvo: { nome, sub, ids, img, nomes } — nomes são os jeitos de chamar. */
export function alvos(usuarios, eu) {
  const l = usuarios.map(u => {
    const p = u.mestre ? null : u.personagem, nome = p || u.nome, primeiro = String(nome).split(/\s+/)[0];
    return { nome, sub: p ? u.nome : u.mestre ? "Mestre" : "", ids: [u.id], img: u.img ?? null, ativo: u.ativo, nomes: [...new Set([nome, u.nome, primeiro.length > 2 ? primeiro : nome].filter(Boolean))] };
  });
  // dois com o mesmo primeiro nome: o primeiro nome sozinho não chama ninguém por engano
  const vezes = new Map(); for (const a of l) for (const n of new Set(a.nomes.map(limpo))) vezes.set(n, (vezes.get(n) ?? 0) + 1);
  for (const a of l) a.nomes = a.nomes.filter(n => n === a.nome || vezes.get(limpo(n)) === 1);
  const mestres = usuarios.filter(u => u.mestre).map(u => u.id), jogadores = usuarios.filter(u => !u.mestre).map(u => u.id);
  if (mestres.length) l.push({ nome: "Mestre", sub: mestres.length > 1 ? "todos os Mestres" : "", ids: mestres, img: null, geral: "fa-crown", ativo: usuarios.some(u => u.mestre && u.ativo), nomes: ["Mestre", "GM"] });
  if (jogadores.length) l.push({ nome: "Todos", sub: "todos os jogadores", ids: jogadores, img: null, geral: "fa-users", ativo: true, nomes: ["Todos", "Grupo"] });
  return l.map(a => ({ ...a, ids: a.ids.filter(i => i !== eu) })).filter(a => a.ids.length);
}
/** Os alvos que combinam com o que foi digitado depois do @: começo do nome primeiro, quem está na mesa na frente. */
export function sugerir(lista, busca, max = 8) {
  const b = limpo(busca), peso = (a) => { const n = [a.nome, a.sub, ...a.nomes].map(limpo); return !b || n.some(x => x.startsWith(b)) ? 0 : n.some(x => x.split(/\s+/).some(p => p.startsWith(b))) ? 1 : n.some(x => x.includes(b)) ? 2 : 9; };
  const l = lista.map((a, i) => ({ a, i, p: peso(a) })), corte = l.some(x => x.p < 2) ? 2 : 9; // no meio da palavra só quando nada começa assim
  return l.filter(x => x.p < corte).sort((x, y) => x.p - y.p || (y.a.ativo ? 1 : 0) - (x.a.ativo ? 1 : 0) || x.i - y.i).slice(0, max).map(x => x.a);
}
/** O pedaço "@bus" que está sendo digitado logo antes do cursor, ou null. "@UUID[…" e "@Check[…" do sistema não contam. */
export function digitando(antes) { const m = /(?:^|[\s(>"'“])@([^@\[\]{}<>\n]{0,30})$/u.exec(antes); return m && !/\s\s$/.test(m[1]) && m[1].split(/\s+/).length < 5 ? m[1] : null; }

/** Onde o texto chama alguém: [{ de, ate, ids }]. Vale o nome mais comprido, sem ligar para acento nem maiúscula. */
export function achar(texto, lista) {
  const t = String(texto ?? ""), nomes = lista.flatMap(a => a.nomes.map(n => ({ n: limpo(n), ids: a.ids }))).filter(x => x.n).sort((a, b) => b.n.length - a.n.length), r = [];
  for (let i = t.indexOf("@"); i >= 0; i = t.indexOf("@", i + 1)) {
    if (i && (LETRA.test(t[i - 1]) || t[i - 1] === ".")) continue; // e-mail
    for (const { n, ids } of nomes) {
      let ate = i + 1, visto = ""; while (ate < t.length && limpo2(visto).length < n.length) visto += t[ate++]; while (ate < t.length && /[\u0300-\u036f]/.test(t[ate])) visto += t[ate++];
      if (limpo2(visto) !== n || (ate < t.length && (LETRA.test(t[ate]) || t[ate] === "["))) continue; r.push({ de: i, ate, ids }); i = ate - 1; break;
    }
  }
  return r;
}
const limpo2 = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const chamados = (texto, lista) => [...new Set(achar(texto, lista).flatMap(x => x.ids))];

/** A ficha é de quem está vendo? O personagem dele, ou uma criatura dele que não é personagem de outro jogador. */
export const ehMinha = ({ meu, dono, deOutro }) => !!meu || (!!dono && !deOutro);
/** Quanto de vida mudou num "dano aplicado" do PF2e: { vida, escudo }. */
export function mudouVida(d) { const l = d?.updates ?? [], s = (re) => l.filter(x => re.test(x.path)).reduce((t, x) => t + Math.abs(Number(x.value) || 0), 0); return { vida: s(/attributes\.hp\.(value|temp|sp\.value)$/), escudo: Math.abs(Number(d?.shield?.damage) || 0), cura: !!d?.isHealing }; }
/** O texto da linha do aviso de combate. */
export function frase(x) {
  if (x.t === "ataque") return `${x.quem} atacou ${x.voce}`;
  if (x.t === "uso") return `${x.quem} usou ${x.nome} em ${x.voce}`;
  if (x.t === "dano") return x.cura ? `${x.voce === "você" ? "Você" : x.voce} recuperou ${x.vida} de vida` : [x.vida ? `${x.voce === "você" ? "Você" : x.voce} perdeu ${x.vida} de vida` : "", x.escudo ? `O escudo ${x.voce === "você" ? "" : `de ${x.voce} `}segurou ${x.escudo}` : ""].filter(Boolean).join(". ");
  return x.voce === "você" ? `Você está com ${x.nome}` : `${x.voce} está com ${x.nome}`;
}
