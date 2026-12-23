// =============================================================================
// Constantes da durabilidade (spec v10 + guia 09)
// =============================================================================

export const MOD = "rotr-durabilidade";
export const TIPOS = ["weapon", "armor", "shield"];

/** Escada de runas fundamentais: bônus de Dureza por estágio (0 = mundano). */
export const ESCADA = [0, 2, 3, 4, 5, 6, 7, 8, 9];   // 7 e 8 = runas míticas (nível 20)

/** Teto do bônus de runas pelo grau do material. */
export const TETO_GRAU = { baixo: 3, padrao: 5, alto: 9 };
export const NOME_GRAU = { baixo: "Baixo", padrao: "Padrão", alto: "Alto" };
export const ORDEM_GRAU = ["baixo", "padrao", "alto"];
export const NOME_RARIDADE = { comum: "Comum", incomum: "Incomum", raro: "Raro" };
export const NOME_FAMILIA = { metal: "Metais", couro: "Couros", tecido: "Tecidos", madeira: "Madeiras" };

/** Multiplicador pelo número de mãos / tipo de item. */
export const MULT = { leve: 0.5, umaMao: 0.75, duasMaos: 1, escudo: 1, torre: 1, armadura: 1 };
export const NOME_MULT = { 0.5: "×½", 0.75: "×¾", 1: "×1" };
export const NOME_CATEGORIA = {
  leve: "Arma leve", umaMao: "Arma de 1 mão", duasMaos: "Arma de 2 mãos",
  escudo: "Escudo", torre: "Escudo-Torre / Fortaleza", armadura: "Armadura"
};

/** Elementos possíveis do Couro de Dragão (slugs do PF2e). */
export const ELEMENTOS = {
  acid: "Ácido", cold: "Frio", electricity: "Eletricidade", fire: "Fogo", sonic: "Sônico", poison: "Veneno", mental: "Mental"
};

/** CD simples por nível (0 a 20). */
export const CD_NIVEL = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40];

export const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
export const elemento = (html) => (html instanceof HTMLElement ? html : html?.[0]);
export const ehGMAtivo = () => game.users.activeGM?.isSelf ?? game.user.isGM;
export const config = (chave, padrao = null) => { try { return game.settings.get(MOD, chave); } catch { return padrao; } };
