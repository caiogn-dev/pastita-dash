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
 *   4. O QUE FAZER — UM botão de contorno + "⋯" (15/12 "Comanda": o único
 *      preto da tela é o "Novo pedido"). Cancelar mora no "⋯", longe do dedo.
 *      A linha existe em todo cartão: sem ela o PIX não pago ficava sem "⋯"
 *      e sem jeito de cancelar pelo quadro.
 *
 * `naAgenda`: o mesmo cartão na agenda (Amanhã / 7 dias). O dia já está no
 * cabeçalho da coluna, então o horário é só a faixa e o "em 25h" some; e não
 * há "Preparar" fora de hora — só o que é trabalho de hoje (confirmar, PIX).
 */
import React, { memo, useEffect, useState } from 'react';
import { ArrowPathIcon, CheckIcon } from '@heroicons/react/24/outline';

import { Button, RowActions, SeloDeEstado, estadoDePagamento, estadoDePedido, tomDoPrazo } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import type { Order } from '../../../types';
import { MarcaDoApp } from '../../../components/orders/MarcaDoApp';
import { dinheiroNaFrase, formatCurrency } from '../../../utils/formatters';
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
  /** Mantido por compatibilidade: desde a "Comanda" (15/12) nenhum cartão tem botão cheio. */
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
  order, naAgenda, advancing, cancelling, isUpdating, isSuccess, isDragging,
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

  return (
    <article
      onClick={() => !isUpdating && onDetail(order)}
      aria-label={`Pedido ${numeroCurto(order.order_number)}, ${order.customer_name || 'Cliente'}`}
      data-urgencia={urgencia}
      // "Comanda" (DESIGN.md): o cartão NUNCA muda de cor nem de borda — nem
      // atrasado, nem de app. Quem avisa é a palavra: a hora em tomate, o
      // pagamento que pede ação em âmbar, a marca do app no lugar do número.
      className={[
        'cartao-do-quadro flex cursor-pointer flex-col gap-1.5 p-3 text-fg-token',
        isDragging ? 'shadow-flutuante ring-2 ring-brand-ink' : '',
        isUpdating ? 'opacity-70' : '',
      ].join(' ')}
    >
      {/* 1. Para quando (04/12: a primeira pergunta de quem olha o quadro) +
          o número na caixinha da comanda. Atraso = hora em tomate com ponto. */}
      <div className="flex min-w-0 items-center gap-2">
        <span className={`shrink-0 font-display text-lg font-bold leading-none tabular-nums ${urgencia === 'ok' ? 'text-fg-token' : TEXTO_DO_TOM[tom]}`}>{horario}</span>
        {quantoNaTela && (
          <span
            className={`flex min-w-0 items-center gap-1 text-caption ${urgencia === 'ok' ? 'text-fg-muted-token' : `font-semibold ${TEXTO_DO_TOM[tom]}`}`}
            data-testid="prazo-do-cartao"
            title={quantoNaTela}
          >
            {urgencia !== 'ok' && <span aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />}
            <span className="truncate">{quantoNaTela}</span>
          </span>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-1.5 text-caption text-fg-muted-token">
          {isUpdating && <ArrowPathIcon className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />}
          {isSuccess && <SeloDeEstado tone="success">Movido</SeloDeEstado>}
          {origem && (
            <span className="truncate" title={origem.campanha ? `Campanha: ${origem.campanha}` : origem.rotulo}>{origem.rotulo}</span>
          )}
          {doApp ? (
            <span className="flex shrink-0 items-center gap-1" data-testid="selo-app" title={`Pedido ${order.order_number}`}>
              <MarcaDoApp app={doApp.app} numero={doApp.numero} tamanho="sm" />
            </span>
          ) : (
            <span
              className="shrink-0 rounded-sm border border-border-strong-token px-1.5 pb-px pt-0.5 font-display text-sm font-bold leading-tight tabular-nums text-fg-token"
              title={`Pedido ${order.order_number}`}
            >
              #{numeroCurto(order.order_number)}
            </span>
          )}
        </span>
      </div>

      {/* 2. Quem e quanto. */}
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{order.customer_name || 'Cliente'}</span>
        <span className="shrink-0 font-display text-lg font-bold leading-none tabular-nums">
          <span className="mr-0.5 font-sans text-caption font-medium text-fg-muted-token">R$</span>
          {formatCurrency(order.total).replace(/^R\$\s*/, '')}
        </span>
      </div>

      {/* 3. Como. Pagamento: ponto + palavra só quando pede ação; pago fica quieto. */}
      <div className="flex min-w-0 items-center gap-1.5 text-caption text-fg-muted-token">
        <span className="shrink-0">{retirada ? 'Retirada' : 'Entrega'}</span>
        {itens > 0 && (
          <>
            <span aria-hidden>·</span>
            <span className="shrink-0">{itens} {itens === 1 ? 'item' : 'itens'}</span>
          </>
        )}
        <span className="ml-auto flex min-w-0 items-center gap-2">
          {saldo.aMenor && (
            <span title={saldo.texto} className="shrink-0">
              <SeloDeEstado tone="danger">Falta {dinheiroNaFrase(saldo.falta)}</SeloDeEstado>
            </span>
          )}
          <span
            data-testid="pagamento-do-cartao"
            className={`flex min-w-0 items-center gap-1.5 truncate ${PEDE_ACAO.has(pagamento.tone) ? `font-medium ${TEXTO_DO_TOM[pagamento.tone]}` : 'text-fg-muted-token'}`}
          >
            {PEDE_ACAO.has(pagamento.tone) && <span aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />}
            {pagamento.rotulo}
          </span>
        </span>
      </div>

      {/* Ação de contorno: o único preto da tela é o "Novo pedido". */}
      <div className="mt-1 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {acao ? (
          <Button
            size="sm"
            variant="outline"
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
          <Button size="sm" variant="outline" onClick={() => onDetail(order)} className="min-w-0 flex-1 font-semibold">
            <span className="truncate">Falta o PIX</span>
          </Button>
        ) : lancar ? (
          <Button size="sm" variant="outline" onClick={() => onPay(order)} className="min-w-0 flex-1 font-semibold">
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
