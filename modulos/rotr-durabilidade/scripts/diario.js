// =============================================================================
// D5 — Diário "As Regras da Casa — Durabilidade, Materiais e Forja"
// Gerado a partir da configuração ATUAL do módulo (tabela, regras de preço,
// regras de forja, efeitos e opções). Regerar atualiza as páginas geradas;
// páginas que o Mestre criar no diário são preservadas.
// Com a opção "diarioAuto", o diário se atualiza sozinho quando algo muda.
// =============================================================================

import { MOD, ESCADA, TETO_GRAU, MULT, NOME_GRAU, NOME_RARIDADE, NOME_FAMILIA, esc, config } from "./constantes.js";
import { tabela, regrasPreco, precoChassi, precoBruto, nivelAutomatico } from "./materiais.js";
import { regras, NOME_RANK } from "./forja.js";
import { defEfeito } from "./efeitos-materiais.js";
import { INFO } from "./compendio.js";

const NOME_DIARIO = "As Regras da Casa — Durabilidade, Materiais e Forja";
const n = (v, casas = 2) => (Math.round(Number(v) * 10 ** casas) / 10 ** casas).toLocaleString("pt-BR");
const pct = (v) => `${n(Number(v) * 100, 1)}%`;
const po = (v) => `${n(v)} po`;
const tabelaHTML = (cab, linhas) => `<table><thead><tr>${cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const RAR = { common: "Comum", uncommon: "Incomum", rare: "Raro", unique: "Único" };

// ---------------------------------------------------------------- páginas
function paginaVisao() {
  return `<p>Este diário é <strong>gerado pelo módulo</strong> a partir das configurações atuais da mesa. Quando o Mestre muda um número (tabela de materiais, preços, regras de forja, efeitos), as páginas se atualizam.</p>
<p><em>Não edite as páginas geradas — a próxima atualização sobrescreve. Para anotações próprias, crie páginas novas neste diário: elas são mantidas.</em></p>
<h2>Resumo</h2>
<ul>
<li><strong>Todo item tem Dureza, PV e Limiar de Quebra (LQ)</strong>, que vêm do material e das runas fundamentais.</li>
<li>O desgaste acontece em <strong>falhas críticas</strong> de ataque (arma) e <strong>acertos críticos</strong> recebidos (armadura). O Mestre aplica.</li>
<li>Os estágios são <strong>Bem cuidado → Intacto → Desgastado → Quebrado → Destruído</strong>.</li>
<li>Material precioso tem <strong>grau</strong> (baixo, padrão, alto). O grau limita as runas que o item aproveita.</li>
<li>Fabricar um item segue a <strong>forja da casa</strong>: tempo mínimo, insumos de 50% e teste às cegas.</li>
</ul>`;
}

function paginaNumeros() {
  const est = ESCADA.map((v, i) => [i === 0 ? "sem runa" : i, i === 0 ? "—" : `+${v}`, ["", "+1 com golpe/resiliente, ou Reforço menor", "+1 golpe / +2", "+2 golpe maior", "+2 golpe maior com +3", "+3 golpe maior", "+3 golpe superior", "mítica: +4 com superior, ou +3 com mítica", "+4 com golpe/resiliente mítico"][i] ?? ""]);
  return `<h2>Dureza, PV e LQ</h2>
<ul>
<li><strong>PV</strong> = Dureza × 4 (item mundano) ou × 8 (com runa fundamental). <strong>LQ</strong> = PV ÷ 2.</li>
<li>Armas e escudos comuns usam a Dureza <em>fina</em> do material. Armaduras, Escudo-Torre e Escudo-Fortaleza usam a Dureza <em>item</em>.</li>
<li>A Dureza é (material + bônus das runas) × multiplicador:
  <ul>
  <li>arma leve ×${MULT.leve} (traço ágil ou Volume L);</li>
  <li>uma mão ×${MULT.umaMao};</li>
  <li>duas mãos ×${MULT.duasMaos} (arcos contam como duas mãos);</li>
  <li>escudos e armaduras ×1.</li>
  </ul></li>
</ul>
<h3>Escada das runas fundamentais</h3>
${tabelaHTML(["Estágio", "Bônus", "Com"], est)}
<p>Nos escudos, o estágio é o da Runa de Reforço (menor = 1 … suprema = 6). O teto oficial da runa não vale aqui; só o <strong>Escudo Robusto</strong> mantém os números do PF2e.</p>
<h3>Teto pelo grau do material</h3>
<ul>
<li>Baixo: até <strong>+${TETO_GRAU.baixo}</strong>.</li>
<li>Padrão: até <strong>+${TETO_GRAU.padrao}</strong>.</li>
<li>Alto: até <strong>+${TETO_GRAU.alto}</strong> (inclui as runas míticas).</li>
<li>Runas acima do teto funcionam no ataque, no dano e na CA, mas não somam durabilidade.</li>
<li>Materiais comuns (aço, couro, tecido, madeira) contam como ${config("comunsBaixoGrau", true) ? "<strong>baixo grau</strong>" : "sem teto"}.</li>
</ul>
<h3>Runas de propriedade</h3>
<p>O nível máximo da runa depende do grau: <strong>baixo até 8, padrão até 15, alto até 20</strong>. ${config("runasAcimaDoGrau", "bloquear") === "bloquear" ? "Uma runa acima do limite não é gravada." : "Uma runa acima do limite gera só um aviso."}</p>
<h3>NPCs</h3>
<p>Itens de NPC mostram Dureza, PV e preço da casa, mas não se desgastam em combate.</p>`;
}

function paginaEstagios() {
  const ign = String(config("tiposIgnorados", "")).split(",").map(s => s.trim()).filter(Boolean).join(", ");
  const gat = { critico: "qualquer falha crítica", nat1: "só falha crítica com 1 natural", primeiro: "só no 1º ataque do turno" }[config("gatilhoArma", "critico")];
  const freq = { rodada: "1× por item por rodada", turno: "1× por item por turno", encontro: "1× por item por encontro", livre: "sem limite" }[config("frequencia", "rodada")];
  return `<h2>Estágios</h2>
${tabelaHTML(["Estágio", "Quando", "Efeito"], [
    ["<strong>Bem cuidado</strong>", "PV temporários do item", "Absorvem dano primeiro e somem quando acabam. Não voltam com o Reparar."],
    ["<strong>Intacto</strong>", "acima de 75% dos PV", "nenhum"],
    ["<strong>Desgastado</strong>", "75% dos PV ou menos", "Dureza −2 ou −25% (o maior, arredondado para baixo), menos 1 no grau padrão e menos 2 no alto."],
    ["<strong>Quebrado</strong>", "no LQ ou abaixo", "Ver abaixo. Dureza pela metade."],
    ["<strong>Destruído</strong>", "0 PV", "Inútil; o kit não conserta. Só Reforjar."]
  ])}
<h3>Quebrado</h3>
<ul>
<li><strong>Arma:</strong>
  <ul>
  <li>−2 de status no ataque;</li>
  <li>sem especialização de arma e sem especialização crítica;</li>
  <li>sem runas de propriedade (exceto as de <strong>Inscrição Perfeita</strong>) e sem os efeitos do material;</li>
  <li>potência e golpe continuam valendo.</li>
  </ul></li>
<li><strong>Armadura:</strong>
  <ul>
  <li>CA −1/−2/−3 (leve, média, pesada);</li>
  <li>sem especialização;</li>
  <li>sem runas de propriedade (exceto as de <strong>Inscrição Perfeita</strong>) e sem os efeitos do material;</li>
  <li>a penalidade de teste vale sempre e piora em 1.</li>
  </ul></li>
<li><strong>Escudo:</strong> dá no máximo +1 de CA e ainda pode Bloquear.</li>
</ul>
<h2>Desgaste em combate</h2>
<ul>
<li><strong>Arma:</strong> ${config("armaAtiva", true) ? `${gat}. A arma sofre ${config("percentualArma", 50)}% do dano normal do Golpe, menos a Dureza.` : "desligado nesta mesa."}</li>
<li><strong>Armadura:</strong> ${config("armaduraAtiva", true) ? `acerto crítico recebido. A armadura sofre ${config("percentualArmadura", 50)}% do dano, menos a Dureza.` : "desligado nesta mesa."}</li>
<li><strong>Danos que não afetam itens:</strong> ${esc(ign) || "nenhum"}${config("ignorarPersistente", true) ? ", e dano persistente" : ""}. O Couro de Dragão é imune ao elemento do dragão.</li>
<li><strong>Frequência:</strong> ${freq}.</li>
</ul>`;
}

function paginaManutencao() {
  return `<h2>Reparar (kit de reparo, 10 minutos)</h2>
<ul>
<li><strong>Teste:</strong> Artesanato contra a CD do nível do item (−2 se o item tem <strong>Encaixe Sublime</strong>).</li>
<li><strong>Sucesso crítico:</strong> recupera 10 + 10 × grau de proficiência.</li>
<li><strong>Sucesso:</strong> recupera 5 + 5 × grau.</li>
<li><strong>Falha crítica:</strong> o item sofre <strong>${esc(config("danoFalhaReparo", "(@rank+1)d6").replace("@rank", "grau"))}</strong> de dano, ignorando a Dureza (treinado 2d6 … lendário 5d6 no padrão).</li>
</ul>
<h2>Bem cuidado (1 hora)</h2>
<ul>
<li><strong>Teste:</strong> Artesanato contra a CD do nível do item (−2 com Encaixe Sublime).</li>
<li><strong>Sucesso:</strong> +15% dos PV como PV temporários.</li>
<li><strong>Sucesso crítico:</strong> +25%.</li>
<li><strong>Falha crítica:</strong> dano igual à Dureza.</li>
<li>O serviço de manutenção de uma loja conta sempre como crítico.</li>
</ul>
<h2>Reforjar (item destruído)</h2>
<ul>
<li>O item volta com todos os PV.</li>
<li><strong>Custo:</strong> ${config("taxaReforjar", 50)}% do preço do item; escudos, ${config("taxaReforjarEscudo", 25)}%.</li>
<li><strong>Prazo:</strong> 2 dias, como encomenda.</li>
</ul>`;
}

function paginaMateriais() {
  const R = regrasPreco();
  const FAM = ["metal", "madeira", "couro", "tecido"], GR = ["baixo", "padrao", "alto"];
  const lista = tabela().filter(m => !m.comum && !m.escondido)
    .sort((x, y) => FAM.indexOf(x.familia) - FAM.indexOf(y.familia) || x.base.localeCompare(y.base) || GR.indexOf(x.grau) - GR.indexOf(y.grau));
  const exArma = { type: "weapon", system: { bulk: { value: 1 } } }, exArmadura = { type: "armor", system: { bulk: { value: 2 } } };
  const linhas = lista.map(m => {
    const info = INFO.get(m.id);
    const nome = info ? `@UUID[${info.uuid}]{${esc(m.base)}}` : esc(m.base);
    return [nome, NOME_GRAU[m.grau] ?? m.grau, NOME_RARIDADE[m.raridade] ?? m.raridade, m.nivel, `${m.fina} / ${m.item}`,
      ["couro", "tecido"].includes(m.familia) ? "—" : po(precoChassi(m, exArma, R)), po(precoChassi(m, exArmadura, R)), po(precoBruto(m, R))];
  });
  return `<h2>Preço do material</h2>
<p><strong>Preço do material no item = Base × Grau × Volume × Tipo.</strong> Esse valor soma ao preço normal do item no PF2e.</p>
<ul>
<li><strong>Grau:</strong> baixo ×${n(R.mGrau.baixo)} · padrão ×${n(R.mGrau.padrao)} · alto ×${n(R.mGrau.alto)}.</li>
<li><strong>Volume:</strong> L ×${n(R.mVolume.L)} · 1 ×${n(R.mVolume["1"])} · 2 ×${n(R.mVolume["2"])} · 3 ×${n(R.mVolume["3"])} · 4 ×${n(R.mVolume["4"])} · +${n(R.mVolume.acima)} por Volume acima de 4.</li>
<li><strong>Tipo:</strong> arma ×${n(R.mTipo.arma)} · escudo ×${n(R.mTipo.escudo)} · armadura ×${n(R.mTipo.armadura)}.</li>
<li><strong>Matéria-prima</strong> (lingote, prancha, pele curtida, fardo) por Volume = Base × Grau × ${n(R.fracaoBruta)}.
  <ul>
  <li>O item pede Volume × Tipo em matéria-prima: sempre ${pct(R.fracaoBruta)} do preço do material.</li>
  <li>A unidade inteira é de Volume 1; o pedaço é L e vale 1/10.</li>
  </ul></li>
<li><strong>Nível:</strong> ${R.niveis === "faerun" ? "pelo cenário (Faerûn)" : `faixas fixas (baixo ${R.faixas.baixo}, padrão ${R.faixas.padrao}, alto ${R.faixas.alto}; +${R.faixas.incomum} incomum, +${R.faixas.raro} raro)`}. O item fica com pelo menos o nível e a raridade do material.</li>
</ul>
<h2>Materiais da mesa</h2>
${tabelaHTML(["Material", "Grau", "Raridade", "Nível", "Dureza fina / item", "Arma Vol. 1", "Armadura Vol. 2", "Matéria-prima / Vol."], linhas)}
<p><em>Clique no nome para abrir a matéria-prima no compêndio, com a lore do material.</em> Itens marcados como específicos no PF2e mantêm o preço do PF2e.</p>
<p>Nenhum material dá bônus no limite de Destreza da armadura.</p>
<p><strong>Seda Sombria</strong> é a exceção de peso: a armadura fica com 1 Volume a menos e a penalidade de teste melhora em 1, mas a Dureza é baixa.</p>`;
}

function paginaEfeitos() {
  const vistos = new Set();
  const blocos = [];
  for (const m of tabela().filter(x => !x.comum && !x.escondido)) {
    const d = defEfeito(m.id);
    const t = d?.texto ?? {};
    if (!t.arma && !t.armadura) continue;
    const chave = `${m.base}|${m.grau}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    blocos.push(`<li><strong>${esc(m.base)} (${NOME_GRAU[m.grau]})</strong>${t.arma ? `<br>Arma: ${esc(t.arma)}` : ""}${t.armadura ? `<br>Armadura: ${esc(t.armadura)}` : ""}</li>`);
  }
  return `<p>Os efeitos valem enquanto a arma está empunhada ou a armadura vestida, e somem se o item quebrar. O que está marcado "à mão" é aplicado pelo Mestre.</p>
<ul>${blocos.join("")}</ul>`;
}

function paginaForja() {
  const R = regras();
  const RP = regrasPreco();
  const rk = (k) => NOME_RANK[k] ?? k;
  return `<h2>1. Quem pode fabricar</h2>
<ul>
<li><strong>Grau exigido</strong> (o maior destes):
  <ul>
  <li>item mundano de material comum: Treinado;</li>
  <li>item mágico ou de material precioso, pelo nível efetivo (o maior entre item e material): até 8 Especialista · 9–15 Mestre · 16+ Lendário;</li>
  <li>piso pelo grau do material: baixo ${rk(R.rankPorGrau.baixo)} · padrão ${rk(R.rankPorGrau.padrao)} · alto ${rk(R.rankPorGrau.alto)};</li>
  <li><strong>Oricalco: sempre Lendário.</strong></li>
  </ul></li>
<li><strong>Acima do alcance:</strong> dá para tentar até ${R.ranksAcima} grau acima do seu, e até o nível do personagem +${R.alcanceNivel["1"]}/+${R.alcanceNivel["2"]}/+${R.alcanceNivel["3"]}/+${R.alcanceNivel["4"]} (Treinado/Especialista/Mestre/Lendário).</li>
<li><strong>Talentos:</strong> itens mágicos pedem <strong>Criação Mágica</strong>; alquímicos, <strong>Criação Alquímica</strong>. A calculadora avisa, mas quem decide é o Mestre.</li>
</ul>
<h2>2. CD</h2>
<p>A CD é a do nível do item, mais a raridade: +${R.cdRaridade.uncommon} se incomum, +${R.cdRaridade.rare} se raro, +${R.cdRaridade.unique} se único.</p>
<h2>3. Insumos (50%)</h2>
<ul>
<li>Para começar, o artesão entrega <strong>50% do valor do item</strong>. Essa parte nunca é abatida com trabalho.</li>
<li>${pct(RP.fracaoBruta)} do preço do material vai em <strong>matéria-prima do grau</strong>; o resto, em <strong>reagentes místicos</strong>, que podem ser pagos com Pedras Mágicas (valem 100% no crafting).</li>
<li>Os outros 50% saem em ouro ou Pedras ao fim do T<sub>mín</sub>, ou se abatem com dias extras de trabalho.</li>
</ul>
<h2>4. Tempo mínimo (T<sub>mín</sub>)</h2>
<p><strong>T<sub>mín</sub> = (nível + ${R.diasBase}) × M_Nível × M_Grau × M_Volume × M_Raridade × M_Fórmula</strong></p>
<ul>
<li><strong>M_Nível:</strong> −${pct(R.porNivelAcima)} por nível do artesão acima do item; +${pct(R.porNivelAbaixo)} por nível abaixo.</li>
<li><strong>M_Grau</strong> (do artesão contra o exigido): −1 ×${n(R.mRank["-1"])} · igual ×${n(R.mRank["0"])} · +1 ×${n(R.mRank["1"])} · +2 ×${n(R.mRank["2"])} · +3 ×${n(R.mRank["3"])}.</li>
<li><strong>M_Volume:</strong> N ×${n(R.mVolume.N ?? 0.6)} · L ×${n(R.mVolume.L)} · 1 ×${n(R.mVolume["1"])} · 2 ×${n(R.mVolume["2"])} · 3 ×${n(R.mVolume["3"])} · 4 ×${n(R.mVolume["4"])} · 5+ = 1 + Volume × ${n(R.mVolume.porVolume5)}.</li>
<li><strong>M_Raridade:</strong> ${Object.entries(R.mRaridade).map(([k, v]) => `${RAR[k]} ×${n(v)}`).join(" · ")}.</li>
<li><strong>Sem fórmula:</strong> ${Object.entries(R.mSemFormula).map(([k, v]) => `${RAR[k]} ×${n(v)}`).join(" · ")}.</li>
<li><strong>M_Perícia:</strong> −${pct(R.porPontoPericia)} por ponto de bônus de Artesanato <em>além de nível + proficiência</em> (Inteligência, item, talentos, o Aid, bônus de tempo dado pelo Mestre), até −${pct(R.limitePericia)}. Extra negativo atrasa na mesma proporção (até +${pct(R.limitePericia)}); zero não muda nada.</li>
<li><strong>M_Grupo:</strong> −${pct(R.porAjudante)} por ajudante que trabalha junto o projeto inteiro (Communal Crafting, Forja em Dupla ou decisão do Mestre), até −${pct(R.limiteGrupo)}. Ajudante de Aid avulso não conta aqui.</li>
<li><strong>Arredondamento:</strong> cada etapa guarda o tempo exato, com mínimo de 1 dia. Só o total é arredondado. A calculadora mostra também as horas (${R.horasDia} h por dia de trabalho).</li>
</ul>
<h2>5. Etapas</h2>
<ul>
<li>Cada componente é uma etapa própria, com nível, valor, CD e tempo: o chassi (item + material) e cada runa. A calculadora aceita qualquer item físico.</li>
<li>Runas que já existem e serão transferidas não entram.</li>
<li><strong>Rolagem única (opcional):</strong> junta tudo em um teste, com a CD mais alta e sem os dias-base de cada etapa.</li>
<li><strong>Consumíveis</strong> saem em lote de até 4 iguais no mesmo tempo; o valor e os insumos multiplicam.</li>
<li><strong>Retentar:</strong> depois de uma falha ou falha crítica, a etapa pode ser recomeçada. Os dias e a perda da tentativa que falhou continuam contando no total.</li>
</ul>
<h2>6. Teste de abertura (1º dia)</h2>
<p>O jogador rola <strong>às cegas</strong>: pela calculadora, ou pelo cartão que o Mestre manda ao chat (cada jogador clica no seu teste). Só o Mestre vê o resultado, e a calculadora dele se preenche sozinha.</p>
<ul>
<li><strong>Bônus de Artesanato:</strong> os da ficha (Specialty Crafting, ferramentas, itens) aparecem para marcar ou desmarcar. Bônus de momento, como Heroism e Guidance, entram só no teste, não no tempo.</li>
<li><strong>Aid</strong> (o ajudante rola antes do artesão):
  <ul>
  <li>CD do ajudante comum: a do teste${R.aidCd ? ` ${R.aidCd > 0 ? "+" : "−"}${Math.abs(R.aidCd)}` : ""}. CD do parceiro da Forja em Dupla: a do teste ${R.aidCdDupla >= 0 ? "+" : "−"}${Math.abs(R.aidCdDupla)}.</li>
  <li>Resultado: sucesso +1; crítico +2 (+3 se quem ajuda é mestre, +4 se lendário); falha 0; falha crítica −1. O parceiro da Forja em Dupla dá +${R.aidExtraDupla} a mais no sucesso e no crítico.</li>
  <li>Com vários ajudantes, vale o <strong>melhor bônus</strong> e a <strong>pior penalidade</strong>.</li>
  <li>O Aid conta no teste <strong>e no tempo</strong> (M_Perícia), para o bem e para o mal.</li>
  <li><strong>Regra da casa:</strong> na forja o Aid soma com Specialty Crafting; não disputam.</li>
  <li>Sem talento, alguém ainda pode dar um <strong>Aid avulso</strong>: vale no teste e no tempo, mas não dá o desconto de grupo.</li>
  </ul></li>
<li><strong>Impeccable Crafting:</strong> no item da sua especialidade, o sucesso conta como sucesso crítico.</li>
</ul>
${tabelaHTML(["Resultado", "Efeito"], [
    ["<strong>Sucesso crítico</strong>", `T<sub>mín</sub> −${pct(R.critReducao)} (a janela de abatimento diminui junto), mais o benefício da etapa (abaixo).`],
    ["<strong>Sucesso</strong>", "Trabalha o T<sub>mín</sub> completo e depois escolhe entre pagar o resto ou abater."],
    ["<strong>Falha</strong>", `O problema aparece em ${pct(R.falhaEm)} do T<sub>mín</sub> (mínimo ${R.falhaMinDias} dias). ${R.perdaFalhaIns ? `Perde ${pct(R.perdaFalhaIns)} dos insumos.` : "Perde só o tempo; os insumos voltam."}`],
    ["<strong>Falha crítica</strong>", `Acidente em ${pct(R.falhaEm)} do T<sub>mín</sub>. Perde ${pct(R.perdaCritMinIns)} dos insumos entregues, mais ${pct(R.perdaPorPontoIns)} por ponto que o total ficou abaixo de (CD − 10), até ${pct(R.perdaCritMaxIns)}.`]
  ])}
<h3>O que o sucesso crítico dá</h3>
<ul>
<li><strong>Chassi:</strong> Encaixe Sublime. O item fica com CD −2 em Reparar e Bem cuidado, para sempre.</li>
<li><strong>Runa de propriedade:</strong> Inscrição Perfeita. A runa continua funcionando com o item Quebrado (só para quando ele é destruído).</li>
<li><strong>Runa fundamental:</strong> Runa Assentada. Transferir essa runa depois sai sem custo e sem teste.</li>
<li><strong>Consumível:</strong> Lote Generoso. +1 unidade de graça (na munição, +1 pacote).</li>
<li><strong>Kits e ferramentas:</strong> só o tempo menor.</li>
</ul>
<p>O Mestre marca as estrelas na linha "Runas:" do painel do item; o Encaixe Sublime tem o seu botão ★.</p>
<h2>Talento da casa: Forja em Dupla</h2>
<p><strong>Forja em Dupla</strong> <em>(Cooperative Crafting, versão da casa)</em> — Talento 2 · Incomum · Geral · Perícia<br>
<strong>Pré-requisito</strong> especialista em Artesanato<br>
<strong>Acesso</strong> a critério do Mestre (ex.: ferreiros que aprenderam e trabalham juntos desde sempre)</p>
<p>Você e um parceiro forjam como se fossem um só par de mãos. O parceiro precisa ter este talento. Você só pode ter um por vez, e trocar exige uma semana de downtime trabalhando juntos.</p>
<p>Quando vocês dois fabricam o mesmo item, do começo ao fim, na mesma oficina:</p>
<ul>
<li><strong>Papéis.</strong> Um é o artesão principal e faz o teste de abertura. O outro faz o Aid com Artesanato, contra a CD do teste ${R.aidCdDupla >= 0 ? "+" : "−"}${Math.abs(R.aidCdDupla)}. Os dois podem dividir os insumos.</li>
<li><strong>Mãos afinadas.</strong> O principal conta como <strong>1 nível acima</strong> para o alcance e o M_Nível.</li>
<li><strong>Ritmo de dupla.</strong> O parceiro conta como <strong>dois ajudantes</strong> no M_Grupo (−${pct(Math.min(R.porAjudante * 2, R.limiteGrupo))}). Não há espaço para outros ajudantes.</li>
<li><strong>Confiança de bancada.</strong> O Aid do parceiro dá +${1 + R.aidExtraDupla} no sucesso e +${2 + R.aidExtraDupla} no sucesso crítico (+${3 + R.aidExtraDupla} se ele é mestre, +${4 + R.aidExtraDupla} se é lendário).</li>
${R.compassoDupla !== false ? `<li><strong>No mesmo compasso.</strong> Se o Aid for um <strong>sucesso crítico</strong>, um sucesso no teste de abertura vira sucesso crítico. Se for uma <strong>falha crítica</strong>, o Aid dá −1 e o resultado do teste piora um grau.</li>` : ""}
</ul>
<h2>Communal Crafting (regras da casa)</h2>
<p>Talento 2 · Comum · Geral · Perícia · <strong>Pré-requisito</strong> especialista em Artesanato</p>
<p>Você dirige outras pessoas na fabricação de um item. Só você precisa deste talento.</p>
<ul>
<li><strong>Ajudantes.</strong> Cada um rola o Aid com uma perícia em que é treinado: Artesanato ou outra que o Mestre considere ligada ao item.</li>
<li><strong>Aid.</strong> A CD e os bônus do ajudante comum (seção 6). Valem só o melhor bônus e a pior penalidade.</li>
<li><strong>Grupo.</strong> Cada ajudante presente no projeto inteiro tira ${pct(R.porAjudante)} do tempo, até −${pct(R.limiteGrupo)}.</li>
<li><strong>Mão emprestada.</strong> Você também pode ser o ajudante quando outra pessoa fabrica, se ela aceitar.</li>
</ul>
<h2>Encomendar numa oficina</h2>
<ul>
<li>O prazo normal da loja é o T<sub>mín</sub> mais o trabalho extra que paga o lucro de 50% do artesão. Ele trabalha mais horas por dia que um aventureiro (12 h, contra ${R.horasDia} h).</li>
<li><strong>Ajudantes:</strong> personagens do grupo ou gente contratada encurtam o prazo como no Communal Crafting, sem taxa. O contratado cobra diária; o personagem fica ocupado até o fim.</li>
<li><strong>Taxa de urgência:</strong> tirar todo o trabalho extra custa 50% do valor do item; tirar metade, 25%, e assim por diante. O artesão nunca entrega antes do T<sub>mín</sub>.</li>
</ul>
<h2>7. Melhorar o grau do material</h2>
<ul>
<li>Um item de material precioso pode subir de grau (ex.: Mitril Padrão → Mitril Alto) sem ser refeito. As runas ficam no item.</li>
<li><strong>Valor:</strong> a diferença entre o preço do material novo e o do antigo.</li>
<li><strong>Insumos:</strong> a matéria-prima do grau novo, e o resto em reagentes.</li>
<li><strong>Nível, CD e grau exigido:</strong> os do material novo.</li>
<li><strong>Tempo:</strong> ${pct(R.melhorarGrau)} do T<sub>mín</sub> normal, porque o chassi já existe.</li>
</ul>
<h3>Melhorar uma runa</h3>
<ul>
<li><strong>Fundamental</strong> (+1 → +2, golpe → golpe maior… até as míticas) e <strong>de propriedade</strong> com versões maiores (ex.: Flamejante → Flamejante Maior, Fortificante → Fortificante Maior).</li>
<li>Paga a diferença de preço, com o nível, a CD e a raridade da runa nova, em ${pct(R.melhorarRuna)} do T<sub>mín</sub>.</li>
<li>Na calculadora, a linha de melhoria mostra o valor antigo, o novo e a diferença.</li>
</ul>
<h2>8. Abatimento</h2>
<ul>
<li>Depois do T<sub>mín</sub>, até mais ${pct(R.janela)} do T<sub>mín</sub> em dias (arredondado para cima).</li>
<li>Cada dia abate (50% do valor) ÷ janela.</li>
<li>O artesão para quando quiser e paga o saldo em ouro ou Pedras.</li>
<li>Os <strong>dias extras no geral</strong> da calculadora vão primeiro para as etapas que abatem mais ouro por dia.</li>
<li>No fim, o Mestre manda o resumo ao chat: resultados, dias, perdas e quanto falta pagar.</li>
</ul>`;
}

function paginaEspecificos() {
  return `<h2>Itens específicos</h2>
<p>Itens específicos (com efeito próprio, como uma Juggernaut Plate) são montados à mão:</p>
<ol>
<li>Pegue o item original do compêndio.</li>
<li>Na ficha, <strong>desmarque "Specific Magic Weapon/Armor/Shield"</strong>. Assim o material e as runas ficam editáveis e o preço segue a casa.</li>
<li>Coloque o material e as runas que faltam. Cada componente que falta é uma etapa própria da forja, com nível e valor próprios.</li>
</ol>
<ul>
<li><strong>Chassi pronto:</strong> um chassi já pronto (do material certo) e runas que já existem são descontados do preço e continuam ativos.</li>
<li><strong>Runa Alma:</strong> a runa nativa do item pode ser <strong>aprimorada</strong>, nunca removida nem trocada. Os espaços livres aceitam outras runas de propriedade.</li>
<li><strong>Drenagem Mística</strong> (desfazer o efeito específico):
  <ul>
  <li>ritual de 3 a 5 dias;</li>
  <li>recupera <strong>50% do valor do efeito em Pedras Mágicas</strong>;</li>
  <li>preserva o chassi, as runas fundamentais e a runa Alma.</li>
  </ul></li>
</ul>`;
}

export const PAGINAS = [
  ["visao", "Como funciona", paginaVisao],
  ["numeros", "Dureza, PV e runas", paginaNumeros],
  ["estagios", "Estágios e desgaste", paginaEstagios],
  ["manutencao", "Reparar, Bem cuidado e Reforjar", paginaManutencao],
  ["materiais", "Materiais: preço e nível", paginaMateriais],
  ["efeitos", "Efeitos dos materiais", paginaEfeitos],
  ["forja", "Forja", paginaForja],
  ["especificos", "Itens específicos", paginaEspecificos]
];

export const diarioExistente = () => game.journal.find(j => j.getFlag(MOD, "diario"));

/** Cria ou atualiza o diário. Páginas criadas pelo Mestre ficam como estão. */
export async function gerarDiario({ silencioso = false, abrir = false } = {}) {
  if (!game.user.isGM) return;
  let diario = diarioExistente();
  if (!diario) {
    diario = await JournalEntry.create({
      name: NOME_DIARIO,
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
      flags: { [MOD]: { diario: true } }
    });
  }
  const criar = [], atualizar = [];
  PAGINAS.forEach(([chave, nome, fn], i) => {
    const content = fn();
    const pg = diario.pages.find(p => p.getFlag(MOD, "pagina") === chave);
    if (pg) {
      if (pg.text?.content !== content || pg.name !== nome) atualizar.push({ _id: pg.id, name: nome, "text.content": content, sort: (i + 1) * 1000 });
    } else criar.push({ name: nome, type: "text", text: { content, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML }, sort: (i + 1) * 1000, flags: { [MOD]: { pagina: chave } } });
  });
  if (criar.length) await diario.createEmbeddedDocuments("JournalEntryPage", criar);
  if (atualizar.length) await diario.updateEmbeddedDocuments("JournalEntryPage", atualizar);
  await copiarParaCompendio(diario).catch(e => console.warn(`${MOD} | diário no compêndio`, e));
  if (!silencioso) ui.notifications.info(`Diário de regras ${criar.length === PAGINAS.length ? "criado" : "atualizado"} (${criar.length + atualizar.length} página(s)).`);
  if (abrir) diario.sheet.render(true);
  return diario;
}

/** Sobe quando o texto das regras muda: o diário já criado se refaz ao abrir o mundo (se a atualização automática estiver ligada). */
const VERSAO_TEXTO = 3;
export async function atualizarTextoDoDiario() {
  const d = diarioExistente();
  if (!d || !config("diarioAuto", true) || (Number(d.getFlag(MOD, "texto")) || 0) >= VERSAO_TEXTO) return;
  await gerarDiario({ silencioso: true });
  await d.setFlag(MOD, "texto", VERSAO_TEXTO);
}

/** Cópia do diário no compêndio "Regras da Casa: Diário" (mesma pasta dos materiais). */
export async function copiarParaCompendio(diario = diarioExistente()) {
  const pack = game.packs.get(`${MOD}.regras`);
  if (!pack || !diario || !game.user.isGM) return;
  const travado = pack.locked;
  if (travado) await pack.configure({ locked: false });
  try {
    const idx = await pack.getIndex({ fields: [`flags.${MOD}.diario`] });
    for (const e of idx.filter(e => e.flags?.[MOD]?.diario)) await (await pack.getDocument(e._id))?.delete();
    const dados = diario.toCompendium(pack);
    await JournalEntry.implementation.create(dados, { pack: pack.collection });
  } finally { if (travado) await pack.configure({ locked: true }); }
}

/** No início: se o diário existe e o compêndio ainda não tem a cópia, copia. */
export async function sincronizarCompendioDiario() {
  const pack = game.packs.get(`${MOD}.regras`);
  if (!game.user.isGM || !pack || !diarioExistente()) return;
  const idx = await pack.getIndex({ fields: [`flags.${MOD}.diario`] });
  if (!idx.some(e => e.flags?.[MOD]?.diario)) await copiarParaCompendio();
}

/** Atualização automática: quando uma configuração do módulo muda, regera (se o diário já existir). */
let espera = null;
export function registrarAutoDiario() {
  const aoMudar = (setting) => {
    if (!String(setting?.key ?? "").startsWith(`${MOD}.`) || !game.user.isGM) return;
    if (!config("diarioAuto", true) || !diarioExistente()) return;
    clearTimeout(espera);
    espera = setTimeout(() => gerarDiario({ silencioso: true }).catch(e => console.warn(`${MOD} | diário`, e)), 1500);
  };
  Hooks.on("updateSetting", aoMudar);
  Hooks.on("createSetting", aoMudar);
}

/** Botão do menu de configurações. */
/** Botão do menu de configurações (o Foundry exige uma classe de aplicação; ela não abre janela própria). */
export class BotaoDiario extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "rdur-botao-diario", window: { title: "Diário de regras" } };
  async render() { await gerarDiario({ abrir: true }); return this; }
}
