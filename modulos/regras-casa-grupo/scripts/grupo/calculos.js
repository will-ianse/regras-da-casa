// =============================================================================
// Ficha do grupo — contas puras: horários da vigília e calculadora de viagem.
// =============================================================================

/** "22:30" → minutos desde 0h (aceita "22h30", "22", "7:05"). */
export function minutosDe(txt) {
  const m = String(txt ?? "").trim().match(/^(\d{1,2})\s*(?:[:hH]\s*(\d{1,2})?)?$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] ?? 0);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}
export const horaTxt = (min) => { const t = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
export const duracaoTxt = (min) => { const m = Math.round(min); const h = Math.floor(m / 60), r = m % 60; return r ? `${h}h${String(r).padStart(2, "0")}` : `${h}h`; };

/**
 * Vigília: cada um precisa de "horas" de descanso fora dos turnos dele.
 * turnos: [[ids], …]. O descanso total T é o menor tempo em que quem mais vigia
 * ainda dorme o suficiente: T = horas / (1 − turnosDele / nTurnos).
 * (Com um por turno e n pessoas: T = 8n/(n−1) — 4 pessoas = 10h40.)
 */
export function horariosDaVigilia(turnos, { inicio = "22:00", horas = 8, pessoas = [] } = {}) {
  const k = turnos.length || 1;
  const conta = new Map();
  for (const t of turnos) for (const id of t ?? []) conta.set(id, (conta.get(id) ?? 0) + 1);
  const r = Number(horas) > 0 ? Number(horas) * 60 : 480;
  let total = r, impossivel = [];
  for (const [id, w] of conta) {
    if (w >= k) { impossivel.push(id); continue; }
    total = Math.max(total, r / (1 - w / k));
  }
  const ini = minutosDe(inicio) ?? 22 * 60;
  const dur = total / k;
  return {
    total, totalTxt: duracaoTxt(total), fim: horaTxt(ini + total), turnoTxt: duracaoTxt(dur),
    turnos: turnos.map((t, i) => ({ n: i + 1, de: horaTxt(ini + i * dur), ate: horaTxt(ini + (i + 1) * dur) })),
    sono: pessoas.map(id => ({ id, horas: duracaoTxt(total - (conta.get(id) ?? 0) * dur), vigia: conta.get(id) ?? 0 })),
    impossivel, semVigia: !conta.size
  };
}

// ---- Viagem ------------------------------------------------------------------------------------
/** Meios de viagem (deslocamento em pés; PF2e: pés ÷ 10 = milhas por hora). */
export const MEIOS = [
  { id: "grupo", nome: "O grupo (pelo mais lento)", pes: null, dica: "Deslocamento de quem é mais lento, contando quem está montado." },
  { id: "cavalo", nome: "Cavalo de montaria", pes: 40 },
  { id: "carroca", nome: "Carroça (puxada por cavalos)", pes: 40, dica: "Wagon: anda no deslocamento do animal mais lento que puxa." },
  { id: "carruagem", nome: "Carruagem", pes: 40, dica: "Carriage: deslocamento do animal mais lento que puxa." },
  { id: "carroca-boi", nome: "Carro de boi", pes: 25, dica: "Puxado por bois (deslocamento de 25 pés)." },
  { id: "jangada", nome: "Jangada (a remo)", pes: 10, agua: true },
  { id: "gale", nome: "Galé (remo e vela)", pes: 30, agua: true, diaENoite: true },
  { id: "cuter", nome: "Cúter (vela)", pes: 30, agua: true, diaENoite: true },
  { id: "navio", nome: "Navio a vela", pes: 40, agua: true, diaENoite: true },
  { id: "dirigivel", nome: "Dirigível", pes: 50, voo: true, diaENoite: true },
  { id: "outro", nome: "Outro (digite o deslocamento)", pes: 30 }
];
export const TERRENOS = { normal: ["Normal", 1], dificil: ["Difícil (metade)", 1 / 2], muito: ["Muito difícil (um terço)", 1 / 3] };

/** Calcula a viagem. distancia em milhas ou km; pes = deslocamento; horasDia = horas viajando por dia. */
export function calcularViagem({ distancia = 0, unidade = "milhas", pes = 30, terreno = "normal", horasDia = 8 } = {}) {
  const milhas = unidade === "km" ? Number(distancia) / 1.6 : Number(distancia);
  const fator = TERRENOS[terreno]?.[1] ?? 1;
  const mph = (Math.max(0, Number(pes) || 0) / 10) * fator;
  const hd = Math.min(24, Math.max(1, Number(horasDia) || 8));
  if (!mph || !milhas) return { mph, milhasDia: mph * hd, kmDia: Math.round(mph * hd * 1.6), horas: 0, dias: 0, resto: 0, texto: "—" };
  const horas = milhas / mph;
  const dias = Math.floor(horas / hd + 1e-9), resto = horas - dias * hd;
  const partes = [];
  if (dias) partes.push(`${dias} dia${dias > 1 ? "s" : ""}`);
  if (resto > 0.01) partes.push(`${duracaoTxt(resto * 60)}`);
  return {
    mph: Math.round(mph * 100) / 100, milhasDia: Math.round(mph * hd * 10) / 10, kmDia: Math.round(mph * hd * 1.6),
    horas, dias, resto, texto: partes.join(" e ") || "menos de 1 minuto",
    diasCorridos: Math.round((horas / hd) * 10) / 10, horasDeRelogio: dias * 24 + resto
  };
}

/** Personagens na ordem que o Mestre escolheu; quem ainda não tem lugar vai para o fim, na ordem em que veio (o PF2e entrega por nome). */
export function naOrdem(personagens, ordem = []) {
  const lugar = (a) => { const i = ordem.indexOf(a.id); return i < 0 ? Infinity : i; };
  return personagens.map((a, i) => [a, lugar(a), i]).sort((x, y) => (x[1] === y[1] ? x[2] - y[2] : x[1] - y[1])).map(x => x[0]);
}
/** Sobe (-1) ou desce (1) um id; null se não há para onde ir. */
export function trocarOrdem(ids, id, dir) { const i = ids.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= ids.length) return null; const l = [...ids]; [l[i], l[j]] = [l[j], l[i]]; return l; }
