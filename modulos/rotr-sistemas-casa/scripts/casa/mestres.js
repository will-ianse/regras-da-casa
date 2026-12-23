// =============================================================================
// Mestres iguais: o que um Mestre muda nas configurações (do navegador e do usuário),
// nos atalhos e na barra de macros passa para os outros usuários Mestres.
// O começo é escolhido: "Usar as minhas em todos os Mestres".
// =============================================================================
import { MODULO } from "../essencia/config.js";

const COFRE = "configsMestres", K = `${MODULO}.`;
// Ficam de fora: segredos, coisas de um computador só e a própria sincronia
const FORA = /(key|token|secret|senha|password)s?$/i, FORA_EXATO = new Set(["core.tourProgress", "core.noCanvas", "core.collapsedNodes", `${K}${COFRE}`, `${K}mestresIguais`]);
const eMestre = () => game.user.isGM && game.settings.get(MODULO, "mestresIguais");
const sai = (s) => ["client", "user"].includes(s.scope) && !(FORA.test(s.key) && s.id !== "core.keybindings") && !FORA_EXATO.has(`${s.namespace}.${s.key}`);
const json = (v) => JSON.stringify(v ?? null);
const valor = (s) => { try { return json(game.settings.get(s.namespace, s.key)); } catch { return undefined; } };
let recebendo = 0; const pendentes = new Map(); let relogio = null;

function anotar(id) {
  if (recebendo || !eMestre()) return; const s = game.settings.settings.get(id); if (!s || !sai(s)) return; const v = valor(s); if (v === undefined) return;
  pendentes.set(id, v); clearTimeout(relogio); relogio = setTimeout(enviar, 1200);
}
async function enviar() {
  if (!pendentes.size || !game.settings.get(MODULO, COFRE)?.v) return pendentes.clear(); // ainda não escolheram de quem copiar
  const c = foundry.utils.deepClone(game.settings.get(MODULO, COFRE)); for (const [k, v] of pendentes) c.v[k] = v; pendentes.clear(); await game.settings.set(MODULO, COFRE, c);
}
/** Põe neste navegador o que está no cofre e for diferente. */
async function receber() {
  const c = game.settings.get(MODULO, COFRE); if (!eMestre() || !c?.v) return 0; let n = 0, recarregar = false; recebendo++;
  try {
    for (const [id, v] of Object.entries(c.v)) {
      const s = game.settings.settings.get(id); if (!s || !sai(s) || pendentes.has(id) || valor(s) === v) continue;
      try { await game.settings.set(s.namespace, s.key, JSON.parse(v)); n++; recarregar ||= !!s.requiresReload; } catch (e) { console.warn(`rotr | configuração ${id}`, e); }
    }
  } finally { setTimeout(() => { recebendo--; }, 300); }
  if (recarregar) ui.notifications.info("Chegaram configurações do outro Mestre. Recarregue a página para valerem todas."); return n;
}
const outros = () => game.users.filter(u => u.isGM && u.id !== game.user.id);
const barra = (u) => foundry.data.operators.ForcedReplacement.create({ ...u._source.hotbar });

export async function usarMinhas() {
  if (!game.user.isGM) return; const l = outros(); if (!l.length) return ui.notifications.warn("Não há outro usuário Mestre.");
  const sim = await foundry.applications.api.DialogV2.confirm({ window: { title: "Usar as minhas configurações nos outros Mestres", icon: "fa-solid fa-clone" }, position: { width: 430 }, rejectClose: false,
    content: `<p>As configurações desta janela (<b>${foundry.utils.escapeHTML(game.user.name)}</b>) passam para: <b>${foundry.utils.escapeHTML(l.map(u => u.name).join(", "))}</b>.</p><p>Vão as configurações dos módulos e do Foundry, os atalhos do teclado, a barra de macros e as abas do Diário. O que o outro tinha é trocado, sem volta.</p><p>Faça isto na janela que está do jeito que você gosta. Depois, o que mudar em um muda no outro.</p>` });
  if (!sim) return; const v = {}; for (const s of game.settings.settings.values()) if (sai(s)) { const x = valor(s); if (x !== undefined) v[`${s.namespace}.${s.key}`] = x; }
  await game.settings.set(MODULO, COFRE, { de: game.user.id, em: Date.now(), v });
  const d = game.user.flags?.[MODULO]?.diario; for (const u of l) await u.update({ hotbar: barra(game.user), ...(d ? { [`flags.${MODULO}.diario`]: foundry.data.operators.ForcedReplacement.create(foundry.utils.deepClone(d)) } : {}) });
  ui.notifications.info(`${Object.keys(v).length} configurações copiadas. O outro Mestre recebe ao vivo, ou quando entrar.`);
}
export function registrarMestresInit() {
  game.settings.register(MODULO, "mestresIguais", { name: "Mestres com as mesmas configurações", hint: "O que um usuário Mestre muda nas configurações dele, nos atalhos e na barra de macros vale também para os outros Mestres. Comece pelo botão ao lado, na janela que está do jeito certo.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULO, COFRE, { scope: "world", config: false, type: Object, default: {}, onChange: () => { if (game.ready) receber(); } });
  game.settings.registerMenu(MODULO, "mestresCopiar", { name: "Configurações iguais entre os Mestres", label: "Usar as minhas em todos os Mestres", hint: "Copia as configurações, atalhos e macros desta janela para os outros usuários Mestres.", icon: "fa-solid fa-clone", restricted: true,
    type: class extends foundry.applications.api.ApplicationV2 { async render() { usarMinhas(); return this; } } });
}
export function registrarMestresReady() {
  Hooks.on("clientSettingChanged", (id) => anotar(id));
  const deUsuario = (d) => { const s = game.settings.settings.get(d.key); if (s?.scope === "user" && (d._source.user ?? d.user?.id ?? d.user) === game.user.id) anotar(d.key); };
  Hooks.on("createSetting", deUsuario); Hooks.on("updateSetting", deUsuario);
  Hooks.on("updateUser", (u, m, op, quem) => { if (quem === game.user.id && u.id === game.user.id && "hotbar" in m && eMestre() && game.settings.get(MODULO, COFRE)?.v) for (const o of outros()) o.update({ hotbar: barra(game.user) }); });
  if (game.user.isGM) receber().then(n => { if (n) console.log(`rotr | ${n} configurações recebidas do outro Mestre`); });
}
