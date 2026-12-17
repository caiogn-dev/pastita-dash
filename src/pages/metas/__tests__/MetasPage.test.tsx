import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import api from '../../../services/api';
import { MetasPage } from '../MetasPage';
import { DEZEMBRO, metaVazia } from '../../../components/grupo/__tests__/fixtures';
import type { NumerosDoGrupo } from '../../../services/grupo';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

const mockApi = api as jest.Mocked<typeof api>;
const grupo = DEZEMBRO as Extract<NumerosDoGrupo, { grupo: true }>;
const METAS = {
  ...grupo.metas,
  marcas: { 'marca:1': metaVazia({ faturamento: 8000, feito_faturamento: 6700, feito_pedidos: 146 }) },
  lojas_disponiveis: grupo.lojas_disponiveis,
};

function renderPagina(url = '/metas?mes=2026-12') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={client}>
        <MetasPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.get.mockImplementation(() => Promise.resolve({ data: JSON.parse(JSON.stringify(METAS)) }) as never);
  mockApi.put.mockReturnValue(new Promise(() => {}) as never);
});

describe('MetasPage', () => {
  it('situação da tabela é ponto + palavra', async () => {
    renderPagina();
    const tabela = (await screen.findAllByRole('table'))[0];
    const estados = within(tabela).getAllByText(/^(faltam|faltou|passa da meta|bateu a meta)/);
    expect(estados.length).toBeGreaterThan(0);
    for (const estado of estados) expect(estado.querySelector('[aria-hidden]')).not.toBeNull();
  });

  it('trocar de mês busca o mês novo', async () => {
    renderPagina();
    await screen.findByRole('heading', { name: /dezembro/i, level: 2 });
    expect(mockApi.get).toHaveBeenCalledWith('/stores/metas/', { params: { mes: '2026-12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    await waitFor(() => expect(mockApi.get).toHaveBeenCalledWith('/stores/metas/', { params: { mes: '2026-11' } }));
  });

  it('escrever objetivo salva com campo objetivo', async () => {
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: 'Escrever objetivo' }));
    const campo = screen.getByRole('textbox', { name: 'Objetivo' });
    fireEvent.change(campo, { target: { value: 'Bater 60 mil' } });
    fireEvent.keyDown(campo, { key: 'Enter' });
    await waitFor(() => expect(mockApi.put).toHaveBeenCalledWith('/stores/metas/', {
      mes: '2026-12', loja: null, marca: null, campo: 'objetivo', valor: 'Bater 60 mil',
    }));
    // na hora, antes de o servidor responder
    expect(await screen.findByRole('button', { name: /Bater 60 mil/ })).toBeInTheDocument();
  });

  it('escolher Agrião na coluna mostra as marcas dela', async () => {
    renderPagina();
    const coluna = await screen.findByRole('navigation', { name: 'Escopos' });
    expect(within(coluna).queryByRole('link', { name: /Santa Parmê/ })).not.toBeInTheDocument();
    fireEvent.click(within(coluna).getByRole('link', { name: /Agrião/ }));
    expect(await within(coluna).findByRole('link', { name: /Santa Parmê/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Meta por marca · Agrião' })).toBeInTheDocument();
  });

  it('meta da marca salva com a loja dela', async () => {
    renderPagina('/metas?mes=2026-12&escopo=marca:1');
    fireEvent.click(await screen.findByRole('button', { name: /Meta de faturamento – Santa Parmê: 8\.000/ }));
    const campo = screen.getByRole('textbox', { name: 'Meta de faturamento – Santa Parmê' });
    fireEvent.change(campo, { target: { value: '9 mil' } });
    fireEvent.keyDown(campo, { key: 'Enter' });
    await waitFor(() => expect(mockApi.put).toHaveBeenCalledWith('/stores/metas/', {
      mes: '2026-12', loja: 'agriao', marca: 'marca:1', campo: 'faturamento', valor: 9000,
    }));
  });
});
