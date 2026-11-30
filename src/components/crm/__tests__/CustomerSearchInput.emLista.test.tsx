/**
 * 30/11 (dono): no passo 1 do novo pedido a busca de cliente "não aparece, está
 * atrás das box". A lista flutuava (absolute) dentro de um cartão com
 * overflow-hidden e era cortada. Em lista, os resultados ocupam o passo.
 */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { CustomerSearchInput } from '../CustomerSearchInput';

const mockSearch = jest.fn();
jest.mock('../../../services/crmApi', () => ({
  crmApi: { searchCustomers: (...a: unknown[]) => mockSearch(...a) },
}));

const ANA = { id: 'u1', name: 'Ana Lima', phone_number: '5563990000002', total_orders: 3, total_spent: 90, addresses: [] };

beforeEach(() => {
  jest.useFakeTimers();
  mockSearch.mockReset().mockResolvedValue({ data: [ANA] });
});
afterEach(() => jest.useRealTimers());

async function buscar(texto: string) {
  fireEvent.change(screen.getByLabelText('Buscar cliente'), { target: { value: texto } });
  await act(async () => { jest.advanceTimersByTime(350); });
}

it('em lista: resultados no fluxo da página, não flutuando', async () => {
  render(<CustomerSearchInput emLista storeSlug="ce" onSelect={jest.fn()} onClear={jest.fn()} />);
  await buscar('ana');
  const lista = screen.getByRole('listbox', { name: 'Clientes encontrados' });
  expect(lista.className).not.toMatch(/\babsolute\b/);
  expect(lista.className).not.toMatch(/max-h-80/);
});

it('em lista: "Novo cliente" aparece mesmo com resultados', async () => {
  const onSelect = jest.fn();
  render(<CustomerSearchInput emLista storeSlug="ce" onSelect={onSelect} onClear={jest.fn()} />);
  await buscar('63990000009');
  expect(screen.getByText('Ana Lima')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /novo cliente/i }));
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: '', phone_number: '63990000009' }));
});

it('em lista: o campo já vem com o cursor', () => {
  render(<CustomerSearchInput emLista storeSlug="ce" onSelect={jest.fn()} onClear={jest.fn()} />);
  expect(screen.getByLabelText('Buscar cliente')).toHaveFocus();
});

it('sem emLista continua flutuando (gaveta do celular)', async () => {
  render(<CustomerSearchInput storeSlug="ce" onSelect={jest.fn()} onClear={jest.fn()} />);
  await buscar('ana');
  expect(screen.getByRole('listbox', { name: 'Clientes encontrados' }).className).toMatch(/\babsolute\b/);
});
