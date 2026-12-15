import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { Order, Payment } from '../../../types';

// ---- Mocks (antes dos imports do componente) ----
const mockNavigate = jest.fn();
// api.ts falha ao carregar sem VITE_API_URL; a tela só precisa do módulo.
jest.mock('../../../services/api', () => ({ __esModule: true, default: { get: jest.fn(() => Promise.reject(new Error('sem api'))), post: jest.fn(() => Promise.reject(new Error('sem api'))), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }, getErrorMessage: (e: unknown) => String(e) }));
jest.mock('react-router-dom', () => ({
  __esModule: true,
  useParams: () => ({ id: 'o1', storeId: 'loja-1' }),
  useNavigate: () => mockNavigate,
}));

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

const mockGetOrder = jest.fn();
const mockGetByOrder = jest.fn();
const mockGeneratePayment = jest.fn();
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: {
    getOrder: (...a: unknown[]) => mockGetOrder(...a),
    generatePayment: (...a: unknown[]) => mockGeneratePayment(...a),
    updateStatus: jest.fn(),
  },
  paymentsService: {
    getByOrder: (...a: unknown[]) => mockGetByOrder(...a),
  },
  getErrorMessage: (e: unknown) => String(e),
}));

jest.mock('../../../hooks', () => ({
  __esModule: true,
  useStore: () => ({ store: { id: 'loja-1', name: 'Loja Teste', slug: 'loja-1' }, stores: [{ id: 'loja-1', slug: 'loja-1', name: 'Loja Teste' }] }),
}));

const mockPrintOrder = jest.fn();
const mockPrintHtml = jest.fn();
jest.mock('../../../components/orders/OrderPrint', () => ({
  __esModule: true,
  useOrderPrint: () => ({ printOrder: mockPrintOrder, printHtml: mockPrintHtml }),
}));
const mockPrevia = jest.fn();
const mockGetLayout = jest.fn();
const mockNoAgente = jest.fn();
jest.mock('../../../services/printing', () => ({
  __esModule: true,
  imprimirNoAgente: (...a: unknown[]) => mockNoAgente(...a),
  previaDaComanda: (...a: unknown[]) => mockPrevia(...a),
  getLayoutDaComanda: (...a: unknown[]) => mockGetLayout(...a),
}));
jest.mock('../../../components/orders/NegociacaoIfood', () => ({
  __esModule: true,
  NegociacaoIfood: ({ pedidoId }: { pedidoId: string }) => <div data-testid="negociacao-ifood">{pedidoId}</div>,
}));
jest.mock('../../../components/orders/EditOrderDrawer', () => ({ __esModule: true, EditOrderDrawer: () => null }));

import { OrderDetailPage } from '../OrderDetailPage';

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

beforeEach(() => {
  jest.clearAllMocks();
  mockGetByOrder.mockResolvedValue([]);
});

describe('OrderDetailPage — Fase 3 (F2 banner)', () => {
  it('mostra "Falta receber" quando amount_due > 0', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30, is_fully_paid: false });
    render(<OrderDetailPage />);
    expect(await screen.findByText('Falta receber')).toBeInTheDocument();
  });

  it('mostra "Pago integralmente" quando amount_due = 0 / is_fully_paid', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 50, amount_due: 0, is_fully_paid: true });
    render(<OrderDetailPage />);
    // O selo encurtou para 'Pago': ele vive sob o título 'Pagamento', que já
    // dá o contexto que 'integralmente' carregava sozinho.
    expect(await screen.findByText('Pago')).toBeInTheDocument();
    expect(screen.queryByText('Falta receber')).not.toBeInTheDocument();
  });
});

describe('OrderDetailPage — método digital (link de pagamento)', () => {
  it('mostra "Link de pagamento", não "Delivery", para pedido digital', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, delivery_method: 'digital' });
    render(<OrderDetailPage />);
    expect(await screen.findByText('Link de pagamento')).toBeInTheDocument();
    expect(screen.queryByText('Delivery')).not.toBeInTheDocument();
  });

  it('mantém "Delivery" para pedido delivery', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, delivery_method: 'delivery' });
    render(<OrderDetailPage />);
    // 'Delivery' virou 'Entrega' (ou o bairro, quando o pedido tem endereço):
    // o painel fala português com quem atende.
    // "Entrega" aparece duas vezes de propósito (o modo, e a taxa nos
    // totais); o que este teste guarda é que um pedido de entrega NÃO é
    // rotulado como link de pagamento.
    expect((await screen.findAllByText('Entrega')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Link de pagamento')).not.toBeInTheDocument();
  });
});

describe('OrderDetailPage — Fase 3 (F3 gerar cobrança PIX)', () => {
  it('gera cobrança com amount = amount_due e exibe pix copia-e-cola, QR e link', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30, is_fully_paid: false });
    mockGeneratePayment.mockResolvedValue({
      payment: { pix_code: 'PIXCOPIACOLA123', pix_qr_code: 'QRBASE64', ticket_url: 'https://mp/ticket' },
      order: { ...baseOrder, amount_paid: 20, amount_due: 30 },
    });

    render(<OrderDetailPage />);

    // valor default = amount_due, escrito no próprio botão (15/12: sem campo cru na coluna)
    const gerar = await screen.findByRole('button', { name: /Gerar cobrança PIX de R\$\s*30,00/i });
    expect(screen.queryByLabelText('Valor da cobrança')).not.toBeInTheDocument();

    fireEvent.click(gerar);

    await waitFor(() => expect(mockGeneratePayment).toHaveBeenCalledWith('o1', { amount: 30, payment_method: 'pix' }));

    expect(await screen.findByText('PIXCOPIACOLA123')).toBeInTheDocument();
    expect(screen.getByAltText('QR Code PIX')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir link de pagamento/i })).toHaveAttribute('href', 'https://mp/ticket');
  });

  it('permite editar o valor antes de gerar', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30, is_fully_paid: false });
    mockGeneratePayment.mockResolvedValue({ payment: { pix_code: 'X' }, order: { ...baseOrder, amount_due: 30 } });

    render(<OrderDetailPage />);
    // Valor diferente do saldo mora atrás de "Outro valor"; o campo é de
    // dinheiro (dígitos viram centavos): 1500 = R$ 15,00.
    fireEvent.click(await screen.findByRole('button', { name: 'Outro valor' }));
    const input = screen.getByLabelText('Valor da cobrança') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1500' } });
    fireEvent.click(screen.getByRole('button', { name: /Gerar cobrança PIX de R\$\s*15,00/i }));

    await waitFor(() => expect(mockGeneratePayment).toHaveBeenCalledWith('o1', { amount: 15, payment_method: 'pix' }));
  });

  it('copia o código PIX para a área de transferência', async () => {
    const writeText = jest.fn();
    Object.assign(navigator, { clipboard: { writeText } });
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30, is_fully_paid: false });
    mockGeneratePayment.mockResolvedValue({ payment: { pix_code: 'COPIAME' }, order: { ...baseOrder, amount_due: 30 } });

    render(<OrderDetailPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Gerar cobrança PIX/i }));
    const copyBtn = await screen.findByRole('button', { name: /Copiar/i });
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith('COPIAME');
  });
});

describe('OrderDetailPage — Fase 3 (F4 lista de cobranças)', () => {
  it('renderiza todas as cobranças do pedido com valor e status', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30, is_fully_paid: false });
    const payments: Payment[] = [
      { id: 'p1', order: 'o1', gateway: 'mp', external_id: 'e1', amount: 20, status: 'completed', payment_method: 'pix', created_at: '', updated_at: '' },
      { id: 'p2', order: 'o1', gateway: 'mp', external_id: 'e2', amount: 30, status: 'pending', payment_method: 'pix', created_at: '', updated_at: '' },
    ];
    mockGetByOrder.mockResolvedValue(payments);

    render(<OrderDetailPage />);

    await screen.findByText('Pagamento');
    // Método e estado saem na MESMA linha ("PIX · Recebido"), uma linha por
    // cobrança. O vocabulário é o da COBRANÇA: ela fica `completed`
    // ("Recebido") enquanto o PEDIDO fica `paid` ("Pago") — reusar o mapa do
    // pedido aqui era o que exibia "completed" cru.
    expect(screen.getAllByText(/PIX/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Recebido/).length).toBeGreaterThanOrEqual(1);
    // 'Aguardando' e não 'Pendente': "Pendente" era o status do PEDIDO, num
    // cartão que agora mostra quanto falta receber — número, não rótulo.
    expect(screen.getAllByText(/Aguardando/).length).toBeGreaterThanOrEqual(1);
    // valores das cobranças aparecem
    const valores = screen.getAllByText((_, el) => {
      const t = el?.textContent?.replace(/\s/g, '');
      return t === 'R$20,00' || t === 'R$30,00';
    });
    expect(valores.length).toBeGreaterThanOrEqual(2);
  });
});

describe('OrderDetailPage — cobrança que caiu no fallback de link', () => {
  it('mostra o link de pagamento quando o backend devolve payment_url (sem PIX)', async () => {
    // Quando o MP recusa o PIX, o backend segue por Checkout Pro e devolve
    // `payment_url`/`init_point` — nunca `ticket_url`. Lendo só as chaves do
    // PIX, o painel mostrava uma caixa vazia e o operador ficava com um
    // "Aguardando" e nenhum link para mandar ao cliente (09/set).
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 20, amount_due: 30 });
    mockGeneratePayment.mockResolvedValue({
      payment: {
        payment_method: 'link',
        status: 'pending',
        payment_url: 'https://mp.com/checkout/abc',
        init_point: 'https://mp.com/checkout/abc',
        pix_fallback: true,
      },
      order: { ...baseOrder, amount_due: 30 },
    });

    render(<OrderDetailPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Gerar cobrança PIX/i }));

    const link = await screen.findByRole('link', { name: /Abrir link de pagamento/i });
    expect(link).toHaveAttribute('href', 'https://mp.com/checkout/abc');
  });
});

describe('OrderDetailPage — lista de cobranças', () => {
  it('dá o link da cobrança pendente na própria linha', async () => {
    // Sem isto o link só existia no instante em que a cobrança era gerada:
    // ao reabrir o pedido, a lista mostrava "Aguardando R$ 57,73" e o
    // operador não tinha o que mandar para o cliente.
    mockGetOrder.mockResolvedValue({ ...baseOrder, amount_paid: 0, amount_due: 57.73 });
    mockGetByOrder.mockResolvedValue([
      {
        id: 'p1', order: 'o1', gateway: '', external_id: 'pref-1',
        amount: 57.73, status: 'pending', payment_method: 'other',
        payment_url: 'https://mp.com/checkout/abc',
        created_at: '2026-09-09T14:18:00Z', updated_at: '2026-09-09T14:18:00Z',
      } as unknown as Payment,
    ]);

    render(<OrderDetailPage />);

    const link = await screen.findByRole('link', { name: /Abrir cobrança/i });
    expect(link).toHaveAttribute('href', 'https://mp.com/checkout/abc');
  });
});

describe('OrderDetailPage — de onde veio o desconto', () => {
  it('mostra o cupom aplicado e o cashback usado em linhas próprias', async () => {
    // O modal só mostrava "Desconto -R$ 12,00": o cupom e o saldo gasto
    // ficavam invisíveis, embora os dois já viessem do backend. O dono
    // abria o pedido e não tinha como saber por que o valor era aquele.
    mockGetOrder.mockResolvedValue({
      ...baseOrder,
      subtotal: 45.91,
      discount: 14.59,
      coupon_code: 'SALADA10',
      total: 31.32,
      metadata: { cashback_aplicado: 10 },
    });

    render(<OrderDetailPage />);

    expect(await screen.findByText(/SALADA10/)).toBeInTheDocument();
    expect(await screen.findByText(/Cashback usado/i)).toBeInTheDocument();
    // Valor com "R$" menor e sinal de menos tipográfico (redesign 14/12): o
    // texto vem em pedaços, então compara o conteúdo inteiro do elemento.
    const menosDez = (_: string, el: Element | null) =>
      (el?.textContent ?? '').replace(/\u2212/g, '-').replace(/\s/g, '') === '-R$10,00';
    expect((await screen.findAllByText(menosDez)).length).toBeGreaterThan(0);
  });

  it('diz quantos pedidos o cliente já fez', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, pedidos_do_cliente: 4 });
    render(<OrderDetailPage />);
    expect(await screen.findByText(/4º pedido na loja/i)).toBeInTheDocument();
  });

  it('não inventa histórico quando o backend não mandou a contagem', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder });
    render(<OrderDetailPage />);
    await screen.findByText('Falta receber').catch(() => null);
    expect(screen.queryByText(/pedido deste cliente/i)).not.toBeInTheDocument();
  });
});

/** Dono (06/10): pedido entregue pode ser cancelado — o cashback dele é estornado. */
// Desde o redesign (14/12) as duas moram no ⋯ do cabeçalho.
const abrirMaisAcoes = async () => fireEvent.click(await screen.findByRole('button', { name: 'Mais ações do pedido' }));

describe('OrderDetailPage — cancelar pedido entregue', () => {
  it.each(['delivered', 'completed'])('mostra "Cancelar pedido" para %s', async (status) => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, status, payment_status: 'paid' });
    render(<OrderDetailPage />);
    await abrirMaisAcoes();
    expect(screen.getByRole('menuitem', { name: 'Cancelar pedido' })).toBeInTheDocument();
  });

  it('pedido já cancelado não mostra', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, status: 'cancelled' });
    render(<OrderDetailPage />);
    await abrirMaisAcoes();
    expect(screen.getByRole('menuitem', { name: /fidelidade/i })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Cancelar pedido' })).not.toBeInTheDocument();
  });
});

const abrirMenu = async () => fireEvent.click(await screen.findByRole('button', { name: 'Outras vias de impressão' }));

describe('OrderDetailPage — imprimir pelo navegador usa o layout do servidor', () => {
  it('"Pedido completo" desenha as linhas do servidor para este pedido', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockPrevia.mockResolvedValue({ data: { linhas: [{ texto: 'COBRAR  R$ 50,00' }], colunas: 48 } });
    render(<OrderDetailPage />);
    await abrirMenu();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Pedido completo' })[1]);
    await waitFor(() => expect(mockPrintHtml).toHaveBeenCalled());
    expect(mockPrevia).toHaveBeenCalledWith('loja-1', undefined, { pedido_id: 'o1', template: 'kitchen_ticket' });
    expect(mockPrintHtml.mock.calls[0][0]).toContain('COBRAR  R$ 50,00');
    expect(mockPrintOrder).not.toHaveBeenCalled();
    expect(mockNoAgente).not.toHaveBeenCalled();
  });

  it('"Cozinha" manda o layout sem preços', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockGetLayout.mockResolvedValue({ data: { versao: 1, blocos: [{ id: 'totais', ligado: true }], separador: 'tracejado', colunas: 48, vias: 1, itens_grandes: false, precos_nos_itens: true, mensagem: '' } });
    mockPrevia.mockResolvedValue({ data: { linhas: [{ texto: '1 x Salada' }], colunas: 48 } });
    render(<OrderDetailPage />);
    await abrirMenu();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Cozinha (sem preços)' })[1]);
    await waitFor(() => expect(mockPrintHtml).toHaveBeenCalled());
    const layout = mockPrevia.mock.calls[0][1];
    expect(layout.precos_nos_itens).toBe(false);
    expect(layout.blocos[0].ligado).toBe(false);
  });

  it('servidor fora: cai no desenho antigo do navegador', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockPrevia.mockRejectedValue(new Error('502'));
    render(<OrderDetailPage />);
    await abrirMenu();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Preparo (montagem)' })[1]);
    await waitFor(() => expect(mockPrintOrder).toHaveBeenCalled());
    expect(mockPrintHtml).not.toHaveBeenCalled();
  });
});

describe('OrderDetailPage — Imprimir (print agent)', () => {
  it('o clique principal manda o pedido para a impressora da loja', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockNoAgente.mockResolvedValue({ data: { id: 'j1' } });
    render(<OrderDetailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimir' }));
    await waitFor(() => expect(mockNoAgente).toHaveBeenCalledWith('loja-1', 'o1', undefined));
    expect(mockPrintHtml).not.toHaveBeenCalled();
    expect(mockPrintOrder).not.toHaveBeenCalled();
  });

  it('cozinha e preparo também vão para a impressora pelo menu', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockNoAgente.mockResolvedValue({ data: { id: 'j1' } });
    render(<OrderDetailPage />);
    await abrirMenu();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Cozinha (sem preços)' })[0]);
    await waitFor(() => expect(mockNoAgente).toHaveBeenCalledWith('loja-1', 'o1', { cozinha: true }));
    await abrirMenu();
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Preparo (montagem)' })[0]);
    await waitFor(() => expect(mockNoAgente).toHaveBeenCalledWith('loja-1', 'o1', { template: 'prep_ticket' }));
  });

  it('sem impressora conectada, imprime pelo navegador', async () => {
    mockGetOrder.mockResolvedValue(baseOrder);
    mockNoAgente.mockRejectedValue({ response: { status: 409 } });
    mockPrevia.mockResolvedValue({ data: { linhas: [{ texto: 'X' }], colunas: 48 } });
    render(<OrderDetailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Imprimir' }));
    await waitFor(() => expect(mockPrintHtml).toHaveBeenCalled());
  });
});

describe('OrderDetailPage — negociação do iFood', () => {
  it('pedido do iFood mostra a negociação no topo', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, source: 'ifood' });
    render(<OrderDetailPage />);
    expect(await screen.findByTestId('negociacao-ifood')).toHaveTextContent('o1');
  });

  it('pedido do site não mostra', async () => {
    mockGetOrder.mockResolvedValue({ ...baseOrder, source: 'web' });
    render(<OrderDetailPage />);
    await screen.findByText('Maria Souza');
    expect(screen.queryByTestId('negociacao-ifood')).toBeNull();
  });
});
