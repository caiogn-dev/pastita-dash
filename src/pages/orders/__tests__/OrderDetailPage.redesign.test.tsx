/**
 * Detalhe do pedido no molde M4 (redesign 14/12): a coluna de contexto tem o
 * total, o pagamento, o status e a UMA ação de avançar; o resto mora no topo
 * (Imprimir, Editar) ou no ⋯ (fidelidade, cancelar).
 */
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { Order } from '../../../types';

jest.mock('../../../services/api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.reject(new Error('sem api'))), post: jest.fn(() => Promise.reject(new Error('sem api'))), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }, getErrorMessage: (e: unknown) => String(e) }));
jest.mock('react-router-dom', () => ({
  __esModule: true,
  useParams: () => ({ id: 'o1', storeId: 'loja-1' }),
  useNavigate: () => jest.fn(),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const mockGetOrder = jest.fn();
const mockUpdateStatus = jest.fn();
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: {
    getOrder: (...a: unknown[]) => mockGetOrder(...a),
    updateStatus: (...a: unknown[]) => mockUpdateStatus(...a),
    generatePayment: jest.fn(),
  },
  paymentsService: { getByOrder: jest.fn().mockResolvedValue([]) },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../hooks', () => ({
  __esModule: true,
  useStore: () => ({ store: { id: 'loja-1', name: 'Loja Teste', slug: 'loja-1' }, stores: [] }),
}));
jest.mock('../../../components/orders/OrderPrint', () => ({ __esModule: true, useOrderPrint: () => ({ printOrder: jest.fn(), printHtml: jest.fn() }) }));
jest.mock('../../../services/printing', () => ({ __esModule: true, imprimirNoAgente: jest.fn(), previaDaComanda: jest.fn(), getLayoutDaComanda: jest.fn() }));
jest.mock('../../../components/orders/EditOrderDrawer', () => ({ __esModule: true, EditOrderDrawer: () => null }));

import { OrderDetailPage } from '../OrderDetailPage';

const pedido: Order = {
  id: 'o1',
  order_number: 'CE-2612148436',
  store: 'loja-1',
  customer_name: 'Leonardo Mendes',
  customer_phone: '63999990000',
  items: [],
  subtotal: 82.8,
  tax: 0,
  delivery_fee: 12,
  discount: 0,
  total: 94.8,
  status: 'preparing',
  payment_status: 'paid',
  delivery_method: 'pickup',
  amount_due: 0,
  is_fully_paid: true,
  created_at: '2026-12-14T20:15:00Z',
  updated_at: '2026-12-14T20:15:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
});

// Gaveta corrida (15/12): o rodapé fixo é o resumo — total, se está pago e o
// UM botão de ouro da tela.
const rodape = async () => screen.findByRole('region', { name: 'Resumo do pedido' });

describe('Detalhe do pedido — rodapé da gaveta', () => {
  it('mostra "Pago" e o passo seguinte como o único botão do rodapé', async () => {
    mockGetOrder.mockResolvedValue(pedido);
    render(<OrderDetailPage />);

    const resumo = await rodape();
    // A conta (itens) fecha com a linha "Total".
    expect(screen.getAllByText(/^Total/).length).toBeGreaterThan(0);
    expect(within(resumo).getByText('Pago')).toBeInTheDocument();
    // Retirada em preparo → "Pronto p/ retirar" (vem de proximaAcao.ts).
    const botoes = within(resumo).getAllByRole('button');
    expect(botoes).toHaveLength(1);
    expect(botoes[0]).toHaveTextContent(/pronto/i);
    // Pago no cartão sem cobrança extra: nada de "Registrar pagamento".
    expect(screen.queryByRole('button', { name: 'Registrar pagamento' })).not.toBeInTheDocument();
  });

  it('número curto no cabeçalho, código inteiro só no title', async () => {
    mockGetOrder.mockResolvedValue(pedido);
    render(<OrderDetailPage />);
    const numero = await screen.findByText('#8436');
    expect(numero).toHaveAttribute('title', 'Pedido CE-2612148436');
    expect(screen.queryByText(/CE-2612148436/)).not.toBeInTheDocument();
  });

  it('fidelidade e cancelar moram no ⋯, não na tela', async () => {
    mockGetOrder.mockResolvedValue(pedido);
    render(<OrderDetailPage />);
    await rodape();
    expect(screen.queryByText('Cancelar pedido')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mais ações do pedido' }));
    expect(screen.getByRole('menuitem', { name: 'Recalcular fidelidade' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cancelar pedido' })).toBeInTheDocument();
  });

  it('Ctrl+Enter avança o pedido', async () => {
    mockGetOrder.mockResolvedValue(pedido);
    mockUpdateStatus.mockResolvedValue({ ...pedido, status: 'ready' });
    render(<OrderDetailPage />);
    await rodape();
    fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(mockUpdateStatus).toHaveBeenCalledWith('o1', 'ready', undefined, undefined));
  });

  it('pedido cancelado não diz "Falta receber" nem oferece gerar cobrança', async () => {
    mockGetOrder.mockResolvedValue({
      ...pedido,
      status: 'cancelled',
      payment_status: 'cancelled',
      amount_due: 112.13,
      is_fully_paid: false,
      cancel_reason: 'PIX expirou sem pagamento',
    });
    render(<OrderDetailPage />);

    const resumo = await rodape();
    expect(screen.queryByText('Falta receber')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gerar cobrança PIX/i })).not.toBeInTheDocument();
    expect(screen.getByText('PIX expirou sem pagamento')).toBeInTheDocument();
    // Cancelado não tem passo seguinte.
    expect(within(resumo).queryAllByRole('button')).toHaveLength(0);
  });
});
