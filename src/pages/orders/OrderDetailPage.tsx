/**
 * Order Detail Page — full-page route wrapper.
 *
 * The real content + logic lives in <OrderDetailContent />, which is shared with
 * <OrderDetailModal />. This route is kept as a deep-link / print / fallback
 * surface (e.g. opening `/stores/:storeId/orders/:id` directly, or a hard reload
 * with `?pedido=` deep links). Day-to-day the dashboard opens the modal instead.
 *
 * A mesma coluna da gaveta do quadro (redesign 15/12), centralizada: o
 * conteúdo desenha cabeçalho e rodapé; esta página só dá a largura.
 */
import React, { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../../hooks';
import { OrderDetailContent } from './OrderDetailContent';
import { EsqueletoDoPedido } from './detalhe/EsqueletoDoPedido';

export const OrderDetailPage: React.FC = () => {
  const { id, storeId: routeStoreId } = useParams<{ id: string; storeId?: string }>();
  const navigate = useNavigate();
  const { store, stores } = useStore();

  const storeRouteBase = useMemo(() => {
    if (!routeStoreId) return store?.id || null;
    const match = stores.find(s => s.id === routeStoreId || s.slug === routeStoreId);
    return match?.id || store?.id || null;
  }, [routeStoreId, store?.id, stores]);
  const ordersRoute = storeRouteBase ? `/stores/${storeRouteBase}/orders` : '/stores';

  return (
    <div className="mx-auto w-full max-w-2xl pb-16 text-fg-token">
      {id ? (
        <OrderDetailContent orderId={id} variant="page" onClose={() => navigate(ordersRoute)} />
      ) : (
        <EsqueletoDoPedido />
      )}
    </div>
  );
};

export default OrderDetailPage;
