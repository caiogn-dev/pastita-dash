/**
 * Conversão do bot: os números do funil e a lista de onde a venda parou.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const buscar = jest.fn();
jest.mock('../../../services/atendimentoBot', () => ({
  __esModule: true,
  conversaoDoBotService: { buscar: (...a: unknown[]) => buscar(...a) },
}));
jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: 'uuid-1', storeSlug: 'loja-1', store: { id: 'uuid-1', slug: 'loja-1' } }),
}));

import { ResultadoDoBotSecao, motivoDeAtendente } from '../ResultadoDoBotSecao';

const DADOS = {
  dias: 30, conversas: 186, pedidos: 10, receita: '404.39', taxa: 5.4,
  para_atendente: 145, carrinho_parado: 16, bot_falhou: 51,
  motivos_de_atendente: [
    { motivo: 'Respondido pelo WhatsApp do celular', vezes: 77 },
    { motivo: 'A IA não conseguiu responder', vezes: 7 },
  ],
  serie: Array.from({ length: 30 }, (_, i) => ({ dia: `2026-09-${String(i + 1).padStart(2, '0')}`, conversas: 6, pedidos: 0 })),
  perdidas: [
    { conversa_id: 'c1', telefone: '5563999990402', nome: 'Bia', quando: '2026-09-28T15:00:00Z', motivo: 'atendente', ultima_mensagem: 'falar com alguém' },
    { conversa_id: 'c2', telefone: '5563999990403', nome: '', quando: '2026-09-28T14:00:00Z', motivo: 'carrinho', ultima_mensagem: '1 frango' },
  ],
};

const renderizar = (onEnsinar?: () => void) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><ResultadoDoBotSecao onEnsinar={onEnsinar} /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  jest.clearAllMocks();
  buscar.mockResolvedValue(DADOS);
});

describe('ResultadoDoBotSecao', () => {
  it('mostra o funil, os motivos traduzidos e onde a venda parou', async () => {
    renderizar();
    expect(await screen.findByText('10 (5.4%)')).toBeInTheDocument();
    expect(buscar).toHaveBeenCalledWith({ store: 'loja-1', dias: 30 });
    expect(screen.getByText('186')).toBeInTheDocument();
    expect(screen.getByText('Você respondeu pelo celular')).toBeInTheDocument();
    expect(screen.getByText('77 vezes')).toBeInTheDocument();
    expect(screen.getAllByText('Foi para atendente').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Deixou o carrinho').length).toBeGreaterThan(0);
    expect(screen.getAllByText('falar com alguém').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /abrir conversa/i })[0]).toHaveAttribute('href', '/inbox/whatsapp?conversa=c1');
  });

  it('trocar o período busca de novo', async () => {
    renderizar();
    await screen.findByText('186');
    fireEvent.click(screen.getByRole('tab', { name: /90 dias/i }));
    await waitFor(() => expect(buscar).toHaveBeenLastCalledWith({ store: 'loja-1', dias: 90 }));
  });

  it('falha ao carregar não vira zero', async () => {
    buscar.mockRejectedValue(new Error('500'));
    renderizar();
    expect(await screen.findByText(/não consegui carregar/i)).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});

// 14/12, o dono: "muito texto". Número com título não precisa de legenda.
describe('sem texto que repete o título', () => {
  it('os cartões não explicam o próprio nome; o valor pago fica', async () => {
    renderizar();
    await screen.findByText('186');
    expect(screen.queryByText(/clientes que mandaram mensagem/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/saíram do bot e foram para uma pessoa/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/escolheram item com o bot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ensine na aba/i)).not.toBeInTheDocument();
    expect(screen.getByText(/R\$\s?404,39 pagos/)).toBeInTheDocument();
  });

  it('as seções têm só o título', async () => {
    renderizar();
    await screen.findByText('186');
    expect(screen.getByRole('region', { name: 'Por que foram para atendente' })).toBeInTheDocument();
    expect(screen.queryByText(/o motivo que o sistema registrou/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/as conversas mais recentes/i)).not.toBeInTheDocument();
  });
});

describe('"O bot falhou" leva a ensinar', () => {
  it('com onEnsinar, o cartão é um botão que chama', async () => {
    const onEnsinar = jest.fn();
    renderizar(onEnsinar);
    fireEvent.click(await screen.findByRole('button', { name: 'O bot falhou' }));
    expect(onEnsinar).toHaveBeenCalledTimes(1);
  });

  it('sem onEnsinar, é só um número', async () => {
    renderizar();
    await screen.findByText('186');
    expect(screen.queryByRole('button', { name: 'O bot falhou' })).not.toBeInTheDocument();
    expect(screen.getByText('O bot falhou')).toBeInTheDocument();
  });
});

describe('motivoDeAtendente', () => {
  it('traduz o que o sistema grava; desconhecido passa como está', () => {
    expect(motivoDeAtendente('Synced from conversation mode switch')).toBe('Trocado para humano no painel');
    expect(motivoDeAtendente('')).toBe('Sem motivo registrado');
    expect(motivoDeAtendente('Cliente pediu')).toBe('Cliente pediu');
  });
});

// 06/10, pergunta do dono: "como vemos a evolução? como vemos mudança?".
describe('evolução: período anterior e o que foi ensinado', () => {
  const COM_COMPARATIVO = {
    ...DADOS,
    dias: 7,
    comparativo: {
      atual: { conversas: 58, pedidos: 9, taxa: 15.5, para_atendente: 20 },
      anterior: { conversas: 53, pedidos: 4, taxa: 7.5, para_atendente: 31 },
    },
    marcos: [{ quando: '2026-10-03T14:00:00Z', tipo: 'ensino', texto: 'vocês entregam na região sul?' }],
  };

  it('mostra a conversão de antes e de agora, em pontos', async () => {
    buscar.mockResolvedValue(COM_COMPARATIVO);
    renderizar();
    const secao = await screen.findByRole('region', { name: /comparado aos 7 dias anteriores/i });
    expect(within(secao).getByText('7,5% → 15,5%')).toBeInTheDocument();
    expect(within(secao).getByText('+8,0 pontos')).toBeInTheDocument();
    expect(within(secao).getByText('31 → 20')).toBeInTheDocument();
    // "Pedidos pelo bot 4 → 9" repetia a seta do cartão "Viraram pedido".
    expect(within(secao).queryByText('Pedidos pelo bot')).not.toBeInTheDocument();
  });

  it('lista o que foi ensinado no período, com a data', async () => {
    buscar.mockResolvedValue(COM_COMPARATIVO);
    renderizar();
    expect(await screen.findByText('vocês entregam na região sul?')).toBeInTheDocument();
    expect(screen.getByText('03/10')).toBeInTheDocument();
  });

  it('sem comparativo (backend antigo) a tela continua igual', async () => {
    renderizar();
    expect(await screen.findByText('10 (5.4%)')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /comparado aos/i })).not.toBeInTheDocument();
  });
});
