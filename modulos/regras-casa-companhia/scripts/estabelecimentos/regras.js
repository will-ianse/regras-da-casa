// =============================================================================
// Estabelecimentos — regras comuns a todas as casas 
// Sem dependência do Foundry.
// =============================================================================

// CD por nível (GM Core)
export const CD_POR_NIVEL = {
  1: 15, 2: 16, 3: 18, 4: 19, 5: 20, 6: 22, 7: 23, 8: 24, 9: 26, 10: 27,
  11: 28, 12: 30, 13: 31, 14: 32, 15: 34, 16: 35, 17: 36, 18: 38, 19: 39, 20: 40
};

// Abordagens do teste: atributo → perícias válidas (id PF2e)
export const ABORDAGENS = {
  Carisma: { rotulo: "Charme & Conexão", pericias: { diplomacy: "Diplomacia", performance: "Atuação", deception: "Enganação" } },
  Destreza: { rotulo: "Graça, Ritmo & Técnica", pericias: { acrobatics: "Acrobacia", thievery: "Ladinagem" } },
  "Constituição": { rotulo: "Vigor, Paixão & Fôlego", pericias: { athletics: "Atletismo", fortitude: "Fortitude (salvamento)" } }
};

export function atributoDaPericia(pericia) {
  return Object.keys(ABORDAGENS).find(a => pericia in ABORDAGENS[a].pericias) ?? null;
}

// O que o cliente quer da noite (o Mestre ajusta a CD conforme a cortesã)
export const INTENCOES = {
  intimidade: "Intimidade (noite completa)",
  companhia: "Companhia e conversa",
  atividade: "Arte, estudo ou a especialidade dela",
  descanso: "Só dormir acompanhado(a)"
};

// Resultado do teste → duração e multiplicador de PV temporário
export const RESULTADOS = {
  3: { chave: "critico", rotulo: "Sucesso Crítico", horas: 48, multPV: 1.5 },
  2: { chave: "sucesso", rotulo: "Sucesso", horas: 24, multPV: 1.0 },
  1: { chave: "falha", rotulo: "Falha", horas: 12, multPV: 0.5 },
  0: { chave: "falhaCritica", rotulo: "Falha Crítica", horas: 0, multPV: 0 }
};

export function grauDeSucesso(total, dado, cd) {
  const dif = total - cd;
  let g = dif >= 10 ? 3 : dif >= 0 ? 2 : dif <= -10 ? 0 : 1;
  if (dado === 20) g = Math.min(3, g + 1);
  if (dado === 1) g = Math.max(0, g - 1);
  return g;
}

export function formatarPreco(gpDecimal) {
  const totalSp = Math.round(gpDecimal * 10);
  const gp = Math.floor(totalSp / 10), sp = totalSp % 10;
  if (gp && sp) return `${gp} gp ${sp} sp`;
  if (gp) return `${gp} gp`;
  return `${sp} sp`;
}

/** CDs da cortesã por estilo (preferido/secundário/oposto), antes de modificadores. */
export function cdsDaCortesa(casa, cortesa) {
  const t = casa.tiers[cortesa.tier];
  const base = CD_POR_NIVEL[t.nivel];
  return {
    base,
    pref: base + t.ajustes.pref,
    sec: base + t.ajustes.sec,
    dif: base + t.ajustes.dif
  };
}

/** CD para uma perícia específica, conforme o estilo da cortesã. */
export function cdParaPericia(casa, cortesa, pericia) {
  const attr = atributoDaPericia(pericia);
  const cds = cdsDaCortesa(casa, cortesa);
  const estilo = Object.entries(cortesa.estilos).find(([, e]) => e.attr === attr)?.[0] ?? "dif";
  return { cd: cds[estilo], estilo, attr };
}

/**
 * Calcula o pedido: preço total, especialidade grátis, validações.
 * @param {object} casa
 * @param {object} sel { cortesa, pacote, especialidades[], externa, gerais[] }
 */
export function calcularPedido(casa, sel) {
  const erros = [];
  const cortesa = casa.cortesas.find(c => c.id === sel.cortesa) ?? null;
  const pacote = casa.pacotes.find(p => p.id === sel.pacote) ?? casa.pacotes[0];
  const proprias = (sel.especialidades ?? [])
    .map(id => casa.especialidades.find(e => e.id === id))
    .filter(e => e && cortesa && e.cortesa === cortesa.id);
  const externa = sel.externa ? casa.especialidades.find(e => e.id === sel.externa) : null;
  const gerais = (sel.gerais ?? []).map(id => casa.gerais.find(g => g.id === id)).filter(Boolean);

  if (gerais.length > casa.regras.maxGerais) erros.push(`Máximo de ${casa.regras.maxGerais} serviços gerais.`);
  if (externa && cortesa && externa.cortesa === cortesa.id) erros.push("A especialidade externa deve ser de outra cortesã.");
  if (!cortesa && pacote.exigeCortesa) erros.push("Pernoite exige uma cortesã.");

  const todasEsp = [...proprias, ...(externa ? [externa] : [])];
  for (const [a, b] of casa.regras.incompativeis) {
    if (todasEsp.some(e => e.id === a) && todasEsp.some(e => e.id === b)) {
      const na = casa.especialidades.find(e => e.id === a)?.nome, nb = casa.especialidades.find(e => e.id === b)?.nome;
      erros.push(`${na} e ${nb} não podem ser combinados na mesma noite.`);
    }
  }

  // Especialidade grátis da Suíte: a mais cara entre as da própria cortesã
  let gratis = null;
  if (pacote.especialidadeGratis && proprias.length) {
    gratis = [...proprias].sort((a, b) => b.preco - a.preco)[0];
  }

  const itens = [];
  if (cortesa) itens.push({ nome: `Noite com ${cortesa.nome}`, preco: cortesa.preco });
  if (cortesa && pacote.preco) itens.push({ nome: pacote.nome, preco: pacote.preco });
  for (const e of proprias) itens.push({ nome: e.nome, preco: e === gratis ? 0 : e.preco, gratis: e === gratis });
  if (externa) itens.push({ nome: `${externa.nome} (${casa.cortesas.find(c => c.id === externa.cortesa)?.nome})`, preco: externa.preco });
  for (const g of gerais) itens.push({ nome: g.nome, preco: g.preco });

  const total = itens.reduce((s, i) => s + i.preco, 0);
  return { cortesa, pacote, proprias, externa, gerais, gratis, itens, total, erros };
}
