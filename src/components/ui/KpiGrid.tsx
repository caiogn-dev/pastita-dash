/**
 * KpiGrid — a faixa de indicadores de uma página.
 *
 * Duas decisões que o componente IMPÕE, porque deixá-las opcionais foi o que
 * criou o problema:
 *
 * 1. `definicao` é obrigatória. "Faturamento R$ 1.557,04" não diz se inclui
 *    frete, se conta pedido cancelado, ou se o dia é o do pagamento ou o do
 *    pedido. Quem lê preenche a lacuna com um palpite — e reclama do número
 *    quando o palpite não bate. Já custou auditoria de backend por engano.
 *
 * 2. A definição é IMPRESSA no card, não escondida em tooltip. Tooltip não
 *    existe no celular, e é no celular que o dono olha o painel.
 *
 * O número de colunas vive aqui e em nenhum outro lugar: quatro no desktop
 * (a linha que cabe sem apertar), duas no tablet, uma no celular.
 */
import React from 'react';

import { cn } from '../../utils/cn';
import { StatCard, StatCardComparativo, StatCardTone } from './StatCard';

export interface KpiItem {
  label: string;
  value: React.ReactNode;
  /** O que este número significa e o que ele inclui. Sempre visível. */
  definicao: string;
  comparativo?: StatCardComparativo;
  tone?: StatCardTone;
  /** Ícone do indicador — dá ao card uma âncora visual reconhecível. */
  icone?: React.ReactNode;
  /** Série curta (ex.: 14 dias) para o mini-gráfico sob o número. */
  serie?: number[];
  onClick?: () => void;
}

export interface KpiGridProps {
  itens: KpiItem[];
  /** Rótulo de seção acima do grid (ex.: "Indicadores do período"). */
  titulo?: string;
  /**
   * `compacto`: no celular duas colunas e cartão enxuto (StatCard `compacto`).
   * Sem isso, cada número ocupa uma linha de tela inteira — oito números são
   * três telas antes da lista (dono, 18/12: "desktop espremido").
   */
  celular?: 'empilhado' | 'compacto';
  className?: string;
}

/** Colunas pela quantidade: com o fio feito de `gap-px`, célula sobrando vira bloco cinza. */
const COLUNAS: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
  5: 'sm:grid-cols-5',
  6: 'sm:grid-cols-3 xl:grid-cols-6',
  // Oito números (Histórico, como no Prefiro): 4 × 2, sem número sozinho na linha.
  8: 'sm:grid-cols-2 xl:grid-cols-4',
};

export const KpiGrid: React.FC<KpiGridProps> = ({ itens, titulo, celular = 'empilhado', className }) => {
  if (!itens.length) return null;

  return (
    <section className={cn('flex flex-col gap-2', className)} aria-label={titulo}>
      {titulo && <h2 className="overline">{titulo}</h2>}
      {/* Uma faixa só, com fio entre os números (14/12). Quatro cartões soltos
          eram o "mosaico de caixas" que fazia toda tela parecer igual. O fio é
          o fundo da grade aparecendo pelo `gap-px`. */}
      <div
        data-celular={celular === 'compacto' ? 'compacto' : undefined}
        className={cn(
          'grid gap-px overflow-hidden rounded-xl bg-[var(--border)] shadow-repouso',
          celular === 'compacto'
            // Número ímpar no celular: o último ocupa a linha (senão sobra o
            // bloco cinza do fio).
            ? 'grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2'
            : 'grid-cols-1',
          COLUNAS[itens.length] ?? COLUNAS[6],
        )}
      >
        {itens.map((kpi) => (
          <StatCard
            plano
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            sub={kpi.definicao}
            tone={kpi.tone}
            icone={kpi.icone}
            comparativo={kpi.comparativo}
            serie={kpi.serie}
            onClick={kpi.onClick}
            compacto={celular === 'compacto'}
          />
        ))}
      </div>
    </section>
  );
};

KpiGrid.displayName = 'KpiGrid';

export default KpiGrid;
