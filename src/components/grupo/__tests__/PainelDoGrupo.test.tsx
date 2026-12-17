import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PainelDoGrupo } from '../PainelDoGrupo';
import { useRootStore } from '../../../stores/rootStore';
import { chaveDosNumeros } from '../../../hooks/queries/useGrupo';
import { DEZEMBRO } from './fixtures';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(() => new Promise(() => {})), put: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

function renderPainel(dados = DEZEMBRO) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(chaveDosNumeros({ lojas: [], marcasFora: [], period: 'mes' }), dados);
  return render(
    <QueryClientProvider client={client}>
      <PainelDoGrupo period="mes" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  act(() => useRootStore.setState({ lojasDoGrupo: [], marcasFora: [] }));
});

describe('PainelDoGrupo', () => {
  it('mostra as duas pizzas e troca para pedidos', () => {
    renderPainel();
    const porLoja = screen.getByRole('region', { name: 'Por loja' });
    expect(within(porLoja).getByText('R$ 14.852')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Por marca' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Pedidos' }));
    expect(within(porLoja).queryByText('R$ 14.852')).not.toBeInTheDocument();
    expect(within(porLoja).getByText('20')).toBeInTheDocument();
  });

  it('ticket "—" para marca sem pedido', () => {
    renderPainel();
    const linha = screen.getByRole('row', { name: /GoPoke/ });
    expect(within(linha).getByText('—')).toBeInTheDocument();
  });

  it('mostra a leitura acima da tabela', () => {
    renderPainel();
    expect(screen.getByText('Ivoneth: 5% dos pedidos, 46% do faturamento')).toBeInTheDocument();
  });

  it('tirar uma marca na lista não fecha a lista nem apaga o painel enquanto busca', () => {
    // Revisão 17/12: a chave nova chegava sem dado, o painel sumia e levava a
    // lista aberta junto — uma caixinha por vez, reabrindo a cada toque.
    renderPainel();
    fireEvent.click(screen.getByRole('button', { name: /Trocar/ }));
    const lista = screen.getByRole('dialog', { name: 'Lojas no relatório' });
    fireEvent.click(within(lista).getByRole('checkbox', { name: /Santa Parmê/ }));
    expect(screen.getByRole('dialog', { name: 'Lojas no relatório' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Por loja' })).getByText('R$ 14.852')).toBeInTheDocument();
  });

  it('some com grupo false', () => {
    const { container } = renderPainel({ grupo: false });
    expect(container).toBeEmptyDOMElement();
  });
});
