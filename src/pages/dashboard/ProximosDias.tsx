/**
 * Encomendas dos próximos 7 dias na home: o que já está vendido e ainda vai
 * sair. Mesma separação do quadro de pedidos (quadroDoDia), para a home e o
 * quadro nunca discordarem sobre o que é "agenda".
 */
import React, { useEffect, useState } from 'react';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';
import { getOrders, type StoreOrder } from '../../services/storesApi';
import { formatCurrency } from '../../utils/formatters';
import { Button, Secao, Skeleton } from '../../components/ui';
import { separarAgenda, rotuloDoDiaDaAgenda, janelaDoPedido, type DiaDaAgenda } from '../orders/quadroDoDia';

export const ProximosDias: React.FC<{ storeId: string; onAbrir: (id: string) => void; className?: string }> = ({ storeId, onAbrir, className }) => {
  const [dias, setDias] = useState<DiaDaAgenda<StoreOrder>[] | null>(null);

  useEffect(() => {
    let vivo = true;
    getOrders({ store: storeId, quadro: 1 })
      .then((r) => {
        if (!vivo) return;
        const limite = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
        setDias(separarAgenda(r.results).agenda.filter((d) => d.dia <= limite));
      })
      .catch(() => vivo && setDias([]));
    return () => { vivo = false; };
  }, [storeId]);

  const total = (dias ?? []).reduce((s, d) => s + d.soma, 0);

  return (
    <Secao
      titulo="Próximos 7 dias"
      className={className}
      acoes={dias && dias.length > 0 ? <span className="text-sm font-semibold tabular-nums text-fg-muted-token">{formatCurrency(total)}</span> : undefined}
    >
      {dias === null ? (
        <Skeleton count={4} className="h-10" />
      ) : dias.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-sm text-fg-muted-token">
          <CalendarDaysIcon className="h-6 w-6" aria-hidden />
          Nenhuma encomenda marcada
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {dias.map((d) => (
            <div key={d.dia} className="flex flex-col gap-1">
              <div className="flex px-2 pt-2 text-xs font-semibold text-fg-muted-token">
                <span>{rotuloDoDiaDaAgenda(d.dia)}</span>
                <span className="ml-auto tabular-nums">{formatCurrency(d.soma)}</span>
              </div>
              {d.pedidos.map((o) => (
                <Button key={o.id} variant="ghost" fullWidth onClick={() => onAbrir(o.id)}
                  className="h-auto justify-start gap-3 rounded-lg px-2 py-2.5 text-left text-sm font-normal">
                  <span className="w-[84px] shrink-0 text-xs font-semibold tabular-nums text-brand">{janelaDoPedido(o) || 'dia todo'}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-fg-token">{o.customer_name || 'Cliente'}</span>
                  <span className="shrink-0 tabular-nums text-fg-muted-token">{formatCurrency(o.total)}</span>
                </Button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Secao>
  );
};
