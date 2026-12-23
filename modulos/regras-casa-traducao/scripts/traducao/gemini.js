// Tradução — conversa com o Gemini. A chave fica só no navegador de quem a colou.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { proteger, devolver, lotes, pedido, lerResposta, erroDe, escolherModelo, reservas, nomeIgual, ehLeve, termosDoLote, ateRenovar, SO_TEXTO, chave } from "./regras.js";
import { guardar, nomeDe } from "./dados.js";
const BASE = "https://generativelanguage.googleapis.com/v1beta/", ler = (k) => game.settings.get(MODULO, k);
export const temChave = () => { try { return !!ler("geminiKey"); } catch { return false; } };
async function chamar(caminho, corpo, sinal, limite = 75) {
  const relogio = new AbortController(), t = setTimeout(() => relogio.abort(), limite * 1000), parou = () => relogio.abort(); sinal?.addEventListener("abort", parou, { once: true });
  let r; try { r = await fetch(BASE + caminho, { method: corpo ? "POST" : "GET", headers: { "x-goog-api-key": ler("geminiKey"), ...(corpo ? { "Content-Type": "application/json" } : {}) }, body: corpo && JSON.stringify(corpo), signal: relogio.signal }); }
  catch (e) { if (sinal?.aborted) throw e; if (e.name === "AbortError") throw Object.assign(new Error("O Gemini demorou demais; tentando outro modelo."), { espera: 1, lotado: true, travou: true }); throw Object.assign(new Error("Sem conexão com o Gemini. Confira a internet."), { espera: 10, rede: true }); } finally { clearTimeout(t); sinal?.removeEventListener("abort", parou); }
  const j = await r.json().catch(() => null); if (!r.ok) { const e = erroDe(r.status, j); throw Object.assign(new Error(e.msg), e); } return j;
}
let todos = null; // para trocar de modelo quando o escolhido está lotado
/** Modelos que a chave pode usar; serve também de teste da chave. */
export async function modelos() {
  const l = []; let pag = ""; do { const r = await chamar(`models?pageSize=200${pag && `&pageToken=${pag}`}`); l.push(...(r.models ?? []).filter(m => m.supportedGenerationMethods?.includes("generateContent")).map(m => m.name.replace(/^models\//, ""))); pag = r.nextPageToken ?? ""; } while (pag);
  const nomes = todos = l.filter(SO_TEXTO); if (!nomes.includes(ler("geminiModelo")) || ler("geminiModelo") === "gemini-flash-latest") await game.settings.set(MODULO, "geminiModelo", escolherModelo(nomes)); return nomes;
}
const dormir = (s, sinal) => new Promise((ok, no) => { const t = setTimeout(ok, s * 1000); sinal?.addEventListener("abort", () => { clearTimeout(t); no(new DOMException("parou", "AbortError")); }, { once: true }); });

let esgotados = new Set(); // modelos que já bateram no limite de hoje (o limite é por modelo)
let vaga = { modelo: "", ate: 0 }; // o reserva que está respondendo, enquanto o escolhido descansa
/** Manda um pedido e insiste: troca de modelo se está lotado, espera se passou do limite por minuto. */
async function gerar(corpo, { sinal, avisar = () => {}, rapido = false, melhores = false, esperar = false, insistir = melhores, demora = 75 } = {}) {
  if (!todos) await modelos().catch(() => {}); const escolhido = ler("geminiModelo"), leve = rapido && reservas(todos ?? [], "").find(n => /lite/.test(n)); const usaveis = () => reservas(todos ?? [], "").filter(n => !esgotados.has(n) && !(melhores && ehLeve(n)));
  let modelo = leve || (Date.now() < vaga.ate ? vaga.modelo : escolhido); if (esgotados.has(modelo)) modelo = usaveis()[0] ?? modelo; let fila = usaveis().filter(n => n !== modelo);
  let insistiu = 0;
  for (let vez = 1; ; vez++) {
    try { return await chamar(`models/${modelo}:generateContent`, corpo, sinal, rapido ? 40 : demora); }
    catch (e) {
      if (e.diario || e.fora) { esgotados.add(modelo); if (fila.length) { modelo = fila.shift(); if (!rapido) vaga = { modelo, ate: Date.now() + 3600000 }; avisar(`Limite de hoje desse modelo acabou; usando ${modelo}.`); continue; }
        if (esperar && e.diario) { const s = ateRenovar(); avisar(`Acabou o limite grátis de hoje. Continuo sozinho em ${Math.ceil(s / 3600)} h, se esta janela ficar aberta.`); const fim = Date.now() + s * 1000; while (Date.now() < fim) await dormir(Math.min(300, Math.max(1, (fim - Date.now()) / 1000)), sinal); esgotados = new Set(); vaga = { modelo: "", ate: 0 }; modelo = usaveis()[0] ?? modelo; fila = usaveis().filter(n => n !== modelo); vez = 0; continue; } }
      if (e.name === "AbortError" || e.para || !e.espera || vez >= 40) throw e;
      if (e.lotado && !e.travou && insistir && insistiu < 2) { insistiu++; avisar(`${modelo} está lotado; tentando de novo em ${15 * insistiu} s.`); await dormir(15 * insistiu, sinal); continue; } insistiu = 0;
      if (e.lotado && !rapido && Date.now() < vaga.ate && vaga.modelo !== modelo) modelo = vaga.modelo; else if (e.lotado && fila.length) { modelo = fila.shift(); if (!rapido) vaga = { modelo, ate: Date.now() + 600000 }; avisar(`Modelo ${e.travou ? "travado" : "lotado"}; usando ${modelo}.`); } else if (esperar && (e.lotado || e.rede)) { // fila longa não desiste: descansa e recomeça do melhor modelo
        avisar(`${e.rede ? "Sem internet" : "O Google está congestionado e nenhum modelo grátis respondeu"}. Tento de novo às ${new Date(Date.now() + 300000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`);
        await dormir(300, sinal); vaga = { modelo: "", ate: 0 }; modelo = usaveis()[0] ?? modelo; fila = usaveis().filter(n => n !== modelo); vez = 0;
      } else { avisar(e.message); await dormir(e.espera, sinal); }
    }
  }
}
/** Pergunta com imagens (no modelo leve, que responde em segundos); devolve o JSON da resposta. */
export async function perguntar(partes, responseSchema, op = {}) {
  for (let vez = 1; ; vez++) { const r = await gerar({ contents: [{ role: "user", parts: partes }], generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema } }, { rapido: true, ...op }), t = (r?.candidates?.[0]?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? "").join(""); try { return JSON.parse(t.replace(/^\s*```(?:json)?|```\s*$/g, "")); } catch { if (vez >= 2) throw new Error("o Gemini respondeu de um jeito que não deu para ler."); } }
}

/**
 * Traduz [{ tipo, texto }]. avisar({ feitos, total, msg }). Guarda de tempos em tempos: parar no meio não perde nada.
 * Devolve { feitos, ficaram }: ficaram = os que voltaram estragados duas vezes e continuam em inglês.
 */
export async function traduzirLista(itens, { avisar = () => {}, sinal, contexto = "", grande = false, esperar = false } = {}) {
  const melhores = grande || ler("traducaoMelhores");
  const l = itens.map((x, i) => { const p = proteger(x.texto); return { id: String(i), tipo: x.tipo, original: x.texto, texto: p.texto, guardados: p.guardados }; }); let novas = { t: {}, n: {} }, feitos = 0, desde = 0; const ficaram = [], total = l.length;
  const soltar = async () => { if (!desde) return; const x = novas; novas = { t: {}, n: {} }; desde = 0; await guardar(x); };
  const mandar = async (lote) => {
    const soNomes = lote.every(x => x.tipo === "nome"); // nome é fácil: vale quem responde logo
    for (let vez = 1; ; vez++) try { return lerResposta(await gerar(pedido(lote, { glossario: ler("traducaoGlossario"), contexto, nomes: termosDoLote(lote, (n) => nomeDe(n)?.split(" / ")[0] ?? null), leveza: grande ? "low" : "" }), { sinal, melhores, esperar, insistir: melhores && !soNomes, demora: !grande ? 75 : soNomes ? 45 : 180, avisar: (msg) => avisar({ feitos, total, msg }) })); }
      catch (e) { if (e.name === "AbortError" || e.para || e.espera || vez >= 2) { if (e.name === "AbortError" || e.para || e.espera) throw e; return new Map(); } }
  };
  const aceitar = (lote, r, ultima = false) => lote.filter(x => {
    let t = r.get(x.id); if (x.tipo === "nome") { t = t?.replace(/<[^>]+>|[\r\n]/g, "").trim(); if (!t || t.length > 120 || nomeIgual(x.original, t, ultima)) return true; novas.n[x.original] = t; } else { t = devolver(x.texto, t, x.guardados); if (!t) return true; novas.t[chave(x.original)] = t; } feitos++; desde++; return false;
  });
  try {
    const ls = grande ? lotes(l, 30000, l[0]?.tipo === "nome" ? 900 : 350) : lotes(l, 6000, 40), voltam = []; let gravando = Promise.resolve();
    const braco = async () => { let lote; while ((lote = ls.shift())) {
      avisar({ feitos, total, msg: "Traduzindo…" }); const resto = aceitar(lote, await mandar(lote)); avisar({ feitos, total, msg: "Traduzindo…" });
      if (resto.length && grande) voltam.push(...resto); else if (resto.length) for (const menor of lotes(resto, 2500, 6)) ficaram.push(...aceitar(menor, await mandar(menor), true)); // os que voltaram estragados vão de novo, em grupos pequenos
      if (desde >= 80) await (gravando = gravando.then(soltar));
    } };
    const r = await Promise.allSettled([braco(), braco(), braco()]); await gravando; const quebrou = r.some(x => x.status === "rejected"); if (!quebrou) for (const lote of lotes(voltam, 9000, 60)) ficaram.push(...aceitar(lote, await mandar(lote), true));
    const e = r.find(x => x.status === "rejected"); if (e) throw e.reason; // três pedidos por vez
  } finally { await soltar(); avisar({ feitos, total, msg: "" }); }
  return { feitos, ficaram };
}
