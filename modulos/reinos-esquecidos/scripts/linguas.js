// =============================================================================
// Reinos Esquecidos — línguas: nomes por cima dos do sistema e o ajuste do PF2e
// (as línguas novas entram pelo module.json, flags["reinos-esquecidos"]["pf2e-homebrew"])
// =============================================================================
import { rotulosDasLinguas, raridadesDeFaerun, guiaDasLinguas, CASA } from "./regras.js";
import { D, ajuste, guardar, emPortugues, casa, linguasFora } from "./dados.js";

export function porNomesDasLinguas() {
  for (const [k, v] of Object.entries(rotulosDasLinguas(D.linguas, emPortugues() ? "pt" : "en"))) foundry.utils.setProperty(game.i18n.translations, k, v);
}
const atual = () => { const v = game.settings.get("pf2e", "homebrew.languageRarities"), o = v?.toObject ? v.toObject() : v; return { commonLanguage: o.commonLanguage ?? null, uncommon: [...o.uncommon], rare: [...o.rare], secret: [...o.secret], unavailable: [...o.unavailable] }; };
export const linguasAplicadas = () => !!ajuste("copia")?.linguas;

export async function aplicarLinguas() {
  const copia = foundry.utils.deepClone(ajuste("copia") ?? {}); copia.linguas ??= atual();
  const mod = casa() ? game.settings.get(CASA, "livrosCenario") : null; if (mod && mod !== "faerun") copia.cenario ??= mod;
  await guardar("copia", copia);
  await game.settings.set("pf2e", "homebrew.languageRarities", raridadesDeFaerun(Object.keys(CONFIG.PF2E.languages), D.linguas, linguasFora())); await guardar("versaoLinguas", D.linguas.versao);
  if (mod && mod !== "faerun") await game.settings.set(CASA, "livrosCenario", "faerun");
}
export async function desfazerLinguas() {
  const copia = foundry.utils.deepClone(ajuste("copia") ?? {}); if (!copia.linguas) return;
  await game.settings.set("pf2e", "homebrew.languageRarities", copia.linguas);
  if (copia.cenario && casa()) await game.settings.set(CASA, "livrosCenario", copia.cenario);
  await guardar("copia", {});
}
/** Tira ou devolve línguas da lista de escolha, sem mexer nas raridades que o Mestre tenha mudado no PF2e. */
export async function porLinguasFora(fora) {
  await guardar("linguasFora", { lista: fora }); if (!linguasAplicadas()) return;
  const v = atual(), nossas = { ...D.linguas.nomes, ...D.linguas.novas }, antes = new Set(v.unavailable);
  v.unavailable = [...new Set([...v.unavailable.filter(k => !(k in nossas)), ...fora])].filter(k => k in CONFIG.PF2E.languages).sort();
  for (const g of ["uncommon", "rare", "secret"]) v[g] = v[g].filter(k => !fora.includes(k));
  for (const k of antes) { const g = nossas[k]?.[2]; if (!fora.includes(k) && g && g !== "common" && !v[g].includes(k)) v[g].push(k); }
  await game.settings.set("pf2e", "homebrew.languageRarities", v);
}
/** Versão nova da lista: quem já usava as línguas de Faerûn recebe a lista mais curta uma vez. */
export async function porLinguasEmDia() { if (game.users.activeGM?.isSelf && linguasAplicadas() && ajuste("versaoLinguas") < D.linguas.versao) { await porLinguasFora(linguasFora()); await guardar("versaoLinguas", D.linguas.versao); } }

/** Lista de línguas da ficha: em grupos, com quem fala cada uma. A que a pessoa já tem e saiu da lista continua marcada. */
export function arrumarSeletor(app, el) {
  const ul = el?.querySelector("form > ul, ul"); if (!ul || !linguasAplicadas() || ul.dataset.reinos) return; ul.dataset.reinos = "1"; el.closest(".app, .application")?.classList.add("reinos-linguas");
  const li = new Map([...ul.querySelectorAll(":scope > li")].map(x => [x.querySelector("input[type=checkbox]")?.name, x])), tem = foundry.utils.getProperty(app.document?.toObject?.() ?? {}, `${app.options.objectProperty ?? "system.details.languages"}.value`) ?? [];
  for (const k of Array.isArray(tem) ? tem : []) if (!li.has(k) && CONFIG.PF2E.languages[k]) { const x = document.createElement("li"); x.innerHTML = `<label class="option"><input type="checkbox" checked><span></span></label>`; x.querySelector("input").name = k; x.querySelector("span").textContent = game.i18n.localize(CONFIG.PF2E.languages[k]); li.set(k, x); }
  const pronto = [], usado = new Set(), titulo = (t) => { const x = document.createElement("li"); x.className = "reinos-grupo"; x.textContent = t; return x; };
  const por = (t, ks) => { const l = ks.filter(k => li.has(k) && !usado.has(k)); if (!l.length) return; pronto.push(titulo(t)); for (const k of l) { usado.add(k); pronto.push(li.get(k)); } };
  const g = guiaDasLinguas(D.linguas, emPortugues() ? "pt" : "en");
  for (const x of g.flatMap(y => y.linguas)) { const s = li.get(x.id)?.querySelector("label span"); if (s) { const m = document.createElement("small"); m.textContent = x.onde; m.title = x.onde; s.append(m); } }
  por("Já fala", [...li].filter(([, x]) => x.querySelector("input")?.checked).map(([k]) => k)); for (const x of g) por(x.titulo, x.linguas.map(y => y.id)); por("Outras", [...li.keys()]);
  ul.replaceChildren(...pronto); ul.scrollTop = 0;
}
