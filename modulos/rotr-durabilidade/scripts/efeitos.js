// =============================================================================
// Efeitos de Quebrado no personagem (guia 09), como itens de efeito do PF2e:
//   Arma: −2 de status no ataque com ela; sem especialização de arma.
//   Armadura: CA −1/−2/−3 (leve/média/pesada); penalidade de teste vale mesmo
//             com Força suficiente e piora em 1.
// (Runas de propriedade, grupo da armadura e Dureza são tratados no próprio item.)
// =============================================================================

import { MOD, ehGMAtivo } from "./constantes.js";
import { ler, gerenciado, ehQuebrado } from "./calculo.js";
import { nomeMaterial } from "./materiais.js";
import { regrasMaterial, textoMaterial } from "./efeitos-materiais.js";

const PERICIAS_PENALIDADE = ["acrobatics", "athletics", "stealth", "thievery"];
const CA_QUEBRADA = { light: 1, medium: 2, heavy: 3 };

function efeitoArma(arma, d) {
  const destruida = d.estado === "destruido";
  return {
    name: `${destruida ? "Destruída" : "Quebrada"}: ${arma.name}`,
    img: arma.img,
    rules: [
      { key: "FlatModifier", selector: `${arma.id}-attack`, type: "status", value: -2, label: "Arma quebrada", slug: "rdur-arma-quebrada" },
      // a especialização de arma do PF2e é um modificador em "strike-damage" com slug "weapon-specialization"
      { key: "AdjustModifier", selector: "strike-damage", slug: "weapon-specialization", suppress: true, predicate: [`item:id:${arma.id}`] }
    ],
    descricao: `<p><strong>${arma.name}</strong> está ${destruida ? "destruída" : "quebrada"}: −2 de status no ataque, sem especialização de arma nem especialização crítica, sem runas de propriedade e Dureza pela metade. Potência e golpe continuam.</p>`
  };
}

function efeitoArmadura(armadura, d) {
  const ca = CA_QUEBRADA[armadura.system.category] ?? 0;
  const pen = Math.min(0, Number(armadura.system.checkPenalty) || 0);
  const naoAtaque = { not: "attack" };
  const rules = [];
  if (ca) rules.push({ key: "FlatModifier", selector: "ac", type: "status", value: -ca, label: "Armadura quebrada", slug: "rdur-armadura-quebrada" });
  if (pen < 0) {
    rules.push({ key: "FlatModifier", selector: PERICIAS_PENALIDADE, type: "untyped", value: pen - 1, label: "Armadura quebrada (penalidade de teste)",
      slug: "rdur-penalidade-forca", predicate: ["armor:strength-requirement-met", naoAtaque] });
    rules.push({ key: "FlatModifier", selector: PERICIAS_PENALIDADE, type: "untyped", value: -1, label: "Armadura quebrada (penalidade de teste)",
      slug: "rdur-penalidade-extra", predicate: [{ not: "armor:strength-requirement-met" }, naoAtaque] });
  } else {
    rules.push({ key: "FlatModifier", selector: PERICIAS_PENALIDADE, type: "untyped", value: -1, label: "Armadura quebrada (penalidade de teste)",
      slug: "rdur-penalidade-extra", predicate: [naoAtaque] });
  }
  const destruida = d.estado === "destruido";
  return {
    name: `${destruida ? "Destruída" : "Quebrada"}: ${armadura.name}`,
    img: armadura.img,
    rules,
    descricao: `<p><strong>${armadura.name}</strong> está ${destruida ? "destruída" : "quebrada"}: ${ca ? `CA −${ca}, ` : ""}sem especialização de armadura, sem runas de propriedade, Dureza pela metade; a penalidade de teste vale mesmo com Força suficiente e piora em 1.</p>`
  };
}

function efeitoEscudo(escudo, d) {
  const destruido = d.estado === "destruido";
  return {
    name: `${destruido ? "Destruído" : "Quebrado"}: ${escudo.name}`,
    img: escudo.img,
    rules: [],
    descricao: destruido
      ? `<p><strong>${escudo.name}</strong> está destruído: não dá CA nem bloqueia. O kit não conserta; um ferreiro reforja por 50% do preço.</p>`
      : `<p><strong>${escudo.name}</strong> está quebrado: dá no máximo +1 de CA quando erguido, mas ainda pode Bloquear. Dureza pela metade.</p>`
  };
}

function desejados(ator) {
  const mapa = new Map();
  for (const arma of ator.itemTypes?.weapon ?? []) {
    if (!gerenciado(arma)) continue;
    const d = ler(arma);
    if (ehQuebrado(d)) mapa.set(arma.id, efeitoArma(arma, d));
  }
  const armadura = ator.wornArmor;
  if (armadura && gerenciado(armadura) && armadura.system.category !== "unarmored") {
    const d = ler(armadura);
    if (ehQuebrado(d)) mapa.set(armadura.id, efeitoArmadura(armadura, d));
  }
  // D4: efeitos dos materiais (item equipado e inteiro)
  const comMaterial = [...(ator.itemTypes?.weapon ?? []).filter(a => a.isEquipped), ...(armadura ? [armadura] : [])];
  for (const item of comMaterial) {
    if (!gerenciado(item)) continue;
    const d = ler(item);
    if (!d || d.oficial || ehQuebrado(d)) continue;
    const rules = regrasMaterial(item, d.material);
    if (!rules.length) continue;
    mapa.set(`${item.id}-mat`, {
      name: `${nomeMaterial(d.material)}: ${item.name}`,
      img: item.img,
      rules,
      descricao: `<p><strong>${item.name}</strong> — ${textoMaterial(item, d.material) ?? ""}</p><p><em>Efeito do material (some se o item for desequipado ou quebrar).</em></p>`
    });
  }
  for (const escudo of ator.itemTypes?.shield ?? []) {
    if (!escudo.isEquipped || !gerenciado(escudo)) continue;
    const d = ler(escudo);
    if (ehQuebrado(d)) mapa.set(escudo.id, efeitoEscudo(escudo, d));
  }
  return mapa;
}

const dadosEfeito = (origem, e) => ({
  name: e.name, type: "effect", img: e.img,
  system: {
    rules: e.rules,
    description: { value: e.descricao },
    duration: { value: -1, unit: "unlimited", expiry: null, sustained: false },
    tokenIcon: { show: true },
    slug: `rdur-${origem.endsWith("-mat") ? "material" : "quebrado"}-${origem.toLowerCase()}`
  },
  flags: { [MOD]: { origem, assinatura: JSON.stringify([e.name, e.rules]) } }
});

const emAndamento = new Map();

export async function sincronizarEfeitos(ator) {
  if (!ehGMAtivo() || ator?.type !== "character") return;
  // serializa por ator para não duplicar efeitos
  const anterior = emAndamento.get(ator.id) ?? Promise.resolve();
  const atual = anterior.then(() => sincronizar(ator)).catch(e => console.error(`${MOD} | efeitos de ${ator.name}`, e));
  emAndamento.set(ator.id, atual);
  return atual;
}

async function sincronizar(ator) {
  const querer = desejados(ator);
  const existentes = (ator.itemTypes?.effect ?? []).filter(e => e.getFlag(MOD, "origem"));
  const apagar = [], atualizar = [];
  const ja = new Set();
  for (const ef of existentes) {
    const origem = ef.getFlag(MOD, "origem");
    const q = querer.get(origem);
    if (!q || ja.has(origem)) { apagar.push(ef.id); continue; }
    ja.add(origem);
    const dados = dadosEfeito(origem, q);
    if (ef.getFlag(MOD, "assinatura") !== dados.flags[MOD].assinatura) {
      atualizar.push({ _id: ef.id, name: dados.name, img: dados.img, "system.rules": dados.system.rules,
        "system.description.value": dados.system.description.value, [`flags.${MOD}.assinatura`]: dados.flags[MOD].assinatura });
    }
  }
  const criar = [...querer.entries()].filter(([origem]) => !ja.has(origem)).map(([origem, q]) => dadosEfeito(origem, q));
  if (apagar.length) await ator.deleteEmbeddedDocuments("Item", apagar, { rdur: true });
  if (atualizar.length) await ator.updateEmbeddedDocuments("Item", atualizar, { rdur: true });
  if (criar.length) await ator.createEmbeddedDocuments("Item", criar, { rdur: true });
}

export async function sincronizarTodosEfeitos() {
  if (!ehGMAtivo()) return;
  for (const a of game.actors) if (a.type === "character") await sincronizarEfeitos(a);
}
