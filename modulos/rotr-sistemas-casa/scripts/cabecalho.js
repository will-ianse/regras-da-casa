// =============================================================================
// Um só botão no cabeçalho da ficha (Mestre) que abre o menu dos sistemas da casa
// (Essência, Bestiário, Apresentar, Cartão…). Assim o × de fechar não sai da janela.
// =============================================================================

const itens = [];

/** def = { label, icon, pode(actor), acao(sheet) } */
export function itemCabecalho(def) { itens.push(def); }

function fecharMenu() { document.querySelector(".rotr-menu-cab")?.remove(); }

function abrirMenu(botao, lista, sheet) {
  fecharMenu();
  const menu = document.createElement("nav");
  menu.className = "rotr-menu-cab";
  for (const i of lista) {
    const a = document.createElement("a");
    a.innerHTML = `<i class="${i.icon}"></i> ${foundry.utils.escapeHTML(i.label)}`;
    a.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); fecharMenu(); i.acao(sheet); });
    menu.append(a);
  }
  document.body.append(menu);
  const r = botao.getBoundingClientRect();
  menu.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - menu.offsetWidth - 4))}px`;
  menu.style.top = `${r.bottom + 4}px`;
  setTimeout(() => document.addEventListener("pointerdown", (ev) => { if (!menu.contains(ev.target)) fecharMenu(); }, { once: true }), 0);
}

Hooks.on("getActorSheetHeaderButtons", (sheet, botoes) => {
  if (!game.user.isGM) return;
  const lista = itens.filter(i => { try { return i.pode(sheet.actor); } catch { return false; } });
  if (!lista.length) return;
  botoes.unshift({
    label: "", class: "rotr-casa-cabecalho", icon: "fa-solid fa-house-chimney",
    tooltip: `Sistemas da casa: ${lista.map(i => i.label).join(", ")}`,
    onclick: (ev) => abrirMenu(ev.currentTarget, lista, sheet)
  });
});
