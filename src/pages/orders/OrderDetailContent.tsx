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
 *
 * Redesign 14/12 (molde M4, docs/redesign-painel-2026-12-04): conteúdo à
 * esquerda (para quem, para onde, o quê) e a `ColunaDeContexto` à direita com
 * total, pagamento, status e a UMA ação de avançar — o ouro da tela. Imprimir
 * e Editar no topo; o resto (fidelidade, cancelar) no `⋯`.
 */
import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  ArrowLeftIcon,
  BellIcon,
  BellSlashIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  HomeIcon,
  LinkIcon,
  MapPinIcon,
  PhoneIcon,
  TruckIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';

import {
  Aviso,
  Button,
  ColunaDeContexto,
  FalhaAoCarregar,
  RowActions,
  SeloDeEstado,
  useAtalho,
  type LinhaDeContexto,
  type RowAction,
} from '../../components/ui';
import { estadoDePedido } from '../../components/ui/estados';
import { ordersService, paymentsService, getErrorMessage } from '../../services';
import { EntregadorDoPedido } from '../../components/orders/EntregadorDoPedido';
import { EntregadorIfood } from '../../components/orders/EntregadorIfood';
import { NegociacaoIfood } from '../../components/orders/NegociacaoIfood';
import { SeloDaOrigem } from '../../components/orders/SeloDaOrigem';
import { MarcaDoApp } from '../../components/orders/MarcaDoApp';
import { useOrderPrint } from '../../components/orders/OrderPrint';
import { BotaoDeImprimir, type DestinoDeImpressao, type ViaDeImpressao } from '../../components/orders/BotaoDeImprimir';
import { EditOrderDrawer } from '../../components/orders/EditOrderDrawer';
import { RegistrarPagamentoModal } from '../../components/orders/RegistrarPagamentoModal';
import { CancelarPedidoModal } from '../../components/orders/CancelarPedidoModal';
import { LinhaDoTempoDoPedido } from '../../components/orders/LinhaDoTempoDoPedido';
import { AvisoEnderecoDivergente } from '../../components/orders/AvisoEnderecoDivergente';
import { getLayoutDaComanda, imprimirNoAgente, previaDaComanda } from '../../services/printing';
import { useStore } from '../../hooks';
import { Order, Payment } from '../../types';
import { ACIMA_DA_BARRA_DE_BAIXO } from '../../mobile/acimaDaBarraDeBaixo';
import { cn } from '../../utils/cn';
import { copyToClipboard } from '../../utils/clipboard';
import { htmlDaComanda, layoutDaCozinha } from '../../utils/comandaHtml';
import { formatPhone, formatPhoneForWhatsApp } from '../../utils/formatters';
import { rotuloDoAgendamento } from '../../utils/rotuloDoAgendamento';
// Os rótulos moram num arquivo só, com teste que confere contra a lista de
// status do backend: era esta duplicação que deixava "cancelled" cru na tela.
import { PAYMENT_STATUS_LABELS, rotuloDePagamento } from '../../utils/rotulosDeEstado';
import { urlSegura } from '../../utils/urlSegura';
import { dadosDoApp } from './pedidoDeApp';
import { proximaAcaoDoPedido } from './proximaAcao';
import { enderecoDaEntrega } from './enderecoDaEntrega';
import { textoDoTroco } from './trocoDoPedido';
import { numeroCurto } from './quadroDoDia';
import { EsqueletoDoPedido } from './detalhe/EsqueletoDoPedido';
import { ItensDoPedido } from './detalhe/ItensDoPedido';
import { PagamentoDoPedido, pagamentoTemCorpo, type PixGerado } from './detalhe/PagamentoDoPedido';
import NotaFiscalPedido from './NotaFiscalPedido';
import { Reais } from './detalhe/Reais';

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

const getAdjustmentReason = (metadata?: Record<string, unknown>): string | null => {
  if (metadata?.manual_adjustment && typeof metadata.manual_adjustment === 'object') {
    const adjustment = metadata.manual_adjustment as Record<string, unknown>;
    const reason = adjustment.reason;
    if (typeof reason === 'string' && reason.trim()) return reason.trim();
  }
  return null;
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
  const podeAvancar = Boolean(nextAction && !isCancelled && !isCompleted);

  // Ctrl/⌘+Enter avança o pedido. `camada`: no modal do quadro o atalho vale
  // com o pedido por cima e se cala quando o "Cancelar?" abre sobre ele.
  const raizRef = useRef<HTMLDivElement>(null);
  useAtalho(
    'mod+Enter',
    () => {
      if (nextAction && !actionLoading) handleAction(nextAction.action);
    },
    { descricao: nextAction?.label ?? 'Avançar o pedido', grupo: 'Pedido', camada: raizRef, ativo: podeAvancar },
  );

  if (isLoading) {
    return <EsqueletoDoPedido />;
  }

  if (loadError && !order) {
    return (
      <div className="flex flex-col items-start gap-3">
        <FalhaAoCarregar
          titulo="Não foi possível carregar o pedido"
          descricao={loadError}
          onTentarDeNovo={() => loadOrder()}
          className="w-full"
        />
        <Button variant="ghost" onClick={onClose}>
          {variant === 'modal' ? 'Fechar' : 'Voltar'}
        </Button>
      </div>
    );
  }

  if (!order) {
    return <EsqueletoDoPedido />;
  }

  const estadoDoPedido = estadoDePedido(order.status);
  const paymentStatus = order.payment_status || 'pending';
  const hasPaymentBalance = order.amount_due !== undefined && order.amount_due !== null;
  // Cancelado não tem o que receber: a coluna dizia "Falta receber" e oferecia
  // gerar PIX de um pedido que não vai sair (vitrine, 14/12).
  const faltaNoPedido = Number(order.amount_due ?? 0);
  const amountDue = isCancelled ? 0 : faltaNoPedido;
  const isFullyPaid = order.is_fully_paid === true || (hasPaymentBalance && faltaNoPedido <= 0);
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
  const ehEntrega = !ehRetirada && !ehDigital;
  const telefone = order.customer_phone || '';
  const zap = formatPhoneForWhatsApp(telefone);
  const canal = CANAL_DO_PEDIDO[order.source || ''] ?? null;
  const doApp = dadosDoApp(order as Parameters<typeof dadosDoApp>[0]);
  const agendado = formatScheduledLabel(order);
  const troco = textoDoTroco(order.change_for, order.change_due);
  const pixGerado = generatedPix as PixGerado | null;
  const pagamentoComCorpo = pagamentoTemCorpo(order, payments, amountDue, pixGerado);
  const temCorpo = Boolean((isCancelled && order.cancel_reason) || troco || pagamentoComCorpo);

  // Pagamento = ponto + palavra (DIRECAO, regra 3). O quanto falta vem junto:
  // é o número que o caixa precisa.
  const pagamento: { tom: 'ok' | 'atencao' | 'erro' | 'neutro'; texto: string; falta?: number } =
    isCancelled && !isFullyPaid
      ? { tom: 'neutro', texto: PAYMENT_STATUS_LABELS[paymentStatus] || 'Sem pagamento' }
      : hasPaymentBalance && amountDue > 0
      ? { tom: 'atencao', texto: 'Falta receber', falta: amountDue }
      : isFullyPaid
        ? { tom: 'ok', texto: 'Pago' }
        : {
            tom: paymentStatus === 'failed' ? 'erro'
              : ['refunded', 'partially_refunded', 'cancelled'].includes(paymentStatus) ? 'neutro'
              : 'atencao',
            texto: PAYMENT_STATUS_LABELS[paymentStatus] || paymentStatus,
          };
  const PONTO = { ok: 'bg-[var(--success)]', atencao: 'bg-[var(--warning)]', erro: 'bg-[var(--danger)]', neutro: 'bg-fg-muted-token' };

  const linhasDoContexto: LinhaDeContexto[] = [
    {
      id: 'total',
      rotulo: 'Total',
      valor: <Reais valor={order.total} className="font-display text-2xl font-semibold tracking-tight text-fg-token" />,
    },
    {
      id: 'pagamento',
      rotulo: 'Pagamento',
      valor: (
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-pill', PONTO[pagamento.tom])} />
          {pagamento.texto}{' '}
          {pagamento.falta !== undefined && <Reais valor={pagamento.falta} className="font-semibold" />}
        </span>
      ),
    },
    { id: 'forma', rotulo: 'Forma', valor: rotuloDePagamento(order.payment_method) },
  ];

  const maisAcoes: RowAction[] = [
    // Sempre visível: pedido de convidado responde 'sem_cliente' e o toast
    // explica — esconder daria a impressão de bug.
    { rotulo: recalculandoFidelidade ? 'Recalculando fidelidade…' : 'Recalcular fidelidade', onClick: handleRecalcularFidelidade, desabilitada: recalculandoFidelidade },
  ];
  // Entregue também se cancela (dono, 06/10): o backend estorna o cashback
  // gerado e não devolve estoque.
  if (!isCancelled) maisAcoes.push({ rotulo: 'Cancelar pedido', onClick: () => setShowCancelModal(true), destrutiva: true });

  const LINK_COMO_BOTAO =
    'inline-flex h-10 items-center gap-1.5 rounded border border-border-token bg-surface px-3 text-sm font-semibold text-fg-token transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

  return (
    <>
      <div ref={raizRef} className="flex flex-col gap-6">
        {/* ── Quem e quando; Imprimir e Editar à mão, o resto no ⋯ ─────── */}
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label={variant === 'modal' ? 'Fechar' : 'Voltar'}
              title={variant === 'modal' ? 'Fechar (Esc)' : 'Voltar'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-fg-muted-token transition-colors hover:bg-bg-hover hover:text-fg-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {variant === 'modal' ? <XMarkIcon className="h-5 w-5" /> : <ArrowLeftIcon className="h-5 w-5" />}
            </button>
            {doApp && <MarcaDoApp app={doApp.app} tamanho="lg" />}
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-fg-token sm:text-3xl">
                {order.customer_name || 'Cliente sem nome'}
              </h1>
              {doApp?.marca && <p className="truncate text-caption font-semibold text-fg-muted-token">{doApp.marca}</p>}
              {doApp && (
                <p className="text-body font-semibold text-fg-token" data-testid="numero-app">
                  {doApp.numero ? <>Pedido {doApp.nome} <span className="tabular-nums">#{doApp.numero}</span></> : `Pedido ${doApp.nome}`}
                  {doApp.quemEntrega && <span className="font-normal text-fg-muted-token">{' · '}{doApp.quemEntrega}</span>}
                </p>
              )}
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-caption text-fg-muted-token">
                <span className="font-semibold tabular-nums text-fg-token" title={`Pedido ${order.order_number}`}>
                  #{numeroCurto(order.order_number)}
                </span>
                <span aria-hidden>·</span>
                <span>{formatOrderCreatedAt(order.created_at)}</span>
                {canal && (
                  <>
                    <span aria-hidden>·</span>
                    <span>{canal}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <SeloDaOrigem pedido={order as { metadata?: Record<string, unknown> }} />
            <BotaoDeImprimir onImprimir={imprimir} ocupado={imprimindoRapido} menuAbaixo />
            <Button variant="outline" onClick={() => setEditing(true)}>Editar</Button>
            <RowActions rotulo="Mais ações do pedido" acoes={maisAcoes} />
          </div>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-6">
            {/* Disputa aberta tem prazo: fica acima de tudo. */}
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
                {doApp.erro && <span title={doApp.erro}><SeloDeEstado tone="danger" ponto>{doApp.nome} não recebeu o último status</SeloDeEstado></span>}
              </div>
            )}

            {/* ── A régua de status, plana ─────────────────────────────── */}
            <LinhaDoTempoDoPedido pedido={order} />

            {/* Entrega iFood com espaço próprio (dono 24/11). Some sozinho
                em loja sem iFood Entrega. */}
            {order.delivery_method === 'delivery' && !isCancelled && order.source !== '99food' && (
              <EntregadorIfood pedidoId={order.id} aoMudarPedido={recarregarSemPiscar} comoCartao />
            )}

            {/* Observação é instrução de cozinha: antes dos itens. */}
            {(order.customer_notes || order.notes) && (
              <Aviso tom="atencao" titulo="Observação">
                <span className="leading-relaxed">{order.customer_notes || order.notes}</span>
              </Aviso>
            )}

            {/* ── Para quem e para onde: uma faixa, duas metades ─────────
                Telefone, "Delivery" e o endereço viviam em três lugares; é
                uma pergunta só. */}
            <section aria-label="Cliente e entrega" className="grid gap-x-8 gap-y-5 border-y border-border-token py-5 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <h2 className="text-caption font-medium text-fg-muted-token">Cliente</h2>
                {telefone ? (
                  <a href={`tel:${telefone}`} className="inline-flex items-center gap-2 self-start text-lead font-semibold tabular-nums text-fg-token hover:underline">
                    <PhoneIcon className="h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />
                    {formatPhone(telefone)}
                  </a>
                ) : (
                  <span className="text-body text-fg-muted-token">Sem telefone</span>
                )}
                {typeof order.pedidos_do_cliente === 'number' && order.pedidos_do_cliente > 0 && (
                  <p className="text-caption text-fg-muted-token">
                    {order.pedidos_do_cliente === 1 ? 'Primeiro pedido' : `${order.pedidos_do_cliente}º pedido na loja`}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  {zap && (
                    <a href={`https://wa.me/${zap}`} target="_blank" rel="noreferrer" className={LINK_COMO_BOTAO}>
                      <ChatBubbleLeftRightIcon className="h-4 w-4" aria-hidden />
                      Chamar no WhatsApp
                    </a>
                  )}
                  {/* Silenciar as mensagens automáticas deste pedido (balcão):
                      enquanto ativo, o backend pula as notificações de status. */}
                  <button
                    type="button"
                    onClick={handleToggleNotifications}
                    disabled={togglingNotifications}
                    aria-pressed={notificationsSuppressed}
                    title={notificationsSuppressed ? 'Voltar a avisar o cliente a cada etapa' : 'Silenciar os avisos de WhatsApp deste pedido'}
                    className={cn(
                      'inline-flex h-10 items-center gap-1.5 rounded px-2 text-caption font-medium transition-colors hover:bg-bg-hover disabled:opacity-50',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      notificationsSuppressed ? 'text-[var(--warning)]' : 'text-fg-muted-token',
                    )}
                  >
                    {notificationsSuppressed
                      ? <><BellSlashIcon className="h-4 w-4" aria-hidden />Avisos silenciados</>
                      : <><BellIcon className="h-4 w-4" aria-hidden />Avisando a cada etapa</>}
                  </button>
                </div>
              </div>

              <div data-bloco="entrega" className="flex min-w-0 flex-col gap-1.5 sm:border-l sm:border-border-token sm:pl-8">
                <h2 className="text-caption font-medium text-fg-muted-token">
                  {ehRetirada ? 'Retirada' : ehDigital ? 'Cobrança' : 'Entrega'}
                </h2>
                <p className="flex items-center gap-2 text-lead font-semibold text-fg-token">
                  {ehRetirada ? <HomeIcon className="h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />
                    : ehDigital ? <LinkIcon className="h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />
                    : <TruckIcon className="h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />}
                  {ehRetirada ? 'Retirada no balcão' : ehDigital ? 'Link de pagamento' : entrega.bairro || 'Entrega'}
                </p>
                {/* O endereço com o complemento, que é o que faz a entrega chegar. */}
                {ehEntrega && !entrega.vazio && (
                  <div className="text-body leading-snug text-fg-muted-token">
                    {entrega.linhas.map((linha) => <p key={linha}>{linha}</p>)}
                  </div>
                )}
                {/* Pino longe do que o cliente escreveu: o frete saiu pelo pino
                    e o entregador vai para onde ele aponta. Tem que ser visto
                    aqui, colado no endereço, antes de a entrega sair. */}
                {ehEntrega && <AvisoEnderecoDivergente metadata={order.metadata} className="mt-1.5" />}
                {agendado && (
                  <p className="flex items-center gap-1.5 text-body font-medium text-fg-token">
                    <ClockIcon className="h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />
                    Agendado: {agendado}
                  </p>
                )}
                {((ehEntrega && entrega.mapa) || (order.delivery_method === 'delivery' && !isCancelled && store?.slug)) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5">
                    {ehEntrega && entrega.mapa && (
                      <a href={urlSegura(entrega.mapa)} target="_blank" rel="noreferrer" className={LINK_COMO_BOTAO}>
                        <MapPinIcon className="h-4 w-4" aria-hidden />
                        Ver no mapa
                      </a>
                    )}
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
                  </div>
                )}
              </div>
            </section>

            {/* ── O que foi pedido e a conta ───────────────────────────── */}
            <ItensDoPedido
              order={order}
              cashbackUsado={cashbackUsado}
              acrescimo={manualSurcharge}
              motivoDoAjuste={adjustmentReason}
              juntoDaConta={
                // Some sozinho em loja sem emissão configurada.
                <NotaFiscalPedido orderId={order.id} storeSlug={store?.slug || undefined} variant="barra" />
              }
            />
          </div>

          {/* ══ Coluna de contexto: total, pagamento, status e o passo ═══ */}
          <ColunaDeContexto
            className={ACIMA_DA_BARRA_DE_BAIXO}
            titulo="Pedido"
            selo={<SeloDeEstado tone={estadoDoPedido.tone} ponto>{estadoDoPedido.rotulo}</SeloDeEstado>}
            linhas={linhasDoContexto}
            resumo={<>Total <strong className="font-semibold"><Reais valor={order.total} /></strong></>}
            acao={
              podeAvancar && nextAction ? (
                <Button
                  size="lg"
                  onClick={() => handleAction(nextAction.action)}
                  isLoading={actionLoading === nextAction.action}
                  disabled={!!actionLoading}
                  title="Ctrl+Enter"
                  aria-keyshortcuts="Control+Enter"
                >
                  {actionLoading === nextAction.action ? 'Salvando…' : nextAction.label}
                </Button>
              ) : undefined
            }
          >
            {temCorpo ? (
              <div className="flex flex-col gap-3">
                {isCancelled && order.cancel_reason && (
                  <p className="text-body text-fg-token">
                    <span className="text-fg-muted-token">Motivo: </span>
                    {order.cancel_reason}
                  </p>
                )}
                {troco && (
                  <p className="text-body font-semibold text-fg-token" data-testid="troco-do-pedido">{troco}</p>
                )}
                {pagamentoComCorpo && (
                  <PagamentoDoPedido
                    order={order}
                    payments={payments}
                    falta={amountDue}
                    onRegistrarPagamento={() => setRegistrandoPagamento(true)}
                    valorDaCobranca={chargeAmount}
                    onMudarValorDaCobranca={setChargeAmount}
                    onGerarCobranca={handleGenerateCharge}
                    gerandoCobranca={generatingCharge}
                    pixGerado={pixGerado}
                    onCopiarPix={handleCopyPix}
                  />
                )}
              </div>
            ) : null}
          </ColunaDeContexto>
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
        onRegistrado={async (atualizado) => {
          setOrder(atualizado);
          onOrderChanged?.(atualizado);
          const frescas = await paymentsService.getByOrder(atualizado.id).catch(() => payments);
          setPayments(frescas);
        }}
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
