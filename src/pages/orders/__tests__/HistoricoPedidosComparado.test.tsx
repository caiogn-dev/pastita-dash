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
let listaDados: { results: unknown[]; count: number };
const chavesDaLista: unknown[][] = [];
jest.mock('@tanstack/react-query', () => ({
  keepPreviousData: undefined,
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (queryKey[0] === 'historico-pedidos') {
      chavesDaLista.push(queryKey);
      return { data: listaDados, isLoading: false, isError: false, refetch: jest.fn() };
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
  listaDados = { results: [], count: 0 };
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
    'Cancelados e reembolsados', 'Clientes únicos', 'Clientes novos', 'Pagos com cupom',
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

test('o card e o atalho de cupom não usam o mesmo nome para contas diferentes', () => {
  // Card = pagos com cupom; atalho = qualquer pedido com cupom (inclusive
  // PIX abandonado). Mesmo nome com dois números destrói a confiança nos dois.
  renderPagina();
  expect(screen.queryByText('Com cupom', { selector: 'p' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Com cupom/ })).toBeInTheDocument();
});

test('cancelado que zera é notícia boa, não "sem movimento hoje"', () => {
  resumoState = {
    data: {
      ...COMPARADO, cancelados: 0, reembolsados: 0, cancelados_e_reembolsados: 0,
      variacao: { ...COMPARADO.variacao, cancelados_e_reembolsados: -100 },
    },
    isLoading: false, isError: false,
  };
  renderPagina('/orders/historico?periodo=7d');
  const card = cartao('Cancelados e reembolsados');
  expect(within(card).queryByText(/sem movimento/)).not.toBeInTheDocument();
  expect(within(card).getByText(/100,0%/)).toHaveClass('text-[var(--success)]');
});

test('só o "Hoje" lê zero como dia que ainda não começou', () => {
  resumoState = {
    data: {
      ...COMPARADO, faturamento: '0.00',
      variacao: { ...COMPARADO.variacao, faturamento: -100 },
    },
    isLoading: false, isError: false,
  };
  renderPagina('/orders/historico?periodo=hoje');
  expect(within(cartao('Faturamento')).getByText(/ainda sem movimento hoje/)).toBeInTheDocument();
});

test('Limpar filtros do vazio também tira a busca digitada e mantém o período', () => {
  // A lista vazia mais comum é a busca sem resultado: o botão do vazio
  // limpava a URL e deixava a busca valendo — o operador ficava preso.
  renderPagina('/orders/historico?periodo=7d');
  fireEvent.change(screen.getByLabelText('Buscar pedido'), { target: { value: 'ninguem' } });
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));

  expect(screen.getByLabelText('Buscar pedido')).toHaveValue('');
  expect(screen.getByRole('radio', { name: /7 dias/ })).toHaveAttribute('aria-checked', 'true');
  const filtros = chavesDaLista[chavesDaLista.length - 1][1] as Record<string, unknown>;
  expect(filtros.search).toBeUndefined();
});

test('no celular o período rola sozinho, não a página inteira', () => {
  // Sete opções lado a lado passam de 390px; sem o invólucro rolável o
  // <main> inteiro escorregava para o lado.
  renderPagina();
  expect(screen.getByRole('radiogroup', { name: 'Período' }).parentElement).toHaveClass('overflow-x-auto');
});

// ── Celular: UI de celular, não o desktop espremido (dono, 18/12) ──

test('no celular o período é um select nativo, ligado à mesma URL', () => {
  renderPagina('/orders/historico?periodo=7d');
  const select = screen.getByRole('combobox', { name: 'Período' });
  expect(select).toHaveValue('7d');
  fireEvent.change(select, { target: { value: '30d' } });
  expect(screen.getByRole('radio', { name: /30 dias/ })).toHaveAttribute('aria-checked', 'true');
  // No desktop fica o seletor de botões; no celular, o select.
  expect(select.closest('.md\\:hidden')).not.toBeNull();
  expect(screen.getByRole('radiogroup', { name: 'Período' }).closest('.max-md\\:hidden')).not.toBeNull();
});

test('no celular os filtros de status, pagamento e canal ficam atrás de um botão', () => {
  renderPagina('/orders/historico?status=cancelled');
  const botao = screen.getByRole('button', { name: /Filtros/ });
  expect(botao).toHaveAttribute('aria-expanded', 'false');
  expect(botao).toHaveTextContent('1'); // um filtro ativo
  const caixa = screen.getByRole('combobox', { name: 'Status' }).closest('#historico-filtros') as HTMLElement;
  expect(caixa).toHaveClass('max-md:hidden');
  fireEvent.click(botao);
  expect(botao).toHaveAttribute('aria-expanded', 'true');
  expect(caixa).not.toHaveClass('max-md:hidden');
});

test('no celular o pedido é uma linha de app: nome e valor, depois número e estado', () => {
  listaDados = {
    count: 1,
    results: [{
      id: 7, order_number: 'CE-2612173678', created_at: '2026-12-17T14:26:00Z',
      customer_name: 'Diego Barbosa', customer_phone: '5563900000174',
      items: [{}, {}], combo_items: [], source: 'whatsapp',
      payment_method: 'pix', payment_status: 'pending', status: 'pending', total: '63.90', metadata: {},
    }],
  };
  const { container } = renderPagina();
  const cartoes = container.querySelector('[data-testid="tabela-cartoes"]') as HTMLElement;
  expect(cartoes.querySelector('dl')).toBeNull();
  expect(within(cartoes).getByText('Diego Barbosa')).toBeInTheDocument();
  expect(within(cartoes).getByText(/63,90/)).toBeInTheDocument();
  expect(within(cartoes).getByText('#CE-2612173678')).toBeInTheDocument();
  expect(within(cartoes).getByText(/não pago/)).toBeInTheDocument();
});

test('no celular a base de comparação aparece uma vez, acima dos números', () => {
  renderPagina();
  expect(screen.getByText('vs. 04/12–10/12', { selector: 'p.sm\\:hidden' })).toBeInTheDocument();
});
