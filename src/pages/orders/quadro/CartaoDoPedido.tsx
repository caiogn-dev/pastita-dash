/**
 * O cartão do quadro, redesenhado em 04/12 (protótipo aprovado pelo dono).
 *
 * Ordem de leitura, de cima para baixo, igual em todo cartão:
 *   1. PARA QUANDO — a janela agendada (ou a hora que chegou) e quanto falta.
 *      É a primeira pergunta de quem olha o quadro.
 *   2. QUEM e QUANTO — nome e total, os dois maiores.
 *   3. COMO — retirada/entrega, itens e pagamento. O pagamento só ganha cor
 *      quando pede ação (cobrar, PIX pendente, falta valor).
 *   4. O QUE FAZER — UM botão. Cheio só no cartão mais urgente da coluna
 *      (`destaque`); nos outros, contorno. Sete botões dourados iguais
 *      brigavam entre si e nenhum dizia "comece por aqui".
 *
 * Cancelar saiu de um × solto no cartão para dentro do "⋯", junto com lançar
 * pagamento: o destrutivo longe de onde o dedo cai.
 */
import React, { memo, useEffect, useState } from 'react';
import { ArrowPathIcon, CheckIcon, ClockIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';

import { Button, RowActions, SeloDeEstado, estadoDePagamento, tomDoPrazo } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import type { Order } from '../../../types';
import { MarcaDoApp, COR_DO_APP } from '../../../components/orders/MarcaDoApp';
import { formatCurrency } from '../../../utils/formatters';
import { pagoNaEntrega } from '../../../utils/rotulosDeEstado';
import { rotuloDoAgendamento } from '../../../utils/rotuloDoAgendamento';
import { mesmoDiaNoFuso, horaNoFuso } from '../../../utils/fusoDeNegocio';
import { proximaAcaoDoPedido } from '../proximaAcao';
import { getStageStart, prazoDoAgendado, situacaoDoPreparo } from '../orderSla';
import { saldoDoPedido } from '../saldoDoPedido';
import { dadosDoApp } from '../pedidoDeApp';
import { origemDoPedido } from '../origemDoPedido';
import { janelaDoPedido, numeroCurto } from '../quadroDoDia';

type Urgencia = 'ok' | 'warning' | 'critical';

const TEXTO_DO_TOM: Record<string, string> = {
  success: 'text-success-token',
  warning: 'text-warning-token',
  danger: 'text-danger-token',
  info: 'text-info-token',
  brand: 'text-brand',
  neutral: 'text-fg-muted-token',
};

export const tempoCurto = (min: number): string => {
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h >= 48) return `${Math.floor(h / 24)} dias`;
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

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
  order, destaque, advancing, cancelling, isUpdating, isSuccess, isDragging,
  onAdvance, onPay, onCancel, onDetail,
}) => {
  // O relógio do cartão anda sozinho, sem re-renderizar o quadro.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);

  const agora = new Date();
  const acao = proximaAcao(order);
  const preparo = situacaoDoPreparo(order);
  // Agendado conta contra a JANELA em qualquer etapa até sair: a encomenda das
  // 13h em preparo desde as 9h não está "atrasada há 3h" às 12h (Flavia, 04/12).
  const emAndamento = ['preparing', 'ready', 'out_for_delivery', 'shipped'].includes(order.status);
  const agendado = preparo ? null : prazoDoAgendado(emAndamento ? { ...order, status: 'confirmed' } : order, agora);
  const desdeEtapa = Math.max(0, Math.floor((agora.getTime() - new Date(getStageStart(order) || order.created_at).getTime()) / 60000));

  // Vermelho só quando passou do fim da janela ou da previsão — nunca porque
  // a encomenda das 13h "está há 1h no quadro" às 10h26.
  const urgencia: Urgencia = preparo
    ? (preparo.atrasadoMin > 0 ? 'critical' : preparo.faltamMin <= 5 ? 'warning' : 'ok')
    : agendado
      ? (agendado.atrasadoMin > 0 ? 'critical' : agendado.faltamMin <= 45 ? 'warning' : 'ok')
      : ['delivered', 'completed'].includes(order.status) ? 'ok'
        : desdeEtapa >= 40 ? 'critical' : desdeEtapa >= 20 ? 'warning' : 'ok';
  const tom = tomDoPrazo(urgencia);

  // 1. Para quando
  const janela = janelaDoPedido(order);
  const deOutroDia = order.scheduled_date && !mesmoDiaNoFuso(new Date(`${order.scheduled_date}T12:00:00-03:00`), agora);
  const horario = order.scheduled_date
    ? (deOutroDia ? rotuloDoAgendamento(order.scheduled_date, order.scheduled_time) : janela || 'hoje')
    : horaNoFuso(new Date(order.created_at));
  const quanto = preparo
    ? (preparo.atrasadoMin > 0 ? `atrasado ${tempoCurto(preparo.atrasadoMin)}` : `pronto às ${format(new Date(preparo.previstoPara), 'HH:mm')}`)
    : agendado
      ? (agendado.atrasadoMin > 0 ? `atrasado ${tempoCurto(agendado.atrasadoMin)}` : agendado.faltamMin > 0 ? `em ${tempoCurto(agendado.faltamMin)}` : 'na janela agora')
      : ['delivered', 'completed'].includes(order.status) ? '' : `há ${tempoCurto(desdeEtapa)}`;

  // 3. Como
  const retirada = order.delivery_method === 'pickup' || order.delivery_method === 'digital';
  const pagamento = estadoDePagamento(order.payment_status, order.payment_method);
  const saldo = saldoDoPedido(order);
  const doApp = dadosDoApp(order as Parameters<typeof dadosDoApp>[0]);
  const origem = origemDoPedido(order as { metadata?: Record<string, unknown> });
  const itens = order.items?.length ?? 0;
  const cobrar = precisaCobrar(order);

  const borda = isSuccess ? 'border-success-token'
    : isUpdating ? 'border-brand'
      : urgencia === 'critical' ? 'border-danger-token'
        : urgencia === 'warning' && destaque ? 'border-warning-token'
          : 'border-border-token';

  return (
    <article
      onClick={() => !isUpdating && onDetail(order)}
      aria-label={`Pedido ${numeroCurto(order.order_number)}, ${order.customer_name || 'Cliente'}`}
      style={doApp ? { borderLeftColor: COR_DO_APP[doApp.app], borderLeftWidth: 4 } : undefined}
      className={[
        'superficie-alta flex cursor-pointer flex-col gap-1.5 rounded-lg border px-3 py-2.5 text-fg-token transition-colors hover:border-border-strong-token',
        borda,
        isDragging ? 'shadow-flutuante ring-2 ring-brand' : '',
        isUpdating ? 'opacity-70' : '',
      ].join(' ')}
    >
      <div className="flex items-center gap-2">
        <span className={`text-sm font-bold tabular-nums ${urgencia === 'ok' ? 'text-fg-token' : TEXTO_DO_TOM[tom]}`}>{horario}</span>
        {quanto && (
          <span className={`flex items-center gap-0.5 text-badge font-semibold ${TEXTO_DO_TOM[urgencia === 'ok' ? 'neutral' : tom]}`} data-testid="prazo-do-cartao">
            {urgencia !== 'ok' && <ClockIcon className="h-3 w-3" aria-hidden />}
            {quanto}
          </span>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-1.5 text-badge text-fg-muted-token">
          {isUpdating && <ArrowPathIcon className="h-3 w-3 animate-spin text-brand" aria-hidden />}
          {isSuccess && <SeloDeEstado tone="success" className="px-1.5 text-badge">Movido</SeloDeEstado>}
          {origem && <span className="truncate" title={origem.campanha ? `Campanha: ${origem.campanha}` : origem.rotulo}>{origem.rotulo}</span>}
          {doApp ? (
            <span className="flex items-center gap-1" data-testid="selo-app" title={`Pedido ${order.order_number}`}>
              <MarcaDoApp app={doApp.app} numero={doApp.numero} tamanho="sm" />
            </span>
          ) : (
            <span className="font-mono tabular-nums" title={`Pedido ${order.order_number}`}>#{numeroCurto(order.order_number)}</span>
          )}
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{order.customer_name || 'Cliente'}</span>
        <span className="shrink-0 text-sm font-bold tabular-nums">{formatCurrency(order.total)}</span>
      </div>

      <div className="flex items-center gap-2.5 text-xs text-fg-muted-token">
        <span>{retirada ? 'Retirada' : 'Entrega'}</span>
        {itens > 0 && <span>{itens} {itens === 1 ? 'item' : 'itens'}</span>}
        <span className="ml-auto flex items-center gap-1.5">
          {saldo.aMenor && (
            <span title={saldo.texto}><SeloDeEstado tone="danger" className="px-1.5 text-badge">Falta {formatCurrency(saldo.falta)}</SeloDeEstado></span>
          )}
          <span className={`font-semibold ${pagamento.tone === 'success' ? 'text-success-token' : TEXTO_DO_TOM[pagamento.tone] ?? 'text-fg-muted-token'}`}>
            {pagamento.rotulo}
          </span>
        </span>
      </div>

      {(acao || cobrar) && (
        <div className="flex items-center gap-1.5 pt-0.5" onClick={(e) => e.stopPropagation()}>
          {acao ? (
            <Button
              size="xs"
              variant={destaque ? 'primary' : 'outline'}
              onClick={() => onAdvance(order)}
              disabled={advancing || isUpdating}
              className="min-w-0 flex-1 gap-1 py-1.5 text-xs font-semibold"
            >
              {advancing ? <ArrowPathIcon className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden /> : <CheckIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              <span className="truncate">{acao.label}</span>
            </Button>
          ) : (
            <Button size="xs" variant={destaque ? 'primary' : 'outline'} onClick={() => onPay(order)} className="min-w-0 flex-1 py-1.5 text-xs font-semibold">
              Lançar pagamento
            </Button>
          )}
          <RowActions
            rotulo={`Ações do pedido ${numeroCurto(order.order_number)}`}
            acoes={[
              { rotulo: 'Abrir pedido', onClick: () => onDetail(order) },
              ...(cobrar && acao ? [{ rotulo: 'Lançar pagamento', onClick: () => onPay(order) }] : []),
              { rotulo: 'Cancelar pedido', onClick: () => onCancel(order), destrutiva: true, desabilitada: cancelling || isUpdating },
            ]}
          />
        </div>
      )}
    </article>
  );
};

export const CartaoDoPedido = memo(CartaoBase);
