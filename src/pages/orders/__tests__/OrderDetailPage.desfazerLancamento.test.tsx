import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { Order, Payment } from '../../../types';

// O caso do CE-2612151525 (Cê, 15/12): débito lançado à mão 33 s antes de o
// Mercado Pago aprovar o link no crédito — dois "Recebido" de R$ 73,98.

jest.mock('../../../services/api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.reject(new Error('sem api'))), post: jest.fn(() => Promise.reject(new Error('sem api'))), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }, getErrorMessage: (e: unknown) => String(e) }));
jest.mock('react-router-dom', () => ({
  __esModule: true,
  useParams: () => ({ id: 'o1', storeId: 'loja-1' }),
  useNavigate: () => jest.fn(),
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const mockGetOrder = jest.fn();
const mockGetByOrder = jest.fn();
const mockDesfazer = jest.fn();
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: {
    getOrder: (...a: unknown[]) => mockGetOrder(...a),
    generatePayment: jest.fn(),
    registrarPagamento: jest.fn(),
    desfazerPagamento: (...a: unknown[]) => mockDesfazer(...a),
    updateStatus: jest.fn(),
  },
  paymentsService: { getByOrder: (...a: unknown[]) => mockGetByOrder(...a) },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../hooks', () => ({
  __esModule: true,
  useStore: () => ({ store: { id: 'loja-1', name: 'Loja', slug: 'loja-1' }, stores: [] }),
}));
jest.mock('../../../components/orders/OrderPrint', () => ({
  __esModule: true,
  useOrderPrint: () => ({ printOrder: jest.fn() }),
}));
jest.mock('../../../components/orders/EditOrderDrawer', () => ({ __esModule: true, EditOrderDrawer: () => null }));

import { OrderDetailPage } from '../OrderDetailPage';

const pedido: Order = {
  id: 'o1', order_number: 'CE-2612151525', store: 'loja-1', customer_name: 'Neury', customer_phone: '63984333728',
  items: [], subtotal: 73.98, tax: 0, delivery_fee: 0, discount: 0, total: 73.98,
  status: 'confirmed', payment_status: 'paid', payment_method: 'debit_card',
  amount_paid: 147.96, amount_due: 0,
  created_at: '2026-12-15T14:40:56Z', updated_at: '2026-12-15T14:47:02Z',
} as Order;

const cobranca = (p: Partial<Payment>): Payment => ({
  id: 'x', order: 'o1', gateway: '', external_id: '', amount: 73.98, status: 'completed',
  payment_method: 'pix', created_at: '2026-12-15T14:40:58Z', updated_at: '2026-12-15T14:40:58Z',
  lancamento_manual: null, ...p,
});

const debitoManual = cobranca({
  id: 'debito', payment_method: 'debit_card',
  lancamento_manual: { usuario: 'graccius', registrado_em: '2026-12-15T14:46:28Z', observacao: '', desfeito_em: null, desfeito_por: null },
});
const creditoDoLink = cobranca({ id: 'credito', payment_method: 'credit_card', external_id: '194284965477' });

const linhaDe = (rotulo: string) => screen.getByText(new RegExp(`^${rotulo} ·`)).closest('li') as HTMLElement;

beforeEach(() => jest.clearAllMocks());

it('só o pagamento lançado à mão ganha "Desfazer"', async () => {
  mockGetOrder.mockResolvedValue(pedido);
  mockGetByOrder.mockResolvedValue([debitoManual, creditoDoLink]);
  render(<OrderDetailPage />);

  await screen.findByText(/^Cartão de crédito ·/);
  expect(within(linhaDe('Cartão de débito')).getByRole('button', { name: 'Desfazer' })).toBeInTheDocument();
  expect(within(linhaDe('Cartão de crédito')).queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument();
});

it('desfazer recarrega o pedido e a lista — o débito vira "Desfeito"', async () => {
  mockGetOrder.mockResolvedValue(pedido);
  mockGetByOrder
    .mockResolvedValueOnce([debitoManual, creditoDoLink])
    .mockResolvedValue([
      { ...debitoManual, status: 'cancelled', lancamento_manual: { ...debitoManual.lancamento_manual!, desfeito_em: '2026-12-15T15:00:00Z', desfeito_por: 'graccius' } },
      creditoDoLink,
    ]);
  mockDesfazer.mockResolvedValue({ order: { ...pedido, payment_method: 'credit_card', amount_paid: 73.98 } });
  render(<OrderDetailPage />);

  await screen.findByText(/^Cartão de débito ·/);
  fireEvent.click(within(linhaDe('Cartão de débito')).getByRole('button', { name: 'Desfazer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sim' }));

  await waitFor(() => expect(mockDesfazer).toHaveBeenCalledWith('o1', 'debito', 'loja-1'));
  expect(await screen.findByText(/Desfeito por graccius/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument();
});

it('lançamento já desfeito não oferece desfazer de novo', async () => {
  mockGetOrder.mockResolvedValue(pedido);
  mockGetByOrder.mockResolvedValue([
    { ...debitoManual, status: 'cancelled', lancamento_manual: { ...debitoManual.lancamento_manual!, desfeito_em: '2026-12-15T15:00:00Z', desfeito_por: 'graccius' } },
    creditoDoLink,
  ]);
  render(<OrderDetailPage />);

  await screen.findByText(/^Cartão de crédito ·/);
  expect(screen.queryByRole('button', { name: 'Desfazer' })).not.toBeInTheDocument();
});
