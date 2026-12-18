import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProductsPage } from '../ProductsPage';
import * as storesApi from '../../../services/storesApi';

// Onde a página levou (o importador, no cardápio vazio).
const Onde: React.FC = () => <span data-testid="onde">{useLocation().pathname}</span>;

// Desde 18/12 a tela abre POR CATEGORIA (como era até 14/12); a tabela é a
// outra vista, em `?visao=tabela`.
const TABELA = '/stores/ce/products?visao=tabela';

const renderPage = (rota = TABELA) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/stores/:storeId/products" element={<ProductsPage />} />
          <Route path="*" element={<Onde />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

// A Tabela desenha a linha duas vezes no jsdom (cartão do celular + tabela do
// desktop; quem esconde um dos dois é o CSS). Os testes olham a tabela.
const tabela = async () => within(await screen.findByRole('table'));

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
  updateProduct: jest.fn().mockResolvedValue({}),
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
type PropsDoModal = { onSaved: () => void; onClose: () => void; product?: { id?: string; category?: string | null } | null; flatProducts: { id: string }[] };
const modalProps: { atual?: PropsDoModal } = {};
jest.mock('../ProductFormModal', () => ({
  __esModule: true,
  ProductFormModal: (props: PropsDoModal) => {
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
  modalProps.atual = undefined;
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

test('lista os produtos com a categoria, o preço e o estado', async () => {
  renderPage();
  const t = await tabela();
  expect(await t.findByText('Arroz')).toBeInTheDocument();
  expect(t.getByText('Almoço')).toBeInTheDocument();
  expect(t.getByText('6,80')).toBeInTheDocument();
  expect(t.getByText('No ar')).toBeInTheDocument();
});

test('um botão de ouro só: Novo produto; o resto mora no ⋯', async () => {
  renderPage();
  await tabela();
  expect(screen.getByRole('button', { name: /novo produto/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mais ações do cardápio' }));
  for (const item of ['Nova categoria', 'Reajustar preços', 'Baixar PDF']) {
    expect(screen.getByRole('menuitem', { name: item })).toBeInTheDocument();
  }
});

// Editar volta a ser o modal de antes (dono, 18/12: a página do produto
// "ficou lixo"). A tela não sai da lista.
test('na tabela, a linha abre o editor do produto sem sair da lista', async () => {
  renderPage();
  const t = await tabela();
  fireEvent.click(await t.findByRole('row', { name: 'Abrir Arroz' }));
  await waitFor(() => expect(modalProps.atual?.product?.id).toBe('p1'));
  expect(screen.queryByTestId('onde')).not.toBeInTheDocument();
  // As setas ‹ › do modal andam pela lista na ordem do cardápio.
  expect(modalProps.atual!.flatProducts.map((p) => p.id)).toEqual(['p1']);
});

test('link com ?abrir=<id> (e a antiga página do produto) abre o editor daquele item', async () => {
  renderPage('/stores/ce/products?abrir=p1');
  await waitFor(() => expect(modalProps.atual?.product?.id).toBe('p1'));
  expect(screen.queryByTestId('onde')).not.toBeInTheDocument();
});

describe('por categoria (a tela de antes, de volta em 18/12)', () => {
  test('abre por categoria, com aviso, renomear, montador e excluir de cada uma à vista', async () => {
    renderPage('/stores/ce/products');
    expect(await screen.findByRole('button', { name: 'Aviso no cardápio de Almoço' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Renomear categoria' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configurar montador em Almoço' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excluir categoria Almoço' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /adicionar novo item/i })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('tocar no produto abre o editor', async () => {
    renderPage('/stores/ce/products');
    fireEvent.click(await screen.findByRole('button', { name: /^Arroz/ }));
    await waitFor(() => expect(modalProps.atual?.product?.id).toBe('p1'));
  });

  test('"Adicionar novo item" já nasce na categoria', async () => {
    renderPage('/stores/ce/products');
    fireEvent.click(await screen.findByRole('button', { name: /adicionar novo item/i }));
    await waitFor(() => expect(modalProps.atual?.product).toEqual({ category: 'a' }));
  });

  test('a busca recorta os produtos dentro das categorias', async () => {
    renderPage('/stores/ce/products');
    await screen.findByRole('button', { name: /^Arroz/ });
    fireEvent.change(screen.getByRole('searchbox', { name: /buscar produto/i }), { target: { value: 'feijão' } });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Arroz/ })).not.toBeInTheDocument());
  });

  test('Categorias | Tabela troca a vista', async () => {
    renderPage('/stores/ce/products');
    await screen.findByRole('button', { name: 'Aviso no cardápio de Almoço' });
    fireEvent.click(screen.getByRole('radio', { name: 'Tabela' }));
    expect(await (await tabela()).findByText('Arroz')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Categorias' }));
    expect(await screen.findByRole('button', { name: 'Aviso no cardápio de Almoço' })).toBeInTheDocument();
  });
});

// Quando a busca de produtos cai SEM cache, `productsQuery.data` fica undefined e
// `products` vira []. Mostrar um cardápio vazio diria ao lojista que o cardápio
// sumiu, quando foi a consulta que falhou.
describe('cardápio: falha na busca de produtos sem cache', () => {
  test('mostra erro acionável em vez de um cardápio vazio silencioso', async () => {
    (storesApi.getProducts as any).mockRejectedValue(new Error('boom'));
    renderPage();

    await waitFor(() =>
      expect(screen.getByText('Não foi possível carregar o cardápio')).toBeInTheDocument(),
    );
    expect(screen.queryByText('Arroz')).not.toBeInTheDocument();
    expect(screen.queryByText('Seu cardápio ainda está vazio')).not.toBeInTheDocument();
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

  // Durante o retry o React Query devolve a query para `pending` ainda sem
  // dados. Não pode reexpor o cardápio vazio nessa janela.
  test('durante o refetch (sem dados) mostra o esqueleto, não o cardápio vazio', async () => {
    let concluirSegunda: (v: unknown) => void = () => {};
    (storesApi.getProducts as any)
      .mockRejectedValueOnce(new Error('boom'))
      .mockImplementationOnce(
        () => new Promise((res) => { concluirSegunda = res as (v: unknown) => void; }),
      );
    renderPage();

    const botao = await screen.findByRole('button', { name: /tentar novamente/i });
    fireEvent.click(botao);

    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Carregando o cardápio…' })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: /tentar novamente/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Arroz')).not.toBeInTheDocument();

    concluirSegunda({
      results: [
        { id: 'p1', name: 'Arroz', price: 6.8, stock_quantity: 1, track_stock: false, status: 'active', category: 'a', sort_order: 0 },
      ],
    });
    expect(await (await tabela()).findByText('Arroz')).toBeInTheDocument();
  });
});

describe('abas, categoria e organizar (14/12)', () => {
  beforeEach(() => {
    (storesApi.getCategories as any).mockResolvedValue([
      { id: 'a', name: 'Almoço', sort_order: 1, is_active: true },
      { id: 'b', name: 'Bebidas', sort_order: 2, is_active: true },
    ]);
    (storesApi.getProducts as any).mockResolvedValue({
      results: [
        { id: 'p1', name: 'Arroz', price: 6.8, track_stock: false, status: 'active', category: 'a', sort_order: 0, main_image_url: 'x.jpg' },
        { id: 'p2', name: 'Suco', price: 8, track_stock: true, stock_quantity: 0, status: 'active', category: 'b', sort_order: 0, main_image_url: 'x.jpg' },
        { id: 'p3', name: 'Refri', price: 6, track_stock: false, status: 'inactive', category: 'b', sort_order: 1 },
      ],
    });
    Element.prototype.scrollIntoView = jest.fn();
  });

  test('as abas trazem a contagem do cardápio inteiro', async () => {
    renderPage();
    await tabela();
    expect(screen.getByRole('tab', { name: /todos/i })).toHaveTextContent('3');
    expect(screen.getByRole('tab', { name: /sem estoque/i })).toHaveTextContent('1');
    expect(screen.getByRole('tab', { name: /sem foto/i })).toHaveTextContent('1');
  });

  test('aba "Pausados" mostra só o pausado', async () => {
    renderPage();
    const t = await tabela();
    await t.findByText('Arroz');
    fireEvent.click(screen.getByRole('tab', { name: /pausados/i }));
    await waitFor(() => expect(t.queryByText('Arroz')).not.toBeInTheDocument());
    expect(t.getByText('Refri')).toBeInTheDocument();
  });

  test('aba "Sem estoque" usa a régua de quem controla estoque', async () => {
    renderPage();
    const t = await tabela();
    await t.findByText('Arroz');
    fireEvent.click(screen.getByRole('tab', { name: /sem estoque/i }));
    await waitFor(() => expect(t.queryByText('Arroz')).not.toBeInTheDocument());
    expect(t.getByText('Suco')).toBeInTheDocument();
    expect(t.getByText('Sem estoque')).toBeInTheDocument();
  });

  test('filtro de categoria recorta a lista', async () => {
    renderPage();
    const t = await tabela();
    await t.findByText('Arroz');
    fireEvent.change(screen.getByRole('combobox', { name: 'Categoria' }), { target: { value: 'b' } });
    await waitFor(() => expect(t.queryByText('Arroz')).not.toBeInTheDocument());
    expect(t.getByText('Suco')).toBeInTheDocument();
  });

  test('pausar em massa manda o status de cada marcado', async () => {
    renderPage();
    const t = await tabela();
    await t.findByText('Arroz');
    fireEvent.click(t.getByRole('checkbox', { name: 'Selecionar: Abrir Arroz' }));
    fireEvent.click(t.getByRole('checkbox', { name: 'Selecionar: Abrir Suco' }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Ações em massa' })).getByRole('button', { name: 'Pausar' }));
    await waitFor(() => expect(storesApi.updateProduct).toHaveBeenCalledWith('p1', { status: 'inactive' }));
    expect(storesApi.updateProduct).toHaveBeenCalledWith('p2', { status: 'inactive' });
  });

  test('por categoria: trilho com contagem; tocar rola até a categoria', async () => {
    renderPage('/stores/ce/products');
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
});

// Criar produto continua no modal (variações e receita precisam do produto
// gravado). Ao salvar, a lista é rebuscada — senão o item novo não aparece.
test('salvar no modal de novo produto rebusca a lista de produtos', async () => {
  renderPage();
  await (await tabela()).findByText('Arroz');
  fireEvent.click(screen.getByRole('button', { name: /novo produto/i }));
  await waitFor(() => expect(modalProps.atual).toBeDefined());
  const antes = (storesApi.getProducts as jest.Mock).mock.calls.length;
  modalProps.atual!.onSaved();
  await waitFor(() =>
    expect((storesApi.getProducts as jest.Mock).mock.calls.length).toBeGreaterThan(antes),
  );
});
