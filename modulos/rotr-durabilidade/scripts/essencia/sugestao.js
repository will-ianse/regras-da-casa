// =============================================================================
// Pedras de Essência — Sugestão automática a partir da ficha do NPC
// `extrairResumo` lê o ator do Foundry; `sugerir` é pura (testável fora do jogo).
// Tudo aqui é só ponto de partida: o Mestre revisa e ajusta na janela Essência.
// =============================================================================

import { DENSIDADE_POR_RARIDADE } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";

const slugify = (s) => String(s ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** Lê da ficha só o que a sugestão precisa. */
export function extrairResumo(actor) {
  const sys = actor?.system ?? {};
  const src = actor?._source?.system ?? {};
  const itens = Array.from(actor?.items ?? []);

  const ajuste = sys.attributes?.adjustment
    ?? (actor?.isElite ? "elite" : actor?.isWeak ? "weak" : null)
    ?? "normal";

  // Só habilidades da criatura (ações e ataques) contam como "habilidade especial".
  // Magias NÃO contam (ex.: Breath of Fire não é Arma de Sopro), exceto magias
  // INATAS para Invisibilidade.
  const entradasInatas = new Set(
    itens.filter(i => i.type === "spellcastingEntry" && i.system?.prepared?.value === "innate").map(i => i.id)
  );
  const slugs = new Set();
  const magiasInatas = new Set();
  const acaoTracos = new Set();
  for (const it of itens) {
    if (["action", "melee"].includes(it.type)) {
      slugs.add(it.slug ?? slugify(it.name));
      slugs.add(slugify(it.name));
      for (const t of it.system?.traits?.value ?? []) acaoTracos.add(t);
    }
    if (it.type === "melee") {
      for (const ef of it.system?.attackEffects?.value ?? []) slugs.add(slugify(ef));
    }
    if (it.type === "spell" && entradasInatas.has(it.system?.location?.value)) {
      magiasInatas.add(it.slug ?? slugify(it.name));
    }
  }

  return {
    nome: actor?.name ?? "",
    nivelBase: Number(src.details?.level?.value ?? sys.details?.level?.value ?? actor?.level ?? 0),
    ajuste: ajuste || "normal",
    raridade: sys.traits?.rarity ?? "common",
    tracos: Array.from(sys.traits?.value ?? []),
    resistencias: (sys.attributes?.resistances ?? []).map(r => r.type),
    slugs: Array.from(slugs).filter(Boolean),
    magiasInatas: Array.from(magiasInatas).filter(Boolean),
    acaoTracos: Array.from(acaoTracos),
    textoSalvamentos: String(sys.attributes?.allSaves?.value ?? ""),
    conjuracao: itens
      .filter(i => i.type === "spellcastingEntry")
      .map(i => i.system?.prepared?.value ?? "innate")
  };
}

/** Gera a sugestão a partir do resumo. */
export function sugerir(r) {
  const tracos = new Set(r.tracos ?? []);
  const tem = (...t) => t.some(x => tracos.has(x));
  const slugTem = (re) => (r.slugs ?? []).some(s => re.test(s));

  // ---- Modo de coleta e perícias -------------------------------------------
  // Ordem de prioridade: a primeira regra que bate decide.
  let modo = "pericia", pericia = "medicine", periciaSecundaria = "survival", motivo = "";
  if (tem("incorporeal", "spirit")) {
    modo = "golpe"; pericia = null; periciaSecundaria = null;
    motivo = "Incorpóreo/Espírito: sem corpo para extrair";
  } else if (tem("skeleton")) {
    modo = "golpe"; pericia = null; periciaSecundaria = null;
    motivo = "Esqueleto: sem tecidos para extrair";
  } else if (tem("construct")) {
    pericia = "crafting"; periciaSecundaria = "arcana"; motivo = "Constructo";
  } else if (tem("plant", "fungus")) {
    pericia = "nature"; periciaSecundaria = "survival"; motivo = "Planta/Fungo";
  } else if (tem("animal", "beast", "dragon")) {
    pericia = "survival"; periciaSecundaria = "medicine"; motivo = "Animal/Besta/Dragão";
  } else if (tem("humanoid")) {
    pericia = "medicine"; periciaSecundaria = "survival"; motivo = "Humanoide";
  } else {
    pericia = "medicine"; periciaSecundaria = "survival"; motivo = "Padrão (corpo comum)";
  }

  // ---- Densidade pela raridade ---------------------------------------------
  const densidade = DENSIDADE_POR_RARIDADE[r.raridade] ?? "padrao";

  // ---- Afinidade pela conjuração -------------------------------------------
  const conj = r.conjuracao ?? [];
  const afinidade = conj.some(t => ["prepared", "spontaneous"].includes(t)) ? "alta"
    : conj.length > 0 ? "media" : "nenhuma";

  // ---- Matriz elemental pelos traços ---------------------------------------
  let matriz = "Neutra";
  if (tem("fire")) matriz = "Ígnea (Fogo)";
  else if (tem("water", "cold", "aquatic")) matriz = "Aquática (Água/Frio)";
  else if (tem("air", "electricity")) matriz = "Aérea (Ar/Eletricidade)";
  else if (tem("earth", "acid")) matriz = "Telúrica (Terra/Ácido)";
  else if (tem("undead", "void")) matriz = "Vazio (Morte/Trevas)";
  else if (tem("fiend", "celestial", "monitor", "spirit", "force")) matriz = "Espiritual (Espírito/Força)";
  else if (tem("animal", "beast", "plant", "fungus")) matriz = "Vitalidade (Vida/Cura)";

  // ---- Habilidades especiais -----------------------------------------------
  const props = new Set();
  if (slugTem(/petrif|paraly|gaze/)) props.add("OlharPetrificante");
  if (slugTem(/drain/)) props.add("DrenarVitalidade");
  if (tem("incorporeal")) props.add("Incorporeo");
  if (slugTem(/regenera/)) props.add("Regeneracao");
  if ((r.resistencias ?? []).some(t => ["physical", "bludgeoning", "piercing", "slashing", "all-damage"].includes(t))) {
    props.add("ResistenciasFisicas");
  }
  if (slugTem(/invisib/) || (r.magiasInatas ?? []).some(s => /invisib/.test(s))) props.add("Invisibilidade");
  if (slugTem(/fast-healing/)) props.add("CuraRapida");
  if (slugTem(/breath/)) props.add("SoproArea");
  if (/magic|magia/i.test(r.textoSalvamentos ?? "") || slugTem(/antimagic|magic-immunity/)) {
    props.add("BonusSalvaMagia");
  }
  if (tem("swarm")) props.add("Enxame");
  if ((r.acaoTracos ?? []).some(t => ["poison", "disease", "curse"].includes(t)) || slugTem(/fever|venom|poison/)) {
    props.add("AflicaoSevera");
  }
  if (slugTem(/grab|constrict|swallow|engulf|grapple/)) props.add("AgarrarEngolir");
  if (slugTem(/reactive-strike|attack-of-opportunity/)) props.add("ReacaoAtaque");

  return {
    densidade, afinidade, matriz,
    pecado: false, pecadoTipo: "Ira",
    propriedades: Array.from(props),
    bonusManual: 0,
    modo, pericia, periciaSecundaria,
    motivoPericia: motivo
  };
}
