/**
 * O aviso de pino divergente aparece no detalhe do pedido, junto do endereço.
 *
 * O backend detecta a divergência (AlertaDeEndereco) e devolve em
 * `metadata.endereco_divergente`; o `AvisoEnderecoDivergente` existia e só a
 * comanda impressa lia o dado. Na tela, quem monta a entrega não via que o
 * pino caiu longe do que o cliente escreveu — e que o frete saiu pelo pino.
 */
import { render, screen, within } from '@testing-library/react';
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
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: { getOrder: (...a: unknown[]) => mockGetOrder(...a), generatePayment: jest.fn(), updateStatus: jest.fn() },
  paymentsService: { getByOrder: jest.fn().mockResolvedValue([]) },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../hooks', () => ({
  __esModule: true,
  useStore: () => ({ store: { id: 'loja-1', name: 'Loja Teste', slug: 'loja-1' }, stores: [{ id: 'loja-1', slug: 'loja-1', name: 'Loja Teste' }] }),
}));
jest.mock('../../../components/orders/OrderPrint', () => ({
  __esModule: true,
  useOrderPrint: () => ({ printOrder: jest.fn(), printHtml: jest.fn() }),
}));
jest.mock('../../../services/printing', () => ({
  __esModule: true,
  imprimirNoAgente: jest.fn(),
  previaDaComanda: jest.fn(),
  getLayoutDaComanda: jest.fn(),
}));
jest.mock('../../../components/orders/NegociacaoIfood', () => ({ __esModule: true, NegociacaoIfood: () => null }));
jest.mock('../../../components/orders/EditOrderDrawer', () => ({ __esModule: true, EditOrderDrawer: () => null }));

import { OrderDetailPage } from '../OrderDetailPage';

const DIVERGENTE = {
  digitado: 'Av JK 110 Sul, Clínica DVI',
  pin: 'Quadra 706 Sul',
  lat: -10.2298952,
  lng: -48.3205388,
  aviso: 'O cliente escreveu "110 sul" mas o pin do mapa cai em "706 sul".',
};

const pedido = (extra: Partial<Order> = {}): Order => ({
  id: 'o1',
  order_number: 'CE-2608140823',
  store: 'loja-1',
  customer_name: 'Bárbara',
  customer_phone: '63999990000',
  items: [],
  subtotal: 50,
  tax: 0,
  delivery_fee: 11,
  discount: 0,
  total: 61,
  status: 'confirmed',
  payment_status: 'paid',
  delivery_method: 'delivery',
  delivery_address: { street: 'Av JK 110 Sul', complement: 'Clínica DVI', neighborhood: 'Plano Diretor Sul', city: 'Palmas', state: 'TO' } as Order['delivery_address'],
  created_at: '2026-08-14T12:00:00Z',
  updated_at: '2026-08-14T12:00:00Z',
  ...extra,
});

beforeEach(() => jest.clearAllMocks());

test('pino que não bate com o endereço: alerta com as duas leituras, junto do endereço', async () => {
  mockGetOrder.mockResolvedValue(pedido({ metadata: { endereco_divergente: DIVERGENTE } }));
  render(<OrderDetailPage />);

  const aviso = await screen.findByTestId('aviso-endereco-divergente');
  expect(aviso).toHaveAttribute('role', 'alert');
  expect(within(aviso).getByText(DIVERGENTE.digitado)).toBeInTheDocument();
  expect(within(aviso).getByText(DIVERGENTE.pin)).toBeInTheDocument();
  expect(within(aviso).getByRole('link')).toHaveAttribute('href', expect.stringContaining('-10.2298952,-48.3205388'));
  // Mora no bloco da entrega, não solto no fim da página.
  expect(aviso.closest('[data-bloco="entrega"]')).not.toBeNull();
});

test('pedido sem divergência não mostra alerta nenhum', async () => {
  mockGetOrder.mockResolvedValue(pedido({ metadata: { origem: 'whatsapp' } }));
  render(<OrderDetailPage />);

  await screen.findByText('Bárbara');
  expect(screen.queryByTestId('aviso-endereco-divergente')).toBeNull();
});

test('retirada no balcão não alarma por endereço', async () => {
  mockGetOrder.mockResolvedValue(pedido({ delivery_method: 'pickup', metadata: { endereco_divergente: DIVERGENTE } }));
  render(<OrderDetailPage />);

  await screen.findByText('Retirada no balcão');
  expect(screen.queryByTestId('aviso-endereco-divergente')).toBeNull();
});
