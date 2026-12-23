// =============================================================================
// Pedras de Essência — grau de sucesso e criação do item da pedra
// (lógica portada da "macro pedras nova"; funções puras, testáveis fora do jogo)
// =============================================================================

import { MODULO, QUALIDADES, PROPRIEDADES, IMAGEM_POR_COR, formatarMoeda } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

/** Grau de sucesso PF2e: 3 crítico, 2 sucesso, 1 falha, 0 falha crítica. */
export function grauDeSucesso(total, dado, cd) {
  const dif = total - cd;
  let g = dif >= 10 ? 3 : dif >= 0 ? 2 : dif <= -10 ? 0 : 1;
  if (dado === 20) g = Math.min(3, g + 1);
  if (dado === 1) g = Math.max(0, g - 1);
  return g;
}

export const QUALIDADE_POR_GRAU = ["estilhacada", "trincada", "padrao", "pristina"];

/** Imagem do estágio (nível) configurada; se não houver, a imagem padrão da cor. */
export function imagemDaPedra(nivel, corKey) {
  let porNivel = {};
  try { porNivel = globalThis.game?.settings?.get(MODULO, "imagensPorNivel") ?? {}; } catch { /* fora do jogo */ }
  return porNivel[String(nivel)] || IMAGEM_POR_COR[corKey] || IMAGEM_POR_COR.cinza;
}

/** Imagem da pedra estilhaçada; sem configuração, usa a do estágio da criatura. */
export function imagemEstilhacada(nivel, corKey) {
  let porNivel = {};
  try { porNivel = globalThis.game?.settings?.get(MODULO, "imagensPorNivel") ?? {}; } catch { /* fora do jogo */ }
  return porNivel.estilhacada || imagemDaPedra(nivel, corKey);
}

/**
 * Monta os dados do item (tipo treasure) para uma pedra.
 * @param {object} corpo   snapshot do corpo (ver extracao.js → fotografarCorpo)
 * @param {string} qualidadeKey  "pristina" | "padrao" | "trincada"
 * @param {number} quantidade
 * @param {object} opts { oculta, extrator, pericia, cd }
 */
export function dadosDoItemPedra(corpo, qualidadeKey, quantidade, opts = {}) {
  const q = QUALIDADES[qualidadeKey];
  const nivelItem = Math.max(0, corpo.nivel + q.modNivel);
  const valor = corpo.valor * q.mult;

  const totalSp = Math.round(valor * 10);
  const gp = Math.floor(totalSp / 10);
  const sp = totalSp % 10;
  const preco = {};
  if (gp > 0) preco.gp = gp;
  if (sp > 0) preco.sp = sp;
  if (!gp && !sp) preco.sp = 0;

  const valorTxt = formatarMoeda(valor);
  const vendaTxt = formatarMoeda(valor * 0.5);
  const catBase = (corpo.valorTabela || 1) * q.mult;
  const grau = nivelItem > 14 ? "Grau Alto (High-Grade)" : nivelItem > 7 ? "Grau Padrão (Standard-Grade)" : "Grau Baixo (Low-Grade)";
  const props = (corpo.propriedades ?? []).map(k => PROPRIEDADES[k]?.nome ?? k);
  const propsTxt = props.length ? props.join(", ") : "Nenhuma";
  const img = imagemDaPedra(corpo.nivel, corpo.corKey);
  const nome = `[${q.label}] Pedra de Essência ${corpo.cor} ${corpo.intensidade} (${corpo.nome})`;

  const descOculta = `
    <p>Uma gema bruta e pulsante, cristalizada na câmara cardíaca de <strong>${corpo.nome}</strong>. Apresenta tonalidade <strong>${corpo.cor.toLowerCase()}</strong> e estágio <strong>${corpo.intensidade.toLowerCase()}</strong> (condição de extração: <strong>${q.label}</strong>).</p>
    <hr />
    <p><strong>Avaliação Superficial por Categoria (${corpo.cor} ${corpo.intensidade} • ${q.label}):</strong> Comerciantes e artesãos estimam que uma pedra comum desta categoria valha em torno de <strong>${formatarMoeda(catBase * 0.5)} a ${formatarMoeda(catBase * 1.5)}</strong> (média base de <strong>${formatarMoeda(catBase)}</strong>) em matérias-primas — porém, espécimes com alta densidade vital, afinidade mágica, habilidades especiais ou ressonância de pecado podem alcançar valores consideravelmente maiores após análise.</p>
    <p><strong>Nota sobre Criação vs. Venda:</strong> O valor da pedra refere-se ao seu uso integral (100%) como matéria-prima na <strong>Criação (Crafting)</strong> de itens mágicos ou runas. Vendida pura no mercado, rende cerca de <strong>50% do valor total</strong>.</p>
    <p><em>Suas propriedades exatas e valor real dependem de análise aprofundada (Identificar Magia CD ${corpo.cd} ou avaliação profissional).</em></p>`;

  const descReal = `
    <p>Uma gema cristalizada no coração de <strong>${corpo.nome}</strong> no instante da morte, pela condensação de vitalidade e energias arcanas latentes.</p>
    <hr />
    <p><strong>PROPRIEDADES DA ESSÊNCIA:</strong></p>
    <ul>
      <li><strong>Matiz da Essência:</strong> ${corpo.cor} ${corpo.intensidade}</li>
      <li><strong>Condição da Cristalização:</strong> ${q.label}</li>
      <li><strong>Matriz Elemental:</strong> ${corpo.matriz}</li>
      <li><strong>Habilidades Cristalizadas:</strong> ${propsTxt} (+${Math.round((corpo.bonusProps ?? 0) * 100)}%)</li>
      <li><strong>Ressonância de Pecado:</strong> ${corpo.pecado ? "SIM • " + corpo.pecadoTipo : "Não"}</li>
    </ul>
    <p><strong>APLICAÇÃO EM CRIAÇÃO E COMÉRCIO (CRAFTING PF2e):</strong></p>
    <ul>
      <li><strong>Grau de Material:</strong> ${grau}</li>
      <li><strong>Teto de Manufatura:</strong> permite forjar itens e runas de até <strong>Nível ${nivelItem}</strong>.</li>
      <li><strong>Valor para Criação de Item (100%):</strong> <strong>${valorTxt}</strong></li>
      <li><strong>Valor Estimado de Venda Pura (~50%):</strong> <strong>${vendaTxt}</strong> <em>(a depender do mercador e da negociação)</em></li>
    </ul>`;

  const notasGM = `Origem: ${corpo.nome} [${(corpo.ajuste ?? "normal").toUpperCase()}] (Nível ${corpo.nivel}) | `
    + `Extrator: ${opts.extrator ?? "—"}${opts.pericia ? ` (${opts.pericia}, CD ${opts.cd})` : ""} | `
    + `Qualidade: ${q.label} | Criação: ${valorTxt} | Venda (~50%): ${vendaTxt}`;

  return {
    name: nome,
    type: "treasure",
    img,
    system: {
      description: { value: descReal, gm: notasGM },
      traits: { value: [], rarity: corpo.pecado ? "uncommon" : "common", otherTags: ["pedra-de-essencia"] },
      bulk: { value: 0.1 },
      category: "gem",
      identification: {
        status: opts.oculta === false ? "identified" : "unidentified",
        unidentified: { name: nome, img, data: { description: { value: descOculta } } }
      },
      level: { value: nivelItem },
      price: { value: preco, per: 1 },
      quantity: quantidade
    },
    flags: {
      [MODULO]: {
        pedra: {
          origem: corpo.nome, nivelOrigem: corpo.nivel, qualidade: qualidadeKey,
          cor: corpo.corKey, matriz: corpo.matriz, pecado: corpo.pecado ? corpo.pecadoTipo : null,
          propriedades: corpo.propriedades, valor
        }
      }
    }
  };
}
