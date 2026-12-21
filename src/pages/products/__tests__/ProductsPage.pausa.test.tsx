/**
 * Pausa rápida na linha do cardápio.
 *
 * O botão (`PauseProductButton`) e o endpoint (`/products/{id}/pause/`)
 * existiam e nenhuma tela montava o botão: para tirar um item esgotado do ar
 * por duas horas, o lojista desligava o switch — e precisava lembrar de
 * religar. A pausa volta sozinha.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ProductsPage } from '../ProductsPage';
import * as storesApi from '../../../services/storesApi';
import * as commerce from '../../../services/commerce';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../services/reports', () => ({ abrirCardapioPdf: jest.fn() }));
jest.mock('../../../services/commerce', () => ({
  __esModule: true,
  pauseProduct: jest.fn(),
  unpauseProduct: jest.fn(),
}));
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
jest.mock('../components/ReajusteDePrecoModal', () => ({ __esModule: true, ReajusteDePrecoModal: () => null }));
jest.mock('../ProductFormModal', () => ({ __esModule: true, ProductFormModal: () => null }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

const pausar = commerce.pauseProduct as jest.Mock;
const retomar = commerce.unpauseProduct as jest.Mock;

const daquiA = (horas: number) => new Date(Date.now() + horas * 3600_000).toISOString();

const produto = (extra: Record<string, unknown> = {}) => ({
  id: 'p1', name: 'Arroz', price: 6.8, stock_quantity: 1, track_stock: false,
  status: 'active', category: 'a', sort_order: 0, is_paused: false, paused_until: null, ...extra,
});

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    // A pausa por tempo é conferida na vista de tabela.
    <MemoryRouter initialEntries={['/?visao=tabela']}>
      <QueryClientProvider client={client}><ProductsPage /></QueryClientProvider>
    </MemoryRouter>,
  );
};

// A Tabela desenha a linha duas vezes no jsdom (cartão do celular + tabela do
// desktop; quem esconde um dos dois é o CSS). Os testes olham a tabela.
const naTabela = async () => within(await screen.findByRole('table'));

const comProdutos = (...lista: Record<string, unknown>[]) =>
  (storesApi.getProducts as jest.Mock).mockResolvedValue({ results: lista });

beforeEach(() => {
  jest.clearAllMocks();
  (storesApi.getCategories as jest.Mock).mockResolvedValue([{ id: 'a', name: 'Almoço', sort_order: 1, is_active: true }]);
  (storesApi.getProductTypes as jest.Mock).mockResolvedValue([]);
});

test('produto no ar pausa por 2 horas pela linha, e a linha passa a oferecer "Retomar"', async () => {
  comProdutos(produto());
  pausar.mockResolvedValue({ data: { is_paused: true, paused_until: daquiA(2) } });
  renderPage();
  const tabela = await naTabela();

  fireEvent.click(await tabela.findByRole('button', { name: 'Pausar Arroz por um tempo' }));
  const menu = screen.getByRole('menu');
  fireEvent.click(within(menu).getByRole('menuitem', { name: '2 horas' }));

  await waitFor(() => expect(pausar).toHaveBeenCalledWith('p1', 120));
  expect(await tabela.findByRole('button', { name: 'Retomar Arroz' })).toBeInTheDocument();
  expect(tabela.queryByRole('button', { name: 'Pausar Arroz por um tempo' })).toBeNull();
  // O estado da linha acompanha: pausa por tempo é "Pausado".
  expect(tabela.getByText('Pausado')).toBeInTheDocument();
});

test('produto pausado mostra até quando e "Retomar" devolve ao cardápio', async () => {
  comProdutos(produto({ is_paused: true, paused_until: daquiA(1) }));
  retomar.mockResolvedValue({ data: { is_paused: false, paused_until: null } });
  renderPage();
  const tabela = await naTabela();

  const botao = await tabela.findByRole('button', { name: 'Retomar Arroz' });
  expect(tabela.getByText(/^até \d{2}:\d{2}$|^até amanhã/)).toBeInTheDocument();
  fireEvent.click(botao);

  await waitFor(() => expect(retomar).toHaveBeenCalledWith('p1'));
  expect(await tabela.findByRole('button', { name: 'Pausar Arroz por um tempo' })).toBeInTheDocument();
});

test('pausa vencida não aparece como pausada', async () => {
  comProdutos(produto({ is_paused: true, paused_until: daquiA(-1) }));
  renderPage();
  const tabela = await naTabela();

  expect(await tabela.findByRole('button', { name: 'Pausar Arroz por um tempo' })).toBeInTheDocument();
  expect(tabela.queryByRole('button', { name: 'Retomar Arroz' })).toBeNull();
});

test('produto desligado no switch não ganha pausa por tempo', async () => {
  comProdutos(produto({ status: 'inactive' }));
  renderPage();
  const tabela = await naTabela();

  await tabela.findByText('Arroz');
  expect(tabela.queryByRole('button', { name: /Pausar Arroz/ })).toBeNull();
});

test('menu de pausa: Esc fecha e devolve o foco ao botão', async () => {
  comProdutos(produto());
  renderPage();
  const tabela = await naTabela();

  const gatilho = await tabela.findByRole('button', { name: 'Pausar Arroz por um tempo' });
  fireEvent.click(gatilho);
  const primeiro = within(screen.getByRole('menu')).getAllByRole('menuitem')[0];
  await waitFor(() => expect(primeiro).toHaveFocus());

  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(gatilho).toHaveFocus();
});
