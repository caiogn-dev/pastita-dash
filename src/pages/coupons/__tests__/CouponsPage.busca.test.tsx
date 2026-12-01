import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CouponsPage } from '../CouponsPage';
import { couponsService } from '../../../services/coupons';

jest.mock('../../../services/storesApi', () => ({
  getCategories: jest.fn().mockResolvedValue({ results: [] }),
}));
jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../services/coupons', () => ({
  couponsService: {
    getCoupons: jest.fn(), getStats: jest.fn(), createCoupon: jest.fn(),
    updateCoupon: jest.fn(), deleteCoupon: jest.fn(), toggleActive: jest.fn(),
  },
}));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'store-1', stores: [{ id: 'store-1', slug: 'loja-teste', name: 'Loja Teste' }] }),
}));

const svc = couponsService as jest.Mocked<typeof couponsService>;
const cupom = (code: string) => ({
  id: code, code, description: '', discount_type: 'percentage', discount_value: 10,
  is_active: true, valid_from: '2026-01-01T00:00:00Z', valid_until: '2027-01-01T00:00:00Z',
  usage_count: 0, used_count: 0,
});
const pagina = (codes: string[]) => ({ count: codes.length, next: null, previous: null, results: codes.map(cupom) });

// 01/12: "pesquisa não funciona". O servidor ignorava ?search= (server2
// 2a565c40) E o painel buscava a cada letra: a resposta de "bem" chegando
// depois da de "black" pintava a lista errada.
it('resposta velha chegando por último não sobrescreve a busca atual', async () => {
  svc.getStats.mockResolvedValue({} as never);
  let soltarVelha: (v: unknown) => void = () => {};
  svc.getCoupons.mockImplementation(((f: { search?: string }) => {
    if (f?.search === 'bem') return new Promise((r) => { soltarVelha = r; });
    if (f?.search === 'black') return Promise.resolve(pagina(['BLACK20']));
    return Promise.resolve(pagina(['BEMVINDO10', 'BLACK20']));
  }) as never);

  render(<MemoryRouter><CouponsPage /></MemoryRouter>);
  const busca = await screen.findByPlaceholderText(/buscar por código/i);

  fireEvent.change(busca, { target: { value: 'bem' } });
  await waitFor(() => expect(svc.getCoupons).toHaveBeenCalledWith(expect.objectContaining({ search: 'bem' })));
  fireEvent.change(busca, { target: { value: 'black' } });
  await waitFor(() => expect(svc.getCoupons).toHaveBeenCalledWith(expect.objectContaining({ search: 'black' })));
  await waitFor(() => expect(screen.queryAllByText('BEMVINDO10')).toHaveLength(0));

  await act(async () => { soltarVelha(pagina(['BEMVINDO10'])); });
  expect(screen.queryAllByText('BEMVINDO10')).toHaveLength(0);
  expect(screen.getAllByText('BLACK20').length).toBeGreaterThan(0);
});
