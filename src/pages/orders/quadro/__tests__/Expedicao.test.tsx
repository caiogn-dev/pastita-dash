/**
 * Expedição: "o que sai agora, para onde e o que cobrar na porta".
 *
 * 14/12: PIX e cartão ainda não pagos apareciam como "Pago" em verde — o
 * rótulo só sabia "Cobrar" (dinheiro/maquininha) ou "Pago". Na porta, isso é
 * entregar pedido sem receber.
 */
import { render, screen, within } from '@testing-library/react';

import { Expedicao } from '../Expedicao';
import type { StoreOrder } from '../../../../services/storesApi';

const pedido = (extra: Record<string, unknown>): StoreOrder => ({
  id: 'x',
  order_number: 'IVO2612040010',
  status: 'confirmed',
  customer_name: 'Rafaela',
  total: 74.9,
  payment_status: 'paid',
  payment_method: 'pix',
  delivery_method: 'pickup',
  created_at: '2026-12-04T10:00:00-03:00',
  ...extra,
} as unknown as StoreOrder);

const montar = (pedidos: StoreOrder[]) => render(
  <Expedicao pedidos={pedidos} advancingId={null} onAdvance={jest.fn()} onPay={jest.fn()} onCancel={jest.fn()} onDetail={jest.fn()} />,
);

describe('Expedição — o que cobrar na porta', () => {
  it('PIX não pago não aparece como "Pago"', () => {
    montar([pedido({ id: 'a', payment_status: 'pending', payment_method: 'pix' })]);
    const cartao = screen.getByRole('listitem');
    expect(within(cartao).queryByText('Pago')).not.toBeInTheDocument();
    expect(within(cartao).getByText('Pendente').className).toContain('text-warning-token');
  });

  it('pago continua "Pago"; dinheiro a receber continua "Cobrar"', () => {
    montar([
      pedido({ id: 'a', customer_name: 'Ana' }),
      pedido({ id: 'b', customer_name: 'Bia', payment_status: 'pending', payment_method: 'cash', created_at: '2026-12-04T10:05:00-03:00' }),
    ]);
    const [ana, bia] = screen.getAllByRole('listitem');
    expect(within(ana).getByText('Pago')).toBeInTheDocument();
    expect(within(bia).getByText('Cobrar')).toBeInTheDocument();
  });

  it('o total não é empurrado para fora do cartão pela faixa de horário', () => {
    montar([pedido({ scheduled_date: '2026-12-04', scheduled_time: '14:26-15:26', total: 612.5 })]);
    const total = within(screen.getByRole('listitem')).getByText(/612,50/);
    expect(total.className).toContain('shrink-0');
    expect(within(screen.getByRole('listitem')).getByText('14:26–15:26').className).toContain('truncate');
  });
});
