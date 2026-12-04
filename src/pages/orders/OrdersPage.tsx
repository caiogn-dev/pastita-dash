import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { rascunhoDoEstado } from '../../components/orders/newOrder/rascunhoDaConversa';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowPathIcon,
  SignalIcon,
  SignalSlashIcon,
  ShoppingCartIcon,
  ClockIcon,
  CalendarDaysIcon,
  ComputerDesktopIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { PageLoading } from '../../components/common';
import CreditosDeCarteiraHoje from './CreditosDeCarteiraHoje';
import {
  Button,
  ConfirmModal,
  FalhaAoCarregar,
  PageShell,
  Gaveta,
  SearchInput,
  SeloDeEstado,
  estadoDePedido,
} from '../../components/ui';
import {
  getOrders,
  updateOrderStatus,
  cancelOrder,
  StoreOrder,
} from '../../services/storesApi';
import { useStore, useOrderDetailModal } from '../../hooks';
import { CancelarPedidoModal } from '../../components/orders/CancelarPedidoModal';
import { RegistrarPagamentoModal } from '../../components/orders/RegistrarPagamentoModal';
import { useTempoRealDosPedidos } from '../../stores/tempoRealDosPedidos';
import { getErrorMessage } from '../../services';
import { useRootStore, resolveStoreKey } from '../../stores/rootStore';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import type { Order } from '../../types';
import { cartaoDoDetalhe } from './cartaoDoDetalhe';

// ─── Column config ────────────────────────────────────────────────────────────
// Extraído para orderColumns.ts (fonte única — usado também pelo drill-down dos KPIs)

import { COLUMNS, resolveFocusColumn } from './orderColumns';
import { pedidosDaColuna, ENTREGUES_DE_HOJE } from './pedidosDoQuadro';
import { filtrarPedidosDoQuadro } from './buscaNoQuadro';
import type { ColumnId } from './orderColumns';
import { pixNaoPago, statusDoArrasto } from './proximaAcao';
import { getAvgPrepMinutes } from './orderSla';
import { CartaoDoPedido, proximaAcao, tempoCurto } from './quadro/CartaoDoPedido';
import type { CartaoDoPedidoProps } from './quadro/CartaoDoPedido';
import { Expedicao } from './quadro/Expedicao';
import { ColunaDaAgenda, ProximosDoDia, usePreferencia } from './quadro/PecasDoQuadro';
import { separarAgenda, ordenarPorHorario } from './quadroDoDia';
import { horaNoFuso } from '../../utils/fusoDeNegocio';
import { formatCurrency } from '../../utils/formatters';

const getNextAction = proximaAcao;
type CardProps = CartaoDoPedidoProps;
const OrderCard = CartaoDoPedido;

// Sortable wrapper for DnD
interface SortableCardProps extends CardProps {
  id: string;
}
const SortableCard: React.FC<SortableCardProps> = ({ id, ...props }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
    >
      <OrderCard {...props} isDragging={isDragging} />
    </div>
  );
};

// Droppable column wrapper
const DroppableColumn: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:thin] transition-colors ${isOver ? 'bg-brand-soft' : ''}`}
    >
      {children}
    </div>
  );
};

// ─── Local optimistic state ───────────────────────────────────────────────────

interface LocalState {
  status: string;
  isPending: boolean;
  isConfirmed: boolean;
  timestamp: number;
}
const LOCAL_TTL = 60000;
// Referência estável para evitar re-render infinito quando a loja não tem pedidos
const EMPTY_ORDERS: StoreOrder[] = [];

// ─── Main Page ────────────────────────────────────────────────────────────────

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { storeId, storeSlug } = useStore();
  const storeQuery = storeSlug || storeId;

  // ── Novo pedido: página dedicada (28/10) ────────────────────────────────
  // No celular o MainLayout troca tudo pelo MobileShell (assistente em passos);
  // aqui, do tablet para cima, o pedido é montado numa tela só. ?novo=1 (botão
  // do dashboard) e o rascunho da conversa (inbox) seguem para lá.
  const [pageParams] = useSearchParams();
  const location = useLocation();
  const abrirNovoPedido = useCallback((state?: unknown) => {
    navigate(storeId ? `/stores/${storeId}/orders/novo` : '/orders', { state });
  }, [navigate, storeId]);
  useEffect(() => {
    if (pageParams.get('novo') || rascunhoDoEstado(location.state)) abrirNovoPedido(location.state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Loading state (local) ────────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Busca do quadro (número, nome ou telefone) e falha da última carga.
  const [busca, setBusca] = useState('');
  const [falhouAoCarregar, setFalhouAoCarregar] = useState(false);

  // Keyboard shortcut: press 'N' when not focused on an input opens the drawer
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      // Com detalhe, modal ou paleta aberta, N é letra digitada lá — não abre pedido por cima.
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'n' || e.key === 'N') {
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          abrirNovoPedido();
        }
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [abrirNovoPedido]);

  // Real-time orders from Zustand store + WebSocket
  // Selector estreito: re-render apenas quando os pedidos DESTA loja mudam,
  // não em qualquer mudança da store global.
  // Lê pela MESMA chave normalizada que o WebSocket usa para escrever.
  const storeOrders = useRootStore(
    (s) => (storeQuery ? s.orders[resolveStoreKey(s.stores, storeQuery)] : undefined)
  ) ?? EMPTY_ORDERS;
  // O alerta sonoro agora é disparado em useRealTimeOrders, na chegada do
  // evento `order.created` — assim toca mesmo com o operador em outra tela.
  // Montar o hook aqui só custava dois listeners de document e um AudioContext
  // (o Chrome limita a 6 por página) sem nunca tocar nada.

  // DnD state
  const [activeId, setActiveId] = useState<string | null>(null);
  const [localStates, setLocalStates] = useState<Map<string, LocalState>>(new Map());
  const [successIds, setSuccessIds] = useState<Set<string>>(new Set());
  const [advancingId, setAdvancingId] = useState<string | null>(null);

  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Tempo real: conectado uma vez só, no layout (PedidosAoVivo). Aqui só o selo.
  const wsConnected = useTempoRealDosPedidos((s) => s.conectado);
  const wsConnectionError = useTempoRealDosPedidos((s) => s.falhou);


  // Aviso único quando o tempo real não conecta — o board continua funcionando
  // via refresh manual/polling, mas o operador precisa saber que não é ao vivo.
  useEffect(() => {
    if (wsConnectionError) {
      toast.error('Conexão em tempo real indisponível — atualizações automáticas de pedidos desativadas');
    }
  }, [wsConnectionError]);

  // Clean up local state when external data catches up
  useEffect(() => {
    setLocalStates((prev: Map<string, LocalState>) => {
      const next = new Map(prev);
      let changed = false;
      const now = Date.now();
      for (const [id, state] of prev.entries()) {
        if (!state.isConfirmed) {
          // Requisição que nunca respondeu (aba suspensa, rede caiu no meio):
          // aqui o TTL ainda faz sentido, senão o card fica "atualizando" para
          // sempre. Só vale para pendente — para confirmado, expirar era o bug.
          if (now - state.timestamp > LOCAL_TTL) {
            next.delete(id);
            changed = true;
          }
          continue;
        }
        const ext = storeOrders.find((o: StoreOrder) => o.id === id);
        // RECONCILIAÇÃO, não expiração cega. Antes o TTL descartava o overlay
        // mesmo com a lista externa ainda no status antigo — e o card voltava
        // sozinho para a coluna anterior. Só descarta quando o servidor já
        // alcançou o estado otimista (ou o pedido sumiu da lista).
        if (!ext || ext.status === state.status) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [storeOrders]);

  // Effective orders: local state takes priority (optimistic updates)
  const effectiveOrders = useMemo(() =>
    storeOrders.map((o: StoreOrder) => {
      const loc = localStates.get(o.id);
      return loc ? { ...o, status: loc.status } : o;
    }),
  [storeOrders, localStates]);

  const patchOrder = useCallback((id: string, patch: Partial<StoreOrder>) => {
    if (!storeQuery) return;
    // Ler do getState() (não do closure) para não sobrescrever updates que
    // chegaram via WebSocket entre o render e o clique (stale closure).
    const { orders, setOrders } = useRootStore.getState();
    const current = orders[resolveStoreKey(useRootStore.getState().stores, storeQuery)] || [];
    setOrders(storeQuery, current.map((o: StoreOrder) => o.id === id ? { ...o, ...patch } : o));
  }, [storeQuery]);

  const handleAdvance = useCallback(async (order: StoreOrder) => {
    const action = getNextAction(order);
    if (!action) return;
    setAdvancingId(order.id);
    try {
      await updateOrderStatus(order.id, action.status);
      patchOrder(order.id, { status: action.status });
      toast.success(`#${order.order_number} → ${action.label}`);
    } catch (err) {
      console.error('[OrdersPage] handleAdvance:', err);
      toast.error(getErrorMessage(err) || 'Erro ao atualizar status');
    } finally {
      setAdvancingId(null);
    }
  }, [patchOrder]);

  // O cifrão marcava PAGO num clique, sem forma nem valor. Agora abre o mesmo
  // "Registrar pagamento" do detalhe: o dono diz como e quanto.
  const [pedidoAPagar, setPedidoAPagar] = useState<StoreOrder | null>(null);
  const handlePay = useCallback((order: StoreOrder) => setPedidoAPagar(order), []);

  // Cancelar pede o motivo (CancelarPedidoModal): 0 dos 37 cancelados em
  // 30 dias tinham motivo quando isto era um "tem certeza?".
  const [pedidoACancelar, setPedidoACancelar] = useState<StoreOrder | null>(null);
  const handleCancel = useCallback((order: StoreOrder) => {
    setPedidoACancelar(order);
  }, []);

  const confirmarCancelamento = useCallback(async (order: StoreOrder, motivo: string) => {
    setCancellingId(order.id);
    try {
      await cancelOrder(order.id, motivo);
      setPedidoACancelar(null);
      patchOrder(order.id, { status: 'cancelled' });
      toast.success(`Pedido #${order.order_number} cancelado`);
    } catch (err) {
      console.error('[OrdersPage] confirmarCancelamento:', err);
      toast.error(getErrorMessage(err) || 'Erro ao cancelar pedido');
    } finally {
      setCancellingId(null);
    }
  }, [patchOrder]);

  // Detalhe do pedido abre em MODAL (sem sair do board). O estado vive na URL
  // (?pedido=<id>) → deep-link + botão voltar do navegador fecham naturalmente.
  const { openOrder, orderId: openOrderId } = useOrderDetailModal();

  // Handlers estáveis para os cards: sem isto, o object/closure recriado a cada
  // render quebra o React.memo do OrderCard e re-renderiza o board inteiro.
  const handleDetail = useCallback((o: StoreOrder) => {
    openOrder(o.id);
  }, [openOrder]);

  // Ação dentro do modal (avançar status / PIX / edição) reflete no card do board
  // sem reload: aplica o patch otimista no rootStore.
  const handleModalOrderChanged = useCallback((o: Order) => {
    patchOrder(o.id, cartaoDoDetalhe(o));
  }, [patchOrder]);


  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // SLA: tempo médio confirmado→pronto dos pedidos carregados
  const avgPrepMinutes = useMemo(() => getAvgPrepMinutes(effectiveOrders), [effectiveOrders]);

  // Drill-down dos KPIs do dashboard: ?status=pending foca a coluna correspondente
  const [searchParams, setSearchParams] = useSearchParams();
  const focusColumn = resolveFocusColumn(searchParams.get('status'));
  const clearFocus = useCallback(() => {
    searchParams.delete('status');
    setSearchParams(searchParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Column → order map (newest first)
  // Encomenda de amanhã em diante sai do quadro e vai para a agenda (04/12).
  const { doDia, agenda } = useMemo(
    () => separarAgenda(filtrarPedidosDoQuadro(effectiveOrders as StoreOrder[], busca)),
    [effectiveOrders, busca],
  );
  
  const columnData = useMemo(() =>
    COLUMNS.filter(col => !focusColumn || col.id === focusColumn).map(col => {
      // "Entregue" mostra só o de hoje; o resto vive no Histórico. As colunas
      // de trabalho em aberto continuam mostrando tudo — pedido parado de
      // ontem é justamente o que precisa aparecer.
      const daColuna = pedidosDaColuna(doDia, col);
      // Trabalho em aberto: o próximo a sair primeiro. Entregues: o último no topo.
      return { ...col, orders: col.id === ENTREGUES_DE_HOJE ? daColuna : ordenarPorHorario(daColuna) };
    }),
  [doDia, focusColumn]);
  const entreguesHoje = useMemo(
    () => pedidosDaColuna(doDia, COLUMNS.find((c) => c.id === ENTREGUES_DE_HOJE)!),
    [doDia],
  );
  const qtdAgenda = agenda.reduce((s, d) => s + d.pedidos.length, 0);

  const [expedicao, alternarExpedicao] = usePreferencia('quadro:modo-expedicao', false);
  // Agenda e Entregues saíram do quadro (04/12): o dono não gostou das faixas
  // recolhidas. Viraram dois botões no topo que abrem uma gaveta lateral.
  const [painelLateral, setPainelLateral] = useState<'agenda' | 'entregues' | null>(null);
  const totalDoDia = useMemo(
    () => doDia.filter((o) => o.status !== 'cancelled').length,
    [doDia],
  );

  // Fila do modal: os pedidos da MESMA coluna do pedido aberto, na ordem do
  // board — habilita a navegação anterior/próximo dentro do OrderDetailModal.
  const modalSiblings = useMemo(() => {
    if (!openOrderId) return undefined;
    const col = columnData.find(c => c.orders.some((o: StoreOrder) => o.id === openOrderId));
    return col ? col.orders.map((o: StoreOrder) => o.id) : undefined;
  }, [openOrderId, columnData]);

  const findColumn = useCallback((orderId: string): ColumnId | null => {
    for (const col of columnData) {
      if (col.orders.some((o) => o.id === orderId)) return col.id;
    }
    return null;
  }, [columnData]);

  const [entregaAConfirmar, setEntregaAConfirmar] = useState<{ id: string; numero: string; status: string } | null>(null);

  const handleDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);

  const handleDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveId(null);
    if (!over) return;

    const orderId = active.id as string;
    const overId = over.id as string;
    const srcCol = findColumn(orderId);
    const isColDrop = COLUMNS.some(c => c.id === overId);
    const destCol = isColDrop ? (overId as ColumnId) : findColumn(overId);

    if (!srcCol || !destCol || srcCol === destCol) return;

    const order = effectiveOrders.find((o: StoreOrder) => o.id === orderId);
    if (!order) return;
    // Retirada arrastada para "Em entrega" vira "pronto p/ retirada".
    const newStatus = statusDoArrasto(order as never, destCol);
    if (destCol !== 'pending' && pixNaoPago(order as never)) {
      toast.error(`#${order.order_number}: o PIX ainda não foi pago`);
      return;
    }
    // "Entregue" fecha o pedido e dá dinheiro/maquininha como recebidos:
    // um arrasto errado não pode fazer isso sem perguntar.
    if (destCol === 'done') {
      setEntregaAConfirmar({ id: orderId, numero: order.order_number, status: newStatus });
      return;
    }
    await moverPedido(orderId, newStatus);
  };

  const moverPedido = async (orderId: string, newStatus: string) => {
    const order = effectiveOrders.find((o: StoreOrder) => o.id === orderId);
    if (!order) return;

    // Optimistic update
    setLocalStates(prev => {
      const next = new Map(prev);
      next.set(orderId, { status: newStatus, isPending: true, isConfirmed: false, timestamp: Date.now() });
      return next;
    });

    try {
      await updateOrderStatus(orderId, newStatus);
      // Torna a mudança DURÁVEL, igual aos botões (handleAdvance/handlePay/
      // handleCancel já faziam patchOrder). O arrasto gravava só em
      // `localStates`, um overlay com TTL de 60s: passado o minuto a entrada era
      // descartada sem nunca ter reconciliado, e o card pulava de volta para a
      // coluna antiga na frente do operador — que arrastava de novo (2º PATCH)
      // ou concluía que o pedido não saiu.
      patchOrder(orderId, { status: newStatus });
      // Com o store atualizado o overlay não é mais necessário.
      setLocalStates(prev => {
        const next = new Map(prev);
        next.delete(orderId);
        return next;
      });
      setSuccessIds(prev => new Set(prev).add(orderId));
      setTimeout(() => setSuccessIds(prev => { const n = new Set(prev); n.delete(orderId); return n; }), 2000);
      toast.success(`#${order.order_number} movido`);
    } catch (err) {
      console.error('[OrdersPage] handleDragEnd:', err);
      setLocalStates(prev => { const n = new Map(prev); n.delete(orderId); return n; });
      toast.error(getErrorMessage(err) || 'Erro ao mover pedido');
    }
  };

  const activeOrder = useMemo(() => effectiveOrders.find((o: StoreOrder) => o.id === activeId) || null, [effectiveOrders, activeId]);

  // Load orders from API
  const loadOrders = useCallback(async (force: boolean = false) => {
    if (!storeQuery) return;
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      // Só o que o quadro mostra (em aberto + entregues de hoje): era a lista
      // dos 500 mais recentes, ~570 KB por abertura.
      const response = await getOrders({ store: storeQuery, quadro: 1 });
      const { setOrders } = useRootStore.getState();
      setOrders(storeQuery, response.results);
      setLastSync(new Date());
      setFalhouAoCarregar(false);
    } catch (error) {
      console.error('[OrdersPage] loadOrders:', error);
      setFalhouAoCarregar(true);
      toast.error(getErrorMessage(error) || 'Erro ao carregar pedidos');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [storeQuery]);

  // Initial load
  useEffect(() => {
    loadOrders();
  }, [storeQuery, loadOrders]);

  if (loading) return <PageLoading />;

  if (!storeQuery) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-fg-muted-token">Selecione uma loja para ver os pedidos.</p>
        <Button onClick={() => navigate('/stores')}>Selecionar loja</Button>
      </div>
    );
  }

  const iconeDaAcao = 'superficie-alta grid h-9 w-9 place-items-center rounded-lg text-fg-muted-token transition-colors hover:border-border-strong-token hover:text-fg-token';

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      {/* Altura da tela, rolagem DENTRO de cada coluna (pedido do dono, 04/12):
          o quadro não cresce mais até 3 telas de altura. */}
      <div className="flex h-full min-h-0 flex-col bg-canvas px-4 pb-3 pt-2 text-fg-token sm:px-6">
        <PageShell
          variante="quadro"
          titulo="Pedidos"
          acoes={
            <>
              <Button size="sm" variant={painelLateral === 'agenda' ? 'secondary' : 'outline'} onClick={() => setPainelLateral('agenda')}
                leftIcon={<CalendarDaysIcon className="h-4 w-4" />}>
                Agenda <span className="tabular-nums text-fg-muted-token">{qtdAgenda}</span>
              </Button>
              <Button size="sm" variant={painelLateral === 'entregues' ? 'secondary' : 'outline'} onClick={() => setPainelLateral('entregues')}
                leftIcon={<CheckIcon className="h-4 w-4 text-success-token" />}>
                Entregues <span className="tabular-nums text-fg-muted-token">{entreguesHoje.length}</span>
              </Button>
              <div role="tablist" aria-label="Modo de visualização" className="superficie flex rounded-lg p-0.5">
                {([['Quadro', false], ['Expedição', true]] as const).map(([rotulo, valor]) => (
                  <Button key={rotulo} role="tab" aria-selected={expedicao === valor} size="sm"
                    variant={expedicao === valor ? 'secondary' : 'ghost'}
                    onClick={() => { if (expedicao !== valor) alternarExpedicao(); }}>
                    {rotulo}
                  </Button>
                ))}
              </div>
              <SeloDeEstado tone={wsConnected ? 'success' : 'neutral'} ponto>
                {wsConnected ? <SignalIcon className="h-3 w-3" aria-hidden /> : <SignalSlashIcon className="h-3 w-3" aria-hidden />}
                {wsConnected ? 'ao vivo' : 'offline'}
              </SeloDeEstado>
              <SearchInput
                className="w-64"
                placeholder="Nº, nome ou telefone"
                aria-label="Buscar pedido no quadro"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
              <button type="button" className={iconeDaAcao} title={lastSync ? `Atualizar (último: ${format(lastSync, 'HH:mm:ss', { locale: ptBR })})` : 'Atualizar'} aria-label="Atualizar" onClick={() => loadOrders(true)}>
                <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
              </button>
              <button type="button" className={iconeDaAcao} title="Histórico" aria-label="Histórico" onClick={() => navigate(`/stores/${storeQuery}/orders/historico`)}>
                <ClockIcon className="h-4 w-4" aria-hidden />
              </button>
              <a href={`/stores/${storeQuery}/kds`} target="_blank" rel="noopener noreferrer" className={iconeDaAcao} title="Tela da cozinha (nova aba)" aria-label="Tela da cozinha">
                <ComputerDesktopIcon className="h-4 w-4" aria-hidden />
              </a>
              <Button onClick={() => abrirNovoPedido()} leftIcon={<ShoppingCartIcon className="h-4 w-4" />} title="Atalho: tecla N">
                Novo pedido
              </Button>
            </>
          }
          selo={
            <div className="ml-2 flex min-w-0 items-center gap-3 border-l border-border-token pl-3">
              <div className="flex shrink-0 items-baseline gap-2 leading-tight">
                <span className="text-sm font-semibold">Hoje <span className="text-brand tabular-nums">{totalDoDia}</span></span>
                {avgPrepMinutes !== null && (
                  <span className="text-xs text-fg-muted-token" title="Tempo médio entre confirmação e pronto">preparo típico {tempoCurto(avgPrepMinutes)}</span>
                )}
              </div>
              <ProximosDoDia pedidos={doDia} onAbrirPedido={handleDetail} />
              {focusColumn && (
                <button
                  type="button"
                  onClick={clearFocus}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-border-token bg-surface px-2.5 py-0.5 text-xs font-semibold text-fg-token transition-colors hover:bg-surface-2"
                  title="Limpar filtro"
                  aria-label={`Limpar filtro: ${COLUMNS.find((c) => c.id === focusColumn)?.label}`}
                >
                  Filtrando: {COLUMNS.find((c) => c.id === focusColumn)?.label}
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          }
        >

        {/* Compra de saldo (carteira) não entra nas colunas; a faixa diz o que
            foi, para ninguém procurar um pedido que não existe. */}
        <CreditosDeCarteiraHoje storeSlug={storeQuery} />

        {/* A carga caiu sem pedido nenhum em mãos: dizer, em vez de um quadro
            vazio que o operador lê como "não tem pedido" (auditoria 20/10). */}
        {falhouAoCarregar && storeOrders.length === 0 && (
          <FalhaAoCarregar
            className="mb-2"
            titulo="Não foi possível carregar os pedidos"
            onTentarDeNovo={() => loadOrders(true)}
          />
        )}

        {painelLateral && (
          <Gaveta onClose={() => setPainelLateral(null)} ariaLabel={painelLateral === 'agenda' ? 'Agenda' : 'Entregues hoje'} className="max-w-md">
            {painelLateral === 'agenda' ? (
              <ColunaDaAgenda dias={agenda} onAbrirPedido={(o) => { setPainelLateral(null); handleDetail(o); }} onRecolher={() => setPainelLateral(null)} />
            ) : (
              <section aria-label="Entregues hoje" className="flex h-full min-h-0 flex-col">
                <header className="flex items-center gap-2 px-5 pb-3 pt-5">
                  <h2 className="text-base font-semibold text-fg-token">Entregues hoje</h2>
                  <span className="text-sm font-semibold tabular-nums text-fg-muted-token">{entreguesHoje.length}</span>
                  <span className="ml-auto text-sm font-semibold tabular-nums text-fg-token">
                    {formatCurrency(entreguesHoje.reduce((t, o) => t + Number(o.total || 0), 0))}
                  </span>
                </header>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-4">
                  {entreguesHoje.length === 0 && <p className="py-10 text-center text-sm text-fg-muted-token">Nenhum entregue ainda</p>}
                  {entreguesHoje.map((order) => (
                    <button key={order.id} type="button" onClick={() => { setPainelLateral(null); handleDetail(order); }}
                      className="cartao-do-quadro grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left text-sm">
                      <span className="font-semibold tabular-nums text-fg-muted-token">{horaNoFuso(new Date(order.updated_at || order.created_at))}</span>
                      <span className="truncate font-semibold text-fg-token">{order.customer_name || 'Cliente'}</span>
                      <span className="font-semibold tabular-nums text-fg-token">{formatCurrency(order.total)}</span>
                    </button>
                  ))}
                  <Link to={`/stores/${storeSlug}/orders/historico`}
                    className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-token py-2.5 text-xs text-fg-muted-token hover:border-brand hover:text-brand">
                    <ClockIcon className="h-3.5 w-3.5" />
                    Outros dias
                  </Link>
                </div>
              </section>
            )}
          </Gaveta>
        )}

        {expedicao ? (
          <Expedicao pedidos={doDia} advancingId={advancingId} onAdvance={handleAdvance} onPay={handlePay} onCancel={handleCancel} onDetail={handleDetail} />
        ) : (
        <>
        {/* Agenda | colunas do dia. Coluna vazia vira faixa de 48px; as com
            pedido dividem a largura. Abaixo de xl, rolagem horizontal. */}
        <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto pb-1">
          {columnData.filter((col) => col.id !== ENTREGUES_DE_HOJE).map((col) => {
            const { tone } = estadoDePedido(col.statuses[0]);
            return (
              <section
                key={col.id}
                aria-label={`${col.label}: ${col.orders.length} ${col.orders.length === 1 ? 'pedido' : 'pedidos'}`}
                className="coluna-do-quadro flex min-w-[260px] flex-1 flex-col overflow-hidden"
              >
                <header className="flex items-center gap-2 px-4 pb-2 pt-4">
                  <SeloDeEstado tone={tone} ponto>{col.label}</SeloDeEstado>
                  <span className="text-sm font-semibold tabular-nums text-fg-muted-token">{col.orders.length}</span>
                </header>

                <SortableContext items={col.orders.map(o => o.id)} strategy={verticalListSortingStrategy}>
                  <DroppableColumn id={col.id}>
                    {col.orders.length === 0 && (
                      <p className="grid flex-1 place-items-center py-6 text-sm text-fg-muted-token">Nenhum pedido</p>
                    )}
                    {col.orders.map((order: StoreOrder, i: number) => (
                      <SortableCard
                        key={order.id}
                        id={order.id}
                        order={order}
                        destaque={i === 0}
                        advancing={advancingId === order.id}
                        cancelling={cancellingId === order.id}
                        isUpdating={localStates.get(order.id)?.isPending}
                        isSuccess={successIds.has(order.id)}
                        onAdvance={handleAdvance}
                        onPay={handlePay}
                        onCancel={handleCancel}
                        onDetail={handleDetail}
                      />
                    ))}

                  </DroppableColumn>
                </SortableContext>
              </section>
            );
          })}
        </div>
        </>
        )}
        </PageShell>
      </div>

      {/* Drag overlay */}
      <DragOverlay>
        {activeOrder ? (
          <div className="rotate-2 scale-105 shadow-2xl opacity-90">
            <OrderCard
              order={activeOrder}
              advancing={false} cancelling={false} isDragging
              onAdvance={() => {}} onPay={() => {}} onCancel={() => {}} onDetail={() => {}}
            />
          </div>
        ) : null}
      </DragOverlay>
      {pedidoAPagar && (
        <RegistrarPagamentoModal
          isOpen
          order={pedidoAPagar}
          onClose={() => setPedidoAPagar(null)}
          onRegistrado={(atualizado) => {
            patchOrder(pedidoAPagar.id, {
              payment_status: atualizado.payment_status,
              amount_paid: atualizado.amount_paid,
              amount_due: atualizado.amount_due,
            } as Partial<StoreOrder>);
            setPedidoAPagar(null);
          }}
        />
      )}

      <CancelarPedidoModal
        open={pedidoACancelar !== null}
        orderNumber={pedidoACancelar?.order_number ?? ''}
        loading={pedidoACancelar !== null && cancellingId === pedidoACancelar.id}
        onClose={() => setPedidoACancelar(null)}
        onConfirm={(motivo) => { if (pedidoACancelar) confirmarCancelamento(pedidoACancelar, motivo); }}
        pedidoId={pedidoACancelar?.id}
        origem={pedidoACancelar?.source}
        onCancelado={() => {
          if (!pedidoACancelar) return;
          patchOrder(pedidoACancelar.id, { status: 'cancelled' });
          toast.success(`Pedido #${pedidoACancelar.order_number} cancelado no iFood`);
          setPedidoACancelar(null);
        }}
      />


      {/* Detalhe do pedido em modal (aberto via ?pedido=<id>) */}
      <OrderDetailModal onOrderChanged={handleModalOrderChanged} siblings={modalSiblings} />
      <ConfirmModal
        open={Boolean(entregaAConfirmar)}
        onClose={() => setEntregaAConfirmar(null)}
        onConfirm={() => {
          const alvo = entregaAConfirmar;
          setEntregaAConfirmar(null);
          if (alvo) moverPedido(alvo.id, alvo.status);
        }}
        title={`Marcar #${entregaAConfirmar?.numero ?? ''} como entregue?`}
        message="O pedido sai do quadro e o pagamento na entrega conta como recebido."
        confirmText="Entregue"
        cancelText="Voltar"
        variant="warning"
      />
    </DndContext>
  );
};

export default OrdersPage;
