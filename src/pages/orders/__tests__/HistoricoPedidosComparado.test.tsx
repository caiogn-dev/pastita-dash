/**
 * Histórico de pedidos no nível do Prefiro (Onda 1 da paridade, 18/12).
 *
 * O Prefiro mostra cada número da lista ao lado do período anterior e dá
 * atalhos (1º pedido · com cupom · VIP) com contagem. Sem a comparação,
 * "R$ 4.380" não diz se a semana foi boa; sem os atalhos, achar os pedidos
 * com cupom é rolar a lista inteira.
 *
 * E nada do que a tela já fazia pode sumir na troca (regra do dono, 18/12).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../services/storesApi');
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'ce-saladas', storeSlug: 'ce-saladas' }),
  useDebounce: (v: unknown) => v,
}));
jest.mock('../../../components/orders/OrderDetailModal', () => ({
  OrderDetailModal: () => null,
}));

let resumoState: Record<string, unknown>;
const chavesDaLista: unknown[][] = [];
jest.mock('@tanstack/react-query', () => ({
  keepPreviousData: undefined,
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'historico-pedidos') {
      chavesDaLista.push(queryKey);
      return { data: { results: [], count: 0 }, isLoading: false, isError: false, refetch: jest.fn() };
    }
    if (queryKey[0] === 'historico-resumo') return { ...resumoState, refetch: jest.fn() };
    return { data: undefined, isLoading: false, isError: false, refetch: jest.fn() };
  },
}));

import { HistoricoPedidosPage } from '../HistoricoPedidosPage';

const BASE = {
  pedidos: 40,
  cancelados: 3,
  reembolsados: 1,
  pedidos_faturados: 36,
  faturamento: '4380.00',
  frete: '0.00',
  ticket_medio: '121.67',
  por_pagamento: [],
  por_canal: [],
  definicoes: {},
  clientes_unicos: 31,
  clientes_novos: 9,
  com_cupom: 12,
  segmentos: { todos: 40, primeiro_pedido: 9, com_cupom: 12, vip: 5 },
};

const COMPARADO = {
  ...BASE,
  periodo_anterior: { de: '2026-12-04', ate: '2026-12-10' },
  anterior: { ...BASE },
  variacao: {
    pedidos: 10, pedidos_faturados: 5, faturamento: 50, ticket_medio: -2.5,
    cancelados: 0, reembolsados: 0, cancelados_e_reembolsados: 33.3,
    clientes_unicos: 1, clientes_novos: null, com_cupom: 20,
  },
};

beforeEach(() => {
  chavesDaLista.length = 0;
  resumoState = { data: COMPARADO, isLoading: false, isError: false };
});

const renderPagina = (url = '/orders/historico') =>
  render(<MemoryRouter initialEntries={[url]}><HistoricoPedidosPage /></MemoryRouter>);

const cartao = (rotulo: string) =>
  screen.getByText(rotulo, { selector: 'p' }).closest('[class*="p-4"], [class*="px-4"]') as HTMLElement;

test('mostra a variação do faturamento contra a janela anterior', () => {
  renderPagina();
  const faturamento = cartao('Faturamento');
  expect(within(faturamento).getByText(/50,0%/)).toBeInTheDocument();
  expect(within(faturamento).getByText('vs. 04/12–10/12')).toBeInTheDocument();
});

test('cancelado subindo é notícia ruim', () => {
  renderPagina();
  expect(within(cartao('Cancelados e reembolsados')).getByText(/33,3%/)).toHaveClass('text-[var(--danger)]');
});

test('os oito números do Prefiro estão na faixa', () => {
  renderPagina();
  for (const rotulo of [
    'Pedidos', 'Pagos', 'Faturamento', 'Ticket médio',
    'Cancelados e reembolsados', 'Clientes únicos', 'Clientes novos', 'Com cupom',
  ]) {
    expect(screen.getByText(rotulo, { selector: 'p' })).toBeInTheDocument();
  }
});

test('sem janela anterior não mostra percentual', () => {
  resumoState = { data: { ...BASE, anterior: null, variacao: null, periodo_anterior: null }, isLoading: false, isError: false };
  renderPagina();
  expect(screen.queryByText(/vs\. /)).not.toBeInTheDocument();
  expect(screen.queryByText(/sem base de comparação/)).not.toBeInTheDocument();
});

test('servidor antigo, sem os números novos, não quebra a faixa', () => {
  const { clientes_unicos, clientes_novos, com_cupom, segmentos, ...antigo } = BASE;
  void clientes_unicos; void clientes_novos; void com_cupom; void segmentos;
  resumoState = { data: antigo, isLoading: false, isError: false };
  renderPagina();
  expect(screen.getByText('Faturamento', { selector: 'p' })).toBeInTheDocument();
  expect(screen.queryByText('Clientes novos', { selector: 'p' })).not.toBeInTheDocument();
});

test('atalho Com cupom mostra a contagem e filtra a lista', () => {
  renderPagina();
  const aba = screen.getByRole('tab', { name: /Com cupom/ });
  expect(aba).toHaveTextContent('12');
  fireEvent.click(aba);
  const filtros = chavesDaLista[chavesDaLista.length - 1][1] as Record<string, unknown>;
  expect(filtros.segmento).toBe('com_cupom');
});

test('Limpar só aparece com filtro e preserva o período', () => {
  renderPagina('/orders/historico?periodo=7d');
  expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar pedido'), { target: { value: 'marinete' } });
  fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));

  expect(screen.getByLabelText('Buscar pedido')).toHaveValue('');
  expect(screen.getByRole('radio', { name: /7 dias/ })).toHaveAttribute('aria-checked', 'true');
  const filtros = chavesDaLista[chavesDaLista.length - 1][1] as Record<string, unknown>;
  expect(filtros.search).toBeUndefined();
});

test('nada da página antiga sumiu', () => {
  renderPagina();
  expect(screen.getByRole('button', { name: /Baixar CSV/ })).toBeInTheDocument();
  expect(screen.getByLabelText('Buscar pedido')).toBeInTheDocument();
  expect(screen.getByRole('radiogroup', { name: 'Período' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Escolher datas/ })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Status' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Forma de pagamento' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Canal' })).toBeInTheDocument();
});
