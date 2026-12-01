import type { Order } from '../../types';
import type { StoreOrder } from '../../services/storesApi';

// Campos que o cartão do quadro mostra ou usa (total, nome, "Falta R$",
// agendamento…). O detalhe do pedido é rebuscado depois de cada ação; isto
// copia para o cartão o que mudou, sem F5 (01/12).
const CAMPOS = [
  'status', 'payment_status', 'total', 'subtotal', 'delivery_fee', 'discount',
  'customer_name', 'customer_phone', 'items', 'amount_paid', 'amount_due',
  'payment_method', 'delivery_method', 'scheduled_date', 'scheduled_time', 'metadata',
] as const;

export function cartaoDoDetalhe(o: Order): Partial<StoreOrder> {
  const fonte = o as unknown as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const k of CAMPOS) if (fonte[k] !== undefined) patch[k] = fonte[k];
  return patch as Partial<StoreOrder>;
}
