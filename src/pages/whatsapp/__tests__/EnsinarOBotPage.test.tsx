/**
 * "Ensinar o bot" (14/12): quatro abas na ordem do trabalho — Testar (abre),
 * Ensinar (Sugestões em cima, Não entendeu embaixo), O que ele sabe (fatos no
 * metadata + exemplos de resposta pela API) e Resultado. Links das seis abas
 * antigas caem na aba nova certa.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));
const toast = jest.requireMock('react-hot-toast').default as jest.Mock & { success: jest.Mock; error: jest.Mock };

const listarNaoEntendi = jest.fn();
const buscarConversao = jest.fn();
const ensinar = jest.fn();
const conhecimento = {
  listar: jest.fn(), criar: jest.fn(), editar: jest.fn(), apagar: jest.fn(), listarSugestoes: jest.fn(), aprovar: jest.fn(),
};
jest.mock('../../../services/atendimentoBot', () => ({
  __esModule: true,
  atendimentoBotService: {
    listarNaoEntendi: (...a: unknown[]) => listarNaoEntendi(...a),
    ensinar: (...a: unknown[]) => ensinar(...a),
  },
  conversaoDoBotService: { buscar: (...a: unknown[]) => buscarConversao(...a) },
  conhecimentoService: {
    listar: (...a: unknown[]) => conhecimento.listar(...a),
    criar: (...a: unknown[]) => conhecimento.criar(...a),
    editar: (...a: unknown[]) => conhecimento.editar(...a),
    apagar: (...a: unknown[]) => conhecimento.apagar(...a),
    listarSugestoes: (...a: unknown[]) => conhecimento.listarSugestoes(...a),
    aprovar: (...a: unknown[]) => conhecimento.aprovar(...a),
  },
  perguntarAoBot: jest.fn(),
}));
const salvarLoja = jest.fn();
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  getProducts: jest.fn().mockResolvedValue({
    results: [{ id: 'p1', name: 'Salada Caesar' }, { id: 'p2', name: 'Brownie' }],
  }),
  updateStore: (...a: unknown[]) => salvarLoja(...a),
}));
let mockLoja: { id: string; slug: string; metadata: Record<string, unknown> } = {
  id: 'uuid-1', slug: 'loja-1', metadata: { google_review_url: 'https://g.page/x' },
};
jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: mockLoja.id, storeSlug: mockLoja.slug, store: mockLoja }),
}));

import { EnsinarOBotPage } from '../EnsinarOBotPage';
import { useRootStore } from '../../../stores/rootStore';

const ITENS = [
  { id: 'm1', conversa_id: 'c1', telefone: '5563999990000', texto: 'tem caesar?', quando: '2026-09-25T15:00:00Z', resposta_do_bot: 'Desculpe, não entendi.', vezes: 4 },
  { id: 'm2', conversa_id: 'c2', telefone: '5563988887777', texto: 'vcs abrem feriado', quando: '2026-09-24T12:00:00Z', resposta_do_bot: 'Não entendi.', vezes: 1 },
];

const Onde: React.FC = () => <span data-testid="onde">{useLocation().search}</span>;

const renderizar = (aba?: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[aba ? `/atendimento/ensinar-o-bot?aba=${aba}` : '/atendimento/ensinar-o-bot']}>
      <EnsinarOBotPage />
      <Onde />
    </MemoryRouter>
  </QueryClientProvider>,
);

// As pílulas de período também são `tab`: a pergunta é sobre as abas da página.
const abaSelecionada = () => within(screen.getByRole('tablist', { name: 'Ensinar o bot' })).getByRole('tab', { selected: true });

const linha = async (texto: string) => {
  // A Tabela desenha cartão (celular) e linha (desktop); a linha da tabela é a <tr>.
  const achados = await screen.findAllByText(texto);
  return achados.map((el) => el.closest('tr')).find(Boolean) as HTMLElement;
};

beforeEach(() => {
  jest.clearAllMocks();
  listarNaoEntendi.mockResolvedValue(ITENS);
  ensinar.mockResolvedValue(undefined);
  conhecimento.listar.mockResolvedValue([]);
  conhecimento.listarSugestoes.mockResolvedValue([]);
  mockLoja = { id: 'uuid-1', slug: 'loja-1', metadata: { google_review_url: 'https://g.page/x' } };
  act(() => useRootStore.getState().setStores([mockLoja as never]));
  salvarLoja.mockImplementation(async (_id: string, dados: { metadata: Record<string, unknown> }) => ({
    ...mockLoja, metadata: dados.metadata,
  }));
});

describe('EnsinarOBotPage — as abas', () => {
  it('abre em Testar, com as quatro abas na ordem do trabalho', () => {
    renderizar();
    const abas = within(screen.getByRole('tablist', { name: 'Ensinar o bot' })).getAllByRole('tab');
    expect(abas.map((t) => t.textContent)).toEqual([
      'Testar', 'Ensinar', 'O que ele sabe', 'Resultado',
    ]);
    expect(abaSelecionada()).toHaveTextContent('Testar');
    expect(screen.getByRole('region', { name: 'Testar o bot' })).toBeInTheDocument();
    // Nada das outras abas é buscado só por abrir a tela.
    expect(listarNaoEntendi).not.toHaveBeenCalled();
    expect(conhecimento.listarSugestoes).not.toHaveBeenCalled();
  });

  it('?aba=sugestoes (link antigo) abre Ensinar, com Sugestões em cima de Não entendeu', async () => {
    renderizar('sugestoes');
    expect(abaSelecionada()).toHaveTextContent('Ensinar');
    expect(screen.getByTestId('onde')).toHaveTextContent('aba=ensinar');
    const sugestoes = await screen.findByRole('region', { name: 'Sugestões' });
    const naoEntendeu = screen.getByRole('region', { name: 'Não entendeu' });
    // eslint-disable-next-line no-bitwise
    expect(sugestoes.compareDocumentPosition(naoEntendeu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    ['nao-entendeu', 'Ensinar'],
    ['fatos', 'O que ele sabe'],
    ['respostas', 'O que ele sabe'],
  ])('?aba=%s (link antigo) cai em %s', (antiga, nova) => {
    renderizar(antiga);
    expect(abaSelecionada()).toHaveTextContent(nova);
  });

  it('?aba=nao-entendeu rola até a lista de falhas, uma vez só', async () => {
    const original = Element.prototype.scrollIntoView;
    const rolar = jest.fn();
    Element.prototype.scrollIntoView = rolar;
    try {
      renderizar('nao-entendeu');
      await linha('tem caesar?');
      expect(rolar).toHaveBeenCalledTimes(1);
      expect(rolar.mock.contexts[0]).toHaveAttribute('id', 'ensinar-nao-entendeu');
      // O foco sai da URL: voltar à aba depois não rola de novo.
      expect(screen.getByTestId('onde')).toHaveTextContent('aba=ensinar');
      expect(screen.getByTestId('onde')).not.toHaveTextContent('foco=');
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('aba que não existe continua caindo na primeira', () => {
    renderizar('qualquer-coisa');
    expect(abaSelecionada()).toHaveTextContent('Testar');
  });
});

describe('EnsinarOBotPage — aba Ensinar › Não entendeu', () => {
  it('busca os últimos 7 dias da loja e mostra quantas faltam no cabeçalho', async () => {
    renderizar('ensinar');
    await linha('tem caesar?');
    expect(listarNaoEntendi).toHaveBeenCalledWith({ store: 'loja-1', dias: 7 });
    expect(screen.getByRole('heading', { name: 'Não entendeu (2)' })).toBeInTheDocument();
    // Sem cartão explicando o número: o "4 vezes" está na linha.
    expect(screen.queryByText(/sem resposta nos últimos/i)).not.toBeInTheDocument();
  });

  it('mostra telefone formatado, quantas vezes e o que o bot respondeu', async () => {
    renderizar('ensinar');
    const tr = await linha('tem caesar?');
    expect(within(tr).getByText('+55 (63) 99999-0000')).toBeInTheDocument();
    expect(within(tr).getByText(/4 vezes/)).toBeInTheDocument();
    expect(within(tr).getByText('Desculpe, não entendi.')).toBeInTheDocument();
  });

  it('trocar para 30 dias busca de novo', async () => {
    renderizar('ensinar');
    await linha('tem caesar?');
    fireEvent.click(screen.getByRole('tab', { name: /30 dias/i }));
    await waitFor(() => expect(listarNaoEntendi).toHaveBeenLastCalledWith({ store: 'loja-1', dias: 30 }));
  });

  it('"É um produto" ensina o produto escolhido e a linha some', async () => {
    renderizar('ensinar');
    const tr = await linha('tem caesar?');
    fireEvent.click(within(tr).getByRole('button', { name: /é um produto/i }));
    const dialogo = await screen.findByRole('dialog');
    const select = await within(dialogo).findByLabelText(/produto/i);
    await waitFor(() => expect(within(select as HTMLElement).getByText('Salada Caesar')).toBeInTheDocument());
    fireEvent.change(select, { target: { value: 'p1' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /ensinar/i }));

    await waitFor(() => expect(ensinar).toHaveBeenCalledWith({ texto: 'tem caesar?', acao: 'produto', produto_id: 'p1' }, 'loja-1'));
    await waitFor(() => expect(screen.queryAllByText('tem caesar?')).toHaveLength(0));
    expect(toast.success).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Não entendeu (1)' })).toBeInTheDocument();
  });

  it('"Ensinar a resposta" ensina o texto digitado', async () => {
    renderizar('ensinar');
    const tr = await linha('vcs abrem feriado');
    fireEvent.click(within(tr).getByRole('button', { name: /ensinar a resposta/i }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/resposta/i), { target: { value: 'Abrimos sim, das 11h às 15h.' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /ensinar o bot/i }));
    await waitFor(() => expect(ensinar).toHaveBeenCalledWith({
      texto: 'vcs abrem feriado', acao: 'resposta', resposta: 'Abrimos sim, das 11h às 15h.',
    }, 'loja-1'));
    await waitFor(() => expect(screen.queryAllByText('vcs abrem feriado')).toHaveLength(0));
  });

  it('"Virar regra da loja" manda tema e o fato', async () => {
    renderizar('ensinar');
    const tr = await linha('vcs abrem feriado');
    fireEvent.click(within(tr).getByRole('button', { name: /virar regra da loja/i }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/tema/i), { target: { value: 'horarios' } });
    fireEvent.change(within(dialogo).getByLabelText(/regra/i), { target: { value: 'Em feriado abrimos das 11h às 15h.' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /ensinar o bot/i }));
    await waitFor(() => expect(ensinar).toHaveBeenCalledWith({
      texto: 'vcs abrem feriado', acao: 'regra', tema: 'horarios', resposta: 'Em feriado abrimos das 11h às 15h.',
    }, 'loja-1'));
    await waitFor(() => expect(screen.queryAllByText('vcs abrem feriado')).toHaveLength(0));
  });

  it('"Mostrar tudo" busca de novo sem o filtro de falha', async () => {
    renderizar('ensinar');
    await linha('tem caesar?');
    fireEvent.click(screen.getByRole('switch', { name: /mostrar tudo/i }));
    await waitFor(() => expect(listarNaoEntendi).toHaveBeenLastCalledWith({ store: 'loja-1', dias: 7, todas: true }));
  });

  it('"Ignorar" tira da lista sem perguntar nada', async () => {
    renderizar('ensinar');
    const tr = await linha('vcs abrem feriado');
    fireEvent.click(within(tr).getByRole('button', { name: /ignorar/i }));
    await waitFor(() => expect(ensinar).toHaveBeenCalledWith({ texto: 'vcs abrem feriado', acao: 'ignorar' }, 'loja-1'));
    await waitFor(() => expect(screen.queryAllByText('vcs abrem feriado')).toHaveLength(0));
  });

  it('falha ao ensinar mantém a linha e avisa', async () => {
    ensinar.mockRejectedValue(new Error('rede'));
    renderizar('ensinar');
    const tr = await linha('vcs abrem feriado');
    fireEvent.click(within(tr).getByRole('button', { name: /ignorar/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getAllByText('vcs abrem feriado').length).toBeGreaterThan(0);
  });

  it('lista vazia diz que está tudo respondido — não é erro', async () => {
    listarNaoEntendi.mockResolvedValue([]);
    renderizar('ensinar');
    expect(await screen.findByText(/o bot entendeu tudo/i)).toBeInTheDocument();
  });

  it('falha ao carregar NÃO vira "entendeu tudo" (vazio enganoso)', async () => {
    listarNaoEntendi.mockRejectedValue(new Error('500'));
    renderizar('ensinar');
    expect(await screen.findByText(/não consegui carregar/i)).toBeInTheDocument();
    expect(screen.queryByText(/o bot entendeu tudo/i)).not.toBeInTheDocument();
  });
});

describe('EnsinarOBotPage — aba O que ele sabe › Fatos da loja', () => {
  const salvouCom = () => salvarLoja.mock.calls.at(-1)[1].metadata;

  it('novo fato grava no metadata sem apagar o resto', async () => {
    renderizar('o-que-ele-sabe');
    expect(await screen.findByText(/ainda não tem fatos/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /novo fato/i }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/tema/i), { target: { value: 'entrega' } });
    fireEvent.change(within(dialogo).getByLabelText(/fato/i), { target: { value: 'Entregamos em Taquaralto até as 14h.' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /salvar fato/i }));

    await waitFor(() => expect(salvarLoja).toHaveBeenCalled());
    expect(salvarLoja.mock.calls[0][0]).toBe('uuid-1');
    const meta = salvouCom();
    // Só a chave dos fatos; o servidor mescla o resto do banco.
    expect(meta).not.toHaveProperty('google_review_url');
    expect(meta.bot_fatos).toEqual([{ tema: 'entrega', texto: 'Entregamos em Taquaralto até as 14h.', ativo: true }]);
    expect(await screen.findAllByText('Entregamos em Taquaralto até as 14h.')).not.toHaveLength(0);
  });

  it('fato repetido é recusado com motivo e nada é salvo', async () => {
    mockLoja.metadata.bot_fatos = [{ tema: 'entrega', texto: 'Entregamos em Taquaralto.', ativo: true }];
    renderizar('o-que-ele-sabe');
    fireEvent.click(await screen.findByRole('button', { name: /novo fato/i }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/fato/i), { target: { value: 'entregamos em taquaralto.' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /salvar fato/i }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(/já está/i);
    expect(salvarLoja).not.toHaveBeenCalled();
  });

  it('desligar um fato mantém o texto e grava ativo=false', async () => {
    mockLoja.metadata.bot_fatos = [{ tema: 'produtos', texto: 'Dura 2 dias.', ativo: true }];
    renderizar('o-que-ele-sabe');
    fireEvent.click(await screen.findByRole('switch', { name: /usar o fato: dura 2 dias/i }));
    await waitFor(() => expect(salvarLoja).toHaveBeenCalled());
    expect(salvouCom().bot_fatos).toEqual([{ tema: 'produtos', texto: 'Dura 2 dias.', ativo: false }]);
  });
});

describe('EnsinarOBotPage — aba O que ele sabe › fato longo', () => {
  const LONGO = 'Quando perguntarem da validade, diga que a salada dura até 2 dias na geladeira, fechada, '
    + 'que o molho vai separado para não murchar as folhas e que dá para pedir para o dia seguinte.';

  it('aparece cortado em duas linhas, com o tema num selo, e inteiro ao abrir', async () => {
    mockLoja.metadata.bot_fatos = [{ tema: 'produtos', texto: LONGO, ativo: true }];
    renderizar('o-que-ele-sabe');
    const fato = await screen.findByText(LONGO);
    expect(fato).toHaveClass('line-clamp-2');
    // O tema é um selo dentro da linha do fato, não uma coluna "Tema".
    expect(within(fato).getByText('Produtos')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /tema/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar tudo' }));
    expect(fato).not.toHaveClass('line-clamp-2');
    expect(screen.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('editar abre o texto inteiro no formulário', async () => {
    mockLoja.metadata.bot_fatos = [{ tema: 'produtos', texto: LONGO, ativo: true }];
    renderizar('o-que-ele-sabe');
    fireEvent.click(await screen.findByRole('button', { name: /ações do fato: quando perguntarem/i }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    expect(within(screen.getByRole('dialog')).getByLabelText(/fato/i)).toHaveValue(LONGO);
  });
});

describe('EnsinarOBotPage — aba O que ele sabe › Exemplos de resposta', () => {
  it('lista o que foi ensinado e remove', async () => {
    conhecimento.listar.mockResolvedValue([
      { id: 'k1', topic: 'outro', example_input: 'aceita vr?', example_response: 'Aceitamos VR e VA.', is_active: true },
    ]);
    conhecimento.apagar.mockResolvedValue(undefined);
    renderizar('o-que-ele-sabe');
    expect((await screen.findAllByText('aceita vr?')).length).toBeGreaterThan(0);
    expect(conhecimento.listar).toHaveBeenCalledWith('loja-1');

    fireEvent.click(screen.getAllByRole('button', { name: /ações da resposta: aceita vr\?/i })[0]);
    fireEvent.click(await screen.findByRole('menuitem', { name: /remover/i }));
    await waitFor(() => expect(conhecimento.apagar).toHaveBeenCalledWith('loja-1', 'k1'));
    await waitFor(() => expect(screen.queryAllByText('aceita vr?')).toHaveLength(0));
  });

  it('nova resposta cria pela API e aparece na lista', async () => {
    conhecimento.criar.mockResolvedValue({
      id: 'k2', topic: 'outro', example_input: 'tem estacionamento?', example_response: 'Tem, na frente.', is_active: true,
    });
    renderizar('o-que-ele-sabe');
    fireEvent.click(await screen.findByRole('button', { name: /nova resposta/i }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/quando perguntarem/i), { target: { value: 'tem estacionamento?' } });
    fireEvent.change(within(dialogo).getByLabelText(/a ia responde/i), { target: { value: 'Tem, na frente.' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /salvar resposta/i }));
    await waitFor(() => expect(conhecimento.criar).toHaveBeenCalledWith('loja-1', {
      example_input: 'tem estacionamento?', example_response: 'Tem, na frente.',
    }));
    expect((await screen.findAllByText('tem estacionamento?')).length).toBeGreaterThan(0);
  });

  it('loja sem IA: o erro do backend aparece no formulário', async () => {
    conhecimento.criar.mockRejectedValue({ response: { data: { error: 'A loja não tem atendente de IA ativo.' } } });
    renderizar('o-que-ele-sabe');
    fireEvent.click(await screen.findByRole('button', { name: /nova resposta/i }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText(/quando perguntarem/i), { target: { value: 'x' } });
    fireEvent.change(within(dialogo).getByLabelText(/a ia responde/i), { target: { value: 'y' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: /salvar resposta/i }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(/atendente de IA/i);
  });
});

// 26/10: a "Conversão do bot" era uma tela órfã, fora do menu. Mede se o que
// se ensina aqui funciona — mora aqui, na aba Resultado.
describe('EnsinarOBotPage — aba Resultado', () => {
  it('mostra a conversão do bot da loja', async () => {
    buscarConversao.mockReturnValue(new Promise(() => undefined));
    renderizar('resultado');
    expect(screen.getByRole('tab', { name: /resultado/i })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(buscarConversao).toHaveBeenCalledWith({ store: 'loja-1', dias: 30 }));
  });

  it('"O bot falhou" leva para a aba Ensinar', async () => {
    buscarConversao.mockResolvedValue({
      dias: 30, conversas: 186, pedidos: 10, receita: '404.39', taxa: 5.4,
      para_atendente: 145, carrinho_parado: 16, bot_falhou: 51,
      motivos_de_atendente: [], serie: [], perdidas: [],
    });
    renderizar('resultado');
    fireEvent.click(await screen.findByRole('button', { name: 'O bot falhou' }));
    expect(abaSelecionada()).toHaveTextContent('Ensinar');
    expect(await screen.findByRole('region', { name: 'Não entendeu' })).toBeInTheDocument();
  });
});
