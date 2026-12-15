/**
 * Order Detail Content — presentational + logic core shared by:
 *  - OrderDetailPage  (full-page route `/stores/:storeId/orders/:id`, kept as
 *    deep-link / print / fallback surface)
 *  - OrderDetailModal (overlay opened from the dashboard via `?pedido=<id>`)
 *
 * It owns ALL data fetching, status transitions, printing, editing, cancel,
 * courier dispatch and PIX charge generation — nothing was lost in the split from
 * the original page. The outer chrome (full-screen background vs modal panel)
 * is provided by the caller so the same content renders in both surfaces.
 */
import { rotuloDoAgendamento } from '../../utils/rotuloDoAgendamento';
import { copyToClipboard } from '../../utils/clipboard';
import { SeloDeEstado } from '../../components/ui/SeloDeEstado';
import { estadoDePedido } from '../../components/ui/estados';
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  PhoneIcon,
  MapPinIcon,
  ClockIcon,
  CheckIcon,
  TruckIcon,
  HomeIcon,
  XMarkIcon,
  ChevronDownIcon,
  BellIcon,
  BellSlashIcon,
  LinkIcon,
  CheckCircleIcon,
  ChatBubbleLeftRightIcon,
  ArrowTopRightOnSquareIcon,
  DocumentDuplicateIcon,
  BuildingStorefrontIcon,
  GlobeAltIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { Button, Modal, PageLoading } from '../../components/common';
import { ordersService, paymentsService, getErrorMessage } from '../../services';
import NotaFiscalPedido from './NotaFiscalPedido';
import { EntregadorDoPedido } from '../../components/orders/EntregadorDoPedido';
import { EntregadorIfood } from '../../components/orders/EntregadorIfood';
import { NegociacaoIfood } from '../../components/orders/NegociacaoIfood';
import { Order, Payment, OrderComboItem } from '../../types';
import { linhasDasEscolhas } from '../../utils/escolhasDoCombo';
import { dadosDoApp } from './pedidoDeApp';
import { SeloDaOrigem } from '../../components/orders/SeloDaOrigem';
import { MarcaDoApp } from '../../components/orders/MarcaDoApp';

// Linhas de seleção de combo: um sabor por linha, repetidos somados
// ("2x Assadinho"). Regra única em utils/escolhasDoCombo.
const comboSelectionLines = (combo: OrderComboItem | undefined): string[] => linhasDasEscolhas(combo);

// Helper para parsear endereço (string JSON ou objeto)
const parseAddress = (addr: string | Record<string, unknown> | undefined): Record<string, string> => {
  if (!addr) return {};
  if (typeof addr === 'string') {
    try {
      const parsed = JSON.parse(addr);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed as Record<string, string>;
      }
      return { address: addr };
    } catch {
      return { address: addr };
    }
  }
  return addr as Record<string, string>;
};
import { useOrderPrint } from '../../components/orders/OrderPrint';
import { BotaoDeImprimir, type DestinoDeImpressao, type ViaDeImpressao } from '../../components/orders/BotaoDeImprimir';
import { getLayoutDaComanda, imprimirNoAgente, previaDaComanda } from '../../services/printing';
import { htmlDaComanda, layoutDaCozinha } from '../../utils/comandaHtml';
import { EditOrderDrawer } from '../../components/orders/EditOrderDrawer';
import { RegistrarPagamentoModal } from '../../components/orders/RegistrarPagamentoModal';
import { DesfazerLancamento } from '../../components/orders/DesfazerLancamento';
import { CancelarPedidoModal } from '../../components/orders/CancelarPedidoModal';
import { saldoDoPedido, podeRegistrarPagamento } from './saldoDoPedido';
import { useStore } from '../../hooks';
import { LinhasDeDesconto } from '../../components/orders/LinhasDeDesconto';
import { LinhaDoTempoDoPedido } from '../../components/orders/LinhaDoTempoDoPedido';
import { proximaAcaoDoPedido } from './proximaAcao';
import { enderecoDaEntrega } from './enderecoDaEntrega';
import { AvisoEnderecoDivergente } from '../../components/orders/AvisoEnderecoDivergente';
import { composicaoDaSalada } from './composicaoDaSalada';
import { textoDoTroco } from './trocoDoPedido';
// Os rótulos moram num arquivo só, com teste que confere contra a lista de
// status do backend: era esta duplicação que deixava "cancelled" cru na tela.
import {
  STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_RECORD_STATUS_LABELS,
  rotuloDePagamento,
} from '../../utils/rotulosDeEstado';
import { formatCurrency, formatPhone, formatPhoneForWhatsApp } from '../../utils/formatters';
import { urlSegura } from '../../utils/urlSegura';

// =============================================================================
// STATUS CONFIGURATION
// =============================================================================

/**
 * De onde o pedido veio.
 *
 * O `source` existia no backend com cinco valores e aparecia só no Histórico:
 * quem abria um pedido não sabia se ele veio do site, do balcão ou do bot — e
 * é a primeira coisa que se pergunta quando o cliente reclama.
 */
const CANAL_DO_PEDIDO: Record<string, string> = {
  web: 'Site',
  pdv: 'Balcão',
  whatsapp: 'WhatsApp',
  payment_link: 'Link de pagamento',
  carteira: 'Carteira',
  dashboard: 'Painel',
  '99food': '99Food',
  ifood: 'iFood',
};



// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

const getManualSurcharge = (metadata?: Record<string, unknown>) => {
  const raw = metadata?.manual_surcharge;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') return Number(raw) || 0;
  if (metadata?.manual_adjustment && typeof metadata.manual_adjustment === 'object') {
    const adjustment = metadata.manual_adjustment as Record<string, unknown>;
    const value = adjustment.surcharge;
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return Number(value) || 0;
  }
  return 0;
};

const getAdjustmentReason = (metadata?: Record<string, unknown>): string | null => {
  if (metadata?.manual_adjustment && typeof metadata.manual_adjustment === 'object') {
    const adjustment = metadata.manual_adjustment as Record<string, unknown>;
    const reason = adjustment.reason;
    if (typeof reason === 'string' && reason.trim()) return reason.trim();
  }
  return null;
};

const getInitials = (name?: string | null) => {
  if (!name) return 'CL';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'CL';
};

const buildCompactAddress = (address: Record<string, string>) => {
  const line1 = [address.street || address.address, address.number].filter(Boolean).join(', ');
  const line2 = [address.neighborhood, address.city, address.state].filter(Boolean).join(' • ');
  const line3 = address.zip_code || address.cep || '';
  const structured = [line1, line2, line3].filter(Boolean).join(' · ');
  return structured || address.raw_address || '';
};

const formatOrderCreatedAt = (value?: string | null) => {
  if (!value) {
    return '--';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '--';
  }

  return format(parsed, "dd 'de' MMMM 'às' HH:mm", { locale: ptBR });
};

const formatScheduledLabel = (
  order: { scheduled_date?: string | null; scheduled_time?: string | null },
): string => rotuloDoAgendamento(order.scheduled_date, order.scheduled_time, 'longo');

// =============================================================================
// MAIN CONTENT COMPONENT
// =============================================================================

export interface OrderDetailContentProps {
  /** Order to display/act on. */
  orderId: string;
  /** Back-button / load-error / cancel-flow exit. Page → navigate; Modal → close. */
  onClose: () => void;
  /**
   * Called after any mutation (status advance, PIX charge, edit) with the fresh
   * order, so the surrounding surface (Kanban board, dashboard list) can update
   * without a full reload. Also fires once after the initial load.
   */
  onOrderChanged?: (order: Order) => void;
  /** 'page' keeps the ArrowLeft label as "voltar"; 'modal' as "fechar". */
  variant?: 'page' | 'modal';
  /**
   * Avisa quando um sub-modal interno (cancelar, editar, pagamento) abre/fecha.
   * O <OrderDetailModal /> externo usa isso pra desligar Escape/click-fora
   * enquanto um sub-modal está por cima — senão o Escape fecharia os dois.
   */
  onNestedOpenChange?: (open: boolean) => void;
}

export const OrderDetailContent: React.FC<OrderDetailContentProps> = ({
  orderId,
  onClose,
  onOrderChanged,
  variant = 'page',
  onNestedOpenChange,
}) => {
  const id = orderId;
  const { printOrder, printHtml } = useOrderPrint();
  const { store } = useStore();

  const [order, setOrder] = useState<Order | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [editing, setEditing] = useState(false);
  // Fase 3 — geração de cobrança PIX (link de pagamento)
  const [chargeAmount, setChargeAmount] = useState<string>('');
  const [registrandoPagamento, setRegistrandoPagamento] = useState(false);
  const [generatingCharge, setGeneratingCharge] = useState(false);
  const [generatedPix, setGeneratedPix] = useState<
    { pix_code?: string; pix_qr_code?: string; ticket_url?: string; via_link?: boolean } | null
  >(null);

  // Imprime o pedido. hidePrices=true gera a comanda da cozinha (sem
  // valores/pagamento); preparo=true gera a via de montagem, com o rendimento
  // e a composição de cada item vindos do catálogo.
  const handlePrint = async (hidePrices = false, preparo = false) => {
    if (!order) return;
    const printOpts = (target: Order | null | undefined) => ({
      storeName: store?.name || target?.store_name || order.store_name || 'Loja',
      storePhone: store?.phone || store?.whatsapp_number || '',
      storeAddress: store?.address && store?.city && store?.state
        ? `${store.address} - ${store.city}/${store.state}`
        : (store?.address || store?.city || store?.state || ''),
      // O painel roda em https: logo servida em http é bloqueada como
      // mixed-content e a comanda sai sem selo, em silêncio.
      storeLogo: (store?.logo_url || store?.logo || '').replace(/^http:\/\//, 'https://'),
      hidePrices,
      preparo,
    });
    // Mesmo papel do print agent: o layout salvo em Impressoras → Layout da
    // comanda. O desenho antigo do navegador só entra se o servidor falhar.
    if (store?.slug) {
      try {
        const template = preparo ? 'prep_ticket' : 'kitchen_ticket';
        const layout = hidePrices ? layoutDaCozinha((await getLayoutDaComanda(store.slug)).data) : undefined;
        const { data } = await previaDaComanda(store.slug, layout, { pedido_id: order.id, template });
        if (data.linhas?.length) {
          printHtml(htmlDaComanda(data.linhas, data.colunas));
          return;
        }
      } catch {
        // cai no desenho local abaixo
      }
    }
    try {
      const freshOrder = id ? await ordersService.getOrder(id) : order;
      printOrder(freshOrder as any, printOpts(freshOrder));
    } catch {
      printOrder(order as any, printOpts(order));
    }
  };

  // Clique principal: direto na impressora da loja (print agent), sem o
  // diálogo do navegador. Sem impressora conectada, cai no navegador.
  const [imprimindoRapido, setImprimindoRapido] = useState(false);
  const imprimir = async (via: ViaDeImpressao, destino: DestinoDeImpressao) => {
    const cozinha = via !== 'pedido';
    const preparo = via === 'preparo';
    if (destino === 'navegador' || !store?.slug) {
      await handlePrint(cozinha, preparo);
      return;
    }
    if (!order || imprimindoRapido) return;
    setImprimindoRapido(true);
    try {
      await imprimirNoAgente(store.slug, order.id, preparo
        ? { template: 'prep_ticket' }
        : cozinha ? { cozinha: true } : undefined);
      toast.success('Enviado para a impressora');
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      toast.error(status === 409 ? 'Nenhuma impressora conectada — abrindo pelo navegador' : 'Não foi possível enviar — abrindo pelo navegador');
      await handlePrint(cozinha, preparo);
    } finally {
      setImprimindoRapido(false);
    }
  };

  useEffect(() => {
    if (id) loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Reporta pro modal externo quando um sub-modal está aberto (cancelar/editar/pagamento),
  // pra ele suspender o fechamento por Escape / click-fora enquanto isso.
  const nestedOpen = showCancelModal || editing || registrandoPagamento;
  useEffect(() => {
    onNestedOpenChange?.(nestedOpen);
  }, [nestedOpen, onNestedOpenChange]);

  // Default do valor da cobrança = saldo faltante (amount_due) ao carregar o pedido.
  useEffect(() => {
    if (order?.amount_due !== undefined && order?.amount_due !== null) {
      setChargeAmount(String(order.amount_due));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  const handleGenerateCharge = async () => {
    if (!order) return;
    const raw = chargeAmount.trim().replace(',', '.');
    const parsed = raw ? Number(raw) : undefined;
    if (parsed !== undefined && (Number.isNaN(parsed) || parsed <= 0)) {
      toast.error('Informe um valor válido para a cobrança.');
      return;
    }
    setGeneratingCharge(true);
    try {
      // "igual ao adjust": usa a rota global (sem slug), mesma da edição de pedido.
      const { payment, order: updated } = await ordersService.generatePayment(order.id, {
        amount: parsed,
        payment_method: 'pix',
      });
      setOrder(updated);
      onOrderChanged?.(updated);
      // Quando o MP recusa o PIX, o backend segue por Checkout Pro e devolve
      // `payment_url`/`init_point` — nunca `ticket_url`. Lendo só as chaves do
      // PIX, a caixa saía VAZIA e o operador ficava com um "Aguardando" na
      // lista de cobranças e nenhum link para mandar ao cliente.
      const viaLink = Boolean(payment.pix_fallback) || payment.payment_method === 'link';
      setGeneratedPix({
        pix_code: (payment.pix_code as string) || undefined,
        pix_qr_code: (payment.pix_qr_code as string) || undefined,
        ticket_url:
          (payment.ticket_url as string)
          || (payment.pix_ticket_url as string)
          || (payment.payment_url as string)
          || (payment.init_point as string)
          || undefined,
        via_link: viaLink,
      });
      const fresh = await paymentsService.getByOrder(order.id).catch(() => payments);
      setPayments(fresh);
      toast.success(viaLink ? 'Cobrança gerada por link de pagamento.' : 'Cobrança PIX gerada!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setGeneratingCharge(false);
    }
  };

  const handleCopyPix = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) toast.success('Código PIX copiado!');
    else toast.error('Não foi possível copiar. Copie manualmente.');
  };

  // Silenciar mensagens automáticas de WhatsApp deste pedido (balcão):
  // enquanto ativo, o backend pula todas as notificações de status.
  const [togglingNotifications, setTogglingNotifications] = useState(false);
  const notificationsSuppressed = Boolean(order?.metadata?.suppress_notifications);
  const handleToggleNotifications = async () => {
    if (!order || togglingNotifications) return;
    setTogglingNotifications(true);
    try {
      const updated = await ordersService.setSuppressNotifications(order.id, !notificationsSuppressed);
      setOrder(updated);
      onOrderChanged?.(updated);
      toast.success(
        !notificationsSuppressed
          ? 'Notificações silenciadas — mudar o status não envia WhatsApp.'
          : 'Notificações reativadas para este pedido.'
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setTogglingNotifications(false);
    }
  };

  // Qual id está sendo carregado agora — respostas de ids antigos são descartadas.
  const idEmVooRef = useRef<string | null>(null);

  const loadOrder = async () => {
    if (!id) return;
    // Vale a última PEDIDA, não a última a responder. O modal tem navegação
    // "anterior/próximo" que troca o `id` na querystring; dois cliques rápidos
    // deixavam duas requisições em voo e a mais lenta sobrescrevia a mais nova.
    // O contador ("5 de 12") e a URL vêm do searchParams, então a tela mostrava
    // o pedido 5 no cabeçalho e os dados do 4 no corpo — e "Marcar entregue"
    // agia sobre `order.id`, ou seja, o pedido ERRADO.
    const idDestaCarga = id;
    idEmVooRef.current = idDestaCarga;
    setIsLoading(true);
    setLoadError(null);
    try {
      const [orderData, paymentsData] = await Promise.all([
        ordersService.getOrder(idDestaCarga),
        paymentsService.getByOrder(idDestaCarga).catch(() => []),
      ]);
      if (idEmVooRef.current !== idDestaCarga) return; // chegou tarde: descarta
      setOrder(orderData);
      setPayments(paymentsData);
      onOrderChanged?.(orderData);
    } catch (error) {
      if (idEmVooRef.current !== idDestaCarga) return;
      // Antes fazia onClose() → em erro transitório o usuário era ejetado da
      // tela (e na variante page, navegava pra lista). Agora mostra retry.
      setLoadError(getErrorMessage(error));
    } finally {
      if (idEmVooRef.current === idDestaCarga) setIsLoading(false);
    }
  };

  /**
   * Relê o pedido sem o PageLoading: usado depois de ações do iFood que mudam
   * o pedido no servidor (cancelar, responder negociação).
   */
  const recarregarSemPiscar = async () => {
    if (!id) return;
    const idDestaCarga = id;
    try {
      const atualizado = await ordersService.getOrder(idDestaCarga);
      if (idEmVooRef.current !== null && idEmVooRef.current !== idDestaCarga) return;
      setOrder(atualizado);
      onOrderChanged?.(atualizado);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const [recalculandoFidelidade, setRecalculandoFidelidade] = useState(false);

  /**
   * Acerta os selos de um pedido já entregue. Necessário porque o crédito é
   * uma fotografia tirada na entrega: mudar os "selos por unidade" de um
   * produto depois da venda não retroage nos pedidos antigos.
   */
  const handleRecalcularFidelidade = async () => {
    if (!order || recalculandoFidelidade) return;
    setRecalculandoFidelidade(true);
    try {
      const r = await ordersService.recalcularFidelidade(order.id);
      if (r.reason === 'sem_cliente') {
        toast('Pedido sem cliente cadastrado — não há conta de fidelidade.');
      } else if (r.reason === 'fidelidade_desligada') {
        toast('A fidelidade está desligada nesta loja.');
      } else if (!r.changed) {
        toast.success(`Já estava certo: ${r.after} selo(s).`);
      } else {
        toast.success(
          `Fidelidade ajustada: ${r.before} → ${r.after} selo(s) (${r.delta > 0 ? '+' : ''}${r.delta}).`,
        );
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRecalculandoFidelidade(false);
    }
  };

  /**
   * Recebe o STATUS final, não um apelido de ação.
   *
   * Antes havia um dicionário de apelidos ('deliver' → out_for_delivery) que
   * duplicava a máquina de estados e escondia qual status ia de fato ser
   * gravado. O passo agora vem pronto de `proximaAcao.ts`.
   */
  const handleAction = async (novoStatus: string, motivo?: string) => {
    if (!order) return;
    setActionLoading(novoStatus);
    try {
      const updated: Order = await ordersService.updateStatus(order.id, novoStatus, undefined, motivo);
      if (novoStatus === 'cancelled') setShowCancelModal(false);
      setOrder(updated);
      onOrderChanged?.(updated);
      toast.success('Status atualizado!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  // Get next action based on current status
  // Antes de qualquer `return` condicional: hook depois de early return muda
  // a quantidade de hooks entre renders e o React derruba a árvore.

  /**
   * O passo seguinte vem de `proximaAcao.ts`, a mesma função do kanban.
   *
   * Esta tela tinha a PRÓPRIA tabela de status e ela ignorava o
   * `delivery_method`: mandava todo pedido por "Marcar como Pronto" antes de
   * "Saiu para Entrega". Como cada status dispara uma mensagem, a cliente de
   * uma entrega recebia "pronto para retirada" e, segundos depois, "está a
   * caminho" (CE-2608129257, 12/ago). Uma cópia da regra a menos.
   *
   * Um único CTA de marca (ouro sobre carvão) — a etiqueta já diz o passo;
   * cor por status virava um arco-íris fora da paleta do painel.
   */
  const nextAction = useMemo(() => {
    if (!order) return null;
    const acao = proximaAcaoDoPedido(order);
    return acao ? { action: acao.status, label: acao.rotulo } : null;
  }, [order]);

  const isCancelled = order?.status.toLowerCase() === 'cancelled';
  const isCompleted = ['delivered', 'completed'].includes(order?.status.toLowerCase() || '');

  if (isLoading) {
    return <PageLoading />;
  }

  if (loadError && !order) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 superficie px-6 py-12 text-center">
        <XMarkIcon className="h-10 w-10 text-[var(--danger)]" />
        <div>
          <p className="text-base font-semibold text-fg-token">
            Não foi possível carregar o pedido
          </p>
          <p className="mt-1 text-sm text-fg-muted-token">{loadError}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={onClose}>
            {variant === 'modal' ? 'Fechar' : 'Voltar'}
          </Button>
          <Button variant="primary" onClick={() => loadOrder()}>
            Tentar novamente
          </Button>
        </div>
      </div>
    );
  }

  if (!order) {
    return <PageLoading />;
  }

  const estadoDoPedido = estadoDePedido(order.status);
  const paymentStatus = order.payment_status || 'pending';
  const paymentStatusLabel = PAYMENT_STATUS_LABELS;

  const paymentLink = order.pix_ticket_url || order.payment_url || order.payment_link || order.init_point || null;
  const hasPaymentBalance = order.amount_due !== undefined && order.amount_due !== null;
  const amountDue = Number(order.amount_due ?? 0);
  const isFullyPaid = order.is_fully_paid === true || (hasPaymentBalance && amountDue <= 0);
  const customerInitials = getInitials(order.customer_name);
  const manualSurcharge =
    Number(order.surcharge_value ?? order.metadata?.manual_surcharge ?? 0) || 0;
  // O saldo gasto vive no metadata do pedido desde que o cashback existe —
  // é o `discount` que o soma junto com o cupom.
  const cashbackUsado = Number(order.metadata?.cashback_aplicado ?? 0) || 0;
  const adjustmentReason =
    order.surcharge_reason?.trim() ||
    order.manual_discount_reason?.trim() ||
    getAdjustmentReason(order.metadata);

  const entrega = enderecoDaEntrega(
    parseAddress(order.delivery_address || order.shipping_address),
  );
  const ehRetirada = order.delivery_method === 'pickup';
  const ehDigital = order.delivery_method === 'digital';
  const telefone = order.customer_phone || '';
  const zap = formatPhoneForWhatsApp(telefone);
  const canal = CANAL_DO_PEDIDO[order.source || ''] ?? null;
  const doApp = dadosDoApp(order as Parameters<typeof dadosDoApp>[0]);
  // Cobranças que não viraram dinheiro ficam recolhidas: um pedido pago com 3
  // tentativas canceladas mostrava 4 linhas de mesmo valor e mesmo peso, e a
  // que importa é a que entrou.
  // Registrar e desfazer devolvem o pedido refeito; a lista vem do servidor de novo.
  const aoMudarPagamento = async (atualizado: Order) => {
    setOrder(atualizado);
    onOrderChanged?.(atualizado);
    const frescas = await paymentsService.getByOrder(atualizado.id).catch(() => payments);
    setPayments(frescas);
  };
  const cobrancasVivas = payments.filter((p) => p.status !== 'cancelled' && p.status !== 'failed');
  const cobrancasMortas = payments.filter((p) => p.status === 'cancelled' || p.status === 'failed');

  /** Um rótulo de seção: peso de texto, não faixa dourada em caixa alta. */
  const Secao: React.FC<{ children: React.ReactNode; acao?: React.ReactNode }> = ({ children, acao }) => (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-sm font-semibold text-fg-token">{children}</h2>
      {acao}
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-5">
        {/* ── Cabeçalho: número, quem, estado e valor ───────────────────── */}
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={onClose}
              aria-label={variant === 'modal' ? 'Fechar' : 'Voltar'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-token text-fg-muted-token transition hover:bg-surface-2 hover:text-fg-token"
            >
              {variant === 'modal' ? <XMarkIcon className="h-5 w-5" /> : <ArrowLeftIcon className="h-5 w-5" />}
            </button>
            {doApp ? (
              <MarcaDoApp app={doApp.app} tamanho="lg" />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-semibold text-[var(--brand)]">
                {customerInitials}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-[-0.02em] text-fg-token">
                {order.customer_name || 'Cliente sem nome'}
              </h1>
              {doApp?.marca && <p className="truncate text-xs font-semibold text-fg-muted-token">{doApp.marca}</p>}
              {doApp && (
                <p className="text-sm font-bold text-fg-token" data-testid="numero-app">
                  {doApp.numero ? <>Pedido {doApp.nome} <span className="font-mono">#{doApp.numero}</span></> : `Pedido ${doApp.nome}`}
                  {doApp.quemEntrega && <span className="font-normal text-fg-muted-token">{' · '}{doApp.quemEntrega}</span>}
                </p>
              )}
              <p className="truncate text-xs text-fg-muted-token">
                <span className="font-mono">#{order.order_number}</span>
                {' · '}{formatOrderCreatedAt(order.created_at)}
                {canal ? <>{' · '}{canal}</> : null}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SeloDaOrigem pedido={order as { metadata?: Record<string, unknown> }} />
            <SeloDeEstado tone={estadoDoPedido.tone}>{estadoDoPedido.rotulo}</SeloDeEstado>
            <span className="text-xl font-semibold tracking-[-0.03em] text-fg-token">
              {formatCurrency(order.total)}
            </span>
          </div>
        </header>

        {/* Disputa aberta tem prazo: fica acima de tudo, logo abaixo do cabeçalho. */}
        {order.source === 'ifood' && (
          <NegociacaoIfood pedidoId={order.id} aoResponder={recarregarSemPiscar} />
        )}

        {doApp && (doApp.codigoEntrega || doApp.codigoRetirada || doApp.erro) && (
          <div className="flex flex-wrap items-center gap-2" data-testid="dados-app">
            {doApp.codigoEntrega && (
              <SeloDeEstado tone="neutral">Código de entrega <span className="ml-1 font-mono font-bold">{doApp.codigoEntrega}</span></SeloDeEstado>
            )}
            {doApp.codigoRetirada && (
              <SeloDeEstado tone="neutral">Código de retirada <span className="ml-1 font-mono font-bold">{doApp.codigoRetirada}</span></SeloDeEstado>
            )}
            {doApp.erro && <span title={doApp.erro}><SeloDeEstado tone="danger">{doApp.nome} não recebeu o último status</SeloDeEstado></span>}
          </div>
        )}

        {/* ── A régua de status, atravessando o topo ────────────────────── */}
        <div className="superficie px-5 py-4">
          <LinhaDoTempoDoPedido pedido={order} />
        </div>

        {/* Entrega iFood com espaço próprio: vivia espremida na barra de
            ações (dono 24/11). Some sozinho em loja sem iFood Entrega. */}
        {order.delivery_method === 'delivery' && !isCancelled && order.source !== '99food' && (
          <EntregadorIfood pedidoId={order.id} aoMudarPedido={recarregarSemPiscar} comoCartao />
        )}

        {/* ── Cliente e entrega: uma faixa horizontal, largura inteira ─────
            Estas três coisas respondem UMA pergunta — para quem e para onde —
            e viviam em três lugares: telefone num cartão, "Delivery" em outro,
            e o endereço três blocos abaixo. */}
        {/* Duas colunas, não três. Os botões moravam numa coluna só deles e
            deixavam 110px de buraco embaixo: botão não é informação, ele
            pertence à coisa que opera. */}
        <section className="grid gap-x-8 gap-y-4 superficie p-5 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div className="min-w-0">
            <p className="mb-1.5 text-xs font-medium text-fg-muted-token">Cliente</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {telefone ? (
                <a href={`tel:${telefone}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg-token hover:underline">
                  <PhoneIcon className="h-4 w-4 shrink-0 text-fg-muted-token" />
                  {formatPhone(telefone)}
                </a>
              ) : (
                <span className="text-sm text-fg-muted-token">Sem telefone</span>
              )}
              {zap && (
                <a
                  href={`https://wa.me/${zap}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-token px-2.5 py-1 text-xs font-semibold text-fg-token transition hover:bg-surface-2"
                >
                  <ChatBubbleLeftRightIcon className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
            </div>
            {typeof order.pedidos_do_cliente === 'number' && order.pedidos_do_cliente > 0 ? (
              <p className="mt-1 text-xs text-fg-muted-token">
                {order.pedidos_do_cliente === 1 ? 'Primeiro pedido' : `${order.pedidos_do_cliente}º pedido na loja`}
              </p>
            ) : null}
            <button
              type="button"
              onClick={handleToggleNotifications}
              disabled={togglingNotifications}
              aria-pressed={notificationsSuppressed}
              title={notificationsSuppressed
                ? 'As mensagens automáticas de status estão silenciadas para este pedido. Clique para reativar.'
                : 'Silenciar as mensagens automáticas de WhatsApp deste pedido (ex.: pedido de balcão).'}
              className={`mt-2 inline-flex items-center gap-1.5 rounded px-1.5 py-1 text-xs font-medium transition disabled:opacity-50 ${
                notificationsSuppressed
                  ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                  : 'text-fg-muted-token hover:bg-surface-2'
              }`}
            >
              {notificationsSuppressed
                ? <><BellSlashIcon className="h-3.5 w-3.5" />Avisos silenciados</>
                : <><BellIcon className="h-3.5 w-3.5" />Avisando a cada etapa</>}
            </button>
          </div>

          <div data-bloco="entrega" className="min-w-0 sm:border-l sm:border-border-token sm:pl-6">
            <p className="mb-1.5 text-xs font-medium text-fg-muted-token">
              {ehRetirada ? 'Retirada' : ehDigital ? 'Cobrança' : 'Entrega'}
            </p>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-fg-token">
              {ehRetirada ? <HomeIcon className="h-4 w-4 shrink-0 text-fg-muted-token" />
                : ehDigital ? <LinkIcon className="h-4 w-4 shrink-0 text-fg-muted-token" />
                : <TruckIcon className="h-4 w-4 shrink-0 text-fg-muted-token" />}
              {ehRetirada ? 'Retirada no balcão'
                : ehDigital ? 'Link de pagamento'
                : entrega.bairro || 'Entrega'}
            </p>
            {/* O endereço fica JUNTO de quem recebe — e com o complemento, que
                é o que faz a entrega chegar. */}
            {!ehRetirada && !ehDigital && !entrega.vazio && (
              <div className="mt-1 space-y-0.5 text-sm leading-snug text-fg-muted-token">
                {entrega.linhas.map((linha) => <p key={linha}>{linha}</p>)}
              </div>
            )}
            {/* Pino longe do que o cliente escreveu: o frete saiu pelo pino e
                o entregador vai para onde ele aponta. Tem que ser visto aqui,
                colado no endereço, antes de a entrega sair — até 14/12 só a
                comanda impressa mostrava. */}
            {!ehRetirada && !ehDigital && (
              <AvisoEnderecoDivergente metadata={order.metadata} className="mt-3" />
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {formatScheduledLabel(order) && (
                <span className="inline-flex items-center gap-1.5 rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-[var(--brand)]">
                  <ClockIcon className="h-3.5 w-3.5" />
                  Agendado: {formatScheduledLabel(order)}
                </span>
              )}
              {!ehRetirada && !ehDigital && entrega.mapa && (
                <a
                  href={urlSegura(entrega.mapa)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-token px-2.5 py-1 text-xs font-semibold text-fg-token transition hover:bg-surface-2"
                >
                  <MapPinIcon className="h-3.5 w-3.5" />
                  Ver no mapa
                </a>
              )}
            </div>
          </div>

        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-5">
            {/* ── Observações: acima dos itens, é instrução de cozinha ── */}
            {(order.customer_notes || order.notes) && (
              <div className="flex gap-2 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-4 py-3 text-sm text-fg-token">
                <ExclamationTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
                <p className="leading-relaxed">{order.customer_notes || order.notes}</p>
              </div>
            )}

            {/* ── O que foi pedido ──────────────────────────────────── */}
            <section className="superficie p-5">
              <Secao
                acao={
                  <span className="text-xs text-fg-muted-token">
                    {order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'itens'}
                  </span>
                }
              >
                Itens
              </Secao>

              <ul className="divide-y divide-border-token">
                {order.items?.map((item, index) => {
                  const combo = order.combo_items?.find((c) => c.order_item === item.id);
                  const selectionLines = comboSelectionLines(combo);
                  const salada = composicaoDaSalada(item.options);
                  // `notes` da salada é a MESMA composição, achatada numa linha
                  // pelo storefront. Mostrar as duas repetiria a receita inteira.
                  const observacao = salada.length ? '' : (item.notes || '');
                  return (
                    <li key={item.id || index} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="mt-px shrink-0 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold text-fg-token">
                        {item.quantity}×
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-snug text-fg-token">
                          {item.product_name}
                          {item.variant_name ? ` — ${item.variant_name}` : ''}
                        </p>

                        {/* A receita, um grupo por linha. O rótulo do papel
                            fica numa coluna fixa para os ingredientes
                            alinharem — quem monta lê de cima a baixo. */}
                        {salada.length > 0 && (
                          <dl className="mt-1.5 space-y-1" data-testid="composicao-salada">
                            {salada.map((grupo) => (
                              <div key={grupo.papel} className="flex gap-2 text-xs leading-snug">
                                <dt className="w-24 shrink-0 text-fg-muted-token">{grupo.papel}</dt>
                                <dd className="min-w-0 flex-1 text-fg-token">
                                  {grupo.itens.join(' · ')}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        {selectionLines.length > 0 && (
                          <ul className="mt-1 space-y-0.5" data-testid="combo-selections">
                            {selectionLines.map((line, i) => (
                              <li key={i} className="text-xs leading-snug text-fg-muted-token">{line}</li>
                            ))}
                          </ul>
                        )}
                        {observacao && (
                          <p className="mt-1 text-xs italic leading-snug text-fg-muted-token">{observacao}</p>
                        )}
                      </div>
                      <div className="w-24 shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums text-fg-token">{formatCurrency(item.subtotal)}</p>
                        {item.quantity > 1 && (
                          <p className="text-xs tabular-nums text-fg-muted-token">{formatCurrency(item.unit_price)} cada</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <dl className="mt-4 space-y-1.5 border-t border-border-token pt-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted-token">Subtotal</dt>
                  <dd>{formatCurrency(order.subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-muted-token">Entrega</dt>
                  <dd>{formatCurrency(order.delivery_fee || order.shipping_cost)}</dd>
                </div>
                {/* De ONDE veio o abatimento: uma linha por origem (cupom com
                    código, resgate com o item grátis, cashback). Dono, 19/10:
                    o resgate aparecia só como "Desconto". Pedido sem a lista
                    (backend antigo) cai nas linhas de antes. */}
                {order.descontos && order.descontos.length > 0 ? (
                  <LinhasDeDesconto descontos={order.descontos} formatar={formatCurrency} />
                ) : (
                  <>
                  {cashbackUsado > 0 ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-fg-muted-token">Cashback usado</dt>
                      <dd className="text-[var(--success)]">-{formatCurrency(cashbackUsado)}</dd>
                    </div>
                  ) : null}
                  {order.coupon_code?.trim() ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-fg-muted-token">Cupom</dt>
                      <dd className="font-mono text-xs">{order.coupon_code.trim()}</dd>
                    </div>
                  ) : null}
                  {order.discount ? (
                    <div className="flex justify-between gap-3">
                      <dt className="text-fg-muted-token">
                        {cashbackUsado > 0 ? 'Desconto total' : 'Desconto'}
                      </dt>
                      <dd className="text-[var(--success)]">-{formatCurrency(order.discount)}</dd>
                    </div>
                  ) : null}
                  </>
                )}
                {manualSurcharge > 0 ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted-token">Acréscimo</dt>
                    <dd>{formatCurrency(manualSurcharge)}</dd>
                  </div>
                ) : null}
                {Number(order.voucher_fee ?? 0) > 0 ? (
                  // Separado do acréscimo manual: este é automático, cobrado
                  // porque o cliente pagou com vale. Somar os dois numa linha
                  // só faria o operador achar que alguém mexeu no pedido.
                  <div className="flex justify-between gap-3">
                    <dt className="text-fg-muted-token">Acréscimo do vale</dt>
                    <dd>{formatCurrency(Number(order.voucher_fee))}</dd>
                  </div>
                ) : null}
                {adjustmentReason ? (
                  <p className="text-xs italic text-fg-muted-token">{adjustmentReason}</p>
                ) : null}
                <div className="flex justify-between gap-3 border-t border-border-token pt-2.5 text-base font-semibold">
                  <dt>Total</dt>
                  <dd className="tracking-[-0.02em]">{formatCurrency(order.total)}</dd>
                </div>
              </dl>
            </section>
          </div>

          {/* ══ Coluna de apoio: dinheiro, nota, tempos ════════════════ */}
          <aside className="flex min-w-0 flex-col gap-5">

            {/* ── Dinheiro ─────────────────────────────────────────── */}
            <section className="superficie p-5">
              <Secao>Pagamento</Secao>

              {hasPaymentBalance && amountDue > 0 ? (
                <div className="flex items-baseline justify-between gap-3 rounded-lg bg-[var(--warning-soft)] px-3 py-2.5">
                  <span className="text-sm font-semibold text-[var(--warning)]">Falta receber</span>
                  <span className="text-lg font-semibold text-[var(--warning)]">{formatCurrency(amountDue)}</span>
                </div>
              ) : isFullyPaid ? (
                <div className="flex items-center gap-2 rounded-lg bg-[var(--success-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--success)]">
                  <CheckCircleIcon className="h-5 w-5 shrink-0" />
                  Pago
                </div>
              ) : (
                <div className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                  paymentStatus === 'failed' ? 'bg-[var(--danger-soft)] text-[var(--danger)]' : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                }`}>
                  {paymentStatusLabel[paymentStatus] || paymentStatus}
                </div>
              )}

              {/* Pago a menor era mudo: o pedido só parava em "processando". */}
              {saldoDoPedido(order).aMenor && (
                <p className="mt-2 text-sm font-semibold text-[var(--warning)]">
                  {saldoDoPedido(order).texto}
                </p>
              )}

              <p className="mt-2 text-sm text-fg-muted-token">
                {rotuloDePagamento(order.payment_method)}
              </p>
              {textoDoTroco(order.change_for, order.change_due) ? (
                <p className="mt-1 text-sm font-semibold text-fg-token" data-testid="troco-do-pedido">
                  {textoDoTroco(order.change_for, order.change_due)}
                </p>
              ) : null}

              {/* Dinheiro na mão / maquininha: sem isto o pedido ficava
                  "Falta receber" para sempre. */}
              {podeRegistrarPagamento(order) && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => setRegistrandoPagamento(true)}
                >
                  Registrar pagamento
                </Button>
              )}

              {/* PIX gravado no pedido: era texto de 200 caracteres para
                  selecionar na mão, em 117 dos 172 pedidos da loja. */}
              {order.pix_code && (
                <div className="mt-3 flex items-center gap-2">
                  {/* O código fica visível, truncado: se o navegador negar a
                      área de transferência, o aviso manda copiar à mão — e
                      sem o texto na tela não haveria o que copiar. */}
                  <code
                    title={order.pix_code}
                    className="min-w-0 flex-1 truncate rounded border border-dashed border-border-token px-2 py-1.5 text-badge text-fg-muted-token"
                  >
                    {order.pix_code}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyPix(order.pix_code as string)}
                    aria-label="Copiar código PIX"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-token px-2.5 py-1.5 text-xs font-semibold text-fg-token transition hover:bg-surface-2"
                  >
                    <DocumentDuplicateIcon className="h-4 w-4" />
                    Copiar
                  </button>
                </div>
              )}

              {paymentLink && (
                <a
                  href={urlSegura(paymentLink)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-token px-3 py-2 text-xs font-semibold text-fg-token transition hover:bg-surface-2"
                >
                  <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                  Abrir link de pagamento
                </a>
              )}

              {/* Cobrar a diferença */}
              {amountDue > 0 && (
                <div className="mt-3 space-y-2 border-t border-border-token pt-3">
                  <label className="block text-xs text-fg-muted-token" htmlFor="valor-da-cobranca">
                    Valor da cobrança (R$)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="valor-da-cobranca"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      aria-label="Valor da cobrança"
                      value={chargeAmount}
                      onChange={(e) => setChargeAmount(e.target.value)}
                      className="w-24 superficie px-2.5 py-2 text-sm outline-none focus:border-[var(--brand)]"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateCharge}
                      disabled={generatingCharge}
                      className="flex-1 rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-on-brand transition hover:bg-[var(--brand-hover)] disabled:opacity-60"
                    >
                      {generatingCharge ? 'Gerando…' : 'Gerar cobrança PIX'}
                    </button>
                  </div>
                </div>
              )}

              {/* PIX recém-gerado */}
              {generatedPix && (
                <div className="mt-3 space-y-2 border-t border-border-token pt-3">
                  {generatedPix.via_link && (
                    <p className="text-xs text-fg-muted-token">
                      O Mercado Pago recusou o PIX. A cobrança seguiu por link — mande o link
                      abaixo para o cliente.
                    </p>
                  )}
                  {generatedPix.pix_code && (
                    <div className="flex items-center gap-2">
                      <code
                        title={generatedPix.pix_code}
                        className="min-w-0 flex-1 truncate rounded border border-dashed border-border-token px-2 py-1.5 text-badge text-fg-muted-token"
                      >
                        {generatedPix.pix_code}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyPix(generatedPix.pix_code!)}
                        aria-label="Copiar código PIX"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--brand)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-brand-soft"
                      >
                        <DocumentDuplicateIcon className="h-4 w-4" />
                        Copiar
                      </button>
                    </div>
                  )}
                  {generatedPix.pix_qr_code && (
                    <img
                      src={generatedPix.pix_qr_code.startsWith('data:')
                        ? generatedPix.pix_qr_code
                        : `data:image/png;base64,${generatedPix.pix_qr_code}`}
                      alt="QR Code PIX"
                      className="mx-auto h-32 w-32 rounded-lg border border-border-token"
                    />
                  )}
                  {generatedPix.ticket_url && (
                    <a
                      href={urlSegura(generatedPix.ticket_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-token px-3 py-2 text-xs font-semibold transition hover:bg-surface-2"
                    >
                      <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                      Abrir link de pagamento
                    </a>
                  )}
                </div>
              )}

              {/* Cobranças: as que valeram em cima, as mortas recolhidas */}
              {cobrancasVivas.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-border-token pt-3 text-xs">
                  {cobrancasVivas.map((payment) => (
                    <li key={payment.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-fg-muted-token">
                        {rotuloDePagamento(payment.payment_method)}
                        {' · '}
                        {/* Vocabulário da COBRANÇA, não do pedido: aqui o
                            dinheiro fica `completed`, o pedido fica `paid`. */}
                        {PAYMENT_RECORD_STATUS_LABELS[payment.status] ?? payment.status}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {/* O link mora no StorePayment. Sem ele na linha, ao
                            reabrir o pedido sobrava "Aguardando" e nada para
                            mandar ao cliente. */}
                        {payment.payment_url && payment.status === 'pending' && (
                          <a
                            href={urlSegura(payment.payment_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-full border border-border-token px-2 py-0.5 font-medium text-fg-token hover:bg-surface-2"
                          >
                            Abrir cobrança
                          </a>
                        )}
                        {/* Só o que foi lançado à mão se desfaz aqui; o do
                            gateway é estorno (CE-2612151525: débito lançado
                            em cima do link já pago no crédito). */}
                        {payment.status === 'completed' && payment.lancamento_manual && !payment.lancamento_manual.desfeito_em && (
                          <DesfazerLancamento
                            orderId={order.id}
                            paymentId={payment.id}
                            storeSlug={store?.slug || undefined}
                            onDesfeito={aoMudarPagamento}
                          />
                        )}
                        <span className="font-semibold text-fg-token">{formatCurrency(payment.amount)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {cobrancasMortas.length > 0 && (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-fg-muted-token hover:text-fg-token">
                    {cobrancasMortas.length} tentativa{cobrancasMortas.length > 1 ? 's' : ''} sem sucesso
                  </summary>
                  <ul className="mt-1.5 space-y-1">
                    {cobrancasMortas.map((payment) => (
                      <li key={payment.id} className="flex items-center justify-between gap-2 text-fg-muted-token">
                        <span className="min-w-0 truncate">
                          {rotuloDePagamento(payment.payment_method)}
                          {' · '}
                          {payment.lancamento_manual?.desfeito_em
                            ? `Desfeito${payment.lancamento_manual.desfeito_por ? ` por ${payment.lancamento_manual.desfeito_por}` : ''}`
                            : (PAYMENT_RECORD_STATUS_LABELS[payment.status] ?? payment.status)}
                        </span>
                        <span className="shrink-0">{formatCurrency(payment.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>

          </aside>
        </div>

        {/* ── Barra de ações: secundárias à esquerda, a principal à direita ── */}
        {/* Fundo OPACO: com `bg-surface/95` os itens passavam por trás e a
            barra parecia flutuar no meio da lista. Ela é o chão da tela, não
            uma camada. */}
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-token bg-surface px-4 py-3 shadow-[0_-8px_16px_-12px_rgba(0,0,0,0.6)] sm:-mx-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <BotaoDeImprimir onImprimir={imprimir} ocupado={imprimindoRapido} />

            <button
              onClick={() => setEditing(true)}
              className="rounded-lg border border-border-token px-3 py-2 text-xs font-medium text-fg-token transition hover:bg-surface-2"
            >
              Editar
            </button>

            {/* Some sozinho em loja sem emissão configurada. */}
            <NotaFiscalPedido orderId={order.id} storeSlug={store?.slug || undefined} variant="barra" />

            {order.delivery_method === 'delivery' && !isCancelled && store?.slug && (
              <EntregadorDoPedido
                storeSlug={store.slug}
                pedidoId={order.id}
                atual={order.entregador}
                atualNome={order.entregador_nome}
                origem={order.source}
                aoMudarPedido={recarregarSemPiscar}
                semIfood
              />
            )}


            {/* Sempre visível: pedido de convidado responde 'sem_cliente' e o
                toast explica — esconder daria a impressão de bug. */}
            <button
              onClick={handleRecalcularFidelidade}
              disabled={recalculandoFidelidade}
              title="Use depois de corrigir os selos de um produto: os pedidos antigos ficam com o valor da época."
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-token px-3 py-2 text-xs font-medium text-fg-token transition hover:bg-surface-2 disabled:opacity-50"
            >
              <ArrowPathIcon className={`h-4 w-4 ${recalculandoFidelidade ? 'animate-spin' : ''}`} />
              Fidelidade
            </button>

            {/* Entregue também se cancela (dono, 06/10): o backend estorna o
                cashback gerado e não devolve estoque. */}
            {!isCancelled && (
              <button
                onClick={() => setShowCancelModal(true)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
              >
                Cancelar pedido
              </button>
            )}
          </div>

          {nextAction && !isCancelled && !isCompleted ? (
            <button
              onClick={() => handleAction(nextAction.action)}
              disabled={!!actionLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand)] px-6 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {actionLoading === nextAction.action ? (
                <>
                  <ArrowPathIcon className="h-4 w-4 animate-spin" />
                  Salvando…
                </>
              ) : (
                <>
                  <CheckIcon className="h-4 w-4" />
                  {nextAction.label}
                </>
              )}
            </button>
          ) : (
            <span className="px-2 text-xs font-medium text-fg-muted-token">
              {isCancelled
                ? `Pedido cancelado${order.cancel_reason ? ` — ${order.cancel_reason}` : ''}`
                : 'Pedido concluído'}
            </span>
          )}
        </div>
      </div>

      {/* Edit Order Drawer */}
      {editing && (
        <EditOrderDrawer
          order={order}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); loadOrder(); }}
        />
      )}

      <RegistrarPagamentoModal
        isOpen={registrandoPagamento}
        order={order}
        onClose={() => setRegistrandoPagamento(false)}
        onRegistrado={aoMudarPagamento}
      />

      {/* Cancelar pede o motivo — 0 dos 37 cancelados tinham motivo em 19/09. */}
      <CancelarPedidoModal
        open={showCancelModal}
        orderNumber={order.order_number}
        loading={actionLoading === 'cancelled'}
        onClose={() => setShowCancelModal(false)}
        onConfirm={(motivo) => handleAction('cancelled', motivo)}
        pedidoId={order.id}
        origem={order.source}
        onCancelado={() => {
          setShowCancelModal(false);
          toast.success('Pedido cancelado no iFood');
          recarregarSemPiscar();
        }}
      />

    </>
  );
};

export default OrderDetailContent;
