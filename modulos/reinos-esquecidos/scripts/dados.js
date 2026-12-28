// =============================================================================
// Reinos Esquecidos — arquivos de dados/ e ajustes do módulo
// =============================================================================
import { ID } from "./regras.js";

export const D = { linguas: { novas: {}, nomes: {} }, termos: { dominios: {}, pericias: {}, atributos: {}, armas: {} }, divindades: [], versaoDivindades: 0, povos: [], versaoPovos: 0, nove: {} };
/** As nove magias por deus, se o Mestre escolheu o jeito do 3.5. */
export const nove = () => (game.settings.get(ID, "magias") === "nove" ? D.nove : null);
const ler = async (nome) => (await fetch(`modules/${ID}/dados/${nome}.json?v=${game.modules?.get(ID)?.version ?? Date.now()}`)).json();
/** Deuses que outro módulo acrescenta (flags["reinos-esquecidos"].mesa aponta para o JSON dele). */
export const daMesa = async () => (await Promise.all((game.modules?.filter?.(m => m.active && m.flags?.[ID]?.mesa) ?? []).map(m => fetch(`modules/${m.id}/${m.flags[ID].mesa}?v=${m.version}`).then(r => r.json()).catch(() => ({})))));
/** Quando este arquivo é lido, o Foundry ainda não montou a lista de módulos: espera o "init", senão os deuses de outros módulos se perdem. */
const modulosProntos = new Promise(r => { if (globalThis.game?.modules?.size || !globalThis.Hooks) r(); else Hooks.once("init", () => r()); });
/** Guarda a promessa: quem precisar dos dados espera por ela. */
export const carregado = Promise.all([ler("linguas"), ler("termos"), ler("divindades"), ler("povos"), modulosProntos.then(daMesa), ler("magias-nove")]).then(([l, t, d, p, mesa, n]) => { D.nove = Object.assign({}, n.deuses, ...mesa.map(m => m.nove ?? {})); D.povos = p.povos; D.versaoPovos = p.versao; D.linguas = l; D.termos = t; D.divindades = [...d.divindades, ...mesa.flatMap(m => m.divindades ?? [])]; D.versaoDivindades = d.versao + n.versao / 1000; return D; });

export const ajuste = (k) => game.settings.get(ID, k);
export const guardar = (k, v) => game.settings.set(ID, k, v);
export const emPortugues = () => { try { return ajuste("idioma") !== "en"; } catch { return true; } };
export const casa = () => { const m = game.modules.get("rotr-sistemas-casa"); const livros = game.modules.get("regras-casa-bestiario");
  return m?.active && (livros?.active || (foundry.utils.isNewerVersion(m.version, "0.70.99") && !foundry.utils.isNewerVersion(m.version, "0.99"))) ? m : null; };

const nomeDe = (grupo, k, config) => (emPortugues() && D.termos[grupo][k]) || game.i18n.localize(config ?? k);
export const nomeDominio = (k) => nomeDe("dominios", k, CONFIG.PF2E.deityDomains?.[k]?.label);
export const nomePericia = (k) => nomeDe("pericias", k, CONFIG.PF2E.skills?.[k]?.label);
export const nomeAtributo = (k) => nomeDe("atributos", k, CONFIG.PF2E.abilities?.[k]);
export const nomeArma = (k) => nomeDe("armas", k, CONFIG.PF2E.baseWeaponTypes?.[k]);

export function registrarAjustes({ aoEsconder, aoTrocarPasta, aoTrocarMagias }) {
  const r = (k, o) => game.settings.register(ID, k, { scope: "world", config: true, ...o });
  r("idioma", { name: "Nomes das línguas e dos domínios", hint: "Vale para as línguas de Faerûn e para as do PF2e que têm par nos Reinos (Chthonian vira Abissal, por exemplo).", type: String, choices: { pt: "Em português", en: "Em inglês" }, default: "pt", requiresReload: true });
  r("esconder", { name: "Esconder as divindades de Golarion", hint: "Elas saem da lista de escolha da ficha e da aba de compêndios. Quem já tem uma continua com ela. Desligou, voltam.", type: Boolean, default: true, onChange: aoEsconder });
  r("escolher", { name: "Escolher divindade pelo guia dos Reinos", hint: "A lupa da divindade na ficha abre o guia, com emblemas, panteões e domínios, em vez da lista simples do PF2e.", type: Boolean, default: true });
  r("magias", { name: "Magias que cada divindade dá ao clérigo", hint: "No Pathfinder 2e são três, de fora da lista divina. No D&D 3.5, os domínios davam uma por círculo, do 1º ao 9º. Com nove, o clérigo não ganha espaços a mais, só mais opções. Vale também para as fichas que já têm divindade.", type: String, choices: { pf2e: "Três, como no Pathfinder 2e", nove: "Uma por círculo, do 1º ao 9º, como no D&D 3.5" }, default: "pf2e", onChange: aoTrocarMagias });
  r("pasta", { name: "Pasta com símbolos seus", hint: "Se quiser usar outras imagens no lugar dos emblemas do módulo, ponha numa pasta com o nome da divindade (moradin.png, Selûne symbol.webp…) e escolha a pasta aqui. Pôs mais imagens depois? Aperte "Refazer o compêndio" no Guia dos Reinos, aba Ajustes.", type: String, filePicker: "folder", default: "", onChange: aoTrocarPasta });
  for (const [k, type, padrao] of [["versaoDivindades", Number, 0], ["versaoLivros", Number, 0], ["versaoExtras", Number, 0], ["versaoPovos", Number, 0], ["copia", Object, {}], ["avisado", Boolean, false]]) game.settings.register(ID, k, { scope: "world", config: false, type, default: padrao });
}
