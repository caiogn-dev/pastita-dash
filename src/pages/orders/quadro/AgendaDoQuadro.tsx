/**
 * A agenda no quadro: Amanhã e 7 dias (pedido do dono, 04/12).
 *
 * Encomenda de outro dia aparecia em "Confirmado" com "Preparar", no meio do
 * trabalho de hoje. Aqui ela tem lugar próprio: um dia por coluna, com o
 * mesmo cabeçalho parado e a mesma rolagem por dentro do quadro do dia, e o
 * mesmo cartão — sem o botão de preparar fora de hora (`naAgenda`).
 *
 * Com um dia só (Amanhã) a coluna fica larga e os cartões se arrumam em
 * grade; com vários, cada coluna tem um cartão por linha.
 */
import React from 'react';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';

import { EmptyState } from '../../../components/ui';
import type { StoreOrder } from '../../../services/storesApi';
import { formatCurrency } from '../../../utils/formatters';
import type { DiaDaAgenda } from '../quadroDoDia';
import { rotuloDoDiaDaAgenda } from '../quadroDoDia';
import { CartaoDoPedido } from './CartaoDoPedido';
import type { AcoesDoCartao, EstadoDoCartao } from './ColunaDoQuadro';

const GRADE = 'grid min-h-0 flex-1 auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] content-start gap-3 overflow-y-auto p-3 [scrollbar-width:thin]';

interface ColunaDoDiaProps {
  rotulo: string;
  dias: DiaDaAgenda<StoreOrder>[];
  /** Vários dias na mesma coluna ("Mais adiante"): cada um ganha subtítulo. */
  comSubtitulo?: boolean;
  estadoDoCartao: (id: string) => EstadoDoCartao;
  acoes: AcoesDoCartao;
  agora: Date;
}

const ColunaDoDia: React.FC<ColunaDoDiaProps> = ({ rotulo, dias, comSubtitulo, estadoDoCartao, acoes, agora }) => {
  const pedidos = dias.reduce((s, d) => s + d.pedidos.length, 0);
  const soma = dias.reduce((s, d) => s + d.soma, 0);
  const cartao = (o: StoreOrder) => (
    <CartaoDoPedido key={o.id} order={o} naAgenda {...estadoDoCartao(o.id)} {...acoes} />
  );
  return (
    <section
      aria-label={`${rotulo}: ${pedidos} ${pedidos === 1 ? 'pedido' : 'pedidos'}`}
      className="coluna-do-quadro flex min-w-[280px] flex-1 flex-col overflow-hidden"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border-token px-4 py-3">
        <h2 className="truncate text-body font-semibold text-fg-token">{rotulo}</h2>
        <span className="text-body font-semibold tabular-nums text-fg-muted-token">{pedidos}</span>
        <span className="ml-auto shrink-0 text-caption font-semibold tabular-nums text-fg-muted-token">{formatCurrency(soma)}</span>
      </header>
      <div className={GRADE}>
        {comSubtitulo
          ? dias.map((d) => (
            <React.Fragment key={d.dia}>
              <h3 className="col-span-full flex pt-1 text-caption font-semibold text-fg-muted-token">
                <span>{rotuloDoDiaDaAgenda(d.dia, agora)}</span>
                <span className="ml-auto tabular-nums">{formatCurrency(d.soma)}</span>
              </h3>
              {d.pedidos.map(cartao)}
            </React.Fragment>
          ))
          : dias.flatMap((d) => d.pedidos.map(cartao))}
      </div>
    </section>
  );
};

export interface AgendaDoQuadroProps {
  periodo: 'amanha' | 'semana';
  dias: DiaDaAgenda<StoreOrder>[];
  /** Depois da semana (só em 7 dias): uma coluna, para não sumir. */
  depois: DiaDaAgenda<StoreOrder>[];
  estadoDoCartao: (id: string) => EstadoDoCartao;
  acoes: AcoesDoCartao;
  agora?: Date;
}

export const AgendaDoQuadro: React.FC<AgendaDoQuadroProps> = ({
  periodo, dias, depois, estadoDoCartao, acoes, agora = new Date(),
}) => {
  if (dias.length === 0 && depois.length === 0) {
    return (
      <div className="coluna-do-quadro grid min-h-0 flex-1 place-items-center">
        <EmptyState
          icone={<CalendarDaysIcon className="h-10 w-10" aria-hidden />}
          titulo={periodo === 'amanha' ? 'Nenhuma encomenda para amanhã' : 'Nenhuma encomenda nos próximos 7 dias'}
        />
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto pb-1">
      {dias.map((d) => (
        <ColunaDoDia key={d.dia} rotulo={rotuloDoDiaDaAgenda(d.dia, agora)} dias={[d]}
          estadoDoCartao={estadoDoCartao} acoes={acoes} agora={agora} />
      ))}
      {depois.length > 0 && (
        <ColunaDoDia rotulo="Mais adiante" dias={depois} comSubtitulo
          estadoDoCartao={estadoDoCartao} acoes={acoes} agora={agora} />
      )}
    </div>
  );
};
