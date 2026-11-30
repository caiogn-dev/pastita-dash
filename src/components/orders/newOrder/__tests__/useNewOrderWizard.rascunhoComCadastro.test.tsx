/**
 * "Criar pedido desta conversa" com cliente JÁ cadastrado (Clara, Cê, 30/11).
 *
 * Ela tinha 5 endereços salvos com pino, mas o rascunho montava o cliente na
 * mão (`id: ''`, `addresses: []`): a atendente não viu nenhum, digitou o texto
 * e o pedido saiu sem coordenada. Agora o rascunho procura o cliente pelo
 * telefone — a mesma busca do passo Cliente — e, achando, usa o cadastro todo.
 */
import { renderHook, act, waitFor } from '@testing-library/react';

const mockSearchCustomers = jest.fn();
jest.mock('../../../../services/crmApi', () => ({
  crmApi: { searchCustomers: (...a: unknown[]) => mockSearchCustomers(...a) },
}));
jest.mock('../../../../services/orders', () => ({
  ordersService: { calculateDeliveryFee: jest.fn(), createOrder: jest.fn(), getSharedLocation: jest.fn().mockResolvedValue(null), nomeDoLugar: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../../services/api', () => ({ __esModule: true, getErrorMessage: () => 'Erro' }));

import { useNewOrderWizard } from '../useNewOrderWizard';
import type { RascunhoDePedido } from '../rascunhoDaConversa';

const RASCUNHO: RascunhoDePedido = {
  cliente: { nome: 'Mari', telefone: '5563990000001' },
  entrega: 'delivery',
  endereco: 'Plano Diretor Sul, 304',
  itens: [{ product: { id: 'p1', name: 'Salada', price: 30 } as never, quantity: 1 }],
  observacoes: 'sem tomate',
  naoAchados: [],
};

const ENDERECO = {
  id: 'a1', label: 'Plano Diretor Sul', street: 'Alameda 5', number: '12', neighborhood: 'Plano Diretor Sul',
  city: 'Palmas', state: 'TO', zip_code: '', lat: -10.2, lng: -48.33, is_default: false,
};
const CADASTRADA = {
  id: 'u9', name: 'Clara', phone_number: '5563990000001', total_orders: 7, total_spent: 300,
  addresses: [ENDERECO],
  cadastro: { id: 'c1', tipo_pessoa: 'pf', documento: '', razao_social: '', nome_fantasia: '', inscricao_estadual: '', email: '' },
};

const montar = () => renderHook(() => useNewOrderWizard({ storeSlug: 'ce-saladas' }));

beforeEach(() => mockSearchCustomers.mockReset());

test('acha o cliente pelo telefone e usa o cadastro completo, com os endereços', async () => {
  mockSearchCustomers.mockResolvedValue({ data: [CADASTRADA] });
  const { result } = montar();
  act(() => { result.current.aplicarRascunho(RASCUNHO); });

  await waitFor(() => expect(result.current.customer?.id).toBe('u9'));
  expect(mockSearchCustomers).toHaveBeenCalledWith('ce-saladas', '5563990000001');
  expect(result.current.customer?.addresses).toEqual([ENDERECO]);
  expect(result.current.customer?.name).toBe('Clara');
  expect(result.current.customer?.cadastro?.id).toBe('c1');
  // O resto do rascunho continua de pé.
  expect(result.current.cart).toEqual(RASCUNHO.itens);
  expect(result.current.observacoes).toBe('sem tomate');
  expect(result.current.freeAddressText).toBe('Plano Diretor Sul, 304');
  expect(result.current.deliveryMethod).toBe('delivery');
});

test('casa o telefone com ou sem o 55 e ignora quem tem outro número', async () => {
  mockSearchCustomers.mockResolvedValue({ data: [
    { ...CADASTRADA, id: 'outro', phone_number: '5563981151599' },
    { ...CADASTRADA, phone_number: '63990000001' },
  ] });
  const { result } = montar();
  act(() => { result.current.aplicarRascunho(RASCUNHO); });
  await waitFor(() => expect(result.current.customer?.id).toBe('u9'));
});

test('ninguém com esse telefone: fica o cliente do rascunho', async () => {
  mockSearchCustomers.mockResolvedValue({ data: [{ ...CADASTRADA, phone_number: '5563900000000' }] });
  const { result } = montar();
  act(() => { result.current.aplicarRascunho(RASCUNHO); });
  await waitFor(() => expect(mockSearchCustomers).toHaveBeenCalled());
  await act(async () => { await Promise.resolve(); });
  expect(result.current.customer).toMatchObject({ id: '', name: 'Mari', phone_number: '5563990000001', addresses: [] });
});

test('busca falhou: fica o cliente do rascunho, sem quebrar', async () => {
  mockSearchCustomers.mockRejectedValue(new Error('rede'));
  const { result } = montar();
  act(() => { result.current.aplicarRascunho(RASCUNHO); });
  await waitFor(() => expect(mockSearchCustomers).toHaveBeenCalled());
  await act(async () => { await Promise.resolve(); });
  expect(result.current.customer).toMatchObject({ id: '', name: 'Mari' });
});

test('atendente trocou o cliente antes da resposta: a resposta não atropela', async () => {
  let responder: (v: unknown) => void = () => {};
  mockSearchCustomers.mockReturnValue(new Promise((r) => { responder = r; }));
  const { result } = montar();
  act(() => { result.current.aplicarRascunho(RASCUNHO); });
  const outra = { id: 'u2', name: 'Outra', phone_number: '5563911112222', total_orders: 0, total_spent: 0, addresses: [] };
  act(() => { result.current.setCustomer(outra); });
  await act(async () => { responder({ data: [CADASTRADA] }); await Promise.resolve(); });
  expect(result.current.customer?.id).toBe('u2');
});

test('rascunho sem telefone não busca', () => {
  const { result } = montar();
  act(() => { result.current.aplicarRascunho({ ...RASCUNHO, cliente: { nome: 'Sem tel', telefone: '' } }); });
  expect(mockSearchCustomers).not.toHaveBeenCalled();
});
