// Contador de ações — configurações e ligação.
import { MODULO } from "../../../rotr-sistemas-casa/scripts/essencia/config.js";
import { registrarContador, valendo, estado, AAT } from "./contador.js";
import { registrarDesfazer, registrarMenuDoChat } from "./desfazer.js";
import { registrarTela, pintar } from "./tela.js";
export function registrarAcoesInit() {
  registrarMenuDoChat();
  const r = (k, name, hint, padrao, scope = "world") => game.settings.register(MODULO, k, { name: `Contador de ações: ${name}`, hint, scope, config: true, type: Boolean, default: padrao, onChange: () => pintar() });
  r("acoesNoRastreador", "no rastreador de combate", "Mostra as ações embaixo do nome, na aba de combate.", true, "client"); r("acoesNoHud", "no PF2e HUD", "Mostra as ações na lista de combate do PF2e HUD.", true, "client");
  r("acoesDesfazer", "desfazer devolve tudo", "Tirar uma ação com o botão direito devolve o dano aplicado, espaço de magia, foco, usos, consumível, efeitos e ponto de herói, e apaga as mensagens dela.", true);
  game.settings.register(MODULO, "acoesDevolver", { name: "Contador de ações: jogador volta atrás pelo chat", hint: "Botão direito numa ação do chat: devolve as ações, a magia ou o item gasto e apaga a mensagem. Para o Mestre está sempre disponível.", scope: "world", config: true, type: String, default: "pedir", choices: { pedir: "Pede, e o Mestre confirma", livre: "Faz na hora, e o chat avisa quem foi", nao: "Só o Mestre" } });
  r("acoesCondicoes", "Atordoado e Lento", "No começo do turno, tira as ações de Atordoado e Lento e diminui o Atordoado.", true); r("acoesSustentar", "lembrar de sustentar", "No começo do turno, pergunta em sussurro se vai sustentar cada magia sustentada.", true);
  r("acoesAvisaPassou", "avisar quando passar", "Sussurro para o Mestre e o jogador quando gasta mais ações do que tem.", true); r("acoesAvisaSobrou", "avisar quando sobrar", "Sussurro quando alguém termina o turno com ações sobrando.", false);
}
export function registrarAcoesReady() {
  if (game.modules.get(AAT)?.active) { console.info("Regras da Casa | contador de ações parado: o PF2e Automated Action Tracker está ligado."); return { valendo }; }
  registrarContador(); registrarDesfazer(); registrarTela(); return { valendo, estado, pintar };
}
