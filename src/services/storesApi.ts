/**
 * Stores API Service
 * Comprehensive API for multi-store management
 */
import api from './api';
import logger from './logger';
import type { DeliveryAddress } from '../types';
import { slugify } from '../utils/texto';

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Normaliza respostas paginadas do backend.
 * O DRF pode retornar {count, next, previous, results} ou um array direto.
 */
function normalizePaginatedResponse<T>(data: unknown): PaginatedResponse<T> {
  if (Array.isArray(data)) {
    return {
      count: data.length,
      next: null,
      previous: null,
      results: data,
    };
  }
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    return {
      count: (d.count as number) || 0,
      next: (d.next as string | null) || null,
      previous: (d.previous as string | null) || null,
      results: Array.isArray(d.results) ? (d.results as T[]) : [],
    };
  }
  return { count: 0, next: null, previous: null, results: [] };
}

// =============================================================================
// TYPES
// =============================================================================

export interface Store {
  id: string;
  name: string;
  slug: string;
  description: string;
  store_type: 'food' | 'retail' | 'services' | 'digital' | 'other';
  status: 'active' | 'inactive' | 'suspended' | 'pending';
  logo?: string;
  logo_url?: string;
  banner?: string;
  banner_url?: string;
  primary_color: string;
  secondary_color: string;
  /** Slug do template de cardápio. Os valores válidos vêm de
   *  `GET /stores/templates/` (derivado de `Store.StoreTemplate` no server2) —
   *  uma união escrita aqui obrigaria deploy do painel a cada template novo, e
   *  foi assim que o `banquete` ficou invisível na tela de aparência. */
  template: string;
  tagline: string;
  custom_domain: string | null;
  email: string;
  phone: string;
  whatsapp_number: string;
  address: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  latitude?: number;
  longitude?: number;
  currency: string;
  timezone: string;
  tax_rate: number;
  delivery_enabled: boolean;
  pickup_enabled: boolean;
  min_order_value: number;
  free_delivery_threshold?: number;
  default_delivery_fee: number;
  /** Tempo padrão de preparo (min). 0 = loja sem previsão. */
  default_prep_minutes?: number;
  /** Prazo de entrega que o cliente vê ("30–45 min"). 0 no máximo = não mostra. */
  prazo_entrega_min?: number;
  prazo_entrega_max?: number;
  operating_hours: Record<string, { open: string; close: string; is_open: boolean }>;
  is_open: boolean;
  owner: number;
  /** Dono pelo cadastro ou Dono na equipe (o servidor decide). */
  sou_dono?: boolean;
  metadata: Record<string, unknown>;
  /** Checkout pergunta "qual a ocasião?" (lido/gravado por campo próprio). */
  perguntar_ocasiao?: boolean;
  integrations_count: number;
  /** A loja tem conta de WhatsApp CONECTADA — não é o número digitado. */
  whatsapp_conectado: boolean;
  products_count: number;
  orders_count: number;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreInput {
  name: string;
  slug: string;
  description?: string;
  store_type?: string;
  email?: string;
  phone?: string;
  whatsapp_number?: string;
  address?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  currency?: string;
  timezone?: string;
  delivery_enabled?: boolean;
  pickup_enabled?: boolean;
  min_order_value?: number;
  default_delivery_fee?: number;
  default_prep_minutes?: number;
  /** Prazo de entrega que o cliente vê ("30–45 min"). 0 no máximo = não mostra. */
  prazo_entrega_min?: number;
  prazo_entrega_max?: number;
  metadata?: Record<string, unknown>;
  operating_hours?: Record<string, { open: string; close: string; is_open: boolean }>;
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string;
  /** Slug do template — validado pelo backend, não por união fechada aqui. */
  template?: string;
  tagline?: string;
  custom_domain?: string | null;
}

export interface StoreMetaTracking {
  meta_pixel_id: string;
  meta_pixel_enabled: boolean;
  meta_capi_enabled: boolean;
  meta_capi_access_token?: string;
  meta_capi_token_configured: boolean;
  meta_capi_test_event_code: string;
  clarity_id: string;
  clarity_enabled: boolean;
}

export interface StoreIntegration {
  id: string;
  store: string;
  integration_type: 'whatsapp' | 'instagram' | 'facebook' | 'twitter' | 'telegram' | 'mercadopago' | 'stripe' | 'email' | 'webhook';
  integration_type_display: string;
  name: string;
  status: 'active' | 'inactive' | 'error' | 'pending';
  status_display: string;
  masked_api_key: string;
  masked_access_token: string;
  external_id: string;
  phone_number_id: string;
  waba_id: string;
  webhook_url: string;
  webhook_verify_token: string;
  settings: Record<string, unknown>;
  token_expires_at?: string;
  last_error: string;
  last_error_at?: string;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreIntegrationInput {
  store: string;
  integration_type: string;
  name: string;
  api_key?: string;
  api_secret?: string;
  access_token?: string;
  refresh_token?: string;
  external_id?: string;
  phone_number_id?: string;
  waba_id?: string;
  webhook_url?: string;
  webhook_secret?: string;
  webhook_verify_token?: string;
  settings?: Record<string, unknown>;
}

export interface StoreWebhook {
  id: string;
  store: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  headers: Record<string, string>;
  max_retries: number;
  retry_delay: number;
  total_calls: number;
  successful_calls: number;
  failed_calls: number;
  last_called_at?: string;
  last_success_at?: string;
  last_failure_at?: string;
  last_error: string;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreCategory {
  id: string;
  store: string;
  name: string;
  slug: string;
  description: string;
  /** Selo de prazo/urgência no cardápio ("Pedidos até dia 15/12"), até 80 caracteres. */
  aviso?: string;
  image?: string;
  image_url?: string;
  parent?: string | null;
  children: StoreCategory[];
  sort_order: number;
  is_active: boolean;
  products_count: number;
  // Montador ("monte o seu"): quais passos a loja pede e como. Antes isso vivia
  // cravado no codigo do storefront, com os quatro passos da Ce Saladas.
  // `builder_step_order` vazio = a categoria nao participa do montador.
  builder_step_order?: number | null;
  builder_max_selections?: number;
  builder_required?: boolean;
  builder_included?: boolean;
  builder_expand_variants?: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreCategoryInput {
  store: string;
  name: string;
  slug?: string;
  description?: string;
  aviso?: string;
  image?: File | null;
  parent?: string | null;
  sort_order?: number;
  is_active?: boolean;
}

export interface CustomField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'multiselect' | 'boolean' | 'textarea' | 'date' | 'color';
  required?: boolean;
  placeholder?: string;
  default_value?: string | number | boolean;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
}

export interface StoreProductVariant {
  id: string;
  product: string;
  name: string;
  sku: string;
  barcode: string;
  price?: number;
  compare_at_price?: number;
  effective_price: string;
  stock_quantity: number;
  options: Record<string, string>;
  image?: string;
  image_url?: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StoreProduct {
  id: string;
  store: string;
  category?: string;
  category_name?: string;
  product_type?: string | null;
  product_type_name?: string;
  product_type_slug?: string;
  type_attributes?: Record<string, unknown>;
  name: string;
  slug: string;
  description: string;
  short_description: string;
  sku: string;
  barcode: string;
  price: number;
  compare_at_price?: number;
  /** Promoção que se repete toda semana: preço menor válido só num dia.
   *  O `price` NUNCA é alterado — o sistema decide na leitura. */
  promo_price?: number | null;
  /** 0=segunda … 6=domingo, igual a `datetime.weekday()` no backend. */
  promo_weekday?: number | null;
  /** Dia/horário de venda, só retirada, mínimo/máximo por pedido. {} = sem regra. */
  regras_de_venda?: import('../pages/products/regrasDeVenda').RegrasDeVenda;
  /** Preço que o cliente paga HOJE — o backend já aplicou a regra do dia.
   *  Quem MOSTRA ou COBRA preço lê daqui, não de `price`. */
  preco_vigente?: number | string | null;
  em_promocao?: boolean;
  cost_price?: number;
  is_on_sale: boolean;
  discount_percentage: number;
  track_stock: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
  allow_backorder: boolean;
  pausar_ao_zerar?: boolean;
  is_brinde?: boolean;
  is_low_stock: boolean;
  is_in_stock: boolean;
  paused_until?: string | null;
  is_paused?: boolean;
  status: 'active' | 'inactive' | 'out_of_stock' | 'discontinued' | 'draft';
  featured: boolean;
  main_image?: string;
  main_image_url?: string;
  images: string[];
  meta_title: string;
  meta_description: string;
  weight?: number;
  weight_unit: string;
  dimensions: { length?: number; width?: number; height?: number };
  attributes: Record<string, unknown>;
  tags: string[];
  sort_order: number;
  view_count: number;
  sold_count: number;
  variants: StoreProductVariant[];
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreProductInput {
  store: string;
  category?: string | null;
  product_type?: string | null;
  type_attributes?: Record<string, unknown>;
  name: string;
  slug?: string;
  description?: string;
  short_description?: string;
  sku?: string;
  barcode?: string;
  price: number;
  compare_at_price?: number;
  /** Promoção que se repete toda semana: preço menor válido só num dia.
   *  O `price` NUNCA é alterado — o sistema decide na leitura. */
  promo_price?: number | null;
  /** 0=segunda … 6=domingo, igual a `datetime.weekday()` no backend. */
  promo_weekday?: number | null;
  /** Dia/horário de venda, só retirada, mínimo/máximo por pedido. {} = sem regra. */
  regras_de_venda?: import('../pages/products/regrasDeVenda').RegrasDeVenda;
  /** Preço que o cliente paga HOJE — o backend já aplicou a regra do dia.
   *  Quem MOSTRA ou COBRA preço lê daqui, não de `price`. */
  preco_vigente?: number | string | null;
  em_promocao?: boolean;
  cost_price?: number;
  track_stock?: boolean;
  stock_quantity?: number;
  low_stock_threshold?: number;
  allow_backorder?: boolean;
  pausar_ao_zerar?: boolean;
  is_brinde?: boolean;
  status?: string;
  featured?: boolean;
  main_image?: File | null;
  main_image_url?: string;
  images?: string[];
  meta_title?: string;
  meta_description?: string;
  weight?: number;
  weight_unit?: string;
  dimensions?: { length?: number; width?: number; height?: number };
  attributes?: Record<string, unknown>;
  tags?: string[];
  sort_order?: number;
}

export interface StoreOrderItem {
  id: string;
  product?: string;
  variant?: string;
  product_name: string;
  variant_name: string;
  sku: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  options: Record<string, unknown>;
  notes: string;
  created_at: string;
}

export interface StoreOrderComboSelectedItem {
  group_name?: string;
  product_name?: string;
  variant_name?: string;
  quantity?: number;
}

export interface StoreOrderComboItemLite {
  id: string;
  combo_name: string;
  order_item?: string;
  quantity: number;
  selected_variants_data?: StoreOrderComboSelectedItem[];
}

export interface StoreOrder {
  id: string;
  store: string;
  order_number: string;
  customer?: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  status_display: string;
  payment_status: string;
  payment_status_display: string;
  /** Recebido por cobrança (derivado no backend). */
  amount_paid?: number;
  /** Quanto falta receber (respeita o rótulo `paid` do dinheiro na mão). */
  amount_due?: number;
  subtotal: number;
  discount: number;
  coupon_code: string;
  tax: number;
  delivery_fee: number;
  total: number;
  payment_method: string;
  payment_id: string;
  payment_preference_id: string;
  pix_code: string;
  pix_qr_code: string;
  /** Troco do dinheiro: null = ninguém perguntou, 0 = não precisa, > 0 = troco para. */
  change_for?: number | string | null;
  /** Quanto o entregador leva (change_for - total). null quando não informado. */
  change_due?: number | string | null;
  /** Minutos de preparo fotografados da loja ao entrar em preparo. */
  prep_minutes?: number | null;
  /** Previsão de pronto (preparing_at + prep_minutes). null sem previsão. */
  prep_due_at?: string | null;
  delivery_method: 'delivery' | 'pickup' | 'digital';
  delivery_method_display: string;
  delivery_address: DeliveryAddress;
  delivery_notes: string;
  delivery_provider?: 'none' | 'toca' | 'uber';
  scheduled_date?: string;
  scheduled_time: string;
  tracking_code: string;
  tracking_url: string;
  carrier: string;
  customer_notes: string;
  internal_notes: string;
  /** Canal de origem: web, whatsapp, pdv, instagram. */
  source?: string;
  confirmed_at?: string;
  preparing_at?: string;
  ready_at?: string;
  out_for_delivery_at?: string;
  picked_up_at?: string;
  refunded_at?: string;
  paid_at?: string;
  shipped_at?: string;
  delivered_at?: string;
  cancelled_at?: string;
  items: StoreOrderItem[];
  combo_items?: StoreOrderComboItemLite[];
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreCustomerAddress {
  id?: string;
  label?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  reference?: string;
  is_default?: boolean;
}

export interface StoreCustomer {
  id: string;
  store: string;
  user: number;
  user_email: string;
  user_name: string;
  phone: string;
  whatsapp: string;
  email?: string;
  tipo_pessoa?: 'pf' | 'pj';
  /** CPF ou CNPJ, só dígitos. */
  documento?: string;
  razao_social?: string;
  nome_fantasia?: string;
  inscricao_estadual?: string;
  instagram: string;
  twitter: string;
  facebook: string;
  addresses: Array<Record<string, string>>;
  address_list?: StoreCustomerAddress[];
  default_address_index: number;
  default_address?: Record<string, string>;
  total_orders: number;
  total_spent: number;
  last_order_at?: string;
  /**
   * Campos DERIVADOS dos pedidos, não dos contadores gravados por signal.
   *
   * `total_spent` / `total_orders` divergem: em 07/ago/2026, 12 dos 78
   * clientes da Cê Saladas estavam errados (R$ 2.726,01 na lista contra
   * R$ 2.613,21 nos pedidos). Estes vêm do mesmo núcleo que produz o
   * faturamento, então a lista e o relatório contam a mesma história.
   */
  gasto_real?: number;
  pedidos_reais?: number;
  /** `null` = nunca comprou. NÃO é zero — zero lê como "comprou hoje". */
  dias_sem_comprar?: number | null;
  /** De quantos em quantos dias costuma pedir; `null` com menos de 2 pedidos. */
  intervalo_de_costume?: number | null;
  perfil?: 'novo' | 'ocasional' | 'vip';
  tags: string[];
  notes: string;
  accepts_marketing: boolean;
  marketing_opt_in_at?: string;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface StoreStats {
  orders: {
    total: number;
    today: number;
    this_week: number;
    this_month: number;
    status_breakdown: Array<{ status: string; count: number }>;
  };
  revenue: {
    total: number;
    today: number;
    this_week: number;
    this_month: number;
    average_order: number;
  };
  products: {
    total: number;
    active: number;
    low_stock: number;
  };
  customers: {
    total: number;
  };
  daily_orders: Array<{ date: string; count: number; revenue: number }>;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// =============================================================================
// API FUNCTIONS
// =============================================================================

// URL base do módulo de lojas
const BASE_URL = '/stores';
// Sub-URL para o admin ViewSet de lojas (registrado como router.register('stores', ...))
// O roteador gera: /stores/stores/ (list) e /stores/stores/{id}/ (detail)
// Não usar /stores/{id}/ pois o catch-all <slug:store_slug>/ intercepta e retorna 404
const STORES_ADMIN_URL = `${BASE_URL}/stores`;

const isFile = (value: unknown): value is File => {
  return typeof File !== 'undefined' && value instanceof File;
};

const CAMPOS_ANULAVEIS_NO_MULTIPART = new Set(['promo_price', 'promo_weekday']);

const buildFormData = (data: Record<string, unknown>, includeFile = true): FormData => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined) return;
    // Campo anulável zerado (tirar a promoção): '' vira null no DRF. Pular o
    // null fazia o servidor manter o valor antigo quando junto ia foto (26/11).
    if (value === null) {
      if (CAMPOS_ANULAVEIS_NO_MULTIPART.has(key)) formData.append(key, '');
      return;
    }
    if (isFile(value) && includeFile) {
      formData.append(key, value);
      return;
    }
    if (typeof value === 'object') {
      formData.append(key, JSON.stringify(value));
      return;
    }
    if (typeof value === 'boolean') {
      formData.append(key, value ? 'true' : 'false');
      return;
    }
    formData.append(key, String(value));
  });
  return formData;
};

// Stores — Admin CRUD (usa STORES_ADMIN_URL = /stores/stores/)
// Não usar BASE_URL/{id}/ pois o catch-all <slug:store_slug>/ intercepta antes
export const getStores = async (): Promise<PaginatedResponse<Store>> => {
  try {
    const response = await api.get(`${STORES_ADMIN_URL}/`, { skipAutoLogout: true });
    return normalizePaginatedResponse<Store>(response.data);
  } catch (error) {
    logger.error('Failed to fetch stores', error);
    throw error;
  }
};

export const getStore = async (id: string): Promise<Store> => {
  try {
    const response = await api.get(`${STORES_ADMIN_URL}/${id}/`, { skipAutoLogout: true });
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch store', error);
    throw error;
  }
};

export const createStore = async (data: StoreInput): Promise<Store> => {
  try {
    const response = await api.post(`${STORES_ADMIN_URL}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create store', error);
    throw error;
  }
};

export const updateStore = async (id: string, data: Partial<StoreInput>): Promise<Store> => {
  try {
    const response = await api.patch(`${STORES_ADMIN_URL}/${id}/`, data, { skipAutoLogout: true });
    return response.data;
  } catch (error) {
    logger.error('Failed to update store', error);
    throw error;
  }
};

/** Forma que o cardápio pode oferecer + interruptor do lojista (25/11). */
export interface FormaDePagamento {
  metodo: string;
  rotulo: string;
  /** Há gateway/config para ela — sem isso não há o que ligar. */
  disponivel: boolean;
  ligada: boolean;
}

export const getFormasDePagamento = async (id: string): Promise<{ formas: FormaDePagamento[] }> => {
  const response = await api.get(`${STORES_ADMIN_URL}/${id}/formas-de-pagamento/`, { skipAutoLogout: true });
  return response.data;
};

export const updateFormasDePagamento = async (id: string, desligadas: string[]): Promise<{ formas: FormaDePagamento[] }> => {
  const response = await api.patch(`${STORES_ADMIN_URL}/${id}/formas-de-pagamento/`, { desligadas }, { skipAutoLogout: true });
  return response.data;
};

export const getStoreMetaTracking = async (id: string): Promise<StoreMetaTracking> => {
  const response = await api.get(`${STORES_ADMIN_URL}/${id}/meta-tracking/`, { skipAutoLogout: true });
  return response.data;
};

export const updateStoreMetaTracking = async (
  id: string,
  data: Partial<StoreMetaTracking>,
): Promise<StoreMetaTracking> => {
  const response = await api.patch(`${STORES_ADMIN_URL}/${id}/meta-tracking/`, data, { skipAutoLogout: true });
  return response.data;
};

// ── Nota fiscal (NFC-e) ────────────────────────────────────────────────
// Opt-in por loja: emitir exige CNPJ, credenciamento na SEFAZ e credencial do
// provedor. Segredos entram por escrita e voltam só como "*_configurado".
export interface ConfigFiscal {
  habilitado: boolean;
  provider: 'focus' | 'sefaz';
  ambiente: 'homologacao' | 'producao';
  cnpj: string;
  inscricao_estadual: string;
  /** UF do emitente — decide CFOP 5102 (no estado) x 6102 (interestadual) na NF-e. */
  uf: string;
  serie: string;
  csosn: string;
  ncm_padrao: string;
  cfop_padrao: string;
  csc_id: string;
  focus_token_configurado: boolean;
  csc_configurado: boolean;
  cert_password_configurado: boolean;
  focus_token?: string;
  csc?: string;
  cert_password?: string;
}

export const getConfigFiscal = async (id: string): Promise<ConfigFiscal> => {
  const response = await api.get(`${STORES_ADMIN_URL}/${id}/fiscal-config/`, { skipAutoLogout: true });
  return response.data;
};

export const updateConfigFiscal = async (
  id: string,
  data: Partial<ConfigFiscal>,
): Promise<ConfigFiscal> => {
  const response = await api.patch(`${STORES_ADMIN_URL}/${id}/fiscal-config/`, data, { skipAutoLogout: true });
  return response.data;
};

export const updateStoreWithFiles = async (
  id: string,
  data: Partial<StoreInput> & { logo?: File | null; banner?: File | null }
): Promise<Store> => {
  try {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value === null || value === undefined) return;
      if (value instanceof File) { formData.append(key, value); return; }
      if (typeof value === 'object') { formData.append(key, JSON.stringify(value)); return; }
      if (typeof value === 'boolean') { formData.append(key, value ? 'true' : 'false'); return; }
      formData.append(key, String(value));
    });
    const response = await api.patch(`${STORES_ADMIN_URL}/${id}/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  } catch (error) {
    logger.error('Failed to update store with files', error);
    throw error;
  }
};

/** Um banner do carrossel do cardápio. */
export interface BannerDoCardapio {
  id: string;
  url: string;
  position: number;
}

/** Máximo de banners por loja — o servidor recusa o 4º. */
export const MAXIMO_DE_BANNERS = 3;

export const listarBanners = async (storeId: string): Promise<BannerDoCardapio[]> => {
  const response = await api.get(`${STORES_ADMIN_URL}/${storeId}/banners/`);
  return response.data;
};

export const subirBanner = async (storeId: string, imagem: File): Promise<BannerDoCardapio> => {
  const formData = new FormData();
  formData.append('image', imagem);
  const response = await api.post(`${STORES_ADMIN_URL}/${storeId}/banners/`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const apagarBanner = async (storeId: string, bannerId: string): Promise<void> => {
  await api.delete(`${STORES_ADMIN_URL}/${storeId}/banners/${bannerId}/`);
};

export const deleteStore = async (id: string): Promise<void> => {
  try {
    await api.delete(`${STORES_ADMIN_URL}/${id}/`);
  } catch (error) {
    logger.error('Failed to delete store', error);
    throw error;
  }
};

export const getStoreStats = async (id: string): Promise<StoreStats> => {
  try {
    const response = await api.get(`${STORES_ADMIN_URL}/${id}/stats/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch store stats', error);
    throw error;
  }
};

export const activateStore = async (id: string): Promise<{ status: string }> => {
  try {
    const response = await api.post(`${STORES_ADMIN_URL}/${id}/activate/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to activate store', error);
    throw error;
  }
};

export const deactivateStore = async (id: string): Promise<{ status: string }> => {
  try {
    const response = await api.post(`${STORES_ADMIN_URL}/${id}/deactivate/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to deactivate store', error);
    throw error;
  }
};

// Integrations
export const getIntegrations = async (storeId?: string): Promise<PaginatedResponse<StoreIntegration>> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/integrations/`, { params });
    return normalizePaginatedResponse<StoreIntegration>(response.data);
  } catch (error) {
    logger.error('Failed to fetch integrations', error);
    throw error;
  }
};

export const getIntegration = async (id: string): Promise<StoreIntegration> => {
  try {
    const response = await api.get(`${BASE_URL}/integrations/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch integration', error);
    throw error;
  }
};

export const createIntegration = async (data: StoreIntegrationInput): Promise<StoreIntegration> => {
  try {
    const response = await api.post(`${BASE_URL}/integrations/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create integration', error);
    throw error;
  }
};

export const updateIntegration = async (id: string, data: Partial<StoreIntegrationInput>): Promise<StoreIntegration> => {
  try {
    const response = await api.patch(`${BASE_URL}/integrations/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update integration', error);
    throw error;
  }
};

export const deleteIntegration = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/integrations/${id}/`);
  } catch (error) {
    logger.error('Failed to delete integration', error);
    throw error;
  }
};

export const testIntegration = async (id: string): Promise<{ success: boolean; message?: string; error?: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/integrations/${id}/test/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to test integration', error);
    throw error;
  }
};

// Webhooks
export const getWebhooks = async (storeId?: string): Promise<PaginatedResponse<StoreWebhook>> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/webhooks/`, { params });
    return normalizePaginatedResponse<StoreWebhook>(response.data);
  } catch (error) {
    logger.error('Failed to fetch webhooks', error);
    throw error;
  }
};

export const createWebhook = async (data: Partial<StoreWebhook>): Promise<StoreWebhook> => {
  try {
    const response = await api.post(`${BASE_URL}/webhooks/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create webhook', error);
    throw error;
  }
};

export const updateWebhook = async (id: string, data: Partial<StoreWebhook>): Promise<StoreWebhook> => {
  try {
    const response = await api.patch(`${BASE_URL}/webhooks/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update webhook', error);
    throw error;
  }
};

export const deleteWebhook = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/webhooks/${id}/`);
  } catch (error) {
    logger.error('Failed to delete webhook', error);
    throw error;
  }
};

export const testWebhook = async (id: string): Promise<{ success: boolean; status_code?: number; response?: string; error?: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/webhooks/${id}/test/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to test webhook', error);
    throw error;
  }
};

// Categories
export const getCategories = async (storeId?: string): Promise<PaginatedResponse<StoreCategory>> => {
  try {
    const params = storeId ? { store: storeId, page_size: 100 } : { page_size: 100 };
    const response = await api.get(`${BASE_URL}/categories/`, { params });
    return normalizePaginatedResponse<StoreCategory>(response.data);
  } catch (error) {
    logger.error('Failed to fetch categories', error);
    throw error;
  }
};

export const createCategory = async (data: StoreCategoryInput): Promise<StoreCategory> => {
  try {
    const payload = { ...data, slug: data.slug || slugify(data.name) };
    if (data.image && isFile(data.image)) {
      const formData = buildFormData(payload);
      const response = await api.post(`${BASE_URL}/categories/`, formData);
      return response.data;
    }
    const response = await api.post(`${BASE_URL}/categories/`, payload);
    return response.data;
  } catch (error) {
    logger.error('Failed to create category', error);
    throw error;
  }
};

export const updateCategory = async (id: string, data: Partial<StoreCategoryInput>): Promise<StoreCategory> => {
  try {
    if (data.image && isFile(data.image)) {
      const formData = buildFormData(data);
      const response = await api.patch(`${BASE_URL}/categories/${id}/`, formData);
      return response.data;
    }
    const response = await api.patch(`${BASE_URL}/categories/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update category', error);
    throw error;
  }
};

export const deleteCategory = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/categories/${id}/`);
  } catch (error) {
    logger.error('Failed to delete category', error);
    throw error;
  }
};

// Products
export const getProducts = async (params?: {
  store?: string;
  category?: string;
  product_type?: string;
  status?: string;
  featured?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<StoreProduct>> => {
  try {
    const response = await api.get(`${BASE_URL}/products/`, { params });
    return normalizePaginatedResponse<StoreProduct>(response.data);
  } catch (error) {
    logger.error('Failed to fetch products', error);
    throw error;
  }
};

export const getProduct = async (id: string): Promise<StoreProduct> => {
  try {
    const response = await api.get(`${BASE_URL}/products/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch product', error);
    throw error;
  }
};

export const createProduct = async (data: StoreProductInput): Promise<StoreProduct> => {
  try {
    const payload = { ...data, slug: data.slug || slugify(data.name) };
    if (data.main_image && isFile(data.main_image)) {
      const formData = buildFormData(payload);
      const response = await api.post(`${BASE_URL}/products/`, formData);
      return response.data;
    }
    const response = await api.post(`${BASE_URL}/products/`, payload);
    return response.data;
  } catch (error) {
    logger.error('Failed to create product', error);
    throw error;
  }
};

// ===== Variantes de produto (rota aninhada do backend) =====
// /api/v1/stores/products/{productId}/variants/

export interface StoreProductVariantInput {
  name: string;
  sku?: string;
  barcode?: string;
  price?: number | null;
  compare_at_price?: number | null;
  stock_quantity?: number;
  is_active?: boolean;
  sort_order?: number;
  options?: Record<string, string>;
}

export const getProductVariants = async (productId: string): Promise<StoreProductVariant[]> => {
  const response = await api.get(`${BASE_URL}/products/${productId}/variants/`, {
    params: { page_size: 200 },
  });
  return normalizePaginatedResponse<StoreProductVariant>(response.data).results;
};

export const createProductVariant = async (
  productId: string,
  data: StoreProductVariantInput,
): Promise<StoreProductVariant> => {
  const response = await api.post(`${BASE_URL}/products/${productId}/variants/`, {
    ...data,
    product: productId,
  });
  return response.data;
};

export const updateProductVariant = async (
  productId: string,
  variantId: string,
  data: Partial<StoreProductVariantInput>,
): Promise<StoreProductVariant> => {
  const response = await api.patch(`${BASE_URL}/products/${productId}/variants/${variantId}/`, data);
  return response.data;
};

export const deleteProductVariant = async (productId: string, variantId: string): Promise<void> => {
  await api.delete(`${BASE_URL}/products/${productId}/variants/${variantId}/`);
};

/**
 * Pede ao backend um código de barras interno para os produtos que não têm.
 *
 * O painel sorteava um EAN-13 aleatório e gravava. Três problemas: o código
 * não dizia de que loja era; dois operadores imprimindo ao mesmo tempo podiam
 * sortear o mesmo número, porque a lista de "já usados" era local; e o código
 * só nascia se alguém por acaso imprimisse aquele produto. O backend gera
 * determinístico, com o número da loja embutido, e nunca sobrescreve.
 */
export const gerarCodigosInternos = async (
  storeId: string, produtos?: string[],
): Promise<{ gerados: Record<string, string>; total: number }> => {
  const { data } = await api.post(
    `/stores/stores/${storeId}/products/gerar-codigos-internos/`,
    produtos?.length ? { produtos } : {},
  );
  return data;
};

export const updateProduct = async (id: string, data: Partial<StoreProductInput>): Promise<StoreProduct> => {
  try {
    if (data.main_image && isFile(data.main_image)) {
      const formData = buildFormData(data);
      const response = await api.patch(`${BASE_URL}/products/${id}/`, formData);
      return response.data;
    }
    const response = await api.patch(`${BASE_URL}/products/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update product', error);
    throw error;
  }
};

export const deleteProduct = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/products/${id}/`);
  } catch (error) {
    logger.error('Failed to delete product', error);
    throw error;
  }
};

export const duplicateProduct = async (id: string): Promise<StoreProduct> => {
  try {
    const response = await api.post(`${BASE_URL}/products/${id}/duplicate/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to duplicate product', error);
    throw error;
  }
};

export const updateProductStock = async (
  id: string,
  quantity: number,
  operation: 'set' | 'add' | 'subtract' = 'set'
): Promise<{ stock_quantity: number; is_low_stock: boolean }> => {
  try {
    const response = await api.post(`${BASE_URL}/products/${id}/update_stock/`, { quantity, operation });
    return response.data;
  } catch (error) {
    logger.error('Failed to update product stock', error);
    throw error;
  }
};

export const getLowStockProducts = async (storeId?: string): Promise<StoreProduct[]> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/products/low_stock/`, { params });
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch low stock products', error);
    throw error;
  }
};

export const bulkUpdateProducts = async (
  productIds: string[],
  updates: { status?: string; featured?: boolean; category?: string }
): Promise<{ updated: number }> => {
  try {
    const response = await api.post(`${BASE_URL}/products/bulk_update/`, {
      product_ids: productIds,
      updates
    });
    return response.data;
  } catch (error) {
    logger.error('Failed to bulk update products', error);
    throw error;
  }
};

// Orders
export const getOrders = async (params?: {
  store?: string;
  status?: string;
  payment_status?: string;
  search?: string;
  customer?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
  /** 1 = só o que o quadro mostra: em aberto de qualquer dia + entregues de hoje. */
  quadro?: 1;
  /** Atalho do Histórico: 1º pedido, com cupom, VIP. */
  segmento?: SegmentoDePedido;
  /** YYYY-MM-DD, pela data de ENTRADA do pedido, no fuso da loja. */
  date_from?: string;
  date_to?: string;
  /** Canal de origem: web, whatsapp, pdv. */
  source?: string;
  payment_method?: string;
}): Promise<PaginatedResponse<StoreOrder>> => {
  try {
    const response = await api.get(`${BASE_URL}/orders/`, { params });
    return normalizePaginatedResponse<StoreOrder>(response.data);
  } catch (error) {
    logger.error('Failed to fetch orders', error);
    throw error;
  }
};

export interface QuebraDeResumo {
  chave: string;
  pedidos: number;
  total: string;
}

export interface ResumoDePedidos {
  pedidos: number;
  cancelados: number;
  /** Reembolsado pelo gateway ou pela cobrança: fora do faturamento, como o cancelado. */
  reembolsados?: number;
  pedidos_faturados: number;
  faturamento: string;
  /**
   * Repasse ao entregador dos pedidos que faturaram. Não é venda da loja — é a
   * diferença entre o que entrou no caixa e o que a loja faturou, e é o que
   * fecha a conta entre a quebra por pagamento e o KPI de faturamento.
   */
  frete: string;
  /**
   * Desconto bancado pelo app de entrega (99Food/iFood). É venda da loja mas
   * não passa pelo caixa: recebido − frete + desconto_app = faturamento.
   * Opcional para não quebrar com backend antigo.
   */
  desconto_app?: string;
  /** `null` quando nada faturou — "R$ 0,00" leria como venda de graça. */
  ticket_medio: string | null;
  por_pagamento: QuebraDeResumo[];
  por_canal: QuebraDeResumo[];
  definicoes: Record<string, string>;
  /**
   * Os campos abaixo vieram com a paridade com o Prefiro (18/12). Todos
   * opcionais: painel novo com servidor velho continua de pé.
   */
  clientes_unicos?: number;
  clientes_novos?: number;
  com_cupom?: number;
  /** O mesmo recorte no período do mesmo tamanho logo antes. `null` sem período fechado. */
  periodo_anterior?: { de: string; ate: string } | null;
  anterior?: Partial<Record<ChaveComparada, number | string | null>> | null;
  /** % contra o anterior; `null` quando o anterior foi zero (sem base). */
  variacao?: Partial<Record<ChaveComparada, number | null>> | null;
  /** Quantos pedidos cada atalho mostraria, no recorte da tela sem atalho. `todos` = sem atalho. */
  segmentos?: Partial<Record<'todos' | SegmentoDePedido, number>>;
}

/** Atalhos do Histórico, como no Prefiro. */
export type SegmentoDePedido = 'primeiro_pedido' | 'com_cupom' | 'vip';

export type ChaveComparada =
  | 'pedidos' | 'pedidos_faturados' | 'faturamento' | 'ticket_medio'
  | 'cancelados' | 'reembolsados' | 'cancelados_e_reembolsados'
  | 'clientes_unicos' | 'clientes_novos' | 'com_cupom';

/**
 * Totais do MESMO recorte que a lista está mostrando.
 *
 * Recebe os mesmos filtros da `getOrders` de propósito: um resumo calculado
 * sobre outro recorte mostraria um total que não bate com a soma das linhas
 * logo abaixo, e duas verdades na mesma tela derrubam a confiança nas duas.
 */
export const getOrdersResumo = async (params: {
  store?: string;
  segmento?: SegmentoDePedido;
  status?: string;
  payment_status?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
  source?: string;
  payment_method?: string;
}): Promise<ResumoDePedidos> => {
  const response = await api.get(`${BASE_URL}/orders/resumo/`, { params });
  return response.data;
};

export const getOrder = async (id: string): Promise<StoreOrder> => {
  try {
    const response = await api.get(`${BASE_URL}/orders/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch order', error);
    throw error;
  }
};

export const updateOrderStatus = async (
  id: string,
  status: string,
  notify: boolean = true
): Promise<{ order_number: string; status: string; status_display: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/orders/${id}/update_status/`, { status, notify });
    return response.data;
  } catch (error) {
    logger.error('Failed to update order status', error);
    throw error;
  }
};

export const markOrderPaid = async (
  id: string,
  paymentId?: string,
  paymentMethod?: string
): Promise<{ order_number: string; status: string; payment_status: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/orders/${id}/mark_paid/`, {
      payment_id: paymentId,
      payment_method: paymentMethod
    });
    return response.data;
  } catch (error) {
    logger.error('Failed to mark order as paid', error);
    throw error;
  }
};

export const addOrderTracking = async (
  id: string,
  trackingCode: string,
  trackingUrl?: string,
  carrier?: string,
  markShipped?: boolean
): Promise<{ order_number: string; tracking_code: string; tracking_url: string; carrier: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/orders/${id}/add_tracking/`, {
      tracking_code: trackingCode,
      tracking_url: trackingUrl,
      carrier,
      mark_shipped: markShipped
    });
    return response.data;
  } catch (error) {
    logger.error('Failed to add order tracking', error);
    throw error;
  }
};

export const cancelOrder = async (
  id: string,
  reason?: string
): Promise<{ order_number: string; status: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/orders/${id}/cancel/`, { reason });
    return response.data;
  } catch (error) {
    logger.error('Failed to cancel order', error);
    throw error;
  }
};

export const refundOrder = async (
  id: string,
  amount?: number,
  reason?: string
): Promise<{ order_number: string; status: string; payment_status: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/orders/${id}/refund/`, { amount, reason });
    return response.data;
  } catch (error) {
    logger.error('Failed to refund order', error);
    throw error;
  }
};

export const getOrderStats = async (storeId?: string): Promise<{
  total_orders: number;
  pending_orders: number;
  processing_orders: number;
  completed_orders: number;
  total_revenue: number;
  today_revenue: number;
  week_revenue: number;
  // Mapa cru de contagem por status do pedido (pipeline do dashboard).
  // Vem do /orders/stats/ agregado — evita baixar a lista inteira só p/ contar.
  by_status: Record<string, number>;
  /** Entregues hoje pela data da entrega (by_status.delivered é desde sempre). */
  entregues_hoje?: number;
  comparativo?: {
    today?: { variacao_pct: number | null; rotulo: string };
    week?: { variacao_pct: number | null; rotulo: string };
  };
}> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/orders/stats/`, { params });
    const data = response.data as {
      total?: number;
      today?: number;
      entregues_hoje?: number;
      by_status?: Record<string, number>;
      revenue?: {
        total?: number;
        today?: number;
        week?: number;
      };
      comparativo?: {
        today?: { variacao_pct: number | null; rotulo: string };
        week?: { variacao_pct: number | null; rotulo: string };
      };
    };

    const byStatus = data?.by_status || {};
    const revenue = data?.revenue || {};

    return {
      total_orders: Number(data?.today ?? 0),
      pending_orders: Number(byStatus.pending ?? 0),
      processing_orders: Number((byStatus.processing ?? 0) + (byStatus.preparing ?? 0) + (byStatus.confirmed ?? 0)),
      completed_orders: Number((byStatus.delivered ?? 0) + (byStatus.completed ?? 0)),
      total_revenue: Number(revenue.total ?? 0),
      today_revenue: Number(revenue.today ?? 0),
      week_revenue: Number(revenue.week ?? 0),
      by_status: byStatus,
      entregues_hoje: data?.entregues_hoje,
      comparativo: data?.comparativo,
    };
  } catch (error) {
    logger.error('Failed to fetch order stats', error);
    throw error;
  }
};

// Raw order stats endpoint shape (sem reshape — usado pela PaymentsPage).
// Backend: apps/stores/api/views/order_views.py::stats
export interface OrderStats {
  total: number;
  today: number;
  this_week: number;
  this_month: number;
  by_status: Record<string, number>;
  // Contagem EXATA por payment_status (não confundir com by_status = status do pedido).
  by_payment_status: {
    paid: number;
    pending: number;
  };
  revenue: {
    total: number | string;
    today: number | string;
    week: number | string;
    pending: number | string;
  };
}

export const getOrderStatsRaw = async (params: {
  store?: string;
}): Promise<OrderStats> => {
  try {
    const response = await api.get(`${BASE_URL}/orders/stats/`, { params });
    return response.data as OrderStats;
  } catch (error) {
    logger.error('Failed to fetch order stats (raw)', error);
    throw error;
  }
};

// Customers
export const getCustomers = async (params?: {
  store?: string;
  search?: string;
  /** vip · ativos · em_risco · inativos · sem_compra (régua do servidor). */
  segmento?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<StoreCustomer>> => {
  try {
    const response = await api.get(`${BASE_URL}/customers/`, { params });
    return normalizePaginatedResponse<StoreCustomer>(response.data);
  } catch (error) {
    logger.error('Failed to fetch customers', error);
    throw error;
  }
};

/** A lista que o lojista está vendo (aba + busca) como planilha CSV. */
export const exportarClientes = async (params: { store: string; search?: string; segmento?: string }): Promise<Blob> => {
  const response = await api.get(`${BASE_URL}/customers/exportar/`, { params, responseType: 'blob' });
  return response.data;
};

/**
 * Segmentos de CRM, agregados pelo backend com a régua junto.
 *
 * O contrato inclui `reguas` de propósito: o corte de "em risco" é decisão de
 * produto que pode mudar, e a tela precisa poder imprimir o corte vigente em
 * vez de repetir um número que envelhece no frontend.
 */
export interface SegmentosDeClientes {
  ativos: number;
  em_risco: number;
  inativos: number;
  sem_compra: number;
  /** Servidor anterior a 20/10 não manda. */
  vip?: number;
  reguas: {
    ativos: string;
    em_risco: string;
    inativos: string;
    sem_compra: string;
    vip?: string;
  };
}

export interface CustomerStats {
  total: number;
  active: number;
  with_orders: number;
  total_revenue: string;
  /** Opcional: backend antigo não manda, e a página só esconde a seção. */
  segmentos?: SegmentosDeClientes;
}

export const getCustomerStats = async (params: {
  store: string;
}): Promise<CustomerStats> => {
  try {
    const response = await api.get(`${BASE_URL}/customers/stats/`, { params });
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch customer stats', error);
    throw error;
  }
};

export const getCustomer = async (id: string): Promise<StoreCustomer> => {
  try {
    const response = await api.get(`${BASE_URL}/customers/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch customer', error);
    throw error;
  }
};

export interface CustomerWritePayload {
  name?: string;
  email?: string;
  tipo_pessoa?: 'pf' | 'pj';
  documento?: string;
  razao_social?: string;
  nome_fantasia?: string;
  inscricao_estadual?: string;
  phone?: string;
  whatsapp?: string;
  notes?: string;
  addresses?: Array<Record<string, string>>;
  address_list?: StoreCustomerAddress[];
}

export const createCustomer = async (
  storeSlug: string | undefined,
  data: CustomerWritePayload
): Promise<StoreCustomer> => {
  try {
    const response = await api.post(`${BASE_URL}/customers/`, data, { params: storeSlug ? { store: storeSlug } : undefined });
    return response.data;
  } catch (error) {
    logger.error('Failed to create customer', error);
    throw error;
  }
};

export const updateCustomer = async (id: string, data: Partial<StoreCustomer> & { name?: string }): Promise<StoreCustomer> => {
  try {
    const response = await api.patch(`${BASE_URL}/customers/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update customer', error);
    throw error;
  }
};

/** Onde o produto aparece — mostrado ANTES de excluir. */
export const getProductUso = async (id: string): Promise<{ combos: number; pedidos: number }> => {
  const response = await api.get(`${BASE_URL}/products/${id}/uso/`);
  return response.data;
};

/** Exclui o produto. Pedidos antigos mantêm o nome do item; sai dos combos. */
export const deleteStoreProduct = async (id: string): Promise<void> => {
  await api.delete(`${BASE_URL}/products/${id}/`);
};

/** Tira o cliente da loja (e os endereços salvos). Pedidos, cashback e fidelidade ficam. */
/**
 * Lixeirinha da ficha: apaga UM endereço do cliente e devolve a ficha
 * atualizada. Se era o padrão, o servidor passa o padrão para o mais recente.
 */
export const excluirEnderecoDoCliente = async (customerId: string, enderecoId: string): Promise<StoreCustomer> => {
  const response = await api.delete<StoreCustomer>(`${BASE_URL}/customers/${customerId}/enderecos/${enderecoId}/`);
  return response.data;
};

export const deleteCustomer = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/customers/${id}/`);
  } catch (error) {
    logger.error('Failed to delete customer', error);
    throw error;
  }
};

export const getCustomerOrders = async (id: string): Promise<StoreOrder[]> => {
  try {
    const response = await api.get(`${BASE_URL}/customers/${id}/orders/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch customer orders', error);
    throw error;
  }
};

// =============================================================================
// COUPON TYPES AND FUNCTIONS
// =============================================================================

export interface StoreCoupon {
  id: string;
  store: string;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_type_display: string;
  discount_value: number;
  min_purchase: number;
  max_discount?: number;
  usage_limit?: number;
  usage_limit_per_user?: number;
  used_count: number;
  is_active: boolean;
  valid_from: string;
  valid_until: string;
  first_order_only: boolean;
  applicable_categories: string[];
  applicable_products: string[];
  is_valid_now: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreCouponInput {
  store: string;
  code: string;
  description?: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_purchase?: number;
  max_discount?: number;
  usage_limit?: number;
  usage_limit_per_user?: number;
  is_active?: boolean;
  valid_from: string;
  valid_until: string;
  first_order_only?: boolean;
  applicable_categories?: string[];
  applicable_products?: string[];
}

export const getCoupons = async (storeId?: string): Promise<PaginatedResponse<StoreCoupon>> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/coupons/`, { params });
    return normalizePaginatedResponse<StoreCoupon>(response.data);
  } catch (error) {
    logger.error('Failed to fetch coupons', error);
    throw error;
  }
};

export const getCoupon = async (id: string): Promise<StoreCoupon> => {
  try {
    const response = await api.get(`${BASE_URL}/coupons/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch coupon', error);
    throw error;
  }
};

export const createCoupon = async (data: StoreCouponInput): Promise<StoreCoupon> => {
  try {
    const response = await api.post(`${BASE_URL}/coupons/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create coupon', error);
    throw error;
  }
};

export const updateCoupon = async (id: string, data: Partial<StoreCouponInput>): Promise<StoreCoupon> => {
  try {
    const response = await api.patch(`${BASE_URL}/coupons/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update coupon', error);
    throw error;
  }
};

export const deleteCoupon = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/coupons/${id}/`);
  } catch (error) {
    logger.error('Failed to delete coupon', error);
    throw error;
  }
};

export const toggleCouponActive = async (id: string): Promise<{ id: string; is_active: boolean; message: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/coupons/${id}/toggle_active/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to toggle coupon', error);
    throw error;
  }
};

export const getCouponStats = async (storeId?: string): Promise<{
  total: number;
  active: number;
  expired: number;
  total_usage: number;
}> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/coupons/stats/`, { params });
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch coupon stats', error);
    throw error;
  }
};

// =============================================================================
// DELIVERY ZONE TYPES AND FUNCTIONS
// =============================================================================

export interface StoreDeliveryZone {
  id: string;
  store: string;
  name: string;
  zone_type: 'distance_band' | 'custom_distance' | 'zip_range' | 'polygon' | 'time_based';
  zone_type_display: string;
  distance_band?: string;
  distance_band_display?: string;
  min_km?: number;
  max_km?: number;
  zip_code_start?: string;
  zip_code_end?: string;
  min_minutes?: number;
  max_minutes?: number;
  polygon_coordinates: number[][];
  delivery_fee: number;
  min_fee?: number;
  fee_per_km?: number;
  estimated_minutes: number;
  estimated_days: number;
  color: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StoreDeliveryZoneInput {
  store: string;
  name: string;
  zone_type: 'distance_band' | 'custom_distance' | 'zip_range' | 'polygon' | 'time_based';
  distance_band?: string;
  min_km?: number;
  max_km?: number;
  zip_code_start?: string;
  zip_code_end?: string;
  min_minutes?: number;
  max_minutes?: number;
  polygon_coordinates?: number[][];
  delivery_fee: number;
  min_fee?: number;
  fee_per_km?: number;
  estimated_minutes?: number;
  estimated_days?: number;
  color?: string;
  is_active?: boolean;
  sort_order?: number;
}

export const getDeliveryZones = async (storeId?: string): Promise<PaginatedResponse<StoreDeliveryZone>> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/delivery-zones/`, { params });
    return normalizePaginatedResponse<StoreDeliveryZone>(response.data);
  } catch (error) {
    logger.error('Failed to fetch delivery zones', error);
    throw error;
  }
};

export const getDeliveryZone = async (id: string): Promise<StoreDeliveryZone> => {
  try {
    const response = await api.get(`${BASE_URL}/delivery-zones/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch delivery zone', error);
    throw error;
  }
};

export const createDeliveryZone = async (data: StoreDeliveryZoneInput): Promise<StoreDeliveryZone> => {
  try {
    const response = await api.post(`${BASE_URL}/delivery-zones/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create delivery zone', error);
    throw error;
  }
};

export const updateDeliveryZone = async (id: string, data: Partial<StoreDeliveryZoneInput>): Promise<StoreDeliveryZone> => {
  try {
    const response = await api.patch(`${BASE_URL}/delivery-zones/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update delivery zone', error);
    throw error;
  }
};

export const deleteDeliveryZone = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/delivery-zones/${id}/`);
  } catch (error) {
    logger.error('Failed to delete delivery zone', error);
    throw error;
  }
};

export const toggleDeliveryZoneActive = async (id: string): Promise<{ id: string; is_active: boolean; message: string }> => {
  try {
    const response = await api.post(`${BASE_URL}/delivery-zones/${id}/toggle_active/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to toggle delivery zone', error);
    throw error;
  }
};

export const calculateDeliveryFee = async (storeId: string, distanceKm?: number, zipCode?: string): Promise<{
  fee: string;
  zone_id?: string;
  zone_name?: string;
  estimated_minutes?: number;
  available: boolean;
}> => {
  try {
    const response = await api.post(`${BASE_URL}/delivery-zones/calculate_fee/`, {
      store: storeId,
      distance_km: distanceKm,
      zip_code: zipCode,
    });
    return response.data;
  } catch (error) {
    logger.error('Failed to calculate delivery fee', error);
    throw error;
  }
};

export const getDeliveryZoneStats = async (storeId?: string): Promise<{
  total: number;
  active: number;
  by_type: Record<string, number>;
}> => {
  try {
    const params = storeId ? { store: storeId } : {};
    const response = await api.get(`${BASE_URL}/delivery-zones/stats/`, { params });
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch delivery zone stats', error);
    throw error;
  }
};

// =============================================================================
// COMBO TYPES AND FUNCTIONS
// =============================================================================

export interface ComboVariantLimit {
  id: string;
  variant_id: string;
  variant_name: string;
  variant_sku: string;
  stock: number;
  max_selections: number;
  price_override?: number;
  /** Combo de preço fechado: quanto esta escolha soma ao preço do combo. */
  acrescimo?: number;
}

export interface ComboProductOption {
  product_id: string;
  name: string;
  price: number;
  price_override?: number | null;
  acrescimo?: number;
  stock?: number;
  max_selections: number;
  image_url?: string;
}

export interface ComboProductGroup {
  id: string;
  product_id: string | null;
  product_name: string;
  title?: string;
  is_required: boolean;
  min_selections: number;
  max_selections: number;
  allow_duplicate_variants: boolean;
  position: number;
  variant_limits: ComboVariantLimit[];
  product_options?: ComboProductOption[];
}

export interface ComboVariantLimitInput {
  variant_id: string;
  max_selections: number;
  price_override?: number;
  acrescimo?: number;
}

export interface ComboProductOptionInput {
  product_id: string;
  max_selections: number;
  price_override?: number;
  acrescimo?: number;
}

export interface ComboProductGroupInput {
  product_id: string | null;
  title?: string;
  is_required: boolean;
  min_selections: number;
  max_selections: number;
  allow_duplicate_variants: boolean;
  position: number;
  variant_limits: ComboVariantLimitInput[];
  product_options?: ComboProductOptionInput[];
}

export interface StoreCombo {
  id: string;
  store: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price?: number;
  savings: number;
  savings_percentage: number;
  image?: string;
  image_url?: string;
  is_active: boolean;
  featured: boolean;
  track_stock: boolean;
  stock_quantity: number;
  dynamic_pricing?: boolean;
  /** JSON livre: `loyalty_units` e `inclui` (brinde fixo lido pelo atendente). */
  metadata?: Record<string, unknown>;
  groups: ComboProductGroup[];
  created_at: string;
  updated_at: string;
}

export interface StoreComboInput {
  store: string;
  name: string;
  slug?: string;
  description?: string;
  price: number;
  compare_at_price?: number;
  image_url?: string;
  is_active?: boolean;
  featured?: boolean;
  track_stock?: boolean;
  stock_quantity?: number;
  dynamic_pricing?: boolean;
  metadata?: Record<string, unknown>;
}

export const getCombos = async (storeId?: string): Promise<PaginatedResponse<StoreCombo>> => {
  try {
    // Lista inteira: a página padrão do servidor é 20 e o 21º combo sumia.
    const params = { ...(storeId ? { store: storeId } : {}), page_size: 500 };
    const response = await api.get(`${BASE_URL}/combos/`, { params });
    return normalizePaginatedResponse<StoreCombo>(response.data);
  } catch (error) {
    logger.error('Failed to fetch combos', error);
    throw error;
  }
};

export const getCombo = async (id: string): Promise<StoreCombo> => {
  try {
    const response = await api.get(`${BASE_URL}/combos/${id}/`);
    return response.data;
  } catch (error) {
    logger.error('Failed to fetch combo', error);
    throw error;
  }
};

export const createCombo = async (data: StoreComboInput): Promise<StoreCombo> => {
  try {
    const response = await api.post(`${BASE_URL}/combos/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to create combo', error);
    throw error;
  }
};

export const updateCombo = async (id: string, data: Partial<StoreComboInput>): Promise<StoreCombo> => {
  try {
    const response = await api.patch(`${BASE_URL}/combos/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update combo', error);
    throw error;
  }
};

export const deleteCombo = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/combos/${id}/`);
  } catch (error) {
    logger.error('Failed to delete combo', error);
    throw error;
  }
};

export type StoreComboPayload = StoreComboInput & {
  groups?: ComboProductGroupInput[];
};

export const createComboWithItems = async (
  data: StoreComboPayload
): Promise<StoreCombo> => {
  try {
    const payload = { ...data, slug: data.slug || slugify(data.name) };
    const response = await api.post(`${BASE_URL}/combos/`, payload);
    return response.data;
  } catch (error) {
    logger.error('Failed to create combo with items', error);
    throw error;
  }
};

/** Envia a foto do combo do computador (o JSON do combo não carrega arquivo). */
export const uploadComboImage = async (id: string, arquivo: File): Promise<StoreCombo> => {
  const dados = new FormData();
  dados.append('image', arquivo);
  const response = await api.patch(`${BASE_URL}/combos/${id}/`, dados);
  return response.data;
};

export const updateComboWithItems = async (
  id: string,
  data: Partial<StoreComboPayload>
): Promise<StoreCombo> => {
  try {
    const response = await api.patch(`${BASE_URL}/combos/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update combo with items', error);
    throw error;
  }
};

// =============================================================================
// PRODUCT TYPE FUNCTIONS
// =============================================================================

export interface StoreProductType {
  id: string;
  store: string;
  name: string;
  slug: string;
  description: string;
  icon?: string;
  image?: string;
  custom_fields: CustomField[];
  sort_order: number;
  is_active: boolean;
  show_in_menu: boolean;
  products_count?: number;
  created_at: string;
  updated_at: string;
}

export interface StoreProductTypeInput {
  store: string;
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  image?: File | null;
  custom_fields?: CustomField[];
  sort_order?: number;
  is_active?: boolean;
  show_in_menu?: boolean;
}

export const getProductTypes = async (storeId?: string): Promise<PaginatedResponse<StoreProductType>> => {
  try {
    const params = storeId ? { store: storeId, page_size: 100 } : { page_size: 100 };
    const response = await api.get(`${BASE_URL}/product-types/`, { params });
    return normalizePaginatedResponse<StoreProductType>(response.data);
  } catch (error) {
    logger.error('Failed to fetch product types', error);
    throw error;
  }
};

export const createProductType = async (data: StoreProductTypeInput): Promise<StoreProductType> => {
  try {
    const payload = { ...data, slug: data.slug || slugify(data.name) };
    if (data.image && isFile(data.image)) {
      const formData = buildFormData(payload);
      const response = await api.post(`${BASE_URL}/product-types/`, formData);
      return response.data;
    }
    const response = await api.post(`${BASE_URL}/product-types/`, payload);
    return response.data;
  } catch (error) {
    logger.error('Failed to create product type', error);
    throw error;
  }
};

export const updateProductType = async (id: string, data: Partial<StoreProductTypeInput>): Promise<StoreProductType> => {
  try {
    if (data.image && isFile(data.image)) {
      const formData = buildFormData(data);
      const response = await api.patch(`${BASE_URL}/product-types/${id}/`, formData);
      return response.data;
    }
    const response = await api.patch(`${BASE_URL}/product-types/${id}/`, data);
    return response.data;
  } catch (error) {
    logger.error('Failed to update product type', error);
    throw error;
  }
};

export const deleteProductType = async (id: string): Promise<void> => {
  try {
    await api.delete(`${BASE_URL}/product-types/${id}/`);
  } catch (error) {
    logger.error('Failed to delete product type', error);
    throw error;
  }
};

// Export all functions
export default {
  // Stores
  getStores,
  getStore,
  createStore,
  updateStore,
  getStoreMetaTracking,
  updateStoreMetaTracking,
  updateStoreWithFiles,
  deleteStore,
  getStoreStats,
  activateStore,
  deactivateStore,
  // Integrations
  getIntegrations,
  getIntegration,
  createIntegration,
  updateIntegration,
  deleteIntegration,
  testIntegration,
  // Webhooks
  getWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  testWebhook,
  // Categories
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  // Products
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  duplicateProduct,
  updateProductStock,
  getLowStockProducts,
  bulkUpdateProducts,
  // Product Types
  getProductTypes,
  createProductType,
  updateProductType,
  deleteProductType,
  // Combos
  getCombos,
  getCombo,
  createCombo,
  updateCombo,
  deleteCombo,
  // Orders
  getOrders,
  getOrdersResumo,
  getOrder,
  updateOrderStatus,
  markOrderPaid,
  addOrderTracking,
  cancelOrder,
  refundOrder,
  getOrderStats,
  getOrderStatsRaw,
  // Customers
  getCustomers,
  getCustomerStats,
  getCustomer,
  createCustomer,
  updateCustomer,
  excluirEnderecoDoCliente,
  getCustomerOrders,
  // Coupons
  getCoupons,
  getCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  toggleCouponActive,
  getCouponStats,
  // Delivery Zones
  getDeliveryZones,
  getDeliveryZone,
  createDeliveryZone,
  updateDeliveryZone,
  deleteDeliveryZone,
  toggleDeliveryZoneActive,
  calculateDeliveryFee,
  getDeliveryZoneStats,
};
