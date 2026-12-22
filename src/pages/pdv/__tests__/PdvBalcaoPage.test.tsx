import React from 'react';
import { render, screen, waitFor, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PdvBalcaoPage from '../PdvBalcaoPage';
import { getStores, getProducts, updateProduct, getCustomers } from '../../../services/storesApi';
import { ordersService } from '../../../services/orders';

jest.mock('../../../services/storesApi', () => ({
  getStores: jest.fn(),
  getProducts: jest.fn(),
  updateProduct: jest.fn(),
  getCustomers: jest.fn(),
}));
jest.mock('../../../services/cash', () => ({
  getCurrentCashSession: jest.fn(() => Promise.resolve({ data: { status: 'open' } })),
}));
jest.mock('../../../services/orders', () => ({
  ordersService: {
    createOrder: jest.fn(),
    markPaid: jest.fn(),
    getOrder: jest.fn(),
  },
}));

const mockedGetStores = getStores as jest.Mock;
const mockedGetCustomers = getCustomers as jest.Mock;
const mockedGetProducts = getProducts as jest.Mock;
const mockedUpdateProduct = updateProduct as jest.Mock;
const mockedCreate = ordersService.createOrder as jest.Mock;
const mockedMarkPaid = ordersService.markPaid as jest.Mock;

const product = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  store: 's1',
  name: 'Marmita P',
  slug: 'marmita-p',
  sku: 'MP1',
  barcode: '2000042003501',
  price: 20,
  track_stock: true,
  stock_quantity: 10,
  status: 'active',
  ...over,
});

const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

const scan = (code: string) => {
  act(() => {
    [...code, 'Enter'].forEach((key) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
  });
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/stores/loja-1/pdv']}>
      <Routes>
        <Route path="/stores/:storeId/pdv" element={<PdvBalcaoPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('PdvBalcaoPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetStores.mockResolvedValue(page([
      { id: 's1', slug: 'loja-1', name: 'Loja Um', status: 'active' },
      { id: 's2', slug: 'loja-2', name: 'Loja Dois', status: 'active' },
    ]));
    // catálogo por loja: loja-1 tem Marmita+Suco, loja-2 tem Salgadinho
    mockedGetProducts.mockImplementation(async ({ store }: { store: string }) => (
      store === 'loja-2'
        ? page([product({ id: 'p9', store: 's2', name: 'Salgadinho', slug: 'salgadinho', sku: 'SG1', barcode: '789200000002', price: 5 })])
        : page([
          product(),
          product({ id: 'p2', name: 'Suco', slug: 'suco', sku: 'SU1', barcode: '789100000001', price: 8 }),
        ])
    ));
  });

  it('bipe adiciona o produto na comanda e soma o total', async () => {
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('2000042003501');
    expect(await within(await screen.findByTestId('pdv-comanda')).findByText('Marmita P')).toBeInTheDocument();

    // bipe repetido intencional: >300ms depois (dentro da janela é ignorado, anti-duplo)
    await act(() => new Promise((r) => setTimeout(r, 320)));
    scan('2000042003501');
    await waitFor(() => {
      expect(screen.getByTestId('pdv-total')).toHaveTextContent('40,00');
    });
  });

  it('código desconhecido abre modal de vínculo e vincula produto', async () => {
    mockedUpdateProduct.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('999888777');
    expect(await screen.findByText('Código não cadastrado')).toBeInTheDocument();

    await userEvent.click(within(screen.getByRole('dialog')).getByText('Suco'));
    await waitFor(() => {
      expect(mockedUpdateProduct).toHaveBeenCalledWith('p2', { barcode: '999888777' });
    });
    expect(screen.getByTestId('pdv-total')).toHaveTextContent('8,00');
  });

  it('finalizar venda cria pedido pickup silencioso e marca pago (dinheiro)', async () => {
    mockedCreate.mockResolvedValue({ id: 'o1', total: 20 });
    mockedMarkPaid.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('2000042003501');
    await within(await screen.findByTestId('pdv-comanda')).findByText('Marmita P');

    await userEvent.click(screen.getByTestId('pdv-finalizar'));
    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          store: 'loja-1',
          delivery_method: 'pickup',
          payment_method: 'cash',
          suppress_notifications: true,
          items: [{ product_id: 'p1', quantity: 1 }],
        }),
      );
    });
    await waitFor(() => expect(mockedMarkPaid).toHaveBeenCalledWith('o1', 'loja-1'));
  });

  it('busca manual adiciona produto sem leitor', async () => {
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    await userEvent.type(screen.getByTestId('pdv-busca-manual'), 'suco');
    await userEvent.click(await screen.findByText('Suco'));
    await waitFor(() => {
      expect(screen.getByTestId('pdv-total')).toHaveTextContent('8,00');
    });
  });

  it('toggle "Imprimir cupom" manda print_receipt no pedido', async () => {
    mockedCreate.mockResolvedValue({ id: 'o1', total: 20 });
    mockedMarkPaid.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('2000042003501');
    await within(await screen.findByTestId('pdv-comanda')).findByText('Marmita P');

    await userEvent.click(screen.getByTestId('pdv-cupom'));
    await userEvent.click(screen.getByTestId('pdv-finalizar'));
    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledWith(
        expect.objectContaining({ print_receipt: true }),
      );
    });
  });

  it('carrega só o cardápio da loja ativa (sem itens de outras lojas)', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: 'Adicionar Marmita P' })).toBeInTheDocument();
    expect(mockedGetProducts).toHaveBeenCalled();
    mockedGetProducts.mock.calls.forEach(([params]) => expect(params.store).toBe('loja-1'));
    expect(screen.queryByRole('button', { name: 'Adicionar Salgadinho' })).not.toBeInTheDocument();
    expect(screen.queryByText(/lojas/)).not.toBeInTheDocument();
  });

  it('código de produto de outra loja não entra na comanda', async () => {
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());
    scan('789200000002'); // Salgadinho é da loja-2
    expect(await screen.findByText('Código não cadastrado')).toBeInTheDocument();
    expect(screen.queryByTestId('pdv-comanda')).not.toBeInTheDocument();
    expect(screen.getByTestId('pdv-total')).toHaveTextContent('0,00');
  });

  it('busca de cliente fica na loja ativa', async () => {
    mockedGetCustomers.mockResolvedValue(page([]));
    renderPage();
    await userEvent.click(await screen.findByText('Vincular cliente'));
    await userEvent.type(screen.getByPlaceholderText('Buscar por nome ou telefone…'), 'jo');
    await waitFor(() => expect(mockedGetCustomers).toHaveBeenCalledWith(expect.objectContaining({ store: 'loja-1' })));
  });

  it('vincular cliente manda nome e telefone reais no pedido', async () => {
    mockedGetCustomers.mockResolvedValue(page([{
      id: 'c1', user_name: 'João da Silva', user_email: 'joao@x.com',
      phone: '63992001122', whatsapp: '', total_orders: 3,
    }]));
    mockedCreate.mockResolvedValue({ id: 'o1', total: 20 });
    mockedMarkPaid.mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('2000042003501');
    await within(await screen.findByTestId('pdv-comanda')).findByText('Marmita P');

    await userEvent.click(screen.getByText('Vincular cliente'));
    await userEvent.type(screen.getByPlaceholderText('Buscar por nome ou telefone…'), 'joão');
    await userEvent.click(await screen.findByText('João da Silva'));

    // chip do cliente visível no fechamento
    expect(screen.getByTestId('pdv-cliente')).toHaveTextContent('João da Silva');

    await userEvent.click(screen.getByTestId('pdv-finalizar'));
    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledWith(expect.objectContaining({
        customer_name: 'João da Silva',
        customer_phone: '63992001122',
        customer_email: 'joao@x.com',
      }));
    });
  });

  it('grade: um toque no produto adiciona, e dinheiro mostra o troco', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Suco' }));
    await waitFor(() => expect(screen.getByTestId('pdv-total')).toHaveTextContent('8,00'));
    await userEvent.type(screen.getByTestId('pdv-recebido'), '10');
    expect(screen.getByTestId('pdv-troco')).toHaveTextContent('2,00');
  });

  it('F9 finaliza a venda', async () => {
    mockedCreate.mockResolvedValue({ id: 'o1', total: 20 });
    mockedMarkPaid.mockResolvedValue({});
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Marmita P' }));
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F9', bubbles: true })); });
    await waitFor(() => expect(mockedCreate).toHaveBeenCalled());
  });

  it('formas do balcão com o nome único: Dinheiro, PIX, Cartão de crédito, Cartão de débito', async () => {
    mockedCreate.mockResolvedValue({ id: 'o1', total: 20 });
    mockedMarkPaid.mockResolvedValue({});
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar Marmita P' }));
    for (const nome of ['Dinheiro', 'PIX', 'Cartão de crédito', 'Cartão de débito']) {
      expect(screen.getByRole('button', { name: nome })).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Débito' })).not.toBeInTheDocument();
    const debito = screen.getByRole('button', { name: 'Cartão de débito' });
    await userEvent.click(debito);
    expect(debito).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByTestId('pdv-finalizar'));
    await waitFor(() => expect(mockedCreate).toHaveBeenCalledWith(
      expect.objectContaining({ payment_method: 'debit_card' }),
    ));
  });

  it('venda PIX abre modal de cobrança com QR e não marca pago', async () => {
    mockedCreate.mockResolvedValue({
      id: 'o1', total: 20, order_number: 'PED1',
      pix_code: 'PIXCOPIAECOLA', pix_qr_code: 'QRBASE64', payment_status: 'pending',
    });
    renderPage();
    await waitFor(() => expect(mockedGetProducts).toHaveBeenCalled());

    scan('2000042003501');
    await within(await screen.findByTestId('pdv-comanda')).findByText('Marmita P');

    await userEvent.click(screen.getByText('PIX'));
    await userEvent.click(screen.getByTestId('pdv-finalizar'));

    expect(await screen.findByText('Cobrança PIX')).toBeInTheDocument();
    expect(screen.getByAltText('QR Code PIX de Loja Um')).toHaveAttribute(
      'src', 'data:image/png;base64,QRBASE64',
    );
    expect(screen.getByText('Copiar código PIX')).toBeInTheDocument();
    expect(mockedMarkPaid).not.toHaveBeenCalled();
  });
});

// Varredura 30/11: loja sem caixa (Cê) via "Caixa fechado — abrir" no PDV e
// uma sessão esquecida de julho somava "esperado R$ 3.188".
describe('PDV de loja que não usa caixa', () => {
  const { useRootStore } = jest.requireActual('../../../stores/rootStore');
  afterEach(() => useRootStore.setState({ stores: [] }));

  it('não consulta nem mostra o caixa', async () => {
    const cash = jest.requireMock('../../../services/cash') as { getCurrentCashSession: jest.Mock };
    cash.getCurrentCashSession.mockClear();
    useRootStore.setState({ stores: [{ id: 'u1', slug: 'loja-1', metadata: { usa_caixa_dinheiro: false } }] });
    renderPage();
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(cash.getCurrentCashSession).not.toHaveBeenCalled();
    expect(screen.queryByText(/Caixa (aberto|fechado)/)).toBeNull();
  });
});
