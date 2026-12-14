/**
 * Testar o bot — conversa com o robô de verdade, em ensaio.
 *
 * Dono em 14/12: "tinha tela de teste, mas você tirou do painel". A antiga
 * (apagada em 26/10) usava o mesmo caminho do WhatsApp e podia gerar Pix e
 * mandar mensagem. Agora o servidor roda em ensaio (server2 apps/core/ensaio.py):
 * nada sai, nada é cobrado e a conversa de teste não fica gravada. Para ter
 * memória, a tela manda as falas anteriores do cliente a cada mensagem.
 * A chamada ao servidor fica em services/atendimentoBot.ts (perguntarAoBot).
 */
export interface BotaoDoBot {
  id: string;
  title: string;
}

export interface PassoDoTeste {
  de: 'cliente' | 'bot' | 'aviso';
  texto: string;
  botoes?: BotaoDoBot[];
  botao?: BotaoDoBot;
  /** Botão que o WhatsApp desenha sozinho (Ver catálogo, Enviar localização): aparece, não se toca. */
  acao?: string;
}

export interface RespostaDoTeste {
  content: string;
  source: string;
  buttons: BotaoDoBot[];
  enviados: string[];
  acao?: string | null;
}

export interface PassoDoHistorico {
  texto: string;
  botao?: BotaoDoBot;
}

export const historicoParaEnviar = (passos: PassoDoTeste[]): PassoDoHistorico[] =>
  passos
    .filter((p) => p.de === 'cliente')
    .map((p) => (p.botao ? { texto: p.texto, botao: p.botao } : { texto: p.texto }));

export const aplicarResposta = (passos: PassoDoTeste[], resposta: RespostaDoTeste): PassoDoTeste[] => {
  const antes: PassoDoTeste[] = resposta.enviados.filter(Boolean).map((texto) => ({ de: 'bot', texto }));
  if (resposta.source === 'silencio' || !resposta.content) {
    return [...passos, ...antes, { de: 'aviso', texto: 'O robô não responde aqui: a conversa ficaria com a equipe.' }];
  }
  const botoes = resposta.buttons?.length ? resposta.buttons : undefined;
  return [...passos, ...antes, {
    de: 'bot',
    texto: resposta.content,
    ...(botoes ? { botoes } : {}),
    ...(resposta.acao ? { acao: resposta.acao } : {}),
  }];
};

export const pedacosComNegrito = (texto: string): Array<{ texto: string; negrito: boolean }> =>
  texto
    .split(/(\*[^*\n]+\*)/g)
    .filter(Boolean)
    .map((parte) => (/^\*[^*\n]+\*$/.test(parte)
      ? { texto: parte.slice(1, -1), negrito: true }
      : { texto: parte, negrito: false }));
