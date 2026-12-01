import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ProductsPage } from '../ProductsPage';
import * as storesApi from '../../../services/storesApi';

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // MemoryRouter porque a página navega para o importador a partir do estado
  // vazio (22/09). Renderizar sem Router testava a página num contexto que
  // nunca existe no app.
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ProductsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

// O motivo do erro e o PDF passam pelo cliente da API; aqui só importa a tela.
jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../services/reports', () => ({ abrirCardapioPdf: jest.fn().mockResolvedValue(undefined) }));

jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  getCategories: jest.fn(),
  getProducts: jest.fn(),
  getProductTypes: jest.fn(),
  updateCategory: jest.fn(),
  updateProduct: jest.fn(),
  updateProductStock: jest.fn(),
}));

jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: 'store-1' }),
  default: () => ({ storeId: 'store-1' }),
}));

jest.mock('../../../services/reajusteDePreco', () => ({
  __esModule: true,
  reajusteDePrecoService: { reajustar: jest.fn(), desfazer: jest.fn() },
}));
jest.mock('../components/ReajusteDePrecoModal', () => ({
  __esModule: true,
  ReajusteDePrecoModal: () => null,
}));

// Guarda as props do modal para os testes chamarem `onSaved` como o modal real.
const modalProps: { atual?: { onSaved: () => void } } = {};
jest.mock('../ProductFormModal', () => ({
  __esModule: true,
  ProductFormModal: (props: { onSaved: () => void }) => {
    modalProps.atual = props;
    return null;
  },
}));

// A página usava useToast, cujos toasts iam para um useState local que ninguém
// renderizava (o ToastProvider nunca era montado) — os 8 caminhos de erro eram
// mudos. Agora usa react-hot-toast, que tem <Toaster/> montado em main.tsx.
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { error: jest.fn(), success: jest.fn() },
}));

beforeEach(() => {
  (storesApi.getCategories as any).mockResolvedValue([
    { id: 'a', name: 'Almoço', sort_order: 1, is_active: true },
  ]);
  (storesApi.getProducts as any).mockResolvedValue({
    results: [
      {
        id: 'p1',
        name: 'Arroz',
        price: 6.8,
        stock_quantity: 1,
        track_stock: false,
        status: 'active',
        category: 'a',
        sort_order: 0,
      },
    ],
  });
  (storesApi.getProductTypes as any).mockResolvedValue([]);
});

test('renders categories and products', async () => {
  renderPage();
  await waitFor(() => expect(screen.getAllByText('Almoço').length).toBeGreaterThan(0));
  expect(screen.getByText('Arroz')).toBeInTheDocument();
});

// Quando a busca de produtos cai SEM cache, `productsQuery.data` fica undefined e
// `products` vira []. Antes, a página apenas renderizava um cardápio vazio (as
// categorias sem nenhum item) — dizendo ao lojista que o cardápio sumiu, quando
// na verdade a consulta é que falhou. Mesmo engano de "zeros/vazios enganosos"
// já corrigido em Clientes/Pagamentos, agora na tela de Cardápio.
describe('cardápio: falha na busca de produtos sem cache', () => {
  test('mostra erro acionável em vez de um cardápio vazio silencioso', async () => {
    (storesApi.getProducts as any).mockRejectedValue(new Error('boom'));
    renderPage();

    await waitFor(() =>
      expect(screen.getByText('Não foi possível carregar o cardápio')).toBeInTheDocument(),
    );
    // Não pode fingir que a loja não tem produtos.
    expect(screen.queryByText('Arroz')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument();
  });

  test('"Tentar novamente" refaz a busca de produtos', async () => {
    (storesApi.getProducts as any).mockRejectedValueOnce(new Error('boom'));
    renderPage();

    const botao = await screen.findByRole('button', { name: /tentar novamente/i });
    const chamadasAntes = (storesApi.getProducts as any).mock.calls.length;
    fireEvent.click(botao);

    await waitFor(() =>
      expect((storesApi.getProducts as any).mock.calls.length).toBeGreaterThan(chamadasAntes),
    );
  });

  // Durante o retry o React Query tira a query de `error` e a devolve para
  // `pending` (isError=false) ainda sem dados. Não pode reexpor o cardápio vazio
  // nessa janela — que pode durar timeouts/retries inteiros.
  test('durante o refetch (sem dados) mostra carregando, não o cardápio vazio', async () => {
    let concluirSegunda: (v: unknown) => void = () => {};
    (storesApi.getProducts as any)
      .mockRejectedValueOnce(new Error('boom'))
      .mockImplementationOnce(
        () => new Promise((res) => { concluirSegunda = res as (v: unknown) => void; }),
      );
    renderPage();

    const botao = await screen.findByRole('button', { name: /tentar novamente/i });
    fireEvent.click(botao);

    // Refetch em voo: o erro/retry some e no lugar aparece o estado de carregando
    // (não o cardápio vazio). O produto real NÃO reaparece até a busca concluir.
    await waitFor(() =>
      expect(screen.getByText('Carregando o cardápio…')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: /tentar novamente/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Arroz')).not.toBeInTheDocument();

    // Busca conclui com dados → o produto aparece.
    concluirSegunda({
      results: [
        { id: 'p1', name: 'Arroz', price: 6.8, stock_quantity: 1, track_stock: false, status: 'active', category: 'a', sort_order: 0 },
      ],
    });
    await waitFor(() => expect(screen.getByText('Arroz')).toBeInTheDocument());
  });
});

describe('navegação do cardápio (06/10)', () => {
  beforeEach(() => {
    (storesApi.getCategories as any).mockResolvedValue([
      { id: 'a', name: 'Almoço', sort_order: 1, is_active: true },
      { id: 'b', name: 'Bebidas', sort_order: 2, is_active: true },
    ]);
    (storesApi.getProducts as any).mockResolvedValue({
      results: [
        { id: 'p1', name: 'Arroz', price: 6.8, track_stock: false, status: 'active', category: 'a', sort_order: 0 },
        { id: 'p2', name: 'Suco', price: 8, track_stock: true, stock_quantity: 0, status: 'active', category: 'b', sort_order: 0 },
        { id: 'p3', name: 'Refri', price: 6, track_stock: false, status: 'inactive', category: 'b', sort_order: 1 },
      ],
    });
    Element.prototype.scrollIntoView = jest.fn();
  });

  test('trilho de categorias com contagem; tocar rola até a categoria', async () => {
    renderPage();
    const trilho = await screen.findByRole('navigation', { name: /categorias/i });
    const bebidas = await waitFor(() => {
      const b = Array.from(trilho.querySelectorAll('button')).find((x) => /Bebidas/.test(x.textContent || ''));
      if (!b) throw new Error('sem chip');
      return b;
    });
    expect(bebidas.textContent).toMatch(/2/);
    fireEvent.click(bebidas);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  test('filtro rápido "Pausados" mostra só o pausado', async () => {
    renderPage();
    await screen.findByText('Arroz');
    fireEvent.click(screen.getByRole('tab', { name: /pausados/i }));
    await waitFor(() => expect(screen.queryByText('Arroz')).not.toBeInTheDocument());
    expect(screen.getByText('Refri')).toBeInTheDocument();
    // "Suco" ainda aparece no bloco "O que pede atenção" (sem estoque) — fora da lista.
  });

  test('o card "Sem estoque" aplica o mesmo filtro', async () => {
    renderPage();
    await screen.findByText('Arroz');
    fireEvent.click(screen.getByRole('button', { name: /sem estoque/i }));
    await waitFor(() => expect(screen.queryByText('Arroz')).not.toBeInTheDocument());
    // Na lista E no bloco "O que pede atenção".
    expect(screen.getAllByText('Suco').length).toBeGreaterThanOrEqual(2);
  });
});

// 01/12: dono mudou o preço "de/por" no modal, clicou Salvar e, ao reabrir,
// o preço velho voltava. O banco gravava; o `onSaved` só recarregava
// categorias/tipos e o modal reabria com o produto da lista em cache.
test('salvar no modal de produto rebusca a lista de produtos', async () => {
  renderPage();
  await screen.findByText('Arroz');
  fireEvent.click(screen.getByText('Arroz'));
  await waitFor(() => expect(modalProps.atual).toBeDefined());
  const antes = (storesApi.getProducts as jest.Mock).mock.calls.length;
  modalProps.atual!.onSaved();
  await waitFor(() =>
    expect((storesApi.getProducts as jest.Mock).mock.calls.length).toBeGreaterThan(antes),
  );
});
