/**
 * Modo Expedição (04/12, pedido do dono, no espírito do iFood): o quadro
 * responde "em que etapa está?"; a expedição responde "o que sai agora, para
 * onde, e o que cobrar na porta?". Uma linha por pedido, agrupada pelo
 * momento da saída: Prontos → Em rota → Na cozinha.
 */
import React from 'react';
import { ArrowPathIcon, CheckIcon, MapPinIcon, BuildingStorefrontIcon } from '@heroicons/react/24/outline';

import { Button, RowActions, estadoDePagamento } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import { formatCurrency } from '../../../utils/formatters';
import { horaNoFuso } from '../../../utils/fusoDeNegocio';
import { janelaDoPedido, numeroCurto, ordenarPorHorario } from '../quadroDoDia';
import { precisaCobrar, proximaAcao } from './CartaoDoPedido';

const GRUPOS: { id: string; rotulo: string; status: string[] }[] = [
  { id: 'prontos', rotulo: 'Prontos para sair', status: ['ready'] },
  { id: 'rota', rotulo: 'Em rota', status: ['out_for_delivery', 'shipped'] },
  { id: 'cozinha', rotulo: 'Na cozinha', status: ['preparing', 'confirmed', 'paid', 'payment_confirmed'] },
];

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v) : (v as number);
  return Number.isFinite(n) ? n : 0;
};

function destino(o: StoreOrder): { titulo: string; sub: string } {
  if (o.delivery_method !== 'delivery') return { titulo: 'Retirada no balcão', sub: '' };
  const a = o.delivery_address || {};
  const rua = [a.street || a.rua, a.number || a.numero].filter(Boolean).join(', ');
  const bairro = (a.neighborhood as string) || '';
  const km = a.distance_km ? `${String(a.distance_km).replace('.', ',')} km` : '';
  return {
    titulo: bairro || rua || (a.raw_address as string) || 'Endereço não informado',
    sub: [bairro ? rua : '', km].filter(Boolean).join(' · '),
  };
}

const COLUNAS = 'grid grid-cols-[96px_64px_minmax(140px,1.2fr)_minmax(180px,1.6fr)_minmax(120px,1fr)_220px] items-center gap-4';

export const Expedicao: React.FC<{
  pedidos: StoreOrder[];
  advancingId: string | null;
  onAdvance: (o: StoreOrder) => void;
  onPay: (o: StoreOrder) => void;
  onCancel: (o: StoreOrder) => void;
  onDetail: (o: StoreOrder) => void;
}> = ({ pedidos, advancingId, onAdvance, onPay, onCancel, onDetail }) => (
  <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-2 [scrollbar-width:thin]">
    {GRUPOS.map((g) => {
      const lista = ordenarPorHorario(pedidos.filter((o) => g.status.includes(o.status)));
      return (
        <section key={g.id} aria-label={`${g.rotulo}: ${lista.length}`} className="superficie overflow-hidden rounded-xl">
          <header className="flex items-center gap-2 px-5 pb-2 pt-4">
            <h2 className="text-base font-semibold text-fg-token">{g.rotulo}</h2>
            <span className="text-sm font-semibold tabular-nums text-fg-muted-token">{lista.length}</span>
          </header>
          {lista.length === 0 ? (
            <p className="px-5 pb-4 text-sm text-fg-muted-token">Nenhum pedido</p>
          ) : (
            <div className="overflow-x-auto">
              <div className={`${COLUNAS} min-w-[900px] px-5 pb-1 text-xs font-semibold text-fg-muted-token`}>
                <span>Horário</span><span>Pedido</span><span>Cliente</span><span>Destino</span><span>Na porta</span><span />
              </div>
              <ul className="min-w-[900px]">
                {lista.map((o) => {
                  const d = destino(o);
                  const acao = proximaAcao(o);
                  const cobrar = precisaCobrar(o);
                  const pag = estadoDePagamento(o.payment_status, o.payment_method);
                  const troco = num(o.change_due);
                  return (
                    <li key={o.id}
                      className={`${COLUNAS} cursor-pointer border-t border-border-token px-5 py-3 hover:bg-surface-2`}
                      onClick={() => onDetail(o)}>
                      <span className="text-sm font-bold tabular-nums text-fg-token">
                        {janelaDoPedido(o) || horaNoFuso(new Date(o.created_at))}
                      </span>
                      <span className="font-mono text-sm tabular-nums text-fg-muted-token">#{numeroCurto(o.order_number)}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-fg-token">{o.customer_name || 'Cliente'}</span>
                        <span className="block text-xs text-fg-muted-token">{o.items?.length ?? 0} {(o.items?.length ?? 0) === 1 ? 'item' : 'itens'}</span>
                      </span>
                      <span className="flex min-w-0 items-start gap-2">
                        {o.delivery_method === 'delivery'
                          ? <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />
                          : <BuildingStorefrontIcon className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted-token" aria-hidden />}
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-fg-token">{d.titulo}</span>
                          {d.sub && <span className="block truncate text-xs text-fg-muted-token">{d.sub}</span>}
                        </span>
                      </span>
                      <span className="min-w-0">
                        {cobrar ? (
                          <>
                            <span className="block text-sm font-bold tabular-nums text-warning-token">Cobrar {formatCurrency(o.total)}</span>
                            <span className="block truncate text-xs text-fg-muted-token">
                              {pag.rotulo}{troco > 0 ? ` · troco ${formatCurrency(troco)}` : ''}
                            </span>
                          </>
                        ) : (
                          <span className="text-sm text-success-token">Pago</span>
                        )}
                      </span>
                      <span className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        {acao && (
                          <Button size="sm" variant={g.id === 'cozinha' ? 'outline' : 'primary'}
                            disabled={advancingId === o.id} onClick={() => onAdvance(o)} className="gap-1.5">
                            {advancingId === o.id
                              ? <ArrowPathIcon className="h-4 w-4 animate-spin" aria-hidden />
                              : <CheckIcon className="h-4 w-4" aria-hidden />}
                            {acao.label}
                          </Button>
                        )}
                        <RowActions
                          rotulo={`Ações do pedido ${numeroCurto(o.order_number)}`}
                          acoes={[
                            { rotulo: 'Abrir pedido', onClick: () => onDetail(o) },
                            ...(cobrar ? [{ rotulo: 'Lançar pagamento', onClick: () => onPay(o) }] : []),
                            { rotulo: 'Cancelar pedido', onClick: () => onCancel(o), destrutiva: true },
                          ]}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      );
    })}
  </div>
);
