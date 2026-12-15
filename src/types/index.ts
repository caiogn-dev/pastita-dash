// ============================================
// CORE TYPES
// ============================================

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// ============================================
// USER & AUTH TYPES
// ============================================

export interface User {
  id: string;
  username?: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser?: boolean;
  date_joined: string;
}

export interface LoginResponse {
  user: User;
  user_id?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  token: string;
  refresh?: string; // DRF Token auth — sem JWT refresh
}

// ============================================
// WHATSAPP TYPES
// ============================================

export interface WhatsAppAccount {
  id: string;
  name: string;
  phone_number: string;
  display_phone_number?: string;
  phone_number_id?: string;
  app_id?: string;
  business_account_id?: string;
  waba_id?: string;
  status: 'active' | 'inactive' | 'pending' | 'error';
  webhook_url?: string;
  token_version?: number;
  auto_response_enabled?: boolean;
  human_handoff_enabled?: boolean;
  default_agent?: string;
  default_agent_name?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CreateWhatsAppAccount {
  name: string;
  phone_number: string;
  app_id?: string;
  business_account_id?: string;
}

export interface Message {
  id: string;
  whatsapp_message_id?: string;
  message_id?: string;
  from_number: string;
  to_number: string;
  direction: 'inbound' | 'outbound';
  message_type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'sticker' | 'template' | 'interactive' | 'location' | 'contacts' | 'reaction' | 'button' | 'order' | 'system' | 'unknown';
  text_body?: string;
  content?: string | Record<string, unknown>;
  text?: string;
  media_url?: string;
  media_id?: string;
  media_caption?: string;
  media_mime_type?: string;
  media_type?: string;
  media_sha256?: string;
  media_filename?: string;
  file_name?: string;
  caption?: string;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'received';
  timestamp: string;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  error_message?: string;
  webhook_event?: string;
  conversation_id?: string;
  conversation?: string;
  account: string;
  account_name?: string;
  processed_by_agent?: boolean;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface MessageTemplate {
  id: string;
  name: string;
  language: string;
  category: string;
  components: unknown[];
  status: string;
  account: string;
}

export interface SendTextMessage {
  to: string;
  body?: string;
  text?: string;
  preview_url?: boolean;
  account_id?: string;
}

export interface SendTemplateMessage {
  account_id: string;
  to: string;
  template_name: string;
  language_code: string;
  components?: unknown[];
}

export interface InteractiveButton {
  id: string;
  title: string;
}

export interface InteractiveListRow {
  id: string;
  title: string;
  description?: string;
}

export interface InteractiveListSection {
  title: string;
  rows: InteractiveListRow[];
}

export interface SendInteractiveButtons {
  to: string;
  body: string;
  buttons: InteractiveButton[];
  header?: { type: 'text' | 'image' | 'video' | 'document'; text?: string; url?: string };
  footer?: string;
}

export interface SendInteractiveList {
  to: string;
  body: string;
  button: string;
  sections: InteractiveListSection[];
  header?: { type: 'text'; text: string };
  footer?: string;
}

// ============================================
// CONVERSATION TYPES
// ============================================

export interface Conversation {
  id: string;
  phone_number: string;
  contact_name?: string;
  wa_id?: string;
  unified_user_id?: string | null;
  profile_picture_url?: string;
  profile_picture_file?: string;
  profile_picture?: string;
  profile_name_last_seen_at?: string | null;
  account: string;
  account_name?: string;
  /** Loja dona da conta. Usado para marcar a conversa e para o WebSocket
   *  (que roda em modo multi-conta) descartar o que não é da loja aberta. */
  store_slug?: string | null;
  store_name?: string | null;
  status: 'open' | 'closed' | 'pending' | 'resolved';
  mode?: 'auto' | 'human' | 'hybrid';
  last_message_at?: string;
  last_message_preview?: string;
  last_message?: string;
  last_customer_message_at?: string;
  last_agent_message_at?: string;
  unread_count: number;
  labels: string[];
  tags?: string[];
  assigned_to?: string;
  handover_status?: 'bot' | 'human' | 'pending' | string;
  handover_assigned_to?: string | null;
  handover_assigned_to_name?: string | null;
  ai_agent?: string | null;
  agent_session_id?: string | null;
  closed_at?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UniversalConversation {
  id: string;
  platform: 'whatsapp' | 'instagram' | 'messenger';
  platform_icon_key: 'whatsapp' | 'instagram' | 'messenger';
  source_conversation_id: string;
  account_id?: string | null;
  display_name: string;
  secondary_identifier?: string | null;
  last_message_preview?: string | null;
  last_message_at?: string | null;
  unread_count: number;
  status?: string | null;
  route: string;
  route_params: Record<string, string>;
  is_actionable: boolean;
}

export interface ConversationNote {
  id: string;
  conversation: string;
  author?: string | null;
  author_name?: string | null;
  content: string;
  created_at: string;
  updated_at?: string;
}

// ============================================
// ORDER TYPES
// ============================================

export interface OrderItem {
  id: string;
  product_id: string;
  product_name: string;
  variant_name?: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  total_price?: number;
  notes?: string;
  options?: Record<string, unknown> & {
    is_salad_builder?: boolean;
    ingredients?: Array<{ id: string; name: string; price: number; role: string }>;
  };
}

export interface ComboSelectedItem {
  group_id?: string;
  group_name?: string;
  product_id?: string;
  product_name?: string;
  variant_id?: string;
  variant_name?: string;
  quantity?: number;
  sku?: string;
}

export interface OrderComboItem {
  id: string;
  combo_id?: string;
  combo_name: string;
  order_item?: string; // FK do StoreOrderItem ligado (liga a seleção à linha)
  quantity: number;
  unit_price: number;
  subtotal: number;
  notes?: string;
  // Sabores/saladas escolhidos (produtos OU variantes) — fonte p/ exibir.
  selected_variants_data?: ComboSelectedItem[];
  display_data?: {
    groups?: Array<{ group_name?: string; items?: ComboSelectedItem[] }>;
    [key: string]: unknown;
  };
  customizations?: {
    is_salad_builder?: boolean;
    ingredients?: Array<{ id: string; name: string; price: number; role: string }>;
    [key: string]: unknown;
  };
}

export interface OrderEvent {
  id: string;
  order_id: string;
  event_type: string;
  description: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface DeliveryAddress {
  [key: string]: unknown;
  // Structured fields from backend geocode/reverse_geocode
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  // WhatsApp/geo routing extras
  raw_address?: string;
  lat?: number;
  lng?: number;
  distance_km?: number;
  duration_minutes?: number;
  // Legacy aliases kept for backward compatibility
  rua?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  address?: string;
}

export interface Order {
  id: string;
  order_number: string;
  store: string;
  store_id?: string;
  store_name?: string;
  store_slug?: string;
  source?: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_address?: DeliveryAddress;
  shipping_address?: Record<string, unknown>;
  delivery_instructions?: string;
  items: OrderItem[];
  combo_items?: OrderComboItem[];
  items_count?: number;
  subtotal: number;
  tax: number;
  delivery_fee: number;
  shipping_cost?: number;
  discount: number;
  surcharge_value?: number;
  surcharge_reason?: string;
  manual_discount_reason?: string;
  /** Acréscimo cobrado do cliente por pagar com vale. Zero fora do vale. */
  voucher_fee?: number;
  total: number;
  /** Troco do dinheiro: null = ninguém perguntou, 0 = não precisa, > 0 = troco para. */
  change_for?: number | string | null;
  /** Quanto o entregador leva (change_for - total). null quando não informado. */
  change_due?: number | string | null;
  /** Minutos de preparo fotografados da loja ao entrar em preparo. */
  prep_minutes?: number | null;
  /** Previsão de pronto (preparing_at + prep_minutes). null sem previsão. */
  prep_due_at?: string | null;
  /** Fase 3 — soma das cobranças (StorePayment) já pagas. Read-only do backend. */
  amount_paid?: number;
  /** Fase 3 — saldo faltante = max(0, total - amount_paid). Read-only do backend. */
  amount_due?: number;
  /** Fase 3 — true quando amount_due == 0. Read-only do backend. */
  is_fully_paid?: boolean;
  /** Código do cupom que REALMENTE valeu no pedido (vazio quando não houve). */
  coupon_code?: string;
  /** De onde veio o desconto (cupom, resgate, cashback). server2 descontos_do_pedido. */
  descontos?: DescontoDoPedido[];
  /**
   * Quantos pedidos esta pessoa já fez na loja, incluindo este. Só vem no
   * DETALHE — na listagem o backend manda null para não pagar um COUNT por
   * linha.
   */
  pedidos_do_cliente?: number | null;
  status: 'pending' | 'processing' | 'confirmed' | 'preparing' | 'ready' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'completed' | 'refunded' | 'failed' | 'paid';
  payment_status: 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';
  payment_method?: 'pix' | 'cash' | 'credit_card' | 'debit_card' | string;
  pix_code?: string;
  pix_qr_code?: string;
  pix_ticket_url?: string;
  payment_url?: string;
  payment_link?: string;
  init_point?: string;
  access_token?: string;
  payment_preference_id?: string;
  delivery_method?: 'delivery' | 'pickup' | 'digital';
  delivery_provider?: 'none' | 'toca' | 'uber';
  /** Quem levou (atribuído no pedido) — ranking em Equipe e entregas. */
  entregador?: string | null;
  entregador_nome?: string | null;
  tracking_code?: string;
  tracking_url?: string;
  carrier?: string;
  /** API field (server model). Use this as the authoritative customer notes field. */
  customer_notes?: string;
  /** Legacy alias — some older API responses still use `notes` */
  notes?: string;
  internal_notes?: string;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  paid_at?: string | null;
  confirmed_at?: string | null;
  preparing_at?: string | null;
  ready_at?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;
  /** Por que foi cancelado (escolhido no painel ao cancelar). */
  cancel_reason?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  events?: OrderEvent[];
}

export interface CreateOrder {
  store?: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_address?: DeliveryAddress | string;
  delivery_method?: 'delivery' | 'pickup' | 'digital';
  delivery_fee?: number;
  discount?: number;
  surcharge?: number;
  adjustment_reason?: string;
  /** Produto, ou combo com as escolhas (`selections` = {grupo: [ids]}). */
  items: Array<
    | { product_id: string; quantity: number; options?: Record<string, unknown> }
    | { combo_id: string; selections: Record<string, string[]>; quantity: number }
  >;
  payment_method?: 'pix' | 'cash' | 'card_on_delivery' | 'voucher_on_delivery' | 'fiado' | 'credit_card' | 'debit_card';
  /** Cupom: o servidor confere e calcula o desconto. */
  coupon_code?: string;
  /** Dinheiro: troco para quanto (0 = não precisa de troco). */
  change_for?: number;
  /** Vale na entrega: bandeira (vr, sodexo, ticket, alelo). */
  voucher_brand?: string;
  notes?: string;
  scheduled_date?: string;
  scheduled_time?: string;
  customer_notes?: string;
  /**
   * Canal da venda. Sem isto o backend cai em `'web'` e o relatório por canal
   * credita o site pelo que o balcão vendeu. `'pdv'` e `'dashboard'` viram a
   * mesma coluna — venda feita por dentro da loja.
   */
  source?: 'pdv' | 'dashboard';
  /** Pedido de balcão: não enviar as mensagens automáticas de status ao cliente */
  suppress_notifications?: boolean;
  /** Balcão: imprimir cupom do cliente (customer_receipt) na estação 'balcao' */
  print_receipt?: boolean;
}

export interface OrderItemOp {
  op: 'add' | 'add_custom' | 'update' | 'remove';
  item_id?: string;
  product_id?: string;
  quantity?: number;
  /** add_custom: nome do item fora do cardápio; update: renomeia a linha. */
  name?: string;
  /** add_custom: obrigatório; update: troca o preço da linha. */
  unit_price?: number;
}

export interface OrderAdjustPayload {
  discount?: number;
  discount_reason?: string;
  surcharge_value?: number;
  surcharge_reason?: string;
  delivery_fee?: number;
  item_ops?: OrderItemOp[];
  delivery_method?: 'delivery' | 'pickup';
  delivery_address?: Record<string, string>;
  /** '' tira o cupom. */
  coupon_code?: string;
}

// ============================================
// PAYMENT TYPES
// ============================================

export interface Payment {
  id: string;
  order: string;
  gateway: string;
  external_id: string;
  amount: number;
  /**
   * Vocabulário da COBRANÇA, não do pedido: aqui o dinheiro entra como
   * `completed`. O tipo declarava `paid`, que o backend nunca produz para
   * `StorePayment` — e o teste que usava esse valor passava por acidente.
   */
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'refunded' | 'partially_refunded';
  payment_method: string;
  /** Link do Checkout Pro da cobrança — é o que o operador manda pro cliente. */
  payment_url?: string;
  paid_at?: string;
  refunded_at?: string;
  metadata?: Record<string, unknown>;
  /** Lançado à mão (Registrar pagamento). Só nesta linha cabe "Desfazer";
   *  cobrança do gateway vem `null`. */
  lancamento_manual?: LancamentoManual | null;
  created_at: string;
  updated_at: string;
}

export interface LancamentoManual {
  usuario: string;
  registrado_em: string | null;
  observacao: string;
  desfeito_em: string | null;
  desfeito_por: string | null;
}

export interface PaymentGateway {
  id: string;
  name: string;
  gateway_type: string;
  gateway_type_display?: string;
  is_enabled: boolean;
  is_sandbox: boolean;
  is_default: boolean;
  is_active: boolean;
  /** manual = token colado pelo lojista; oauth = autorizado no Mercado Pago. */
  connection_type?: 'manual' | 'oauth';
  /** A tela precisa distinguir "sem gateway" de "gateway sem token". */
  tem_credencial?: boolean;
  token_expirado?: boolean;
  configuration?: Record<string, unknown>;
  /** Só escrita — o backend nunca devolve credencial. */
  access_token?: string;
  created_at?: string;
  updated_at?: string;
}

// ============================================
// DASHBOARD TYPES
// ============================================
// Re-exported from dashboard.ts (canonical, aligned with backend)
export type { DashboardOverview, DashboardCharts } from './dashboard';

export interface DashboardActivity {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

// ============================================
// AUTOMATION TYPES
// ============================================

export type AutoMessageEventType =
  // Welcome & General
  | 'welcome'
  | 'menu'
  | 'business_hours'
  | 'out_of_hours'
  | 'faq'
  // Cart
  | 'cart_created'
  | 'cart_abandoned'
  | 'cart_reminder'
  | 'cart_reminder_30'
  | 'cart_reminder_2h'
  | 'cart_reminder_24h'
  // Payment
  | 'pix_generated'
  | 'pix_reminder'
  | 'pix_expired'
  | 'payment_reminder_1'
  | 'payment_reminder_2'
  | 'payment_confirmed'
  | 'payment_failed'
  // Order Status
  | 'order_received'
  | 'order_confirmed'
  | 'order_preparing'
  | 'order_ready'
  | 'order_shipped'
  | 'order_out_for_delivery'
  | 'order_delivered'
  | 'order_cancelled'
  // Feedback & Support
  | 'feedback_request'
  | 'feedback_received'
  | 'human_handoff'
  | 'human_assigned'
  // Custom
  | 'custom';

export interface AutoMessage {
  id: string;
  account?: string;
  company_id?: string;
  /** Perfil (CompanyProfile) dono da mensagem — vem como `company` na API. */
  company?: string;
  store_id?: string;
  name: string;
  event_type: AutoMessageEventType;
  delay_minutes?: number;
  delay_seconds?: number;
  priority?: number;
  message_text: string;
  message_type: 'text' | 'template' | 'interactive';
  template_name?: string;
  interactive_data?: unknown;
  media_url?: string;
  media_type?: string;
  buttons?: Array<{ id: string; title: string }>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateAutoMessage {
  account?: string;
  company_id?: string;
  name: string;
  event_type: AutoMessageEventType;
  delay_minutes?: number;
  delay_seconds?: number;
  priority?: number;
  message_text: string;
  message_type?: 'text' | 'template' | 'interactive';
  template_name?: string;
  interactive_data?: unknown;
  media_url?: string;
  media_type?: string;
  buttons?: Array<{ id: string; title: string }>;
  is_active?: boolean;
}

export type BusinessHours = Record<string, { open: boolean; start?: string; end?: string }>;

export interface CompanyProfile {
  id: string;
  name: string;
  store_id?: string;
  store_slug?: string;
  store_name?: string;
  company_name?: string;
  slug?: string;
  description?: string;
  phone?: string;
  phone_number?: string;
  email?: string;
  address?: string;
  welcome_message?: string;
  business_hours?: BusinessHours;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Account and API fields
  /** Conta do WhatsApp da loja — de onde vêm os modelos da Meta. */
  account?: string;
  account_phone?: string;
  external_api_key?: string;
  webhook_secret?: string;
  // Business info
  business_type?: string;
  website_url?: string;
  menu_url?: string;
  /** Calculado no server2: o que {website_url}/{menu_url} viram. */
  link_do_cardapio?: string;
  order_url?: string;
  // Automation settings
  auto_reply_enabled?: boolean;
  welcome_message_enabled?: boolean;
  menu_auto_send?: boolean;
  abandoned_cart_notification?: boolean;
  abandoned_cart_delay_minutes?: number;
  pix_notification_enabled?: boolean;
  payment_confirmation_enabled?: boolean;
  order_status_notification_enabled?: boolean;
  delivery_notification_enabled?: boolean;
  use_ai_agent?: boolean;
  default_agent?: string;
  default_agent_id?: string;
  /**
   * Configurações livres do bot (JSON gravável no backend).
   * Chaves conhecidas: bot_order_enabled (bool), bot_cta ({id,title}),
   * allowed_intents (string[]), bot_upsell_categories (string[]).
   * Sempre fazer MERGE ao salvar — nunca substituir o objeto inteiro.
   */
  settings?: Record<string, unknown>;
}

export interface CreateCompanyProfile {
  account_id: string;
  store_id?: string;
  name: string;
  company_name?: string;
  slug?: string;
  description?: string;
  phone?: string;
  phone_number?: string;
  email?: string;
  address?: string;
  welcome_message?: string;
  business_hours?: BusinessHours;
}

export interface UpdateCompanyProfile {
  name?: string;
  company_name?: string;
  description?: string;
  phone?: string;
  phone_number?: string;
  email?: string;
  address?: string;
  welcome_message?: string;
  business_hours?: BusinessHours;
  is_active?: boolean;
  business_type?: string;
  website_url?: string;
  menu_url?: string;
  order_url?: string;
  auto_reply_enabled?: boolean;
  welcome_message_enabled?: boolean;
  menu_auto_send?: boolean;
  abandoned_cart_notification?: boolean;
  abandoned_cart_delay_minutes?: number;
  pix_notification_enabled?: boolean;
  payment_confirmation_enabled?: boolean;
  order_status_notification_enabled?: boolean;
  delivery_notification_enabled?: boolean;
  use_ai_agent?: boolean;
  default_agent?: string | null;
  default_agent_id?: string;
  /** Configurações do bot — enviar SEMPRE mescladas com as existentes. */
  settings?: Record<string, unknown>;
}

export interface AutomationStats {
  period?: { start: string; end: string };
  summary?: {
    total_messages_sent: number;
    total_automations_triggered: number;
    conversion_rate: number;
    revenue_from_automations: number;
  };
  by_event_type?: Partial<Record<AutoMessageEventType, {
    sent: number;
    delivered: number;
    read: number;
    converted: number;
    conversion_rate: number;
  }>>;
  cart_recovery?: {
    abandoned_carts: number;
    reminders_sent: number;
    recovered: number;
    recovery_rate: number;
    revenue_recovered: number;
  };
  payment_reminders?: {
    pending_payments: number;
    reminders_sent: number;
    paid_after_reminder: number;
    conversion_rate: number;
  };
  // Additional fields for log stats
  total?: number;
  today?: number;
  this_week?: number;
  error_rate?: number;
  by_action_type?: Array<{ action_type: string; count: number }>;
  by_day?: Array<{ date: string; count: number }>;
}

export type SessionStatus =
  | 'active'
  | 'cart_created'
  | 'cart_abandoned'
  | 'checkout'
  | 'payment_pending'
  | 'payment_confirmed'
  | 'order_placed'
  | 'completed'
  | 'expired';

export interface CustomerSession {
  id: string;
  conversation?: string;
  session_key?: string;
  data?: Record<string, unknown>;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  // Additional fields
  status: SessionStatus;
  customer_name?: string;
  phone_number?: string;
  customer_email?: string;
  company_name?: string;
  cart_items_count?: number;
  cart_total?: number;
  cart_created_at?: string;
  pix_code?: string;
  pix_expires_at?: string;
  notifications_sent?: Array<{ type: string; sent_at: string }>;
  session_id?: string;
  external_customer_id?: string;
  external_order_id?: string;
  last_activity_at?: string;
}

export interface AutomationLog {
  id: string;
  auto_message?: string;
  company_name?: string;
  conversation?: string;
  event_type?: AutoMessageEventType;
  action_type: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  scheduled_for?: string;
  sent_at?: string;
  phone_number?: string;
  description?: string;
  is_error?: boolean;
  request_data?: Record<string, unknown>;
  response_data?: Record<string, unknown>;
  error_message?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface CompanyProfileStats {
  total_conversations?: number;
  total_messages?: number;
  total_orders?: number;
  total_revenue?: number;
  avg_response_time?: number;
  satisfaction_score?: number;
}

// ============================================
// INTENT DETECTION TYPES
// ============================================

export type IntentType =
  | 'greeting'
  | 'price_check'
  | 'business_hours'
  | 'delivery_info'
  | 'menu_request'
  | 'track_order'
  | 'payment_status'
  | 'location'
  | 'contact'
  | 'faq'
  | 'create_order'
  | 'cancel_order'
  | 'modify_order'
  | 'confirm_payment'
  | 'request_pix'
  | 'add_to_cart'
  | 'product_inquiry'
  | 'customization'
  | 'comparison'
  | 'recommendation'
  | 'complaint'
  | 'general_question'
  | 'unknown'
  | 'human_handoff';

export interface IntentDetectionResult {
  intent: IntentType;
  method: 'regex' | 'llm' | 'none';
  confidence: number;
  entities: Record<string, unknown>;
  original_message: string;
}

export interface IntentStats {
  total_detected: number;
  by_type: Partial<Record<IntentType, number>>;
  by_method: { regex: number; llm: number };
  avg_response_time_ms: number;
  top_intents: Array<{ intent?: IntentType; intent_type?: IntentType; count: number }>;
  period: { start: string; end: string };
}

export interface IntentLog {
  id: string;
  message_id: string;
  conversation_id: string;
  phone_number: string;
  message_text: string;
  intent_type: IntentType;
  method: 'regex' | 'llm' | 'none';
  confidence: number;
  handler_used: string;
  response_text: string;
  response_type: 'text' | 'buttons' | 'list' | 'interactive';
  processing_time_ms: number;
  created_at: string;
}

// ============================================
// INTERACTIVE MESSAGE TYPES
// ============================================

export interface InteractiveMessage {
  type: 'buttons' | 'list';
  body: string;
  buttons?: InteractiveButton[];
  button?: string;
  sections?: InteractiveListSection[];
}

// ============================================
// SCHEDULING TYPES
// ============================================

export interface ScheduledMessage {
  id: string;
  account?: string;
  account_id?: string;
  account_name?: string;
  to_number: string;
  contact_name?: string;
  message_type: 'text' | 'template' | 'image' | 'document' | 'interactive';
  message_text?: string;
  template_name?: string;
  scheduled_for?: string;
  scheduled_at?: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  status_display?: string;
  sent_at?: string;
  error_message?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CreateScheduledMessage {
  account?: string;
  account_id?: string;
  to_number: string;
  contact_name?: string;
  message_type: 'text' | 'template' | 'image' | 'document' | 'interactive';
  message_text?: string;
  template_name?: string;
  scheduled_at: string;
  timezone?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface ScheduledMessageStats {
  total_scheduled?: number;
  total_sent?: number;
  total_failed?: number;
  total_pending?: number;
  delivery_rate?: number;
  total?: number;
  pending?: number;
  sent?: number;
  failed?: number;
  cancelled?: number;
  scheduled_today?: number;
  sent_today?: number;
  by_status?: Record<string, number>;
  upcoming_count?: number;
}

export interface ReportSchedule {
  id: string;
  name: string;
  description?: string;
  report_type: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  email_recipients?: string[];
  recipients?: string[];
  is_active: boolean;
  status?: 'active' | 'paused' | 'disabled';
  status_display?: string;
  day_of_week?: number;
  day_of_month?: number;
  hour?: number;
  last_sent_at?: string;
  next_scheduled_at?: string;
  next_run_at?: string;
  last_error?: string;
  created_at: string;
}

export interface CreateReportSchedule {
  name: string;
  description?: string;
  report_type: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  email_recipients?: string[];
  recipients?: string[];
  store?: string;
  day_of_week?: number;
  day_of_month?: number;
  hour?: number;
  start_date?: string;
  end_date?: string;
  filters?: Record<string, unknown>;
  export_format?: 'csv' | 'xlsx';
}

export interface GeneratedReport {
  id: string;
  name?: string;
  schedule?: string;
  report_type: string;
  file_format?: string;
  period_start: string;
  period_end: string;
  file_url: string;
  file_size: number;
  status: 'generating' | 'completed' | 'failed';
  status_display?: string;
  records_count?: number;
  created_at: string;
}

export interface GenerateReportRequest {
  report_type: string;
  period_start?: string;
  period_end?: string;
  account_id?: string;
  company_id?: string;
  recipients?: string[];
  store?: string;
  format?: 'pdf' | 'csv' | 'xlsx';
  export_format?: 'csv' | 'xlsx';
}

// ============================================
// EXPORT TYPES
// ============================================

export interface ExportParams {
  model?: string;
  entity?: string;
  format?: 'csv' | 'json' | 'xlsx' | 'pdf';
  store?: string;
  store_id?: string;
  status?: string | undefined;
  mode?: string;
  account_id?: string;
  filters?: Record<string, unknown>;
  fields?: string[];
  date_from?: string;
  date_to?: string;
}

// Alias for backward compatibility
export type AutomationLogStats = AutomationStats;

// ============================================
// AUTOMATION SETTINGS
// ============================================

export interface AutomationSettings {
  cart_recovery?: {
    enabled: boolean;
    reminder_30min: boolean;
    reminder_2h: boolean;
    reminder_24h: boolean;
    discount_code?: string;
  };
  payment_reminders?: {
    enabled: boolean;
    reminder_30min: boolean;
    reminder_2h: boolean;
    auto_cancel_after_24h: boolean;
  };
  order_notifications?: {
    enabled: boolean;
    on_confirmed: boolean;
    on_preparing: boolean;
    on_ready: boolean;
    on_out_for_delivery: boolean;
    on_delivered: boolean;
  };
  feedback_request?: {
    enabled: boolean;
    delay_minutes: number;
  };
}

/** Uma origem do desconto do pedido — server2 `services/descontos_do_pedido.py`. */
export interface DescontoDoPedido {
  tipo: 'cupom' | 'fidelidade' | 'cashback' | 'manual' | 'desconto';
  rotulo: string;
  /** Decimal em string, como o backend manda ("5.29"). */
  valor: string;
  /** Só no cupom. */
  codigo?: string;
  /** Só no resgate: o item que saiu grátis. */
  item?: string;
}
