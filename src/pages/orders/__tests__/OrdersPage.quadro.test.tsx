/**
 * O quadro de pedidos redesenhado (pedido do dono, 04/12 — executado 14/12).
 *
 * Comportamento, não layout de string: encomenda de amanhã fora de
 * "Confirmado", colunas de largura igual, número curto, cancelar no "⋯",
 * vermelho só depois da faixa, carregando com a forma do quadro e falha sem
 * "vazio enganoso". A carga, o tempo real e os serviços são os de verdade —
 * só a rede é falsa.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(() => Promise.reject(new Error('sem api'))), post: jest.fn(() => Promise.reject(new Error('sem api'))), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../services/storesApi', () => ({
  ...jest.requireActual('../../../services/storesApi'),
  getOrders: jest.fn(),
  updateOrderStatus: jest.fn(),
  cancelOrder: jest.fn(),
}));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'loja-1', storeSlug: 'ivoneth' }),
  useOrderDetailModal: jest.requireActual('../../../hooks/useOrderDetailModal').useOrderDetailModal,
}));
jest.mock('../../../services', () => ({ getErrorMessage: (e: unknown) => String(e) }));
// O detalhe e a faixa de carteira têm os próprios testes e as próprias cargas.
jest.mock('../../../components/orders/OrderDetailModal', () => ({ OrderDetailModal: () => null }));
jest.mock('../CreditosDeCarteiraHoje', () => ({ __esModule: true, default: () => null }));

import { getOrders } from '../../../services/storesApi';
import { useRootStore } from '../../../stores/rootStore';
import { OrdersPage } from '../OrdersPage';

const mockGetOrders = getOrders as jest.Mock;
const AGORA = new Date('2026-12-04T10:26:00-03:00'); // sexta

const pedido = (extra: Record<string, unknown>) => ({
  status: 'confirmed',
  payment_status: 'paid',
  payment_method: 'pix',
  delivery_method: 'pickup',
  created_at: '2026-12-03T09:00:00-03:00',
  confirmed_at: '2026-12-03T09:05:00-03:00',
  items: [{}, {}],
  total: 100,
  ...extra,
});

const PEDIDOS = [
  pedido({ id: 'a', order_number: 'IVO2612033615', customer_name: 'Flavia', scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }),
  pedido({ id: 'b', order_number: 'IVO2612040001', customer_name: 'Lessy', scheduled_date: '2026-12-05', scheduled_time: '11:00-12:00' }),
  pedido({ id: 'c', order_number: 'IVO2612040002', customer_name: 'Marina', status: 'preparing', scheduled_date: '2026-12-04', scheduled_time: '09:00-10:00' }),
  pedido({ id: 'd', order_number: 'IVO2612040003', customer_name: 'Sílvia', status: 'delivered', delivered_at: '2026-12-04T09:50:00-03:00', updated_at: '2026-12-04T09:50:00-03:00' }),
];

const montar = () => render(
  <MemoryRouter initialEntries={['/stores/loja-1/orders']}>
    <OrdersPage />
  </MemoryRouter>,
);

const coluna = (nome: RegExp) => screen.getByRole('region', { name: nome });

beforeEach(() => {
  jest.useFakeTimers({ now: AGORA, doNotFake: ['nextTick', 'setImmediate'] });
  useRootStore.setState({ orders: {} });
  mockGetOrders.mockReset();
});
afterEach(() => {
  jest.useRealTimers();
});

async function carregado() {
  mockGetOrders.mockResolvedValue({ results: PEDIDOS, count: PEDIDOS.length });
  montar();
  await screen.findByRole('region', { name: /^Confirmado/ });
}

describe('quadro de pedidos', () => {
  it('encomenda de amanhã não entra em Confirmado: mora em Amanhã, sem "Preparar"', async () => {
    await carregado();

    const confirmado = coluna(/^Confirmado/);
    expect(within(confirmado).getByText('Flavia')).toBeInTheDocument();
    expect(within(confirmado).queryByText('Lessy')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Amanhã 1' }));
    const amanha = coluna(/^Amanhã · sáb 05/);
    expect(within(amanha).getByText('Lessy')).toBeInTheDocument();
    expect(within(amanha).queryByRole('button', { name: /Preparar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /^Confirmado/ })).not.toBeInTheDocument();
  });

  // Dono, 16/12: "se o bloco Preparando não tiver pedido, ele é reduzido,
  // causando desarmonia". Revoga a coluna estreita de 04/12: vazia ou cheia,
  // as quatro dividem a largura por igual.
  it('colunas do dia têm a mesma largura, com ou sem pedido', async () => {
    await carregado();

    for (const nome of [/^Recebido: 0/, /^Confirmado: 1/, /^Preparando: 1/, /^Em entrega: 0/]) {
      expect(coluna(nome)).toHaveAttribute('data-largura', 'igual');
    }
  });

  it('cartão com número curto', async () => {
    await carregado();

    const confirmado = coluna(/^Confirmado/);
    expect(within(confirmado).getByText('#3615')).toBeInTheDocument();
    expect(within(confirmado).queryByText(/IVO2612033615/)).not.toBeInTheDocument();
  });

  it('cancelar sai do cartão e fica no "⋯", e pede o motivo', async () => {
    await carregado();

    const cartao = within(coluna(/^Confirmado/)).getByRole('article', { name: /Pedido 3615/ });
    expect(within(cartao).queryByRole('button', { name: /cancelar/i })).not.toBeInTheDocument();

    fireEvent.click(within(cartao).getByRole('button', { name: 'Ações do pedido 3615' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancelar pedido' }));
    expect(await screen.findByRole('dialog', { name: /Cancelar pedido/ })).toBeInTheDocument();
  });

  it('vermelho só depois da faixa; Atrasados conta e mostra só esses', async () => {
    await carregado();

    const flavia = within(coluna(/^Confirmado/)).getByRole('article', { name: /Flavia/ });
    expect(flavia).toHaveAttribute('data-urgencia', 'ok');
    const marina = within(coluna(/^Preparando/)).getByRole('article', { name: /Marina/ });
    expect(marina).toHaveAttribute('data-urgencia', 'critical');

    fireEvent.click(screen.getByRole('radio', { name: 'Atrasados 1' }));
    expect(within(coluna(/^Preparando/)).getByText('Marina')).toBeInTheDocument();
    expect(screen.queryByText('Flavia')).not.toBeInTheDocument();
  });

  it('Hoje conta o que está nas colunas do dia', async () => {
    await carregado();
    expect(screen.getByRole('radio', { name: 'Hoje 2' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: '7 dias 1' })).toBeInTheDocument();
  });

  it('Entregues é a última opção do filtro e mostra o que saiu hoje, sem Quadro/Expedição', async () => {
    await carregado();
    expect(screen.queryByText('Sílvia')).not.toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Modo de visualização' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Entregues 1' }));
    expect(within(coluna(/^Entregues hoje: 1/)).getByText('Sílvia')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Modo de visualização' })).not.toBeInTheDocument();
  });

  it('/ leva para a busca', async () => {
    await carregado();
    fireEvent.keyDown(document.body, { key: '/' });
    expect(screen.getByRole('searchbox', { name: 'Buscar pedido no quadro' })).toHaveFocus();
  });

  it('com diálogo aberto por cima, / não rouba o foco da tela de trás', async () => {
    await carregado();
    const dialogo = document.createElement('div');
    dialogo.setAttribute('role', 'dialog');
    dialogo.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialogo);
    fireEvent.keyDown(document.body, { key: '/' });
    expect(screen.getByRole('searchbox', { name: 'Buscar pedido no quadro' })).not.toHaveFocus();
    dialogo.remove();
  });
});

describe('carga do quadro', () => {
  it('carregando tem a forma do quadro e mantém a barra (Novo pedido à mão)', async () => {
    let responder: (v: unknown) => void = () => {};
    mockGetOrders.mockReturnValue(new Promise((r) => { responder = r; }));
    montar();

    expect(screen.getByRole('status', { name: 'Carregando pedidos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo pedido/ })).toBeInTheDocument();

    await act(async () => { responder({ results: PEDIDOS, count: 3 }); });
    expect(screen.queryByRole('status', { name: 'Carregando pedidos' })).not.toBeInTheDocument();
    expect(coluna(/^Confirmado/)).toBeInTheDocument();
  });

  it('carga que caiu diz que caiu — nada de colunas com "Nenhum pedido"', async () => {
    mockGetOrders.mockRejectedValue(new Error('rede'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    montar();

    expect(await screen.findByText('Não foi possível carregar os pedidos')).toBeInTheDocument();
    expect(screen.queryByText('Nenhum pedido')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /^Confirmado/ })).not.toBeInTheDocument();
  });
});
