import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';
import type { Order } from '../../../types';

// ── Mocks ──────────────────────────────────────────────────────────────────
// api.ts falha ao carregar sem VITE_API_URL; a tela só precisa do módulo.
jest.mock('../../../services/api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.reject(new Error('sem api'))), post: jest.fn(() => Promise.reject(new Error('sem api'))), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }, getErrorMessage: (e: unknown) => String(e) }));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const mockGetOrder = jest.fn();
const mockGetByOrder = jest.fn();
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: {
    getOrder: (...a: unknown[]) => mockGetOrder(...a),
    generatePayment: jest.fn(),
    updateStatus: jest.fn(),
  },
  paymentsService: { getByOrder: (...a: unknown[]) => mockGetByOrder(...a) },
  getErrorMessage: (e: unknown) => String(e),
}));

// Mocka o barrel de hooks (evita carregar import.meta transitivo do useWebSocket).
// OrderDetailContent importa useStore daqui; OrderDetailModal importa o
// useOrderDetailModal REAL pelo path direto, então ele não é afetado por este mock.
jest.mock('../../../hooks', () => ({
  __esModule: true,
  useStore: () => ({ store: { id: 'loja-1', name: 'Loja Teste', slug: 'loja-1' }, stores: [] }),
}));

jest.mock('../OrderPrint', () => ({ __esModule: true, useOrderPrint: () => ({ printOrder: jest.fn() }) }));
jest.mock('../EditOrderDrawer', () => ({ __esModule: true, EditOrderDrawer: () => null }));

import { OrderDetailModal } from '../OrderDetailModal';

const baseOrder: Order = {
  id: 'o1',
  order_number: '1001',
  store: 'loja-1',
  customer_name: 'Maria Souza',
  customer_phone: '63999990000',
  items: [],
  subtotal: 50,
  tax: 0,
  delivery_fee: 0,
  discount: 0,
  total: 50,
  status: 'confirmed',
  payment_status: 'pending',
  created_at: '2026-06-25T12:00:00Z',
  updated_at: '2026-06-25T12:00:00Z',
};

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <OrderDetailModal />
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockGetByOrder.mockResolvedValue([]);
  mockGetOrder.mockResolvedValue(baseOrder);
});

// "Cancelar pedido" mora no ⋯ do cabeçalho desde o redesign (14/12): o
// destrutivo fica isolado no fim do menu, não colado em Imprimir/Editar.
function abrirCancelar() {
  fireEvent.click(screen.getByRole('button', { name: 'Mais ações do pedido' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cancelar pedido' }));
}

describe('OrderDetailModal — abertura via ?pedido=', () => {
  it('NÃO renderiza o detalhe quando não há ?pedido', () => {
    renderAt('/stores/loja-1/orders');
    expect(screen.queryByText('Maria Souza')).not.toBeInTheDocument();
    expect(mockGetOrder).not.toHaveBeenCalled();
  });

  it('renderiza o detalhe do pedido quando ?pedido=<id> está na URL', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    expect(await screen.findByText('Maria Souza')).toBeInTheDocument();
    expect(mockGetOrder).toHaveBeenCalledWith('o1');
  });

  // Dono, 16/12: "largo demais no desktop, letras pequenas, não parece um
  // cartão". O pedido abre como cartão solto, mais estreito, letra maior.
  it('abre como cartão flutuante com a escala de leitura da comanda', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    const cartao = screen.getByRole('dialog', { name: 'Pedido' });
    expect(cartao).toHaveAttribute('data-forma', 'cartao');
    expect(cartao.className).toContain('max-w-[32rem]');
    expect(cartao.className).toContain('[--text-body:1rem]');
    // Cartão estreito: os ícones descem para a 2ª linha em qualquer tela,
    // senão espremem o nome e o "Nº pedido na loja".
    expect(screen.getByTestId('acoes-do-cabecalho').className).not.toContain('sm:order-none');
  });

  // Dono, 18/12: "o dropdown do tipo de comanda está sendo sobreposto". No
  // cartão (512px) a impressora fica à ESQUERDA da 2ª linha; o menu de 240px
  // alinhado pela direita saía pela borda e o cartão cortava.
  it('menu das vias de impressão abre alinhado pela esquerda no cartão', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    fireEvent.click(screen.getByRole('button', { name: 'Outras vias de impressão' }));
    const menu = screen.getByRole('menu');
    expect(menu.className).toContain('left-0');
    expect(menu.className).not.toContain('right-0');
  });

  it('fecha ao clicar no botão de fechar (remove o ?pedido)', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByText('Maria Souza')).not.toBeInTheDocument());
  });

  it('fecha com a tecla Escape', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText('Maria Souza')).not.toBeInTheDocument());
  });

  // Regressão: Escape com um sub-modal (cancelar) aberto NÃO pode fechar o pedido inteiro.
  it('Escape com a confirmação de cancelar aberta fecha só a confirmação, mantém o pedido', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');

    abrirCancelar();
    expect(await screen.findByText(/Por que o pedido/i)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() =>
      expect(screen.queryByText(/Por que o pedido/i)).not.toBeInTheDocument(),
    );
    // o pedido continua aberto — Escape não vazou pro modal externo
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
  });

  // Regressão: erro no load NÃO pode fechar o modal (antes chamava onClose →
  // ejetava o usuário). Agora mostra retry, e o retry recupera.
  it('em erro de load mostra retry sem fechar o modal; retry recupera', async () => {
    mockGetOrder.mockReset();
    mockGetOrder.mockRejectedValueOnce('falha de rede').mockResolvedValue(baseOrder);

    renderAt('/stores/loja-1/orders?pedido=o1');
    expect(await screen.findByText(/Não foi possível carregar o pedido/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Tentar novamente'));
    expect(await screen.findByText('Maria Souza')).toBeInTheDocument();
  });

  // Regressão: fechar um sub-modal não pode destravar o scroll do body enquanto
  // o modal do pedido ainda está aberto (lock ref-contado).
  it('mantém o scroll do body travado ao abrir e fechar a confirmação de cancelar', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    expect(document.body.style.overflow).toBe('hidden');

    abrirCancelar();
    await screen.findByText(/Por que o pedido/i);
    fireEvent.click(screen.getByText('Voltar'));
    await waitFor(() =>
      expect(screen.queryByText(/Por que o pedido/i)).not.toBeInTheDocument(),
    );

    expect(document.body.style.overflow).toBe('hidden');
  });
});

describe('OrderDetailModal — navegação entre pedidos da mesma coluna', () => {
  const renderWithSiblings = (path: string, siblings: string[]) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <OrderDetailModal siblings={siblings} />
      </MemoryRouter>,
    );

  it('sem siblings não renderiza a navegação', async () => {
    renderAt('/stores/loja-1/orders?pedido=o1');
    await screen.findByText('Maria Souza');
    expect(screen.queryByRole('button', { name: /próximo pedido/i })).not.toBeInTheDocument();
  });

  it('mostra o contador "N de M" e navega pro próximo pedido sem fechar o modal', async () => {
    const o2: Order = { ...baseOrder, id: 'o2', order_number: '1002', customer_name: 'Pedro Lima' };
    mockGetOrder.mockImplementation((id: unknown) =>
      Promise.resolve(id === 'o2' ? o2 : baseOrder),
    );

    renderWithSiblings('/stores/loja-1/orders?pedido=o1', ['o1', 'o2', 'o3']);
    await screen.findByText('Maria Souza');
    expect(screen.getByText('1 de 3')).toBeInTheDocument();
    // primeiro da lista: "anterior" desabilitado
    expect(screen.getByRole('button', { name: /pedido anterior/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /próximo pedido/i }));

    expect(await screen.findByText('Pedro Lima')).toBeInTheDocument();
    expect(mockGetOrder).toHaveBeenCalledWith('o2');
    expect(screen.getByText('2 de 3')).toBeInTheDocument();
  });

  it('no último pedido o botão próximo fica desabilitado', async () => {
    renderWithSiblings('/stores/loja-1/orders?pedido=o1', ['o0', 'o1']);
    await screen.findByText('Maria Souza');
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /próximo pedido/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /pedido anterior/i })).toBeEnabled();
  });

  it('pedido fora da lista de siblings esconde a navegação', async () => {
    renderWithSiblings('/stores/loja-1/orders?pedido=o1', ['x1', 'x2']);
    await screen.findByText('Maria Souza');
    expect(screen.queryByText(/de 2/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /próximo pedido/i })).not.toBeInTheDocument();
  });
});

describe('OrderDetailModal — seleções de combo por item', () => {
  it('mostra os produtos escolhidos no combo (salada e suco) sob o item', async () => {
    mockGetOrder.mockResolvedValue({
      ...baseOrder,
      items: [
        {
          id: 'it-combo',
          product_name: 'Combo: COMBO SALADA + SUCO',
          quantity: 1,
          unit_price: 53.99,
          subtotal: 53.99,
        },
      ],
      combo_items: [
        {
          id: 'ci-1',
          combo_name: 'COMBO SALADA + SUCO',
          order_item: 'it-combo',
          quantity: 1,
          unit_price: 53.99,
          subtotal: 53.99,
          display_data: {
            groups: [
              {
                group_name: 'Escolha sua salada:',
                items: [{ product_name: 'Tilápia Suprema', quantity: 1 }],
              },
              {
                group_name: 'Escolha seu suco:',
                items: [{ product_name: 'Suco de Acerola 400ml', quantity: 1 }],
              },
            ],
          },
        },
      ],
    } as unknown as Order);
    renderAt('/stores/loja-1/orders?pedido=o1');
    expect(await screen.findByText(/Tilápia Suprema/)).toBeInTheDocument();
    expect(screen.getByText(/Suco de Acerola 400ml/)).toBeInTheDocument();
    expect(screen.getByText(/Escolha sua salada:/)).toBeInTheDocument();
  });

  it('cai no fallback selected_variants_data quando display_data não tem groups', async () => {
    mockGetOrder.mockResolvedValue({
      ...baseOrder,
      items: [
        { id: 'it-c2', product_name: 'Combo: X', quantity: 1, unit_price: 10, subtotal: 10 },
      ],
      combo_items: [
        {
          id: 'ci-2',
          combo_name: 'X',
          order_item: 'it-c2',
          quantity: 1,
          unit_price: 10,
          subtotal: 10,
          selected_variants_data: [
            { group_name: 'Sabor', variant_name: 'Quatro Queijos', quantity: 2 },
          ],
        },
      ],
    } as unknown as Order);
    renderAt('/stores/loja-1/orders?pedido=o1');
    expect(await screen.findByText(/^2x Quatro Queijos$/)).toBeInTheDocument();
  });
});
