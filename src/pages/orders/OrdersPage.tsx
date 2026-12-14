import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { rascunhoDoEstado } from '../../components/orders/newOrder/rascunhoDaConversa';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { BuildingStorefrontIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import CreditosDeCarteiraHoje from './CreditosDeCarteiraHoje';
import {
  Button,
  ConfirmModal,
  EmptyState,
  EsqueletoDoQuadro,
  FalhaAoCarregar,
  PageShell,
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
import { estadoDaLista } from '../../utils/estadoDaLista';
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
import { Expedicao } from './quadro/Expedicao';
import { usePreferencia } from './quadro/PecasDoQuadro';
import { ColunaDoQuadro } from './quadro/ColunaDoQuadro';
import type { AcoesDoCartao, EstadoDoCartao } from './quadro/ColunaDoQuadro';
import { AgendaDoQuadro } from './quadro/AgendaDoQuadro';
import { AcoesDoQuadro, SeloDoQuadro } from './quadro/BarraDoQuadro';
import { EntreguesDeHoje } from './quadro/EntreguesDeHoje';
import { agendaDoPeriodo, atrasadosDoDia, ehPeriodoDaAgenda, quantosNaAgenda } from './quadro/periodoDoQuadro';
import type { PeriodoDoQuadro } from './quadro/periodoDoQuadro';
import { separarAgenda, ordenarPorHorario } from './quadroDoDia';

const getNextAction = proximaAcao;
const OrderCard = CartaoDoPedido;

/** Coluna de trabalho do dia: todas menos Entregue (que mora na gaveta). */
const COLUNAS_DO_DIA = COLUMNS.filter((c) => c.id !== ENTREGUES_DE_HOJE);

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
  const buscaRef = useRef<HTMLInputElement>(null);

  // Teclado de balcão: N abre o novo pedido, / vai para a busca.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      // Com detalhe, modal ou paleta aberta, N é letra digitada lá — não abre pedido por cima.
      if (document.querySelector('[role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') {
        abrirNovoPedido();
      } else if (e.key === '/') {
        e.preventDefault();
        buscaRef.current?.focus();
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

  // O relógio do período: "Atrasados" e a virada do dia andam sozinhos, sem
  // esperar o próximo pedido chegar para recalcular.
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  // Encomenda de amanhã em diante sai do quadro e vai para a agenda (04/12).
  const { doDia, agenda } = useMemo(
    () => separarAgenda(filtrarPedidosDoQuadro(effectiveOrders as StoreOrder[], busca), agora),
    [effectiveOrders, busca, agora],
  );

  // Atrasados · Hoje · Amanhã · 7 dias (pedido do dono, 04/12).
  const [periodo, setPeriodo] = useState<PeriodoDoQuadro>('hoje');
  const naAgenda = ehPeriodoDaAgenda(periodo);

  // As colunas de trabalho de hoje, do próximo a sair para o último. Pedido
  // parado de ontem continua aqui — é justamente o que precisa aparecer.
  const colunasDeHoje = useMemo(
    () => COLUNAS_DO_DIA.map((col) => ({ ...col, orders: ordenarPorHorario(pedidosDaColuna(doDia, col)) })),
    [doDia],
  );
  const atrasados = useMemo(
    () => new Set(atrasadosDoDia(colunasDeHoje.flatMap((c) => c.orders), agora).map((o) => o.id)),
    [colunasDeHoje, agora],
  );
  // "Entregue" mostra só o de hoje (gaveta); o resto vive no Histórico.
  const entreguesHoje = useMemo(
    () => pedidosDaColuna(doDia, COLUMNS.find((c) => c.id === ENTREGUES_DE_HOJE)!),
    [doDia],
  );

  // O que as colunas mostram: o período e o drill-down do Início (?status=).
  const columnData = useMemo(() =>
    colunasDeHoje
      .filter((col) => !focusColumn || col.id === focusColumn)
      .map((col) => (periodo === 'atrasados' ? { ...col, orders: col.orders.filter((o) => atrasados.has(o.id)) } : col)),
  [colunasDeHoje, focusColumn, periodo, atrasados]);
  const algumaColunaComPedido = columnData.some((c) => c.orders.length > 0);

  const agendaVisivel = useMemo(() => agendaDoPeriodo(agenda, periodo, agora), [agenda, periodo, agora]);
  const contagens = useMemo<Record<PeriodoDoQuadro, number>>(() => ({
    atrasados: atrasados.size,
    hoje: colunasDeHoje.reduce((s, c) => s + c.orders.length, 0),
    amanha: quantosNaAgenda(agendaDoPeriodo(agenda, 'amanha', agora).dias),
    semana: quantosNaAgenda(agendaDoPeriodo(agenda, 'semana', agora).dias),
    entregues: entreguesHoje.length,
  }), [atrasados, colunasDeHoje, agenda, agora, entreguesHoje]);

  const [expedicao, alternarExpedicao] = usePreferencia('quadro:modo-expedicao', false);
  // Quadro/Expedição só faz sentido para o fluxo de hoje.
  const fluxoDoDia = periodo === 'hoje' || periodo === 'atrasados';

  // Fila do modal: os pedidos da MESMA lista do pedido aberto, na ordem da
  // tela — habilita a navegação anterior/próximo dentro do OrderDetailModal.
  const modalSiblings = useMemo(() => {
    if (!openOrderId) return undefined;
    const listas: StoreOrder[][] = naAgenda
      ? [[...agendaVisivel.dias, ...agendaVisivel.depois].flatMap((d) => d.pedidos)]
      : periodo === 'entregues'
        ? [entreguesHoje]
        : columnData.map((c) => c.orders);
    const lista = listas.find((l) => l.some((o) => o.id === openOrderId));
    return lista ? lista.map((o) => o.id) : undefined;
  }, [openOrderId, naAgenda, periodo, agendaVisivel, columnData, entreguesHoje]);

  // O que cada cartão precisa além do pedido. Estáveis, para o memo do cartão.
  const estadoDoCartao = useCallback((id: string): EstadoDoCartao => ({
    advancing: advancingId === id,
    cancelling: cancellingId === id,
    isUpdating: localStates.get(id)?.isPending,
    isSuccess: successIds.has(id),
  }), [advancingId, cancellingId, localStates, successIds]);
  const acoesDoCartao = useMemo<AcoesDoCartao>(
    () => ({ onAdvance: handleAdvance, onPay: handlePay, onCancel: handleCancel, onDetail: handleDetail }),
    [handleAdvance, handlePay, handleCancel, handleDetail],
  );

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

  if (!storeQuery) {
    return (
      <EmptyState
        className="h-full"
        icone={<BuildingStorefrontIcon className="h-10 w-10" aria-hidden />}
        titulo="Selecione uma loja para ver os pedidos"
        acao={<Button onClick={() => navigate('/stores')}>Selecionar loja</Button>}
      />
    );
  }

  // Carregando, caiu ou tem quadro. Pedido em cache (tempo real) manda: uma
  // falha de recarga não apaga o que o operador está lendo; e quadro vazio só
  // quando a busca DEU CERTO — senão é "vazio enganoso".
  const estado = estadoDaLista({
    temDados: !loading && (lastSync !== null || storeOrders.length > 0),
    buscando: loading,
    falhou: falhouAoCarregar,
    quantidade: storeOrders.length,
  });

  const conteudo = estado === 'carregando' ? (
    <EsqueletoDoQuadro rotulo="Carregando pedidos" />
  ) : estado === 'falhou' ? (
    <FalhaAoCarregar titulo="Não foi possível carregar os pedidos" onTentarDeNovo={() => loadOrders(true)} />
  ) : periodo === 'entregues' ? (
    <EntreguesDeHoje
      pedidos={entreguesHoje}
      hrefHistorico={`/stores/${storeSlug || storeQuery}/orders/historico`}
      onAbrirPedido={handleDetail}
    />
  ) : naAgenda ? (
    <AgendaDoQuadro
      periodo={periodo === 'amanha' ? 'amanha' : 'semana'}
      dias={agendaVisivel.dias}
      depois={agendaVisivel.depois}
      estadoDoCartao={estadoDoCartao}
      acoes={acoesDoCartao}
      agora={agora}
    />
  ) : expedicao ? (
    <Expedicao
      pedidos={periodo === 'atrasados' ? doDia.filter((o) => atrasados.has(o.id)) : doDia}
      advancingId={advancingId}
      onAdvance={handleAdvance}
      onPay={handlePay}
      onCancel={handleCancel}
      onDetail={handleDetail}
    />
  ) : (
    // Colunas do dia. Vazia ao lado de cheia fica estreita; abaixo de xl,
    // rolagem horizontal — o quadro nunca estoura a tela para baixo.
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-1">
      {columnData.map((col) => (
        <ColunaDoQuadro
          key={col.id}
          id={col.id}
          rotulo={col.label}
          tom={estadoDePedido(col.statuses[0]).tone}
          pedidos={col.orders}
          estreita={!focusColumn && algumaColunaComPedido && col.orders.length === 0}
          extra={col.id === 'preparing' && avgPrepMinutes !== null
            ? <span title="Tempo típico entre confirmar e ficar pronto">típico {tempoCurto(avgPrepMinutes)}</span>
            : undefined}
          estadoDoCartao={estadoDoCartao}
          acoes={acoesDoCartao}
        />
      ))}
    </div>
  );

  const colunaEmFoco = focusColumn ? COLUMNS.find((c) => c.id === focusColumn)?.label : null;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      {/* Altura da tela, rolagem DENTRO de cada coluna (pedido do dono, 04/12):
          o quadro não cresce até 3 telas de altura. */}
      <div className="flex h-full min-h-0 flex-col bg-canvas px-4 pb-3 pt-2 text-fg-token sm:px-6">
        <PageShell
          variante="quadro"
          titulo="Pedidos"
          selo={
            <SeloDoQuadro
              aoVivo={wsConnected}
              atualizando={refreshing}
              onAtualizar={() => loadOrders(true)}
              periodo={periodo}
              contagens={contagens}
              onPeriodo={setPeriodo}
              filtrando={colunaEmFoco ? { rotulo: colunaEmFoco, onLimpar: clearFocus } : null}
            />
          }
          acoes={
            <AcoesDoQuadro
              modo={expedicao ? 'expedicao' : 'quadro'}
              onModo={(m) => { if ((m === 'expedicao') !== expedicao) alternarExpedicao(); }}
              mostrarModo={fluxoDoDia}
              busca={busca}
              onBusca={setBusca}
              buscaRef={buscaRef}
              atualizando={refreshing}
              ultimaSincronizacao={lastSync}
              onAtualizar={() => loadOrders(true)}
              onHistorico={() => navigate(`/stores/${storeQuery}/orders/historico`)}
              onCozinha={() => window.open(`/stores/${storeQuery}/kds`, '_blank', 'noopener,noreferrer')}
              onNovoPedido={() => abrirNovoPedido()}
            />
          }
        >

        {/* Compra de saldo (carteira) não entra nas colunas; a faixa diz o que
            foi, para ninguém procurar um pedido que não existe. */}
        <CreditosDeCarteiraHoje storeSlug={storeQuery} />

        {conteudo}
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
