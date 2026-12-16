import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeftIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { useRootStore, resolveStoreKey } from '../../stores/rootStore';
import { useRealTimeOrders } from '../../hooks/useRealTimeOrders';
import { updateOrderStatus, getOrders } from '../../services/storesApi';
import type { StoreOrder } from '../../services/storesApi';
import { KDS_COLUMNS, groupKdsOrders, proximoPassoDoKds } from './kdsColumns';
import { getErrorMessage } from '../../services/api';
import { getStageStart } from '../orders/orderSla';
import { Skeleton } from '../../components/ui';
import { linhasDasEscolhas } from '../../utils/escolhasDoCombo';
import { formatarDuracao } from '../../utils/duracao';

const EMPTY_ORDERS: StoreOrder[] = [];


/**
 * Comanda (16/12): a cozinha segue o quadro de pedidos — coluna rebaixada,
 * cartão de papel, título da coluna é o nome + a contagem, sem faixa colorida.
 * O atraso fala pelo tempo em tomate e pela borda, sem piscar o cartão inteiro
 * (com 9 atrasados a tela toda pulsava e o texto ficava apagado).
 * Botões: contorno grosso e grande, para o dedo; o "Pronto!" é o passo que
 * mais se toca, mas preto em cada cartão seria uma fileira de pretos.
 */
const BOTAO_DA_COZINHA =
  'border-2 border-border-strong-token bg-surface text-fg-token hover:bg-bg-hover';

const elapsedMinutes = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));

/** KDS — tela de cozinha fullscreen com fonte grande e atualização em tempo real. */
const KdsPage: React.FC = () => {
  const { storeId } = useParams<{ storeId: string }>();
  const nomeDaLoja = useRootStore((st) => st.stores.find((l) => l.id === storeId || l.slug === storeId)?.name);
  const [now, setNow] = useState(() => Date.now());
  const [advancing, setAdvancing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const storeOrders = useRootStore(
    (s) => (storeId ? s.orders[resolveStoreKey(s.stores, storeId)] : undefined),
  ) ?? EMPTY_ORDERS;

  useRealTimeOrders({
    enabled: Boolean(storeId),
    apiUrl: import.meta.env.VITE_API_URL,
    // Base only: o client já monta /ws/stores/<slug>/orders/ — passar o path
    // aqui duplicava o caminho (e "undefined/..." quando a env não existia).
    wsUrl: import.meta.env.VITE_WS_URL,
  });

  // Carga inicial (o WebSocket só entrega eventos novos)
  useEffect(() => {
    if (!storeId) return undefined;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    getOrders({ store: storeId })
      .then((response) => {
        if (cancelled) return;
        useRootStore.getState().setOrders(storeId, response.results);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, reloadKey]);

  // Relógio dos cards (minuto a minuto)
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const grouped = useMemo(() => groupKdsOrders(storeOrders), [storeOrders]);

  const handleAdvance = useCallback(async (order: StoreOrder, columnId: string) => {
    const next = proximoPassoDoKds(columnId, order.delivery_method);
    if (!next || advancing) return;
    setAdvancing(order.id);
    try {
      await updateOrderStatus(order.id, next.status);
      // Otimista: atualizar a store local imediatamente.
      // O cache é chaveado pelo UUID da loja, mas a rota entrega o SLUG em
      // `storeId`. Ler/gravar por `storeId` cru acha um balde vazio e grava `[]`
      // por cima do quadro inteiro — por isso normaliza pela mesma chave que o
      // seletor de exibição (e o setOrders) já usa.
      const { orders, setOrders, stores } = useRootStore.getState();
      const key = resolveStoreKey(stores, storeId);
      const current = orders[key] || [];
      setOrders(key, current.map((o: StoreOrder) =>
        o.id === order.id ? { ...o, status: next.status } : o,
      ));
    } catch (err) {
      // O motivo do servidor (ex.: PIX não confirmado) é o que o cozinheiro precisa ler.
      toast.error(getErrorMessage(err) || 'Erro ao atualizar pedido');
    } finally {
      setAdvancing(null);
    }
  }, [advancing, storeId]);

  const handleRetry = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <div className="min-h-screen bg-canvas text-fg-token p-4">
      <header className="flex items-center justify-between mb-4">
        {/* Tela cheia, fora da casca: sem esta saída, quem chega pelo menu fica preso. */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Voltar ao painel"
            className="rounded-lg border border-border-token p-2 text-fg-muted-token hover:bg-bg-hover hover:text-fg-token"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
          <h1 className="font-display text-2xl font-bold text-fg-token">
            Cozinha{nomeDaLoja ? ` — ${nomeDaLoja}` : ''}
          </h1>
        </div>
        <span className="text-sm font-semibold text-fg-muted-token" aria-live="polite">
          {loading
            ? 'Carregando…'
            : `${grouped.todo.length + grouped.preparing.length + grouped.ready.length} pedidos ativos`}
        </span>
      </header>

      {loadError && !loading && (
        <div
          role="alert"
          className="mb-4 rounded-2xl border-2 border-[var(--danger)] bg-[var(--danger-soft)] p-6 text-center"
        >
          <p className="text-lg font-bold text-danger-token mb-3">
            Erro ao carregar pedidos
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-lg font-bold text-white transition-colors hover:bg-brand-hover"
          >
            <ArrowPathIcon className="h-5 w-5" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
        {KDS_COLUMNS.map((col) => (
          <section
            key={col.id}
            aria-label={col.label}
            aria-busy={loading}
            className="coluna-do-quadro min-h-[70vh] bg-surface-2 p-3"
          >
            <h2 className="mb-3 flex items-baseline gap-2 px-1 font-display text-xl font-bold text-fg-token">
              {col.label}
              <span className="tabular-nums text-fg-muted-token">{grouped[col.id].length}</span>
            </h2>

            <div className="flex flex-col gap-3">
              {loading && grouped[col.id].length === 0 ? (
                <Skeleton variant="card" count={2} />
              ) : (
                <>
                  {grouped[col.id].map((order) => {
                    const minutes = elapsedMinutes(getStageStart(order), now);
                    const urgent = minutes >= 20;
                    return (
                      <article
                        key={order.id}
                        className={[
                          'cartao-do-quadro p-4',
                          urgent && 'border-2 border-[var(--danger)]',
                        ].filter(Boolean).join(' ')}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display text-3xl font-bold tabular-nums text-fg-token">
                            #{order.order_number?.slice(-4) || '—'}
                          </span>
                          <span
                            className={`font-display text-xl font-bold tabular-nums ${
                              urgent ? 'text-danger-token' : 'text-fg-muted-token'
                            }`}
                          >
                            {formatarDuracao(minutes)}
                          </span>
                        </div>

                        <ul className="space-y-1 mb-3">
                          {(order.items || []).map((item) => {
                            // Seleções do combo (saladas/sabores) ligadas a esta linha
                            const combo = (order.combo_items || []).find(
                              (c) => c.order_item === item.id,
                            );
                            const comboPicks = linhasDasEscolhas(combo);
                            return (
                              <li key={item.id} className="text-lg leading-snug text-fg-token">
                                <span className="font-bold">{item.quantity}×</span>{' '}
                                {item.product_name}
                                {item.variant_name ? ` (${item.variant_name})` : ''}
                                {comboPicks.length > 0 && (
                                  <ul className="pl-6 text-base text-fg-muted-token">
                                    {comboPicks.map((linha, i) => (
                                      <li key={i} className={linha.endsWith(':') ? 'font-semibold text-fg-muted-token' : 'whitespace-pre'}>
                                        {linha}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {item.notes && (
                                  <p className="text-sm font-semibold text-warning-token pl-6">
                                    Obs.: {item.notes}
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>

                        {order.customer_notes && (
                          <p className="text-sm font-semibold text-warning-token mb-3">
                            Pedido: {order.customer_notes}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => handleAdvance(order, col.id)}
                          disabled={advancing === order.id}
                          className={[
                            'w-full py-3 rounded-lg text-lg font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
                            BOTAO_DA_COZINHA,
                          ].join(' ')}
                        >
                          {proximoPassoDoKds(col.id, order.delivery_method)?.label}
                        </button>
                      </article>
                    );
                  })}
                  {grouped[col.id].length === 0 && (
                    <p className="text-center text-fg-muted-token py-8 text-sm">
                      {loadError ? '—' : 'Sem pedidos'}
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default KdsPage;
