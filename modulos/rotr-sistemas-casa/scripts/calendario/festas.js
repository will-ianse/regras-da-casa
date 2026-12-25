// Festas de Golarion em dia fixo [mês, dia, nome, de quem]. Fonte: PathfinderWiki, "Holidays and festivals".
// Solstícios e equinócios variam; aqui ficam no dia mais comum.
export const FESTAS = [
  [1, 1, "Ano-Novo e Foundation Day", "Absalom, Milani"], [1, 6, "Vault Day", "Abadar"], [2, 1, "Ritual of the Whip Sting", "Calistria"], [2, 2, "Merrymead", "Cayden Cailean, Druma"], [2, 19, "Loyalty Day", "Asmodeus, Cheliax"],
  [3, 5, "Day of Bones", "Pharasma"], [3, 20, "Firstbloom (equinócio)", "Gozreh"], [5, 2, "Ascendance Night", "Norgorber"], [5, 13, "Old-Mage Day", "Nantambu"], [5, 31, "Angel Day", "Magnimar"],
  [6, 3, "Liberty Day", "Andoran, Milani"], [6, 10, "Burning Blades", "Sarenrae"], [6, 21, "Sunwrought Festival e Ritual of Stardust (solstício)", "Sarenrae; Desna"], [7, 3, "Archer's Day", "Erastil"], [7, 14, "Founding Festival", "Korvosa"],
  [8, 1, "Inheritor's Ascendance", "Iomedae"], [8, 16, "Armasse", "Iomedae, Milani"], [9, 19, "Day of the Inheritor", "Iomedae"], [9, 22, "Swallowtail Festival e Harvest Feast (equinócio)", "Desna"], [10, 6, "Ascendance Day", "Iomedae"],
  [10, 27, "Jestercap", "Andoran, Druma, Taldor"], [10, 30, "Allbirth", "Lamashtu"], [11, 7, "Seven Veils", "Sivanah"], [11, 8, "Abjurant Day", "Nethys"], [11, 14, "Even-Tongued Day", "Asmodeus, Cheliax"], [11, 18, "Evoking Day", "Nethys"],
  [12, 1, "The Shadowchaining", "Zon-Kuthon, Nidal"], [12, 11, "Ascension Day", "Cayden Cailean"], [12, 21, "Crystalhue e Candlemark (solstício)", "Shelyn; Sarenrae"], [12, 31, "Night of the Pale e Turning Day", "véspera do Ano-Novo; Alseta"]
];
export const festaDe = (iso, mundo) => { if (mundo !== "golarion") return []; const [, m, d] = iso.split("-").map(Number); return FESTAS.filter(f => f[0] === m && f[1] === d).map(f => ({ nome: f[2], quem: f[3] })); };
