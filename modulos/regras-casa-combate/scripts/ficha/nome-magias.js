// Nome da lista de magias ("Composições" no lugar de "Occult Focus Spells"): um campo na janela de criar e editar do PF2e,
// que não o oferece. É o nome do próprio item: vale na ficha, no HUD e no chat.
Hooks.on("renderSpellcastingEntryDialog", (app, html) => {
  const el = html instanceof HTMLElement ? html : app.element, form = el?.querySelector("form"); if (!form || form.querySelector(".rotr-nome-magias")) return; const e = app.entry, id = `${app.id}-nome`;
  const f = document.createElement("fieldset"); f.className = `rotr-nome-magias ${form.querySelector("fieldset")?.className ?? ""}`; f.innerHTML = `<div class="form-group"><label for="${id}">Nome</label><div class="form-fields"><input type="text" id="${id}" maxlength="80"></div><p class="hint">Como esta lista aparece na ficha. Vazio: ${e ? "fica o nome atual" : "o PF2e escolhe"}.</p></div>`;
  const campo = f.querySelector("input"), atual = e?._source.name ?? ""; campo.value = atual; campo.placeholder = atual || "Ex.: Composições"; form.prepend(f); if (app._rotrNome) return; app._rotrNome = true;
  const antes = app.confirm; app.confirm = async function (rascunho) {
    const nome = app.element?.querySelector(".rotr-nome-magias input")?.value.trim(); if (!nome || nome === atual) return antes.call(this, rascunho);
    if (e) { await e.update({ name: nome }); return antes.call(this, rascunho); }
    const g = Hooks.on("preCreateItem", (i, d, op, uid) => { if (uid !== game.user.id || i.type !== "spellcastingEntry" || i.actor !== app.actor) return; i.updateSource({ name: nome }); Hooks.off("preCreateItem", g); });
    try { return await antes.call(this, rascunho); } finally { Hooks.off("preCreateItem", g); }
  };
});
