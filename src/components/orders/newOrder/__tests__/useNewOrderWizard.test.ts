// src/components/orders/newOrder/__tests__/useNewOrderWizard.test.ts
import { renderHook, act, waitFor } from '@testing-library/react';

const calculateDeliveryFee = jest.fn();
const createOrder = jest.fn();
jest.mock('../../../../services/orders', () => ({ ordersService: { calculateDeliveryFee: (...a: unknown[]) => calculateDeliveryFee(...a), createOrder: (...a: unknown[]) => createOrder(...a) } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../../services/api', () => ({ __esModule: true, getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Erro') }));

import { useNewOrderWizard } from '../useNewOrderWizard';

const PRODUCT = { id: 'p1', price: 20 } as never;

beforeEach(() => {
  calculateDeliveryFee.mockResolvedValue({ fee: 9, distance_km: 2.3, duration_minutes: 21 });
  createOrder.mockResolvedValue({ order_number: '#1009' });
});

test('canProceed gates step 0 on customer + valid phone', () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  expect(result.current.canProceed()).toBe(false);
  act(() => result.current.setCustomer({ id: '', name: 'Ana', phone_number: '63999990000', phone_number_edited: '63999990000', email: '' } as never));
  expect(result.current.canProceed()).toBe(true);
});

test('handleCalculateRoute stores the quote', async () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  await act(async () => { await result.current.handleCalculateRoute('Rua X, 100'); });
  expect(calculateDeliveryFee).toHaveBeenCalledWith('loja-1', 'Rua X, 100', null);
  expect(result.current.routeQuote).toEqual({ fee: 9, distance_km: 2.3, duration_minutes: 21 });
});

test('handleSubmit sends slug + delivery_fee from the quote and calls onCreated', async () => {
  const onCreated = jest.fn();
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1', onCreated }));
  act(() => {
    result.current.setCustomer({ id: 'c1', name: 'Ana', phone_number: '63999990000', email: '' } as never);
    result.current.addToCart(PRODUCT);
    result.current.setFreeAddressText('Rua X, 100');
  });
  await act(async () => { await result.current.handleCalculateRoute('Rua X, 100'); });
  await act(async () => { await result.current.handleSubmit(); });
  const payload = (createOrder as jest.Mock).mock.calls[0][0];
  expect(payload.customer_email).toBeUndefined();
  expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
    store: 'loja-1', delivery_method: 'delivery', delivery_fee: 9,
    items: [{ product_id: 'p1', quantity: 1 }],
  }));
  await waitFor(() => expect(onCreated).toHaveBeenCalled());
});

test('delivery não avança do passo de entrega sem taxa calculada (bug Ana Paula)', async () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  act(() => { result.current.setStep(1); result.current.setFreeAddressText('Secretaria da segurança publica'); });
  expect(result.current.canProceed()).toBe(false);
  await act(async () => { await result.current.handleCalculateRoute('Secretaria da segurança publica'); });
  expect(result.current.canProceed()).toBe(true);
});

test('link do Maps calcula por coordenadas e o pedido vai geolocalizado (Aline)', async () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  const link = 'https://www.google.com/maps/search/?api=1&query=-10.21659%2C-48.33439';
  act(() => {
    result.current.setCustomer({ id: 'c1', name: 'Aline', phone_number: '63999990000', email: '' } as never);
    result.current.addToCart(PRODUCT);
    result.current.setFreeAddressText(link);
  });
  await act(async () => { await result.current.handleCalculateRoute(link); });
  expect(calculateDeliveryFee).toHaveBeenCalledWith('loja-1', link, { lat: -10.21659, lng: -48.33439 });
  await act(async () => { await result.current.handleSubmit(); });
  const calls = (createOrder as jest.Mock).mock.calls;
  const payload = calls[calls.length - 1][0];
  expect(payload.delivery_address).toEqual({ lat: -10.21659, lng: -48.33439, raw_address: link });
  expect(payload.delivery_fee).toBe(9);
});

test('são 4 passos: next para na confirmação (índice 3)', () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  act(() => { for (let i = 0; i < 6; i++) result.current.next(); });
  expect(result.current.step).toBe(3);
});

test('adicionar de novo o mesmo produto soma a quantidade', () => {
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'loja-1' }));
  act(() => { result.current.addToCart(PRODUCT); });
  act(() => { result.current.addToCart(PRODUCT); });
  expect(result.current.cart).toEqual([{ product: PRODUCT, quantity: 2 }]);
});

// 11/12, pedido da Milla: o operador digitou "Escola Adventista". O servidor
// achou o Colégio Adventista, cobrou R$ 7,28 por aquele ponto — e o pedido saiu
// só com o texto, sem coordenada. Sem pino o pedido some do mapa e da sugestão
// de rotas. O ponto que cobrou o frete é o ponto da entrega.
test('nome de lugar digitado: o pedido sai com o ponto que o servidor usou para cobrar', async () => {
  calculateDeliveryFee.mockResolvedValueOnce({
    fee: 7.28, distance_km: 2.1, duration_minutes: 9, lat: -10.1949773, lng: -48.3113451,
  });
  const { result } = renderHook(() => useNewOrderWizard({ storeSlug: 'ce-saladas' }));
  act(() => {
    result.current.setCustomer({ id: 'c1', name: 'Milla', phone_number: '5563992848995', email: '' } as never);
    result.current.addToCart(PRODUCT);
    result.current.setFreeAddressText('Escola Adventista');
  });
  await act(async () => { await result.current.handleCalculateRoute('Escola Adventista'); });
  await act(async () => { await result.current.handleSubmit(); });
  const payload = (createOrder as jest.Mock).mock.calls.at(-1)[0];
  expect(payload.delivery_fee).toBe(7.28);
  expect(payload.delivery_address).toEqual({ lat: -10.1949773, lng: -48.3113451, raw_address: 'Escola Adventista' });
});
