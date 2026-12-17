import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { MetaEditavel } from '../MetaEditavel';
import { BlocoDeMetas } from '../BlocoDeMetas';
import type { LojaDoGrupo, MetaDoEscopo, MetasDoMes } from '../../../services/grupo';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

const mockApi = api as jest.Mocked<typeof api>;

const meta = (extra: Partial<MetaDoEscopo> = {}): MetaDoEscopo => ({
  faturamento: 20000, pedidos: null, ticket_medio: null, objetivo: '',
  feito_faturamento: 10000, feito_pedidos: 100, feito_ticket: 100,
  ritmo_faturamento: 18000, ritmo_pedidos: 180, propria: true, ...extra,
});

const LOJAS: LojaDoGrupo[] = [
  { slug: 'agriao', nome: 'Agrião', logo_url: '', cor: '#0F6B1E', marcas: [] },
  { slug: 'ce', nome: 'Cê Saladas', logo_url: '', cor: '#7D6225', marcas: [] },
];
const METAS: MetasDoMes = {
  mes: '2026-12-01',
  grupo: meta({ faturamento: 40000, feito_faturamento: 20000, propria: false }),
  lojas: { agriao: meta(), ce: meta({ faturamento: null }) },
  marcas: {},
};

function renderBloco(selecaoCompleta = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <BlocoDeMetas metas={METAS} lojas={LOJAS} selecaoCompleta={selecaoCompleta} />
    </QueryClientProvider>,
  );
}

const barraDe = (nome: string) => screen.getByRole('progressbar', { name: new RegExp(nome) });

describe('MetaEditavel', () => {
  it('Esc não salva', () => {
    const onSalvar = jest.fn();
    render(<MetaEditavel valor={25000} formato="dinheiro" rotulo="Meta" onSalvar={onSalvar} />);
    fireEvent.click(screen.getByRole('button', { name: /Meta/ }));
    const campo = screen.getByRole('textbox', { name: 'Meta' });
    fireEvent.change(campo, { target: { value: '99 mil' } });
    fireEvent.keyDown(campo, { key: 'Escape' });
    expect(onSalvar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /25\.000/ })).toBeInTheDocument();
  });

  it('texto inválido não envia e mantém aberto', () => {
    const onSalvar = jest.fn();
    render(<MetaEditavel valor={25000} formato="dinheiro" rotulo="Meta" onSalvar={onSalvar} />);
    fireEvent.click(screen.getByRole('button', { name: /Meta/ }));
    const campo = screen.getByRole('textbox', { name: 'Meta' });
    fireEvent.change(campo, { target: { value: 'muito' } });
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(onSalvar).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Meta' })).toHaveClass('animate-tremer');
  });

  it('sem meta mostra Definir meta', () => {
    render(<MetaEditavel valor={null} formato="dinheiro" rotulo="Meta" onSalvar={jest.fn()} />);
    expect(screen.getByRole('button', { name: /Definir meta/ })).toBeInTheDocument();
  });

  it('sugestão salva com um toque', () => {
    const onSalvar = jest.fn();
    render(
      <MetaEditavel valor={20000} formato="dinheiro" rotulo="Meta" onSalvar={onSalvar}
        sugestoes={[{ rotulo: 'No ritmo', valor: 18000 }]} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Meta/ }));
    fireEvent.mouseDown(screen.getByRole('button', { name: /No ritmo/ }));
    expect(onSalvar).toHaveBeenCalledWith(18000);
  });
});

describe('BlocoDeMetas', () => {
  beforeEach(() => jest.clearAllMocks());

  it('clica no número, digita 30 mil e Enter: a barra anda na hora', async () => {
    mockApi.put.mockReturnValue(new Promise(() => {}) as never);
    renderBloco();
    expect(barraDe('Agrião')).toHaveAttribute('aria-valuenow', '50');
    fireEvent.click(screen.getByRole('button', { name: /Meta de faturamento – Agrião/ }));
    const campo = screen.getByRole('textbox', { name: /Meta de faturamento – Agrião/ });
    fireEvent.change(campo, { target: { value: '30 mil' } });
    fireEvent.keyDown(campo, { key: 'Enter' });
    // antes de o servidor responder
    expect(barraDe('Agrião')).toHaveAttribute('aria-valuenow', '33');
    expect(screen.getByRole('status', { name: /salvando/ })).toBeInTheDocument();
    await waitFor(() => expect(mockApi.put).toHaveBeenCalledWith('/stores/metas/', {
      mes: '2026-12', loja: 'agriao', marca: null, campo: 'faturamento', valor: 30000,
    }));
  });

  it('erro do servidor volta a barra', async () => {
    mockApi.put.mockRejectedValue({ response: { status: 400, data: { detail: 'Recusado.' } } });
    renderBloco();
    fireEvent.click(screen.getByRole('button', { name: /Meta de faturamento – Agrião/ }));
    const campo = screen.getByRole('textbox', { name: /Meta de faturamento – Agrião/ });
    fireEvent.change(campo, { target: { value: '30 mil' } });
    await act(async () => { fireEvent.keyDown(campo, { key: 'Enter' }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Recusado.'));
    expect(barraDe('Agrião')).toHaveAttribute('aria-valuenow', '50');
  });

  it('grupo com seleção parcial não é botão', () => {
    renderBloco(false);
    expect(screen.queryByRole('button', { name: /Meta de faturamento – Grupo/ })).not.toBeInTheDocument();
    expect(barraDe('Grupo')).toBeInTheDocument();
  });

  it('loja sem meta mostra Definir meta', () => {
    renderBloco();
    expect(screen.getByRole('button', { name: /Meta de faturamento – Cê Saladas: Definir meta/ })).toBeInTheDocument();
  });
});
