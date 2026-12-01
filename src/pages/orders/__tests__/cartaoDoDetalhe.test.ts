import { cartaoDoDetalhe } from '../cartaoDoDetalhe';
import type { Order } from '../../../types';

// 01/12: editar o pedido no modal (nome, itens, frete) ou registrar pagamento
// mudava o detalhe, mas o cartão do quadro só recebia status/pagamento —
// total, nome e "Falta R$" ficavam velhos até o F5.
test('leva ao cartão tudo que o cartão mostra', () => {
  const o = {
    id: 'o1', status: 'confirmed', payment_status: 'partial', total: 50, subtotal: 45, delivery_fee: 5,
    discount: 0, customer_name: 'Ana Nova', customer_phone: '63999', items: [{ id: 'i' }],
    amount_paid: 20, amount_due: 30, payment_method: 'pix', delivery_method: 'delivery',
    scheduled_date: '2026-12-02', scheduled_time: '12:00', metadata: { a: 1 },
  } as unknown as Order;
  const p = cartaoDoDetalhe(o);
  expect(p).toMatchObject({
    status: 'confirmed', payment_status: 'partial', total: 50, customer_name: 'Ana Nova',
    customer_phone: '63999', amount_paid: 20, amount_due: 30, scheduled_time: '12:00',
  });
  expect(p.items).toHaveLength(1);
});

test('campo ausente no detalhe não apaga o do cartão', () => {
  const p = cartaoDoDetalhe({ id: 'o1', status: 'confirmed' } as unknown as Order);
  expect('total' in p).toBe(false);
});
