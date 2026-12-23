// Conhecidos — quais mudanças na ficha de um PC mexem no cartão do Grupo (puro, testável).

const CAMPOS = ["name", "img", "ownership", "prototypeToken.texture", "system.details.biography"];

/** Achata { a: { b: 1 } } em ["a.b"] (aceita chaves já com ponto). */
function chaves(obj, pre = "") {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return pre ? [pre] : [];
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    const c = pre ? `${pre}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) out.push(c, ...chaves(v, c));
    else out.push(c);
  }
  return out;
}

/** A atualização da ficha mexe em nome, retrato, biografia ou dono? */
export function mudancaDoGrupo(mudancas) {
  return chaves(mudancas).some(k => CAMPOS.some(c => k === c || k.startsWith(`${c}.`)));
}
