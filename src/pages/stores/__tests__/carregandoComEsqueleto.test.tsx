/**
 * Lojas e a página de uma loja trocavam a tela inteira por `<Loading/>`: o
 * título sumia e voltava quando o dado chegava. O carregando agora mantém o
 * cabeçalho e desenha o esqueleto no lugar do conteúdo.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const getStores = jest.fn();
const getStore = jest.fn();
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  default: {
    getStores: (...a: unknown[]) => getStores(...a),
    getStore: (...a: unknown[]) => getStore(...a),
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
import { StoreDetailPage } from '../StoreDetailPage';

it('Lojas: enquanto carrega, o título fica e o esqueleto ocupa o conteúdo', () => {
  getStores.mockReturnValue(new Promise(() => {}));
  render(<MemoryRouter><StoresPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Lojas' })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Carregando lojas' })).toHaveAttribute('data-molde');
});

it('Loja: enquanto carrega, o esqueleto aparece com o rótulo da loja', () => {
  getStore.mockReturnValue(new Promise(() => {}));
  render(
    <MemoryRouter initialEntries={['/stores/ce']}>
      <Routes><Route path="/stores/:storeId" element={<StoreDetailPage />} /></Routes>
    </MemoryRouter>,
  );
  expect(screen.getByRole('status', { name: 'Carregando loja' })).toHaveAttribute('data-molde');
});
