// Festas em dia fixo [mês, dia, nome, de quem, o que é]. Golarion: PathfinderWiki, "Holidays and festivals"; Faerûn: Forgotten Realms Wiki, "Calendar of Harptos".
// Solstícios e equinócios de Golarion variam; aqui ficam no dia mais comum. Os resumos são nossos.
export const FESTAS = [
  [1, 1, "Ano-Novo e Foundation Day", "Absalom, Milani"], [1, 6, "Vault Day", "Abadar"], [2, 1, "Ritual of the Whip Sting", "Calistria"], [2, 2, "Merrymead", "Cayden Cailean, Druma", "Bebe-se o hidromel que sobrou do ano antes que estrague."], [2, 19, "Loyalty Day", "Asmodeus, Cheliax"],
  [3, 5, "Day of Bones", "Pharasma", "Os mortos recentes são levados em procissão."], [3, 20, "Firstbloom (equinócio)", "Gozreh", "Danças de fertilidade pela chegada da primavera."], [5, 2, "Ascendance Night", "Norgorber"], [5, 13, "Old-Mage Day", "Nantambu"], [5, 31, "Angel Day", "Magnimar"],
  [6, 3, "Liberty Day", "Andoran, Milani"], [6, 10, "Burning Blades", "Sarenrae", "Dança com espadas em chamas."], [6, 21, "Sunwrought Festival e Ritual of Stardust (solstício)", "Sarenrae; Desna", "O dia mais longo do ano; de noite, os fiéis de Desna jogam areia brilhante nas fogueiras."], [7, 3, "Archer's Day", "Erastil", "Concursos de tiro com arco."], [7, 14, "Founding Festival", "Korvosa"],
  [8, 1, "Inheritor's Ascendance", "Iomedae"], [8, 16, "Armasse", "Iomedae, Milani", "Treino de armas e leitura das lições das guerras."], [9, 19, "Day of the Inheritor", "Iomedae"], [9, 22, "Swallowtail Festival e Harvest Feast (equinócio)", "Desna", "Histórias, comida e a soltura das borboletas; em Sandpoint, é a festa de abertura de Rise of the Runelords."], [10, 6, "Ascendance Day", "Iomedae"],
  [10, 27, "Jestercap", "Andoran, Druma, Taldor", "Dia de pegadinhas."], [10, 30, "Allbirth", "Lamashtu"], [11, 7, "Seven Veils", "Sivanah"], [11, 8, "Abjurant Day", "Nethys"], [11, 14, "Even-Tongued Day", "Asmodeus, Cheliax"], [11, 18, "Evoking Day", "Nethys"],
  [12, 1, "The Shadowchaining", "Zon-Kuthon, Nidal"], [12, 11, "Ascension Day", "Cayden Cailean", "A noite em que ele passou, bêbado, na prova da Pedra Estelar."], [12, 21, "Crystalhue e Candlemark (solstício)", "Shelyn; Sarenrae", "O dia mais curto do ano: arte, presentes e pedidos de namoro para Shelyn."], [12, 31, "Night of the Pale e Turning Day", "véspera do Ano-Novo; Alseta", "Dizem que os mortos do ano visitam a casa: todos passam a noite juntos, contando histórias."]
];
/** Faerûn: as festas ficam fora dos meses; as estações mudam em dias de mês (chave "mês-dia"). */
export const FESTAS_FAERUN = {
  Midwinter: ["Midwinter (Meio do Inverno)", "toda Faerûn", "Entre Hammer e Alturiak, o ponto mais frio do ano. Nobres renovam alianças; o povo só sabe que ainda falta metade do inverno."],
  Greengrass: ["Greengrass (Relva Verde)", "toda Faerûn", "Entre Tarsakh e Mirtul: a chegada da primavera. É feriado, com flores nas janelas e nos altares, comida ao ar livre e dança."],
  Midsummer: ["Midsummer (Meio do Verão)", "toda Faerûn", "Entre Flamerule e Eleasis: noite de festa, música e noivados. Tempestade nessa noite é mau agouro."],
  Shieldmeet: ["Shieldmeet (Encontro dos Escudos)", "toda Faerûn", "Só de quatro em quatro anos, depois do Midsummer: o povo fala direto com quem governa, pactos são renovados e há torneios."],
  Highharvestide: ["Highharvestide (Alta Colheita)", "toda Faerûn", "Entre Eleint e Marpenoth: fartura, feiras e estrada cheia, porque muitos viajam antes do frio."],
  "Feast of the Moon": ["Feast of the Moon (Festa da Lua)", "toda Faerûn", "Entre Uktar e Nightal: dia dos ancestrais e dos mortos honrados. As famílias contam as histórias deles junto ao fogo."],
  "3-19": ["Equinócio de primavera", "Faerûn"], "6-20": ["Solstício de verão", "Faerûn"], "9-21": ["Equinócio de outono", "Faerûn"], "10-30": ["Liars' Night (Noite dos Mentirosos)", "Mask e Leira", "Fantasias, truques e mentiras inofensivas, na última noite de Marpenoth."], "12-20": ["Solstício de inverno", "Faerûn"]
};
const FAERUN = "https://forgottenrealms.fandom.com/wiki/", GOLARION = "https://pathfinderwiki.com/wiki/", pagina = (n) => encodeURIComponent(n.split(/ e (?=[A-Z])/)[0].replace(/\s*\(.*$/, "").replace(/^Ano-Novo$/, "Foundation Day").trim().replaceAll(" ", "_"));
/** festas: { nome, quem, texto, link }. fr: { mes, dia, festa } do dia em Faerûn. */
export function festaDe(iso, mundo, fr = null) {
  if (mundo === "faerun") { const k = fr?.festa ?? (fr ? `${fr.mes}-${fr.dia}` : ""), f = FESTAS_FAERUN[k]; return f ? [{ nome: f[0], quem: f[1], texto: f[2] ?? "", link: FAERUN + (fr.festa ? pagina(fr.festa) : /Liars/.test(f[0]) ? "Liars%27_Night" : "Calendar_of_Harptos") }] : []; }
  if (mundo !== "golarion") return []; const [, m, d] = iso.split("-").map(Number); return FESTAS.filter(f => f[0] === m && f[1] === d).map(f => ({ nome: f[2], quem: f[3], texto: f[4] ?? "", link: GOLARION + pagina(f[2]) }));
}
