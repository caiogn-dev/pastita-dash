/**
 * O cartão do quadro (protótipo aprovado pelo dono em 04/12).
 *
 * Ordem de leitura, de cima para baixo, igual em todo cartão:
 *   1. PARA QUANDO — a faixa agendada (ou a hora que chegou), grande, e quanto
 *      falta. É a primeira pergunta de quem olha o quadro. O vermelho vem de
 *      `prazoDoCartao`: só depois da faixa, nunca porque "está há 1h no quadro".
 *   2. QUEM e QUANTO — nome e total.
 *   3. COMO — retirada/entrega, itens e pagamento. O pagamento só ganha cor
 *      quando pede ação (cobrar, PIX pendente, falta valor); pago é neutro.
 *   4. O QUE FAZER — UM botão + "⋯". Cheio só no cartão mais urgente da
 *      coluna (`destaque`). Cancelar mora no "⋯", longe de onde o dedo cai.
 *      A linha existe em todo cartão: sem ela o PIX não pago ficava sem "⋯"
 *      e sem jeito de cancelar pelo quadro.
 *
 * `naAgenda`: o mesmo cartão na agenda (Amanhã / 7 dias). O dia já está no
 * cabeçalho da coluna, então o horário é só a faixa e o "em 25h" some; e não
 * há "Preparar" fora de hora — só o que é trabalho de hoje (confirmar, PIX).
 */
import React, { memo, useEffect, useState } from 'react';
import { ArrowPathIcon, CheckIcon, ClockIcon } from '@heroicons/react/24/outline';

import { Button, RowActions, SeloDeEstado, estadoDePagamento, estadoDePedido, tomDoPrazo } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import type { Order } from '../../../types';
import { MarcaDoApp, COR_DO_APP } from '../../../components/orders/MarcaDoApp';
import { formatCurrency } from '../../../utils/formatters';
import { pagoNaEntrega } from '../../../utils/rotulosDeEstado';
import { rotuloDoAgendamento } from '../../../utils/rotuloDoAgendamento';
import { mesmoDiaNoFuso, horaNoFuso } from '../../../utils/fusoDeNegocio';
import { pixNaoPago, proximaAcaoDoPedido } from '../proximaAcao';
import { saldoDoPedido } from '../saldoDoPedido';
import { dadosDoApp } from '../pedidoDeApp';
import { origemDoPedido } from '../origemDoPedido';
import { janelaDoPedido, numeroCurto } from '../quadroDoDia';
import { prazoDoCartao } from './prazoDoCartao';

export { tempoCurto } from './prazoDoCartao';

const TEXTO_DO_TOM: Record<string, string> = {
  success: 'text-success-token',
  warning: 'text-warning-token',
  danger: 'text-danger-token',
  info: 'text-info-token',
  brand: 'text-brand',
  neutral: 'text-fg-muted-token',
};

/** Pagamento que pede ação ganha cor; o resto (pago, processando) fica neutro. */
const PEDE_ACAO = new Set(['warning', 'danger']);

/** Recebe na entrega/retirada e ainda não recebeu. */
export const precisaCobrar = (order: StoreOrder) =>
  order.payment_status !== 'paid' && pagoNaEntrega(order.payment_method);

export const proximaAcao = (order: StoreOrder) => {
  const acao = proximaAcaoDoPedido(order as unknown as Order);
  return acao ? { status: acao.status, label: acao.rotulo } : null;
};

export interface CartaoDoPedidoProps {
  order: StoreOrder;
  /** O mais urgente da coluna: o único com botão cheio. */
  destaque?: boolean;
  /** Cartão da agenda (Amanhã / 7 dias): sem "Preparar" fora de hora. */
  naAgenda?: boolean;
  advancing: boolean;
  cancelling: boolean;
  isUpdating?: boolean;
  isSuccess?: boolean;
  isDragging?: boolean;
  onAdvance: (o: StoreOrder) => void;
  onPay: (o: StoreOrder) => void;
  onCancel: (o: StoreOrder) => void;
  onDetail: (o: StoreOrder) => void;
}

const CartaoBase: React.FC<CartaoDoPedidoProps> = ({
  order, destaque, naAgenda, advancing, cancelling, isUpdating, isSuccess, isDragging,
  onAdvance, onPay, onCancel, onDetail,
}) => {
  // O relógio do cartão anda sozinho, sem re-renderizar o quadro.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);

  const agora = new Date();
  const { urgencia, quanto } = prazoDoCartao(order, agora);
  const tom = tomDoPrazo(urgencia);

  // 1. Para quando
  const janela = janelaDoPedido(order);
  const deOutroDia = order.scheduled_date && !mesmoDiaNoFuso(new Date(`${order.scheduled_date}T12:00:00-03:00`), agora);
  const horario = naAgenda
    ? janela || 'dia todo'
    : order.scheduled_date
      ? (deOutroDia ? rotuloDoAgendamento(order.scheduled_date, order.scheduled_time) : janela || 'hoje')
      : horaNoFuso(new Date(order.created_at));
  const quantoNaTela = naAgenda ? '' : quanto;

  // 3. Como
  const retirada = order.delivery_method === 'pickup' || order.delivery_method === 'digital';
  const pagamento = estadoDePagamento(order.payment_status, order.payment_method);
  const saldo = saldoDoPedido(order);
  const doApp = dadosDoApp(order as Parameters<typeof dadosDoApp>[0]);
  const origem = origemDoPedido(order as { metadata?: Record<string, unknown> });
  const itens = order.items?.length ?? 0;
  const cobrar = precisaCobrar(order);

  // 4. O que fazer. Na agenda só confirmar é trabalho de hoje.
  const acaoDoFluxo = proximaAcao(order);
  const acao = naAgenda && acaoDoFluxo?.status !== 'confirmed' ? null : acaoDoFluxo;
  const faltaPix = !acao && pixNaoPago(order as unknown as Order);
  const lancar = !acao && !faltaPix && cobrar && !naAgenda;

  const borda = isSuccess ? 'border-success-token'
    : isUpdating ? 'border-brand'
      : urgencia === 'critical' ? 'border-danger-token'
        : urgencia === 'warning' && destaque ? 'border-warning-token'
          : 'border-border-strong-token';

  return (
    <article
      onClick={() => !isUpdating && onDetail(order)}
      aria-label={`Pedido ${numeroCurto(order.order_number)}, ${order.customer_name || 'Cliente'}`}
      data-urgencia={urgencia}
      style={doApp ? { borderLeftColor: COR_DO_APP[doApp.app], borderLeftWidth: 4 } : undefined}
      className={[
        'cartao-do-quadro flex cursor-pointer flex-col gap-2 p-3.5 text-fg-token',
        borda,
        isDragging ? 'shadow-flutuante ring-2 ring-brand' : '',
        isUpdating ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className={`shrink-0 text-base font-bold tabular-nums ${urgencia === 'ok' ? 'text-fg-token' : TEXTO_DO_TOM[tom]}`}>{horario}</span>
        {quantoNaTela && (
          // Com a coluna estreita, o "quanto" encurta — nunca empurra o
          // número para fora do cartão.
          <span className={`flex min-w-0 items-center gap-0.5 text-badge font-semibold ${TEXTO_DO_TOM[urgencia === 'ok' ? 'neutral' : tom]}`} data-testid="prazo-do-cartao" title={quantoNaTela}>
            {urgencia !== 'ok' && <ClockIcon className="h-3 w-3 shrink-0" aria-hidden />}
            <span className="truncate">{quantoNaTela}</span>
          </span>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-1.5 text-badge text-fg-muted-token">
          {isUpdating && <ArrowPathIcon className="h-3 w-3 animate-spin text-brand" aria-hidden />}
          {isSuccess && <SeloDeEstado tone="success" className="px-1.5 text-badge">Movido</SeloDeEstado>}
          {origem && <span className="truncate" title={origem.campanha ? `Campanha: ${origem.campanha}` : origem.rotulo}>{origem.rotulo}</span>}
          {doApp ? (
            <span className="flex shrink-0 items-center gap-1" data-testid="selo-app" title={`Pedido ${order.order_number}`}>
              <MarcaDoApp app={doApp.app} numero={doApp.numero} tamanho="sm" />
            </span>
          ) : (
            <span className="shrink-0 font-mono tabular-nums" title={`Pedido ${order.order_number}`}>#{numeroCurto(order.order_number)}</span>
          )}
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-semibold">{order.customer_name || 'Cliente'}</span>
        <span className="shrink-0 text-body font-bold tabular-nums">{formatCurrency(order.total)}</span>
      </div>

      <div className="flex min-w-0 items-center gap-2.5 text-caption text-fg-muted-token">
        <span className="shrink-0">{retirada ? 'Retirada' : 'Entrega'}</span>
        {itens > 0 && <span className="shrink-0">{itens} {itens === 1 ? 'item' : 'itens'}</span>}
        <span className="ml-auto flex min-w-0 items-center gap-1.5">
          {saldo.aMenor && (
            <span title={saldo.texto}><SeloDeEstado tone="danger" className="px-1.5 text-badge">Falta {formatCurrency(saldo.falta)}</SeloDeEstado></span>
          )}
          <span
            data-testid="pagamento-do-cartao"
            className={`truncate ${PEDE_ACAO.has(pagamento.tone) ? `font-semibold ${TEXTO_DO_TOM[pagamento.tone]}` : 'text-fg-muted-token'}`}
          >
            {pagamento.rotulo}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        {acao ? (
          <Button
            size="sm"
            variant={destaque ? 'primary' : 'outline'}
            onClick={() => onAdvance(order)}
            disabled={advancing || isUpdating}
            className="min-w-0 flex-1 gap-1.5 font-semibold"
          >
            {advancing ? <ArrowPathIcon className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden /> : <CheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            <span className="truncate">{acao.label}</span>
          </Button>
        ) : faltaPix ? (
          // O próximo passo depende do cliente pagar: o botão diz o que falta
          // e abre o pedido, onde está o link do PIX para reenviar.
          <Button size="sm" variant="outline" onClick={() => onDetail(order)} className="min-w-0 flex-1 font-semibold text-warning-token">
            <span className="truncate">Falta o PIX</span>
          </Button>
        ) : lancar ? (
          <Button size="sm" variant={destaque ? 'primary' : 'outline'} onClick={() => onPay(order)} className="min-w-0 flex-1 font-semibold">
            Lançar pagamento
          </Button>
        ) : (
          <span className="min-w-0 flex-1 truncate text-caption text-fg-muted-token">{estadoDePedido(order.status).rotulo}</span>
        )}
        <RowActions
          rotulo={`Ações do pedido ${numeroCurto(order.order_number)}`}
          acoes={[
            { rotulo: 'Abrir pedido', onClick: () => onDetail(order) },
            ...(cobrar && !lancar ? [{ rotulo: 'Lançar pagamento', onClick: () => onPay(order) }] : []),
            { rotulo: 'Cancelar pedido', onClick: () => onCancel(order), destrutiva: true, desabilitada: cancelling || isUpdating },
          ]}
        />
      </div>
    </article>
  );
};

export const CartaoDoPedido = memo(CartaoBase);
