/**
 * Combos e Entrega trocavam a tela inteira por `<Loading/>` enquanto o dado
 * não chegava: o título sumia. Agora o título fica e o esqueleto ocupa o conteúdo.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../../../services/logger', () => ({ __esModule: true, default: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() } }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../services/ajudasDoCadastro', () => ({
  ajudasDoCadastro: { sugestoesDeCombos: jest.fn(() => new Promise(() => {})) },
}));
jest.mock('../../../services/delivery', () => ({
  deliveryService: {
    getZones: jest.fn(() => new Promise(() => {})),
    getStats: jest.fn(() => new Promise(() => {})),
    getStoreLocation: jest.fn(() => new Promise(() => {})),
  },
}));
jest.mock('../../../services/api', () => ({ __esModule: true, default: {}, getErrorMessage: String }));
jest.mock('../../../services/orders', () => ({ ordersService: { calculateDeliveryFee: jest.fn() } }));
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  default: { updateCombo: jest.fn(), getProducts: jest.fn(() => new Promise(() => {})) },
  getCombos: jest.fn(() => new Promise(() => {})),
  deleteCombo: jest.fn(),
  getStore: jest.fn(() => new Promise(() => {})),
  updateStore: jest.fn(),
  getCategories: jest.fn(() => new Promise(() => {})),
}));
jest.mock('../../../hooks', () => ({
  useStore: () => ({
    storeId: 'store-1',
    storeName: 'Loja Teste',
    stores: [{ id: 'store-1', slug: 'loja-teste', name: 'Loja Teste' }],
  }),
}));

import { ComboListPage } from '../combos/ComboListPage';
import { DeliveryZonesPage } from '../../delivery/DeliveryZonesPage';

it('Combos: enquanto carrega, o título fica e o esqueleto ocupa o conteúdo', () => {
  render(<MemoryRouter><ComboListPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Combos' })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Carregando combos' })).toHaveAttribute('data-molde');
});

it('Entrega: enquanto carrega, o título fica e o esqueleto ocupa o conteúdo', () => {
  render(<MemoryRouter><DeliveryZonesPage /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Entrega' })).toBeInTheDocument();
  expect(screen.getByRole('status', { name: 'Carregando entrega' })).toHaveAttribute('data-molde');
});
