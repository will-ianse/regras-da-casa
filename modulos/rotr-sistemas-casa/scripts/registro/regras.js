// =============================================================================
// Registro de mudanças — regras puras (sem Foundry): juntar e descrever.
// Uma linha = { t, a: uuid do ator, n: nome, tp: tipo do ator, u: usuário, p: [partes] }
// Partes: pv/temp {de, para} · moeda {d:{pp,gp,sp,cp}} · item {n, q} ·
//         usos {id, n, de, para, max} · ef {n, s:"+"|"-"|"~", de, para, oc} ·
//         msg {autor, quando, html} · msgs {q}
// =============================================================================

export const TIPOS = {
  pv: ["PV e PV temporários", ["pv", "temp"]],
  itens: ["Moedas e itens", ["moeda", "item", "usos"]],
  efeitos: ["Condições e efeitos", ["ef"]],
  ficha: ["Talentos, características e nível", ["fic", "nivel"]],
  mensagens: ["Mensagens apagadas", ["msg", "msgs"]]
};
export const grupoDe = (k) => Object.keys(TIPOS).find(g => TIPOS[g][1].includes(k)) ?? "itens";

/** Junta uma parte nova às que já estão na mesma linha (mudanças que se anulam somem). */
export function juntar(partes, nova) {
  const i = partes.findIndex(p => p.k === nova.k && (
    ["pv", "temp", "nivel", "moeda", "msgs"].includes(p.k) || (p.k === "usos" ? p.id === nova.id : ["item", "ef", "fic"].includes(p.k) ? p.n === nova.n : false)));
  if (i < 0) { partes.push({ ...nova }); return partes; }
  const p = partes[i];
  if (["pv", "temp", "nivel", "usos"].includes(p.k)) { p.para = nova.para; if (p.de === p.para) partes.splice(i, 1); }
  else if (p.k === "msgs") p.q += nova.q;
  else if (p.k === "item" || p.k === "fic") { p.q += nova.q; if (!p.q) partes.splice(i, 1); }
  else if (p.k === "moeda") {
    for (const [m, v] of Object.entries(nova.d)) { p.d[m] = (p.d[m] ?? 0) + v; if (!p.d[m]) delete p.d[m]; }
    if (!Object.keys(p.d).length) partes.splice(i, 1);
  } else if (p.k === "ef") {
    // valor antes de tudo e depois de tudo (null = não tinha / não tem)
    const antes = p.s === "+" ? null : p.de ?? 0, depois = nova.s === "-" ? null : nova.para ?? 0;
    if (antes === depois) partes.splice(i, 1);
    else if (antes === null) Object.assign(p, { s: "+", de: undefined, para: nova.para });
    else if (depois === null) Object.assign(p, { s: "-", para: undefined });
    else Object.assign(p, { s: "~", para: nova.para });
  }
  return partes;
}

/** Poção com usos que foi gasta: a quantidade já diz tudo. */
export function enxugar(partes) {
  const itens = new Set(partes.filter(p => p.k === "item").map(p => p.n));
  return partes.filter(p => !(p.k === "usos" && itens.has(p.n)));
}

const MOEDA = { pp: "pl", gp: "po", sp: "pp", cp: "pc" };
const sinal = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Texto e cor de uma parte: { txt, det, tom: mais|menos|ouro|gasto|neutro } */
export function descrever(p) {
  switch (p.k) {
    case "pv": case "temp": {
      const d = p.para - p.de;
      return { txt: `${sinal(d)} PV${p.k === "temp" ? " temp." : ""}`, det: `${p.de} → ${p.para}`, tom: d > 0 ? "mais" : "menos" };
    }
    case "moeda": {
      const l = ["pp", "gp", "sp", "cp"].filter(m => p.d[m]);
      const total = l.reduce((s, m) => s + p.d[m] * { pp: 1000, gp: 100, sp: 10, cp: 1 }[m], 0);
      return { txt: l.map(m => `${sinal(p.d[m])} ${MOEDA[m]}`).join(", "), tom: total === 0 ? "neutro" : "ouro", icone: "fa-coins" };
    }
    case "item": return { txt: `${p.q > 0 ? "+" : "−"} ${p.n}${Math.abs(p.q) > 1 ? ` ×${Math.abs(p.q)}` : ""}`, tom: p.q > 0 ? "mais" : "menos" };
    case "usos": return { txt: p.n, det: `${p.de} → ${p.para}${p.max ? ` de ${p.max}` : ""} usos`, tom: p.para < p.de ? "gasto" : "mais" };
    case "ef": {
      const v = p.s === "-" ? p.de : p.para;
      if (p.s === "~") return { txt: p.n, det: `${p.de} → ${p.para}`, tom: "neutro" };
      return { txt: `${p.s === "+" ? "+" : "−"} ${p.n}${v ? ` ${v}` : ""}`, tom: p.s === "+" ? "efeito" : "neutro" };
    }
    case "nivel": return { txt: `nível ${p.para}`, det: `era ${p.de}`, tom: "ficha", icone: "fa-star" };
    case "fic": return { txt: `${p.q > 0 ? "+" : "−"} ${p.n}`, det: p.c, tom: p.q > 0 ? "ficha" : "menos", icone: "fa-scroll" };
    case "msg": return { txt: `apagou uma mensagem de ${p.autor}`, tom: "neutro", icone: "fa-trash" };
    case "msgs": return { txt: `apagou ${p.q} mensagens do chat`, tom: "neutro", icone: "fa-trash" };
    default: return { txt: "", tom: "neutro" };
  }
}

/** Partes que este leitor vê. */
export function partesVisiveis(linha, { gm = false, dono = false, grupos = null } = {}) {
  return (linha.p ?? []).filter(p => {
    if (grupos && grupos[grupoDe(p.k)] === false) return false;
    if (gm) return true;
    if (!dono || p.k === "msg" || p.k === "msgs" || p.oc) return false;
    return true;
  });
}

/** Dias a apagar: ficam os "manter" mais novos. dias: [{id, dia:"AAAA-MM-DD"}] */
export function diasVelhos(dias, manter) {
  const m = Math.max(1, Number(manter) || 15);
  const unicos = [...new Set(dias.map(d => d.dia))].sort().reverse();
  const ficam = new Set(unicos.slice(0, m));
  return dias.filter(d => !ficam.has(d.dia)).map(d => d.id);
}
