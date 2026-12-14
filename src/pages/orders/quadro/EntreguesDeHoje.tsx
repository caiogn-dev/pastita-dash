/**
 * Entregues de hoje — a última opção do filtro do quadro (14/12).
 *
 * Histórico do dia: uma linha basta (hora que saiu, nome, valor), em grade
 * para não esticar uma linha de 1.000px; o resto mora no Histórico. Em 04/12
 * eram uma faixa recolhida (o dono achou feia) e depois uma gaveta atrás de um
 * botão; como opção do filtro, aparecem do tamanho certo e a barra cabe numa
 * linha.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { CheckIcon, ClockIcon } from '@heroicons/react/24/outline';

import { EmptyState } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import { formatCurrency } from '../../../utils/formatters';
import { horaNoFuso } from '../../../utils/fusoDeNegocio';
import { numeroCurto } from '../quadroDoDia';

export const EntreguesDeHoje: React.FC<{
  pedidos: StoreOrder[];
  hrefHistorico: string;
  onAbrirPedido: (o: StoreOrder) => void;
}> = ({ pedidos, hrefHistorico, onAbrirPedido }) => (
  <section
    aria-label={`Entregues hoje: ${pedidos.length} ${pedidos.length === 1 ? 'pedido' : 'pedidos'}`}
    className="coluna-do-quadro flex min-h-0 flex-1 flex-col overflow-hidden"
  >
    <header className="flex shrink-0 items-center gap-2 border-b border-border-token px-4 py-3">
      <CheckIcon className="h-4 w-4 text-success-token" aria-hidden />
      <h2 className="text-body font-semibold text-fg-token">Entregues hoje</h2>
      <span className="text-body font-semibold tabular-nums text-fg-muted-token">{pedidos.length}</span>
      <span className="ml-auto text-body font-semibold tabular-nums text-fg-token">
        {formatCurrency(pedidos.reduce((t, o) => t + Number(o.total || 0), 0))}
      </span>
    </header>
    {pedidos.length === 0 ? (
      <EmptyState
        className="flex-1"
        icone={<CheckIcon className="h-10 w-10" aria-hidden />}
        titulo="Nenhum entregue ainda"
        acao={<Link to={hrefHistorico} className="text-body font-semibold text-brand-ink hover:underline">Outros dias</Link>}
      />
    ) : (
      <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] content-start gap-2 overflow-y-auto p-3 [scrollbar-width:thin]">
        {pedidos.map((order) => (
          <button key={order.id} type="button" onClick={() => onAbrirPedido(order)}
            className="cartao-do-quadro grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-left text-body">
            <span className="font-semibold tabular-nums text-fg-muted-token">{horaNoFuso(new Date(order.updated_at || order.created_at))}</span>
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate font-semibold text-fg-token">{order.customer_name || 'Cliente'}</span>
              <span className="shrink-0 font-mono text-caption tabular-nums text-fg-muted-token">#{numeroCurto(order.order_number)}</span>
            </span>
            <span className="font-semibold tabular-nums text-fg-token">{formatCurrency(order.total)}</span>
          </button>
        ))}
        <Link to={hrefHistorico}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-token py-2.5 text-caption text-fg-muted-token hover:border-brand hover:text-brand-ink">
          <ClockIcon className="h-3.5 w-3.5" aria-hidden />
          Outros dias
        </Link>
      </div>
    )}
  </section>
);
