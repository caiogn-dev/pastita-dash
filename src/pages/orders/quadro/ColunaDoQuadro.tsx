/**
 * Uma coluna do quadro do dia: cabeçalho parado em cima, cartões rolando por
 * dentro (pedido do dono, 04/12 — "tipo o gestor do iFood": o quadro tem a
 * altura da tela e quem rola é a coluna).
 *
 * Coluna vazia fica ESTREITA quando outra coluna tem pedido: dividir a largura
 * por igual com quatro colunas e só uma com trabalho espremia os cartões que
 * importam. Continua aberta (cabeçalho deitado, legível) e continua alvo de
 * arrasto. A faixa de 48px com texto em pé foi tentada em 04/12 e o dono não
 * gostou da "UI minimizada" — por isso estreita, não recolhida.
 *
 * Arrasto: `SortableCard` e `ColunaQueRecebe` são os mesmos wrappers do
 * @dnd-kit que moravam na página; só mudaram de arquivo.
 */
import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import type { BadgeTone } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import { CartaoDoPedido } from './CartaoDoPedido';
import type { CartaoDoPedidoProps } from './CartaoDoPedido';

/** O que muda de cartão para cartão além do pedido. */
export interface EstadoDoCartao {
  advancing: boolean;
  cancelling: boolean;
  isUpdating?: boolean;
  isSuccess?: boolean;
}

export type AcoesDoCartao = Pick<CartaoDoPedidoProps, 'onAdvance' | 'onPay' | 'onCancel' | 'onDetail'>;

/** Largura da coluna vazia ao lado de colunas com pedido. */
export const LARGURA_DA_COLUNA_VAZIA = 'w-44 shrink-0';
const LARGURA_DA_COLUNA = 'min-w-[280px] flex-1';

const SortableCard: React.FC<CartaoDoPedidoProps & { id: string }> = ({ id, ...props }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
    >
      <CartaoDoPedido {...props} isDragging={isDragging} />
    </div>
  );
};

const ColunaQueRecebe: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-lg p-0.5 pb-3 [scrollbar-width:thin] transition-colors ${isOver ? 'bg-surface-2' : ''}`}
    >
      {children}
    </div>
  );
};

export interface ColunaDoQuadroProps {
  id: string;
  rotulo: string;
  /** Sem uso desde a "Comanda" (15/12): coluna não tem cor. */
  tom?: BadgeTone;
  pedidos: StoreOrder[];
  /** Vazia com outra coluna cheia ao lado: ocupa só a largura do cabeçalho. */
  estreita?: boolean;
  /** Informação curta à direita do cabeçalho ("típico 12 min"). */
  extra?: React.ReactNode;
  estadoDoCartao: (id: string) => EstadoDoCartao;
  acoes: AcoesDoCartao;
}

export const ColunaDoQuadro: React.FC<ColunaDoQuadroProps> = ({
  id, rotulo, pedidos, estreita = false, extra, estadoDoCartao, acoes,
}) => (
  <section
    aria-label={`${rotulo}: ${pedidos.length} ${pedidos.length === 1 ? 'pedido' : 'pedidos'}`}
    data-largura={estreita ? 'estreita' : 'cheia'}
    className={`coluna-do-quadro flex flex-col overflow-hidden ${estreita ? LARGURA_DA_COLUNA_VAZIA : LARGURA_DA_COLUNA}`}
  >
    {/* "Comanda": o nome da coluna é palavra, não pílula colorida — a cor fica
        para o que avisa (atraso, pagamento). */}
    <header className="flex shrink-0 items-baseline gap-2 px-1 pb-2 pt-1">
      <h2 className="text-body font-semibold text-fg-token">{rotulo}</h2>
      <span className="font-display text-base font-bold tabular-nums text-fg-muted-token">{pedidos.length}</span>
      {extra && <span className="ml-auto truncate text-caption text-fg-muted-token">{extra}</span>}
    </header>

    <SortableContext items={pedidos.map((o) => o.id)} strategy={verticalListSortingStrategy}>
      <ColunaQueRecebe id={id}>
        {pedidos.length === 0 && (
          <p className="grid flex-1 place-items-center py-6 text-caption text-fg-muted-token">Nenhum pedido</p>
        )}
        {pedidos.map((order, i) => (
          <SortableCard
            key={order.id}
            id={order.id}
            order={order}
            destaque={i === 0}
            {...estadoDoCartao(order.id)}
            {...acoes}
          />
        ))}
      </ColunaQueRecebe>
    </SortableContext>
  </section>
);
