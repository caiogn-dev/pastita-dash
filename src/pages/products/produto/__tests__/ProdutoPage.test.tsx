/**
 * Página do produto (14/12): editar saiu do modal de 7 abas. O que não pode
 * quebrar na troca: o produto vem da MESMA lista em cache, salva pelo MESMO
 * `updateProduct`, a validação leva ao campo, e um link para produto que não
 * existe diz isso em vez de mostrar um formulário vazio.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { ProdutoPage } from '../ProdutoPage';

const api = {
  getProducts: jest.fn(),
  getCategories: jest.fn(),
  getProductTypes: jest.fn(),
  updateProduct: jest.fn(),
  duplicateProduct: jest.fn(),
  getProductUso: jest.fn(),
  deleteStoreProduct: jest.fn(),
};
jest.mock('../../../../services/storesApi', () => ({
  __esModule: true,
  default: new Proxy({}, { get: (_alvo, nome: string) => (api as Record<string, unknown>)[nome] }),
  getProducts: (...a: unknown[]) => api.getProducts(...a),
  getCategories: (...a: unknown[]) => api.getCategories(...a),
  getProductTypes: (...a: unknown[]) => api.getProductTypes(...a),
  updateProduct: (...a: unknown[]) => api.updateProduct(...a),
  duplicateProduct: (...a: unknown[]) => api.duplicateProduct(...a),
  getProductUso: (...a: unknown[]) => api.getProductUso(...a),
  deleteStoreProduct: (...a: unknown[]) => api.deleteStoreProduct(...a),
}));
jest.mock('../../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../../services/logger', () => ({ __esModule: true, default: { error: jest.fn(), info: jest.fn() } }));
jest.mock('../../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: 'loja-1' }),
  default: () => ({ storeId: 'loja-1' }),
}));
jest.mock('../../../../components/products/VariantsManager', () => ({
  __esModule: true,
  default: () => <div data-testid="variacoes" />,
}));
jest.mock('../../../nutrition/ReceitaDoProduto', () => ({ __esModule: true, default: () => <div data-testid="receita" /> }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const produto = (extra: Record<string, unknown> = {}) => ({
  id: 'p1', store: 'loja-1', name: 'Tilápia Suprema', price: 39.9, status: 'active', category: 'a',
  short_description: 'Mix de folhas', description: '', sku: 'SKU-1', barcode: '', track_stock: false,
  stock_quantity: 0, low_stock_threshold: 5, sort_order: 0, attributes: {}, tags: [], featured: false,
  main_image_url: '', meta_title: '', meta_description: '', ...extra,
});

const Onde: React.FC = () => <span data-testid="onde">{useLocation().pathname}</span>;

const abrir = (id = 'p1') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/stores/ce/products/${id}`]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/stores/:storeId/products/:productId" element={<ProdutoPage />} />
          <Route path="*" element={<Onde />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  Element.prototype.scrollIntoView = jest.fn();
  api.getProducts.mockResolvedValue({
    results: [produto(), produto({ id: 'p2', name: 'Bowl de Camarão', sort_order: 1 })],
  });
  api.getCategories.mockResolvedValue([{ id: 'a', name: 'Saladas', sort_order: 0, is_active: true }]);
  api.getProductTypes.mockResolvedValue([]);
  api.updateProduct.mockResolvedValue({});
});

const nome = () => screen.findByRole('textbox', { name: 'Nome' });

test('abre o produto da lista: título, estado, seções e o card como o cliente vê', async () => {
  abrir();
  expect(await nome()).toHaveValue('Tilápia Suprema');
  expect(screen.getByRole('heading', { level: 1, name: 'Tilápia Suprema' })).toBeInTheDocument();
  for (const secao of ['Básico', 'Preço', 'Estoque e venda', 'Variações', 'Foto', 'No Google', 'Nutrição']) {
    expect(screen.getByRole('region', { name: secao })).toBeInTheDocument();
  }
  const previa = screen.getByRole('figure', { name: 'Prévia do card no cardápio' });
  expect(within(previa).getByText('Tilápia Suprema')).toBeInTheDocument();
  expect(within(previa).getByText('R$ 39,90')).toBeInTheDocument();
  // Sem alteração, sem barra de salvar.
  expect(screen.queryByRole('region', { name: 'Alterações não salvas' })).toBeNull();
});

test('mexer mostra a barra; salvar manda o formulário pelo mesmo updateProduct', async () => {
  abrir();
  fireEvent.change(await nome(), { target: { value: 'Tilápia da casa' } });

  const barra = screen.getByRole('region', { name: 'Alterações não salvas' });
  expect(barra).toHaveTextContent('1 alteração');
  // A prévia acompanha o que está na tela, não o que está gravado.
  expect(within(screen.getByRole('figure', { name: 'Prévia do card no cardápio' })).getByText('Tilápia da casa')).toBeInTheDocument();

  fireEvent.click(within(barra).getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.updateProduct).toHaveBeenCalledTimes(1));
  expect(api.updateProduct).toHaveBeenCalledWith('p1', expect.objectContaining({ name: 'Tilápia da casa', price: 39.9, store: 'loja-1' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Alterações não salvas' })).toBeNull());
});

test('descartar volta ao que está gravado', async () => {
  abrir();
  fireEvent.change(await nome(), { target: { value: 'Outro nome' } });
  fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
  expect(await nome()).toHaveValue('Tilápia Suprema');
  expect(screen.queryByRole('region', { name: 'Alterações não salvas' })).toBeNull();
});

test('nome vazio não salva: o erro aparece no campo', async () => {
  abrir();
  fireEvent.change(await nome(), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  expect(await screen.findByText('O nome do produto é obrigatório.')).toBeInTheDocument();
  expect(api.updateProduct).not.toHaveBeenCalled();
});

test('anterior/próximo seguem a ordem do cardápio', async () => {
  abrir();
  await nome();
  expect(screen.getByText('1 de 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: /próximo produto/i }));
  expect(await nome()).toHaveValue('Bowl de Camarão');
});

test('produto que não existe diz isso e leva de volta à lista', async () => {
  abrir('sumiu');
  expect(await screen.findByText('Produto não encontrado')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver os produtos' }));
  expect(await screen.findByTestId('onde')).toHaveTextContent('/stores/ce/products');
});

test('falha ao carregar orienta e tenta de novo', async () => {
  api.getProducts.mockRejectedValueOnce(new Error('caiu'));
  abrir();
  expect(await screen.findByText('Não foi possível carregar o produto')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
  expect(await nome()).toHaveValue('Tilápia Suprema');
});
