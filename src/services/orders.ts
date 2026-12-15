import api, { normalizePaginatedEnvelope } from './api';
import { Order, OrderEvent, CreateOrder, OrderAdjustPayload, PaginatedResponse } from '../types';

/** Resposta de `POST /orders/{id}/recalcular-fidelidade/`. */
export interface RecalculoFidelidade {
  before: number;
  after: number;
  delta: number;
  changed: boolean;
  reason: string;
}

/**
 * Estado fiscal do pedido. `status: null` = ainda não emitiu — resposta
 * legítima, não erro: o painel pergunta isso de todo pedido.
 */
export interface NotaFiscal {
  id: string | null;
  status: 'pending' | 'authorized' | 'rejected' | 'cancelled' | 'error' | null;
  /** 65 = NFC-e (consumidor final); 55 = NF-e (venda a empresa). */
  modelo: '65' | '55' | null;
  provider?: string;
  chave_acesso?: string;
  numero?: string;
  serie?: string;
  qrcode_url?: string;
  danfe_url?: string;
  xml_url?: string;
  error_message?: string;
  created_at?: string;
}

/**
 * `GET /orders/{id}/nfce/`. Um pedido pode ter NFC-e e NF-e ao mesmo tempo —
 * são documentos diferentes, não versões da mesma nota.
 */
export interface EstadoFiscalDoPedido {
  /** Loja com emissão configurada e ligada. Falso = não mostrar nada. */
  habilitado: boolean;
  documentos: NotaFiscal[];
}

/**
 * Orders Service - API V2
 * 
 * ATUALIZADO: Endpoint migrado de /commerce/ para /stores/ (2026-03-04)
 */

const getBaseUrl = (storeSlug?: string) => {
  if (storeSlug) {
    return `/stores/${storeSlug}/orders`;
  }
  return '/stores/orders';
};

const toNumber = (value: number | string | null | undefined) => {
  if (value === null || value === undefined) return 0;
  return typeof value === 'string' ? Number(value) : value;
};

const normalizeOrder = (order: Order): Order => ({
  ...order,
  subtotal: toNumber(order.subtotal),
  discount: toNumber(order.discount),
  delivery_fee: order.delivery_fee !== undefined && order.delivery_fee !== null
    ? toNumber(order.delivery_fee)
    : order.delivery_fee,
  tax: toNumber(order.tax),
  total: toNumber(order.total),
  amount_paid: order.amount_paid !== undefined && order.amount_paid !== null
    ? toNumber(order.amount_paid)
    : order.amount_paid,
  amount_due: order.amount_due !== undefined && order.amount_due !== null
    ? toNumber(order.amount_due)
    : order.amount_due,
  items_count: order.items_count ?? order.items?.length ?? 0,
});

export interface CalculatedDeliveryFee {
  fee: number;
  /** Ponto usado na cotação — o servidor resolve link curto do Maps que o navegador não segue. */
  lat?: number | null;
  lng?: number | null;
  distance_km?: number | null;
  duration_minutes?: number | null;
  is_within_area?: boolean;
  zone?: {
    id?: string | null;
    name?: string | null;
    min_distance?: number | null;
    max_distance?: number | null;
  } | null;
  message?: string;
  polyline?: string;
  error?: string;
}

export const ordersService = {
  getOrders: async (
    params?: Record<string, string | number | undefined> & { store_slug?: string }
  ): Promise<PaginatedResponse<Order>> => {
    const storeSlug = params?.store_slug;
    const { store_slug: _store_slug, ...apiParams } = params || {};
    const response = await api.get<PaginatedResponse<Order>>(`${getBaseUrl(storeSlug)}/`, { params: apiParams });
    const page = normalizePaginatedEnvelope<Order>(response.data);
    return { ...page, results: page.results.map(normalizeOrder) };
  },

  getOrder: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.get<Order>(`${getBaseUrl(storeSlug)}/${id}/`);
    return normalizeOrder(response.data);
  },

  createOrder: async (data: CreateOrder): Promise<Order> => {
    // Dashboard/admin order creation uses nested router: /stores/{store_pk}/orders/
    // Storefront checkout uses /stores/{slug}/checkout/, not /stores/{slug}/orders/.
    const storeId = data.store;
    if (!storeId) throw new Error('store field is required');
    const response = await api.post<Order>(`/stores/${storeId}/orders/`, data);
    return normalizeOrder(response.data);
  },

  calculateDeliveryFee: async (
    storeSlug: string,
    address: string,
    coords?: { lat: number; lng: number } | null,
  ): Promise<CalculatedDeliveryFee> => {
    // Coordenadas (do pin do WhatsApp / link do Maps) calculam por distância
    // real; sem elas, o backend geocodifica o texto. O endpoint aceita os dois.
    const payload = coords ? { lat: coords.lat, lng: coords.lng } : { address };
    const response = await api.post<CalculatedDeliveryFee>(`/stores/${storeSlug}/delivery-fee/`, payload);
    return {
      ...response.data,
      fee: toNumber(response.data.fee),
      distance_km: response.data.distance_km !== undefined && response.data.distance_km !== null
        ? toNumber(response.data.distance_km)
        : response.data.distance_km,
      duration_minutes: response.data.duration_minutes !== undefined && response.data.duration_minutes !== null
        ? toNumber(response.data.duration_minutes)
        : response.data.duration_minutes,
    };
  },

  /** Última localização (pin) que o cliente enviou no WhatsApp — para reusar no
   *  cálculo de rota / criação de pedido sem redigitar. Passe conversationId
   *  (inbox) ou phone (PDV). Retorna null quando não há pin compartilhado. */
  /** Faixas de agendamento da loja — as mesmas que o cardápio oferece. */
  /**
   * Confere o cupom no servidor (mesma conta do checkout). Devolve o desconto
   * em reais ou o motivo da recusa — o pedido só leva cupom que passou aqui.
   */
  validarCupom: async (
    storeSlug: string, codigo: string, subtotal: number, telefone?: string,
  ): Promise<{ valido: true; codigo: string; desconto: number } | { valido: false; erro: string }> => {
    const { data } = await api.post<{ valid: boolean; error?: string; coupon?: { code: string; calculated_discount: string } }>(
      `/stores/${storeSlug}/validate-coupon/`,
      { code: codigo, subtotal, ...(telefone ? { customer_phone: telefone } : {}) },
    );
    if (!data.valid || !data.coupon) return { valido: false, erro: data.error || 'Cupom inválido' };
    return { valido: true, codigo: data.coupon.code, desconto: Number(data.coupon.calculated_discount) || 0 };
  },

  agendaDaLoja: async (storeSlug: string): Promise<{ data: string; faixas: string[] }[]> => {
    const { data } = await api.get(`/public/${storeSlug}/availability/`);
    return data?.agendamento?.dias ?? [];
  },

  /**
   * Nome do lugar a partir da coordenada.
   *
   * Serve para o operador VER o endereço em vez do link que ele colou. Devolve
   * null quando não dá — o texto original é melhor que campo vazio.
   */
  nomeDoLugar: async (lat: number, lng: number): Promise<string | null> => {
    try {
      const { data } = await api.get<{
        street?: string; number?: string; neighborhood?: string;
        city?: string; state_code?: string; state?: string;
      }>('/maps/reverse-geocode/', { params: { lat, lng } });
      const uf = data.state_code || data.state || '';
      const inicio = [data.street, data.number].filter(Boolean).join(', ');
      const comBairro = [inicio, data.neighborhood].filter(Boolean).join(' — ');
      const local = data.city && uf ? `${data.city}-${uf}` : (data.city || uf);
      const texto = [comBairro, local].filter(Boolean).join(', ');
      return texto || null;
    } catch {
      return null;
    }
  },

  getSharedLocation: async (
    storeSlug: string,
    by: { conversationId?: string; phone?: string },
  ): Promise<{ lat: number; lng: number; name?: string; address?: string } | null> => {
    const params = by.conversationId ? { conversation: by.conversationId } : { phone: by.phone || '' };
    const response = await api.get<{ location: { lat: number; lng: number; name?: string; address?: string } | null }>(
      `/stores/${storeSlug}/shared-location/`, { params },
    );
    return response.data?.location ?? null;
  },

  updateOrder: async (id: string, data: Partial<Order>, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, data);
    return normalizeOrder(response.data);
  },

  /**
   * Liga/desliga as mensagens automáticas de WhatsApp deste pedido (balcão).
   * O backend grava em metadata.suppress_notifications e as tasks de
   * notificação pulam o pedido enquanto a flag estiver ativa.
   */
  setSuppressNotifications: async (id: string, suppress: boolean, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, {
      suppress_notifications: suppress,
    });
    return normalizeOrder(response.data);
  },

  /**
   * Recalcula os selos de fidelidade deste pedido pelas regras atuais.
   *
   * O crédito é uma fotografia tirada na entrega: corrigir os "selos por
   * unidade" de um produto depois da venda não mexe nos pedidos antigos.
   * Este é o único caminho para acertar um pedido já creditado.
   */
  recalcularFidelidade: async (
    id: string,
    storeSlug?: string,
  ): Promise<RecalculoFidelidade> => {
    const response = await api.post<RecalculoFidelidade>(
      `${getBaseUrl(storeSlug)}/${id}/recalcular-fidelidade/`,
    );
    return response.data;
  },

  /**
   * NFC-e do pedido. A emissão é manual: nota sai por decisão do operador,
   * nunca sozinha — nota errada só se cancela em até 30 minutos.
   */
  consultarNfce: async (id: string, storeSlug?: string): Promise<EstadoFiscalDoPedido> => {
    const response = await api.get<EstadoFiscalDoPedido>(`${getBaseUrl(storeSlug)}/${id}/nfce/`);
    return response.data;
  },

  emitirNfce: async (
    id: string,
    opcoes: { modelo?: '65' | '55'; cpf?: string } = {},
    storeSlug?: string,
  ): Promise<NotaFiscal> => {
    const response = await api.post<NotaFiscal>(`${getBaseUrl(storeSlug)}/${id}/emit_nfce/`, {
      modelo: opcoes.modelo ?? '65',
      ...(opcoes.cpf ? { cpf: opcoes.cpf } : {}),
    });
    return response.data;
  },

  cancelarNfce: async (
    id: string,
    justificativa: string,
    modelo: '65' | '55' = '65',
    storeSlug?: string,
  ): Promise<NotaFiscal> => {
    const response = await api.post<NotaFiscal>(
      `${getBaseUrl(storeSlug)}/${id}/cancel_nfce/`,
      { justificativa, modelo },
    );
    return response.data;
  },

  adjustOrder: async (id: string, payload: OrderAdjustPayload, storeSlug?: string): Promise<Order> => {
    const response = await api.post<Order>(`${getBaseUrl(storeSlug)}/${id}/adjust/`, payload);
    return normalizeOrder(response.data);
  },

  deleteOrder: async (id: string, storeSlug?: string): Promise<void> => {
    await api.delete(`${getBaseUrl(storeSlug)}/${id}/`);
  },

  // Métodos de compatibilidade legado
  confirmOrder: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, { status: 'confirmed' });
    return normalizeOrder(response.data);
  },

  startPreparing: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, { status: 'preparing' });
    return normalizeOrder(response.data);
  },

  markReady: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, { status: 'ready' });
    return normalizeOrder(response.data);
  },

  markOutForDelivery: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, { status: 'out_for_delivery' });
    return normalizeOrder(response.data);
  },

  deliverOrder: async (id: string, storeSlug?: string): Promise<Order> => {
    const response = await api.patch<Order>(`${getBaseUrl(storeSlug)}/${id}/`, { status: 'delivered' });
    return normalizeOrder(response.data);
  },

  cancelOrder: async (id: string, storeSlug?: string, reason?: string): Promise<Order> => {
    // POST /cancel/ (não PATCH status): só o endpoint dedicado estorna estoque.
    const response = await api.post<Order>(`${getBaseUrl(storeSlug)}/${id}/cancel/`, { reason: reason ?? '' });
    return normalizeOrder(response.data);
  },

  markPaid: async (id: string, storeSlug?: string): Promise<Order> => {
    // POST /mark_paid/ (não PATCH payment_status): só o endpoint dedicado barra
    // PIX vencido, trava a linha contra clique duplo, credita a fidelidade e
    // avisa o painel em tempo real. O PATCH gravava o campo e pulava tudo isso.
    const response = await api.post<Order>(`${getBaseUrl(storeSlug)}/${id}/mark_paid/`, {});
    return normalizeOrder(response.data);
  },

  getByCustomer: async (customerId: string, storeSlug?: string): Promise<Order[]> => {
    const response = await api.get<PaginatedResponse<Order> | Order[]>(`${getBaseUrl(storeSlug)}/`, { params: { customer: customerId } });
    return normalizePaginatedEnvelope<Order>(response.data).results.map(normalizeOrder);
  },

  /** `reason` só vale ao cancelar: vira `cancel_reason` no pedido. */
  updateStatus: async (id: string, status: string, storeSlug?: string, reason?: string): Promise<Order> => {
    const response = await api.post<Order>(
      `${getBaseUrl(storeSlug)}/${id}/update_status/`,
      reason ? { status, reason } : { status },
    );
    return normalizeOrder(response.data);
  },

  getPaymentStatus: async (id: string): Promise<{ status: string; payment_url?: string }> => {
    const response = await api.get(`/stores/orders/${id}/payment-status/`);
    return response.data;
  },

  /**
   * Gera uma cobrança PIX para o pedido (Fase 3 — link de pagamento).
   * Rota SLUG, igual ao adjust. `amount` é opcional: quando omitido o backend
   * cobra o `amount_due` (saldo faltante), NÃO o total.
   */
  generatePayment: async (
    orderId: string,
    options?: { amount?: number; payment_method?: string },
    storeSlug?: string,
  ): Promise<{ payment: Record<string, unknown>; order: Order }> => {
    const body: Record<string, unknown> = {};
    if (options?.amount !== undefined) body.amount = options.amount;
    if (options?.payment_method) body.payment_method = options.payment_method;
    const response = await api.post(`${getBaseUrl(storeSlug)}/${orderId}/generate_payment/`, body);
    return { ...response.data, order: normalizeOrder(response.data.order) };
  },

  /**
   * Registra dinheiro recebido fora do sistema (espécie, maquininha, PIX direto).
   * `amount` omitido = o que falta. `idempotency_key` é gerada UMA vez por
   * abertura do modal: duplo clique devolve o mesmo registro, não dois.
   */
  registrarPagamento: async (
    orderId: string,
    body: { payment_method: string; amount?: number; idempotency_key: string; observacao?: string },
    storeSlug?: string,
  ): Promise<{ order: Order; payment: Record<string, unknown> }> => {
    const response = await api.post(`${getBaseUrl(storeSlug)}/${orderId}/registrar-pagamento/`, body);
    return { ...response.data, order: normalizeOrder(response.data.order) };
  },

  /**
   * Tira um pagamento LANÇADO À MÃO. Nada é apagado: a cobrança vira
   * `cancelled` com quem desfez, e o pedido volta ao que sobrou de cobrança
   * (rótulo, forma de pagamento). Cobrança do gateway o servidor recusa.
   */
  desfazerPagamento: async (
    orderId: string,
    paymentId: string,
    storeSlug?: string,
  ): Promise<{ order: Order; payment: Record<string, unknown> }> => {
    const response = await api.post(`${getBaseUrl(storeSlug)}/${orderId}/desfazer-pagamento/`, { payment_id: paymentId });
    return { ...response.data, order: normalizeOrder(response.data.order) };
  },

  addEvent: async (orderId: string, event: { type: string; description: string }, storeSlug?: string): Promise<OrderEvent> => {
    const response = await api.post<OrderEvent>(`${getBaseUrl(storeSlug)}/${orderId}/events/`, event);
    return response.data;
  },

  getEvents: async (orderId: string, storeSlug?: string): Promise<OrderEvent[]> => {
    const response = await api.get<OrderEvent[]>(`${getBaseUrl(storeSlug)}/${orderId}/events/`);
    return response.data;
  },

  exportOrders: async (params?: Record<string, string> & { store_slug?: string }): Promise<Blob> => {
    const storeSlug = params?.store_slug;
    const { store_slug: _store_slug, ...apiParams } = params || {};
    const response = await api.get(`${getBaseUrl(storeSlug)}/export/`, {
      params: apiParams,
      responseType: 'blob',
    });
    return response.data;
  },

  getStats: async (params?: Record<string, string> & { store_slug?: string }): Promise<{
    total: number;
    pending: number;
    confirmed: number;
    delivered: number;
    cancelled: number;
    revenue: number;
  }> => {
    const storeSlug = params?.store_slug;
    const { store_slug: _store_slug, ...apiParams } = params || {};
    const response = await api.get(`${getBaseUrl(storeSlug)}/stats/`, { params: apiParams });
    return response.data;
  },
};

export default ordersService;
