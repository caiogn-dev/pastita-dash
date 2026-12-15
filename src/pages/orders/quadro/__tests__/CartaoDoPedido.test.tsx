/**
 * O cartão do quadro como o dono pediu em 04/12: horário primeiro, número
 * curto, cancelar no "⋯", vermelho só depois da faixa e pagamento colorido
 * só quando pede ação.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';

import { CartaoDoPedido } from '../CartaoDoPedido';
import type { StoreOrder } from '../../../../services/storesApi';

const AGORA = new Date('2026-12-04T10:26:00-03:00');

const pedido = (extra: Partial<StoreOrder> & Record<string, unknown> = {}): StoreOrder => ({
  id: 'p1',
  order_number: 'IVO2612033615',
  status: 'confirmed',
  customer_name: 'Flavia Gomes',
  total: 612.5,
  payment_status: 'paid',
  payment_method: 'pix',
  delivery_method: 'pickup',
  created_at: '2026-12-03T09:00:00-03:00',
  confirmed_at: '2026-12-03T09:05:00-03:00',
  items: [{}, {}, {}, {}, {}],
  ...extra,
} as unknown as StoreOrder);

const acoes = () => ({
  onAdvance: jest.fn(),
  onPay: jest.fn(),
  onCancel: jest.fn(),
  onDetail: jest.fn(),
});

const cartao = (order: StoreOrder, props: Record<string, unknown> = {}) => {
  const a = acoes();
  render(<CartaoDoPedido order={order} advancing={false} cancelling={false} {...a} {...props} />);
  return { a, el: screen.getByRole('article') };
};

beforeEach(() => {
  jest.useFakeTimers({ now: AGORA, doNotFake: ['nextTick', 'setImmediate'] });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('cartão do quadro', () => {
  it('mostra o número curto, com o número inteiro só na dica', () => {
    const { el } = cartao(pedido());
    const numero = within(el).getByText('#3615');
    expect(numero).toHaveAttribute('title', 'Pedido IVO2612033615');
    expect(within(el).queryByText('#IVO2612033615')).not.toBeInTheDocument();
  });

  it('o horário vem primeiro e grande', () => {
    const { el } = cartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }));
    const horario = within(el).getByText('13:00–14:00');
    // 15/12 "Comanda": a hora na letra da comanda, maior que o nome.
    expect(horario.className).toContain('text-lg');
    expect(horario.className).toContain('font-display');
    expect(el.textContent?.indexOf('13:00–14:00')).toBeLessThan(el.textContent?.indexOf('Flavia Gomes') ?? 0);
  });

  it('cancelar não fica solto no cartão: mora no "⋯"', () => {
    const { a, el } = cartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }));
    expect(within(el).queryByRole('button', { name: /cancelar/i })).not.toBeInTheDocument();
    expect(within(el).getByRole('button', { name: /Preparar/ })).toBeInTheDocument();

    fireEvent.click(within(el).getByRole('button', { name: 'Ações do pedido 3615' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancelar pedido' }));
    expect(a.onCancel).toHaveBeenCalledTimes(1);
    expect(a.onDetail).not.toHaveBeenCalled();
  });

  it('PIX não pago: o botão diz o que falta e o "⋯" continua lá para cancelar', () => {
    const { a, el } = cartao(pedido({ status: 'pending', payment_status: 'pending', payment_method: 'pix' }));
    fireEvent.click(within(el).getByRole('button', { name: 'Falta o PIX' }));
    expect(a.onDetail).toHaveBeenCalledTimes(1);

    fireEvent.click(within(el).getByRole('button', { name: 'Ações do pedido 3615' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancelar pedido' }));
    expect(a.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('vermelho só depois da faixa', () => {
  it('encomenda das 13h às 10h26 não é vermelha, por mais que esteja no quadro desde ontem', () => {
    const { el } = cartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }));
    expect(el).toHaveAttribute('data-urgencia', 'ok');
    expect(within(el).getByTestId('prazo-do-cartao')).toHaveTextContent('em 2h34');
    expect(el.innerHTML).not.toContain('text-danger-token');
  });

  it('a mesma encomenda adiantada para preparo continua sem vermelho', () => {
    const { el } = cartao(pedido({
      status: 'preparing',
      preparing_at: '2026-12-04T09:00:00-03:00',
      prep_due_at: '2026-12-04T09:30:00-03:00',
      scheduled_date: '2026-12-04',
      scheduled_time: '13:00-14:00',
    }));
    expect(el).toHaveAttribute('data-urgencia', 'ok');
  });

  it('depois do fim da faixa, vermelho e o quanto passou', () => {
    const { el } = cartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '09:00-10:00' }));
    expect(el).toHaveAttribute('data-urgencia', 'critical');
    const prazo = within(el).getByTestId('prazo-do-cartao');
    expect(prazo).toHaveTextContent('atrasado 26 min');
    expect(prazo.className).toContain('text-danger-token');
  });
});

describe('pagamento colorido só quando pede ação', () => {
  it('pago fica neutro', () => {
    const { el } = cartao(pedido({ payment_status: 'paid' }));
    const pag = within(el).getByTestId('pagamento-do-cartao');
    expect(pag.className).toContain('text-fg-muted-token');
    expect(pag.className).not.toContain('text-success-token');
  });

  it('a cobrar na entrega ganha cor', () => {
    const { el } = cartao(pedido({ payment_status: 'pending', payment_method: 'cash' }));
    expect(within(el).getByTestId('pagamento-do-cartao').className).toContain('text-warning-token');
  });
});

describe('na agenda', () => {
  it('encomenda de amanhã não ganha "Preparar" — só a faixa e o "⋯"', () => {
    const { el } = cartao(pedido({ scheduled_date: '2026-12-05', scheduled_time: '11:00-12:00' }), { naAgenda: true });
    expect(within(el).queryByRole('button', { name: /Preparar/ })).not.toBeInTheDocument();
    expect(within(el).getByText('11:00–12:00')).toBeInTheDocument();
    expect(within(el).queryByTestId('prazo-do-cartao')).not.toBeInTheDocument();
    expect(within(el).getByRole('button', { name: 'Ações do pedido 3615' })).toBeInTheDocument();
  });

  it('encomenda de amanhã ainda não aceita mantém o "Confirmar" — aceitar é trabalho de hoje', () => {
    const { el } = cartao(pedido({ status: 'pending', payment_method: 'cash', payment_status: 'pending', scheduled_date: '2026-12-05' }), { naAgenda: true });
    expect(within(el).getByRole('button', { name: /Confirmar/ })).toBeInTheDocument();
  });
});
