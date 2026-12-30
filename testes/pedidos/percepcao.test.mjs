import test from "node:test"; import assert from "node:assert/strict"; import { cartao } from "../../modulos/regras-casa-oficina/scripts/pedidos/percepcao-regras.js";
test("cartão da Percepção: na ordem recebida, com dado, bônus e total", () => {
  const c = cartao([{ nome: "Zé", dado: 20, total: 19 }, { nome: "Ana <b>", dado: 1, total: 8 }, { nome: "Bia", dado: null }]);
  assert.ok(c.indexOf("Zé") < c.indexOf("Ana")); assert.match(c, /class="vinte">20<\/td><td>−1<\/td><td>19/); assert.match(c, /class="um">1<\/td><td>\+7<\/td><td>8/); assert.ok(!c.includes("<b>")); assert.match(c, /Bia<\/td><td colspan="3">não rolou/);
});
