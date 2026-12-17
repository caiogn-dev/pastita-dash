import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { MarcasDoDeliveryPage } from '../MarcasDoDeliveryPage';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock('../../../hooks/useStore', () => ({ useStore: () => ({ storeSlug: 'agriao', storeId: 'uuid-agriao' }) }));

const mockApi = api as jest.Mocked<typeof api>;

const SANTA = {
  id: 1, chave: 'marca:1', nome: 'Santa Parmê', logo_url: '', cor: '#8E1111', ordem: 1,
  codigos: ['ifood-sp', '5764616521264138598'],
  apps: [
    { app: 'ifood', codigo: 'ifood-sp', nome_visto: 'Santa Parmê' },
    { app: '99', codigo: '5764616521264138598', nome_visto: 'Santa Parmê - Palmas' },
  ],
};
const LOJA = { slug: 'agriao', nome: 'Agrião', logo_url: '', cor: '#0F6B1E' };
const SUGESTOES = [{ app: '99', codigo: '5764616574519216512', nome: 'GoPoke - Palmas' }];

function responder(marcas: unknown[], numeros?: unknown) {
  mockApi.get.mockImplementation(((url: string) => {
    if (url === '/stores/marcas-do-delivery/') return Promise.resolve({ data: { loja: LOJA, marcas } });
    if (url === '/stores/marcas-do-delivery/sugestoes/') return Promise.resolve({ data: SUGESTOES });
    if (url === '/stores/grupo/numeros/' && numeros) return Promise.resolve({ data: numeros });
    return Promise.reject({ response: { status: 404 } });
  }) as never);
}

const NUMEROS = {
  grupo: true,
  janela: { inicio: '2026-12-01', fim: '2026-12-17', mes_corrente: true },
  lojas_disponiveis: [], lojas: ['agriao'],
  totais: { faturamento: '1200.00', pedidos: 30 },
  por_loja: [],
  por_marca: [
    { chave: 'marca:1', nome: 'Santa Parmê', loja: 'agriao', faturamento: '1200.00', pedidos: 30, ticket_medio: '40.00' },
    { chave: 'marca:2', nome: 'Las Quecas', loja: 'agriao', faturamento: '0', pedidos: 0, ticket_medio: null },
  ],
  metas: { mes: '2026-12-01', grupo: {}, lojas: {}, marcas: {} },
};

function renderPagina() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={['/stores/agriao/marcas-do-delivery']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/stores/:storeId/marcas-do-delivery" element={<MarcasDoDeliveryPage />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (global.URL as unknown as { createObjectURL: () => string }).createObjectURL = () => 'blob:previa';
});

describe('MarcasDoDeliveryPage', () => {
  it('venda do mês só quando o número chegou; sem número, não afirma "sem venda"', async () => {
    // Revisão 17/12: com o número carregando, com erro ou com loja única o
    // cartão dizia "sem venda em dezembro" — um vazio confiante e falso.
    responder([SANTA, { ...SANTA, id: 2, chave: 'marca:2', nome: 'Las Quecas', codigos: [], apps: [] }]);
    const { unmount } = renderPagina();
    await screen.findByRole('button', { name: /Santa Parmê/ });
    expect(screen.queryByText(/sem venda/)).not.toBeInTheDocument();
    unmount();

    responder([SANTA, { ...SANTA, id: 2, chave: 'marca:2', nome: 'Las Quecas', codigos: [], apps: [] }], NUMEROS);
    renderPagina();
    const santa = await screen.findByRole('button', { name: /Santa Parmê/ });
    expect(await within(santa).findByText('R$ 1.200')).toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: /Las Quecas/ })).getByText(/sem venda/)).toBeInTheDocument();
  });

  it('código com nome visto não aparece cru na tela', async () => {
    responder([SANTA]);
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Santa Parmê/ }));
    const codigos = screen.getByRole('list', { name: 'Códigos nos apps' });
    expect(within(codigos).getByText('Santa Parmê - Palmas')).toBeInTheDocument();
    expect(within(codigos).queryByText('5764616521264138598')).not.toBeInTheDocument();
  });

  it('lista as marcas com os apps', async () => {
    responder([SANTA, { ...SANTA, id: 2, chave: 'marca:2', nome: 'Las Quecas', codigos: [], apps: [] }]);
    renderPagina();
    const cartao = await screen.findByRole('button', { name: /Santa Parmê/ });
    expect(within(cartao).getByText('Santa Parmê - Palmas')).toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: /Las Quecas/ })).getByText('nenhum app ligado')).toBeInTheDocument();
  });

  it('salvar manda FormData com logo', async () => {
    responder([SANTA]);
    mockApi.patch.mockResolvedValue({ data: SANTA } as never);
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Santa Parmê/ }));
    const arquivo = new File(['x'], 'logo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Logo'), { target: { files: [arquivo] } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(mockApi.patch).toHaveBeenCalled());
    const [url, corpo] = mockApi.patch.mock.calls[0] as [string, FormData];
    expect(url).toBe('/stores/marcas-do-delivery/1/');
    expect(corpo.get('logo')).toBe(arquivo);
    expect(corpo.get('nome')).toBe('Santa Parmê');
    expect(JSON.parse(String(corpo.get('codigos')))).toEqual(['ifood-sp', '5764616521264138598']);
  });

  it('sugestão vira código ao tocar', async () => {
    responder([SANTA]);
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Santa Parmê/ }));
    fireEvent.click(await screen.findByRole('button', { name: /GoPoke - Palmas/ }));
    const codigos = screen.getByRole('list', { name: 'Códigos nos apps' });
    expect(within(codigos).getByText('GoPoke - Palmas')).toBeInTheDocument();
    expect(within(codigos).getByRole('button', { name: 'Tirar GoPoke - Palmas' })).toBeInTheDocument();
  });

  it('erro do servidor volta o cartão e avisa', async () => {
    responder([SANTA]);
    mockApi.patch.mockRejectedValue({ response: { status: 400, data: { detail: 'Esse código já é da marca Estro' } } });
    renderPagina();
    fireEvent.click(await screen.findByRole('button', { name: /Santa Parmê/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Santa P' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar' })); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Esse código já é da marca Estro'));
    const grade = screen.getByRole('list', { name: 'Marcas' });
    expect(within(grade).getByRole('button', { name: /Santa Parmê/ })).toBeInTheDocument();
  });

  it('vazio mostra EmptyState com as sugestões', async () => {
    responder([]);
    renderPagina();
    expect(await screen.findByText('Nenhuma marca cadastrada')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /GoPoke - Palmas/ }));
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('GoPoke - Palmas');
  });
});
