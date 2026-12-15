/**
 * Order Detail Page — full-page route wrapper.
 *
 * The real content + logic lives in <OrderDetailContent />, which is shared with
 * <OrderDetailModal />. This route is kept as a deep-link / print / fallback
 * surface (e.g. opening `/stores/:storeId/orders/:id` directly, or a hard reload
 * with `?pedido=` deep links). Day-to-day the dashboard opens the modal instead.
 *
 * Molde M4 (redesign 14/12): o conteúdo desenha o próprio cabeçalho (quem,
 * número, hora) e a coluna de contexto; esta página só dá a largura.
 */
import React, { useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../../hooks';
import { OrderDetailContent, type MoldeDoPedido } from './OrderDetailContent';
import { EsqueletoDoPedido } from './detalhe/EsqueletoDoPedido';

export const OrderDetailPage: React.FC = () => {
  const { id, storeId: routeStoreId } = useParams<{ id: string; storeId?: string }>();
  const navigate = useNavigate();
  // Em teste com o dono (15/12): `?molde=abas|corrida|comanda`. Sai depois da escolha.
  const [searchParams] = useSearchParams();
  const pedido = searchParams.get('molde');
  const molde: MoldeDoPedido = pedido === 'corrida' || pedido === 'comanda' ? pedido : 'abas';
  const { store, stores } = useStore();

  const storeRouteBase = useMemo(() => {
    if (!routeStoreId) return store?.id || null;
    const match = stores.find(s => s.id === routeStoreId || s.slug === routeStoreId);
    return match?.id || store?.id || null;
  }, [routeStoreId, store?.id, stores]);
  const ordersRoute = storeRouteBase ? `/stores/${storeRouteBase}/orders` : '/stores';

  return (
    <div className={molde === 'comanda' ? 'mx-auto w-full max-w-5xl pb-16 text-fg-token' : 'mx-auto w-full max-w-2xl pb-16 text-fg-token'}>
      {id ? (
        <OrderDetailContent orderId={id} variant="page" molde={molde} onClose={() => navigate(ordersRoute)} />
      ) : (
        <EsqueletoDoPedido />
      )}
    </div>
  );
};

export default OrderDetailPage;
