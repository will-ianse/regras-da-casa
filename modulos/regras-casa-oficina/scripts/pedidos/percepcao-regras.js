// Percepção do grupo — o cartão, sem Foundry.
const h = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), sinal = (n) => (n < 0 ? "−" : "+") + Math.abs(n);
/** l = [{ nome, dado, total }] na ordem da ficha do grupo; sem dado, a pessoa não rolou. */
export const cartao = (l) => `<table class="rotr-percepcao"><tr><th>Personagem</th><th>Dado</th><th>Bônus</th><th>Total</th></tr>${l.map(x => x.dado == null ? `<tr><td>${h(x.nome)}</td><td colspan="3">não rolou</td></tr>`
  : `<tr><td>${h(x.nome)}</td><td class="${x.dado === 20 ? "vinte" : x.dado === 1 ? "um" : ""}">${x.dado}</td><td>${sinal(x.total - x.dado)}</td><td>${x.total}</td></tr>`).join("")}</table>`;
