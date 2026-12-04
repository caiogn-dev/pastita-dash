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

// Recebidos à esquerda, grande; as três etapas de saída empilhadas à direita
// (o desenho da Expedição do iFood, pedido do dono em 04/12).
const RECEBIDOS = { id: 'recebidos', rotulo: 'Recebidos', status: ['pending', 'processing', 'awaiting_payment', 'payment_pending', 'confirmed', 'paid', 'payment_confirmed'] };
const DIREITA = [
  { id: 'preparo', rotulo: 'Em preparo', status: ['preparing'] },
  { id: 'prontos', rotulo: 'Prontos para sair', status: ['ready'] },
  { id: 'rota', rotulo: 'Em rota', status: ['out_for_delivery', 'shipped'] },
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

type Props = {
  pedidos: StoreOrder[];
  advancingId: string | null;
  onAdvance: (o: StoreOrder) => void;
  onPay: (o: StoreOrder) => void;
  onCancel: (o: StoreOrder) => void;
  onDetail: (o: StoreOrder) => void;
};

/**
 * Um cartão por pedido, com borda e largura de cartão (não a faixa inteira):
 * o desenho da Expedição do iFood. De cima para baixo: número e hora | quem e
 * quanto | para onde | o que cobrar | o próximo passo.
 */
const Linha: React.FC<Props & { o: StoreOrder; cheio: boolean }> = ({ o, cheio, advancingId, onAdvance, onPay, onCancel, onDetail }) => {
  const d = destino(o);
  const acao = proximaAcao(o);
  const cobrar = precisaCobrar(o);
  const pag = estadoDePagamento(o.payment_status, o.payment_method);
  const troco = num(o.change_due);
  return (
    <li onClick={() => onDetail(o)}
      className="superficie-alta flex cursor-pointer flex-col gap-1.5 rounded-xl border border-border-token px-3 py-2.5 hover:border-border-strong-token">
      <span className="flex items-center gap-2 text-xs">
        <span className="font-mono font-semibold tabular-nums text-fg-token">#{numeroCurto(o.order_number)}</span>
        <span className="tabular-nums text-fg-muted-token">{janelaDoPedido(o) || horaNoFuso(new Date(o.created_at))}</span>
        <span className="ml-auto shrink-0 text-sm font-bold tabular-nums text-fg-token">{formatCurrency(o.total)}</span>
      </span>
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg-token">{o.customer_name || 'Cliente'}</span>
        <span className={`shrink-0 text-xs font-semibold ${cobrar ? 'text-warning-token' : 'text-success-token'}`}
          title={cobrar ? `${pag.rotulo}${troco > 0 ? ` · troco ${formatCurrency(troco)}` : ''}` : undefined}>
          {cobrar ? (troco > 0 ? `Cobrar · troco ${formatCurrency(troco)}` : 'Cobrar') : 'Pago'}
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-muted-token">
        {o.delivery_method === 'delivery'
          ? <MapPinIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          : <BuildingStorefrontIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
        <span className="truncate" title={d.sub ? `${d.titulo} · ${d.sub}` : d.titulo}>{d.titulo}{d.sub ? ` · ${d.sub}` : ''}</span>
      </span>
      <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {acao && (
          <Button size="xs" variant={cheio ? 'primary' : 'outline'} disabled={advancingId === o.id} onClick={() => onAdvance(o)} className="min-w-0 flex-1 gap-1.5 py-1.5 text-sm font-semibold">
            {advancingId === o.id ? <ArrowPathIcon className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden /> : <CheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            <span className="truncate">{acao.label}</span>
          </Button>
        )}
        <span className={acao ? '' : 'ml-auto'}>
          <RowActions
            rotulo={`Ações do pedido ${numeroCurto(o.order_number)}`}
            acoes={[
              { rotulo: 'Abrir pedido', onClick: () => onDetail(o) },
              ...(cobrar ? [{ rotulo: 'Lançar pagamento', onClick: () => onPay(o) }] : []),
              { rotulo: 'Cancelar pedido', onClick: () => onCancel(o), destrutiva: true },
            ]}
          />
        </span>
      </span>
    </li>
  );
};

const Bloco: React.FC<Props & { grupo: { id: string; rotulo: string; status: string[] }; className?: string; colunas?: string }> = ({ grupo, className = '', colunas = 'sm:grid-cols-3', ...props }) => {
  const lista = ordenarPorHorario(props.pedidos.filter((o) => grupo.status.includes(o.status)));
  return (
    <section aria-label={`${grupo.rotulo}: ${lista.length}`} className={`superficie flex min-h-0 flex-col overflow-hidden rounded-xl ${className}`}>
      <header className="flex items-center gap-2 px-4 pb-2 pt-3.5">
        <h2 className="text-sm font-semibold text-fg-token">{grupo.rotulo}</h2>
        <span className="text-sm font-semibold tabular-nums text-fg-muted-token">{lista.length}</span>
      </header>
      {lista.length === 0 ? (
        <p className="grid flex-1 place-items-center px-4 py-4 text-sm text-fg-muted-token">Nenhum pedido</p>
      ) : (
        <ul className={`grid min-h-0 flex-1 auto-rows-max grid-cols-1 ${colunas} content-start gap-3 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:thin]`}>
          {lista.map((o, i) => <Linha key={o.id} o={o} cheio={i === 0} {...props} />)}
        </ul>
      )}
    </section>
  );
};

export const Expedicao: React.FC<Props> = (props) => (
  <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-[minmax(420px,1fr)_minmax(0,1.25fr)]">
    <Bloco grupo={RECEBIDOS} className="xl:h-full" {...props} />
    <div className="flex min-h-0 flex-col gap-4">
      {DIREITA.map((g) => <Bloco key={g.id} grupo={g} className="flex-1 xl:min-h-[184px]" {...props} />)}
    </div>
  </div>
);
