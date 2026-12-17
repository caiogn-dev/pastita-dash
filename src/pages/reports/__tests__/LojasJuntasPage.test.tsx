import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import api from '../../../services/api';
import { LojasJuntasPage } from '../LojasJuntasPage';
import { DEZEMBRO } from '../../../components/grupo/__tests__/fixtures';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const mockedGet = api.get as jest.Mock;

function renderPagina() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <LojasJuntasPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => mockedGet.mockReset());

it('troca o período e busca de novo', async () => {
  mockedGet.mockResolvedValue({ data: JSON.parse(JSON.stringify(DEZEMBRO)) });
  renderPagina();
  expect(await screen.findByRole('heading', { name: 'Lojas juntas', level: 1 })).toBeInTheDocument();
  await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('/stores/grupo/numeros/', { params: { period: 'mes' } }));
  fireEvent.click(screen.getByRole('tab', { name: '7 dias' }));
  await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('/stores/grupo/numeros/', { params: { period: '7d' } }));
});

// Revisão 17/12: aqui a página é o painel; ela não pode ficar em branco.
it('carregando mostra o esqueleto', () => {
  mockedGet.mockReturnValue(new Promise(() => {}));
  renderPagina();
  expect(screen.getByRole('status', { name: /carregando/i })).toBeInTheDocument();
});

it('falha mostra o aviso com tentar de novo', async () => {
  mockedGet.mockRejectedValue({ response: { status: 500 } });
  renderPagina();
  expect(await screen.findByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
});

it('uma loja só mostra o vazio, não a tela em branco', async () => {
  mockedGet.mockResolvedValue({ data: { grupo: false } });
  renderPagina();
  expect(await screen.findByText('Uma loja só por enquanto')).toBeInTheDocument();
});
