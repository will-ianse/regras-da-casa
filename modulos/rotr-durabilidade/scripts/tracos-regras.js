// Números puros dos traços (sem Foundry). Dureza que a arma de adamante ignora, por grau.
export const DUREZA_IGNORADA = { baixo: 3, padrao: 6, alto: 9 };
export const durezaRestante = (dureza, ignora) => Math.max(0, (Number(dureza) || 0) - (Number(ignora) || 0));

/** Traço de uma runa: "greaterFlaming" vira "rdur-runa-greater-flaming". */
export const chaveRuna = (slug) => `rdur-runa-${String(slug).replace(/([A-Z])/g, "-$1").toLowerCase()}`;
/** Descrição do compêndio em texto corrido, para caber na dica do mouse. */
export function textoCurto(html, max = 420) {
  const t = String(html ?? "").replace(/@UUID\[[^\]]*?([^\].]+)\](?:\{([^}]*)\})?/g, (_, a, b) => b || a.replace(/-/g, " ")).replace(/@Damage\[((?:[^[\]]|\[[^\]]*\])*)\](?:\{([^}]*)\})?/g, (_, a, b) => b || a.replace(/[()]/g, "").replace(/\[([^\]]*)\]/g, " $1").replace(/,/g, " ").replace(/\|.*$/, "")).replace(/@Check\[([^\]]*)\](?:\{([^}]*)\})?/g, (_, a, b) => { if (b) return b; const p = a.split("|"), dc = p.find(x => x.startsWith("dc:"))?.slice(3); return `${p[0].replace("type:", "")}${/^\d+$/.test(dc ?? "") ? ` DC ${dc}` : ""}`; }).replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g, (_, b) => b ?? "").replace(/\[\[[^\]]*\]\](?:\{([^}]*)\})?/g, (_, b) => b ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, "")}…` : t;
}
