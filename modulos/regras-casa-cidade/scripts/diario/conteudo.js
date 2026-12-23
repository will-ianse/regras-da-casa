// =============================================================================
// Diário com abas — como desenhar e editar uma página de diário
// =============================================================================

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

/** Sem acento e minúsculo, para a busca. */
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function textoPlano(html) {
  if (!html) return "";
  const d = document.createElement("div");
  d.innerHTML = html;
  return d.textContent.replace(/\s+/g, " ").trim();
}

/** Páginas do diário na ordem do Foundry. */
export function paginasOrdenadas(entry) {
  return (entry?.pages?.contents ?? []).filter(p => game.user.isGM || p.testUserPermission(game.user, "OBSERVER")).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
}

/** Diário de compêndio travado é só leitura. */
export function ehEditavel(entry) {
  if (!entry) return false;
  if (entry.pack && game.packs.get(entry.pack)?.locked) return false;
  return entry.isOwner !== false;
}

/** HTML de leitura de uma página (só o dono vê os segredos). */
export async function htmlDaPagina(page) {
  if (!page) return "";
  const titulo = page.title?.show !== false ? `<h1 class="rd-titulo-pagina">${esc(page.name)}</h1>` : "";
  let corpo;
  switch (page.type) {
    case "text": {
      const TE = foundry.applications.ux.TextEditor.implementation;
      corpo = await TE.enrichHTML(page.text?.content ?? "", { relativeTo: page, secrets: page.isOwner });
      if (!corpo) corpo = `<p class="rd-vazio">Página em branco.</p>`;
      break;
    }
    case "image": {
      const legenda = page.image?.caption ? `<figcaption>${esc(page.image.caption)}</figcaption>` : "";
      corpo = page.src
        ? `<figure class="rd-imagem"><img src="${esc(page.src)}" alt="${esc(page.name)}" data-action="zoom" title="Clique para ampliar">${legenda}</figure>`
        : `<p class="rd-vazio">Página de imagem sem imagem.</p>`;
      break;
    }
    case "video":
      corpo = page.src ? `<video class="rd-video" controls src="${esc(page.src)}"></video>` : `<p class="rd-vazio">Página de vídeo sem vídeo.</p>`;
      break;
    case "pdf":
      corpo = page.src ? `<iframe class="rd-pdf" src="${esc(page.src)}"></iframe>` : `<p class="rd-vazio">Página de PDF sem arquivo.</p>`;
      break;
    default:
      corpo = `<div class="rd-aviso"><p>Este tipo de página abre na janela normal.</p>
        <button type="button" data-action="nativo"><i class="fa-solid fa-up-right-from-square"></i> Abrir na janela normal</button></div>`;
  }
  return `<article class="journal-entry-page ${esc(page.type)}">${titulo}<section class="journal-page-content">${corpo}</section></article>`;
}

/** O mesmo editor de texto da janela padrão do Foundry. */
export function criarEditor(page) {
  const PM = foundry.applications.elements.HTMLProseMirrorElement;
  return PM.create({
    name: "text.content",
    value: page.text?.content ?? "",
    toggled: false,
    collaborate: false,
    documentUUID: page.uuid
  });
}
