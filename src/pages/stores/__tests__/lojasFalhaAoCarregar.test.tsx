/**
 * Se a busca de lojas cai, a página não pode dizer "Nenhuma loja cadastrada"
 * nem mostrar KPIs zerados: é um vazio enganoso. Tem que dizer que falhou e
 * oferecer tentar de novo.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const getStores = jest.fn();
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  default: {
    getStores: (...a: unknown[]) => getStores(...a),
    getStoreStats: jest.fn(() => new Promise(() => {})),
  },
}));
jest.mock('../../../stores/rootStore', () => ({
  useRootStore: () => ({ setSelectedStore: jest.fn() }),
  lojaGravada: jest.fn(),
}));
jest.mock('../../../services/logger', () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

import StoresPage from '../StoresPage';

const loja = {
  id: 's1', name: 'Loja Centro', store_type: 'food', status: 'active',
  products_count: 3, orders_count: 4, integrations_count: 1, logo_url: null,
};

it('busca falhou: mostra a falha com "Tentar novamente", sem vazio nem KPIs', async () => {
  getStores.mockRejectedValueOnce(new Error('rede'));
  render(<MemoryRouter><StoresPage /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument());
  expect(screen.queryByText('Nenhuma loja cadastrada')).not.toBeInTheDocument();
  expect(screen.queryByText('Integrações ativas')).not.toBeInTheDocument();

  getStores.mockResolvedValueOnce({ results: [loja] });
  await userEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
  await waitFor(() => expect(screen.getByText('Loja Centro')).toBeInTheDocument());
  expect(screen.queryByRole('button', { name: /tentar novamente/i })).not.toBeInTheDocument();
});

it('busca deu certo com zero lojas: aí sim, "Nenhuma loja cadastrada"', async () => {
  getStores.mockResolvedValueOnce({ results: [] });
  render(<MemoryRouter><StoresPage /></MemoryRouter>);
  await waitFor(() => expect(screen.getByText('Nenhuma loja cadastrada')).toBeInTheDocument());
});
