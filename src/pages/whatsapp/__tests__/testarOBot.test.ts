import {
  aplicarResposta,
  historicoParaEnviar,
  pedacosComNegrito,
  type PassoDoTeste,
} from '../testarOBot';

describe('testarOBot', () => {
  it('manda ao servidor só o que o cliente disse, com o botão tocado', () => {
    const passos: PassoDoTeste[] = [
      { de: 'cliente', texto: 'oi' },
      { de: 'bot', texto: 'Oii! Qual seria o pedido hoje?', botoes: [{ id: 'view_menu', title: '📋 Cardápio' }] },
      { de: 'cliente', texto: '📋 Cardápio', botao: { id: 'view_menu', title: '📋 Cardápio' } },
      { de: 'bot', texto: 'Aqui está nosso cardápio' },
    ];
    expect(historicoParaEnviar(passos)).toEqual([
      { texto: 'oi' },
      { texto: '📋 Cardápio', botao: { id: 'view_menu', title: '📋 Cardápio' } },
    ]);
  });

  it('mostra na ordem o que o robô mandaria antes da resposta', () => {
    const depois = aplicarResposta([], {
      content: 'CODIGO-PIX',
      source: 'handler',
      buttons: [],
      enviados: ['Pedido #1 recebido!'],
    });
    expect(depois.map((p) => p.texto)).toEqual(['Pedido #1 recebido!', 'CODIGO-PIX']);
    expect(depois.every((p) => p.de === 'bot')).toBe(true);
  });

  it('resposta com botões guarda os botões no balão', () => {
    const [balao] = aplicarResposta([], {
      content: 'Oii!',
      source: 'handler',
      buttons: [{ id: 'view_menu', title: '📋 Cardápio' }],
      enviados: [],
    });
    expect(balao.botoes).toEqual([{ id: 'view_menu', title: '📋 Cardápio' }]);
  });

  it('catálogo guarda o botão que o WhatsApp desenha', () => {
    const [balao] = aplicarResposta([], {
      content: 'Aqui está nosso cardápio', source: 'handler', buttons: [], enviados: [], acao: 'Ver catálogo',
    });
    expect(balao.acao).toBe('Ver catálogo');
    expect(balao.botoes).toBeUndefined();
  });

  it('robô calado vira um aviso, não um balão vazio', () => {
    const [aviso] = aplicarResposta([], { content: '', source: 'silencio', buttons: [], enviados: [] });
    expect(aviso.de).toBe('aviso');
    expect(aviso.texto).toMatch(/não responde/i);
  });

  it('negrito do WhatsApp (*assim*) vira pedaço em negrito', () => {
    expect(pedacosComNegrito('Toque em *Ver catálogo* pra escolher')).toEqual([
      { texto: 'Toque em ', negrito: false },
      { texto: 'Ver catálogo', negrito: true },
      { texto: ' pra escolher', negrito: false },
    ]);
  });
});
