import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { aplicarMeta, chaveDosNumeros, useNumerosDoGrupo, useSalvarMeta } from '../useGrupo';
import { lerMeta, type MetaDoEscopo, type MetasDoMes, type NumerosDoGrupo } from '../../../services/grupo';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

const mockApi = api as jest.Mocked<typeof api>;

const meta = (extra: Partial<MetaDoEscopo> = {}): MetaDoEscopo => ({
  faturamento: null, pedidos: null, ticket_medio: null, objetivo: '',
  feito_faturamento: 100, feito_pedidos: 2, feito_ticket: 50,
  ritmo_faturamento: 300, ritmo_pedidos: 6, propria: true, proprios: [], ...extra,
});

const NUMEROS: NumerosDoGrupo = {
  grupo: true,
  janela: { inicio: '2026-12-01', fim: '2026-12-17', mes_corrente: true },
  lojas_disponiveis: [],
  lojas: ['ce', 'agriao'],
  totais: { faturamento: 100, pedidos: 2, ticket_medio: 50, ritmo_faturamento: 300, ritmo_pedidos: 6 },
  por_loja: [],
  por_marca: [],
  metas: {
    mes: '2026-12-01',
    grupo: meta({ propria: false, faturamento: 1000 }),
    lojas: { ce: meta({ faturamento: 1000 }), agriao: meta() },
    marcas: {},
  },
};
const PARAMS = { lojas: [], marcasFora: [], period: 'mes' };
const VARS = { mes: '2026-12', loja: 'agriao', marca: null, campo: 'faturamento' as const, valor: 500 };

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(chaveDosNumeros(PARAMS), NUMEROS);
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

const metasNoCache = (client: QueryClient) =>
  (client.getQueryData(chaveDosNumeros(PARAMS)) as NumerosDoGrupo & { grupo: true }).metas;

describe('useSalvarMeta', () => {
  beforeEach(() => jest.clearAllMocks());

  it('aplica a meta na hora e mantém depois do sucesso', async () => {
    let responder: (v: unknown) => void = () => {};
    mockApi.put.mockReturnValue(new Promise((r) => { responder = r; }) as never);
    mockApi.get.mockResolvedValue({
      data: { ...NUMEROS, metas: { ...NUMEROS.metas, lojas: { ...NUMEROS.metas.lojas, agriao: meta({ faturamento: '500.00' as never }) } } },
    } as never);
    const { client, wrapper } = montar();
    const { result } = renderHook(() => useSalvarMeta(), { wrapper });

    act(() => { result.current.mutate(VARS); });
    await waitFor(() => expect(metasNoCache(client).lojas.agriao.faturamento).toBe(500));
    // grupo sem meta própria = soma das lojas, recalculada na hora
    expect(metasNoCache(client).grupo.faturamento).toBe(1500);

    await act(async () => { responder({ data: meta({ faturamento: '500.00' as never }) }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(metasNoCache(client).lojas.agriao.faturamento).toBe(500);
    expect(mockApi.put).toHaveBeenCalledWith('/stores/metas/', VARS);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('volta ao valor anterior quando o servidor recusa', async () => {
    mockApi.put.mockRejectedValue({ response: { status: 400, data: { detail: 'A meta precisa ser maior que zero.' } } });
    mockApi.get.mockResolvedValue({ data: NUMEROS } as never);
    const { client, wrapper } = montar();
    const { result } = renderHook(() => useSalvarMeta(), { wrapper });

    act(() => { result.current.mutate(VARS); });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(metasNoCache(client).lojas.agriao.faturamento).toBeNull();
    expect(metasNoCache(client).grupo.faturamento).toBe(1000);
    expect(toast.error).toHaveBeenCalledWith('A meta precisa ser maior que zero.');
  });
});

describe('useNumerosDoGrupo', () => {
  beforeEach(() => jest.clearAllMocks());

  it('404 vira grupo false sem toast', async () => {
    mockApi.get.mockRejectedValue({ response: { status: 404 } });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useNumerosDoGrupo(PARAMS), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ grupo: false });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('converte os números que chegam em texto', async () => {
    mockApi.get.mockResolvedValue({
      data: { ...NUMEROS, totais: { ...NUMEROS.totais, faturamento: '32497.10', ticket_medio: null } },
    } as never);
    const client = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useNumerosDoGrupo({ ...PARAMS, lojas: ['ce'] }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const dados = result.current.data as NumerosDoGrupo & { grupo: true };
    expect(dados.totais.faturamento).toBe(32497.1);
    expect(dados.totais.ticket_medio).toBeNull();
    expect(mockApi.get).toHaveBeenCalledWith('/stores/grupo/numeros/', { params: { lojas: 'ce', period: 'mes' } });
  });
});

describe('meta do grupo campo a campo', () => {
  // Revisão 17/12: escrever só o objetivo do grupo apagava a soma das lojas.
  const METAS: MetasDoMes = {
    mes: '2026-12-01',
    grupo: meta({ propria: false, proprios: [], faturamento: 38000, pedidos: 200, ticket_medio: 190 }),
    lojas: { ivo: meta({ faturamento: 25000, pedidos: 50 }), ce: meta({ faturamento: 13000, pedidos: 150 }) },
    marcas: {},
  };
  const grupo = (v: Partial<Parameters<typeof aplicarMeta>[1]>, de = METAS) =>
    aplicarMeta(de, { mes: '2026-12', loja: null, marca: null, campo: 'objetivo', valor: '', ...v }).grupo;

  it('objetivo não mexe na soma', () => {
    const g = grupo({ campo: 'objetivo', valor: 'Passar de 60 mil' });
    expect([g.objetivo, g.faturamento, g.pedidos, g.ticket_medio]).toEqual(['Passar de 60 mil', 38000, 200, 190]);
  });

  it('um campo próprio deixa os outros na soma, e a loja segue somando onde não é próprio', () => {
    const comPedidos = aplicarMeta(METAS, { mes: '2026-12', loja: null, marca: null, campo: 'pedidos', valor: 400 });
    expect([comPedidos.grupo.faturamento, comPedidos.grupo.pedidos, comPedidos.grupo.ticket_medio]).toEqual([38000, 400, 95]);
    expect(comPedidos.grupo.proprios).toEqual(['pedidos']);

    const lojaMudou = aplicarMeta(comPedidos, { mes: '2026-12', loja: 'ce', marca: null, campo: 'faturamento', valor: 15000 });
    expect([lojaMudou.grupo.faturamento, lojaMudou.grupo.pedidos, lojaMudou.grupo.ticket_medio]).toEqual([40000, 400, 100]);

    const apagou = grupo({ campo: 'pedidos', valor: null }, comPedidos);
    expect([apagou.pedidos, apagou.ticket_medio, apagou.proprios]).toEqual([200, 190, []]);
  });

  it('servidor antigo sem `proprios`: os campos preenchidos de uma meta própria contam como próprios', () => {
    expect(lerMeta({ propria: true, faturamento: '60000.00', pedidos: null }).proprios).toEqual(['faturamento']);
    expect(lerMeta({ propria: false, faturamento: '38000.00' }).proprios).toEqual([]);
    expect(lerMeta({ propria: true, faturamento: '60000.00', proprios: [] }).proprios).toEqual([]);
  });
});
