/**
 * Card do Dex no Início: o resumo de ontem (22/12 o dono pediu o Dex como
 * "Assistente de Loja" — este card já era isso: blocos fixos do servidor, a
 * IA só reescreve quando responde).
 *
 * Mostra o resumo em linguagem natural gerado pelo backend
 * (`/stores/ai/daily-summary/`) + mini-stats do dia anterior.
 * Falha NUNCA quebra o dashboard: erro vira um EmptyState curto dentro do card.
 */
import React, { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowPathIcon,
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ExclamationTriangleIcon,
  LightBulbIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { Card } from '../ui';
import { EmptyState, Skeleton } from '../common';
import { useAiDailySummary, aiDailySummaryQueryKey } from '../../hooks/queries/useAiDailySummary';
import { aiService } from '../../services/ai';
import { formatCurrency } from '../../utils/formatters';
import { caminhoPublico } from '../../utils/caminhoPublico';
import { PerguntasDoDex } from './dex/PerguntasDoDex';
import { RecordeDoDex } from './dex/RecordeDoDex';
import { recordeDeOntem } from './dex/perguntasDoDex';

const RostoDoDex: React.FC<{ className?: string }> = ({ className }) => (
  <img
    src={caminhoPublico('dex/cabeca.webp')}
    alt=""
    width={128}
    height={123}
    className={`shrink-0 object-contain ${className ?? ''}`}
    onError={(e) => { e.currentTarget.style.display = 'none'; }}
  />
);


interface MiniStatProps {
  label: string;
  value: React.ReactNode;
  danger?: boolean;
  className?: string;
}

const MiniStat: React.FC<MiniStatProps> = ({ label, value, danger, className }) => (
  <div className={`min-w-0 ${className ?? ''}`}>
    <p className="overline">{label}</p>
    <p className={`mt-0.5 text-sm font-bold tabular-nums truncate ${danger ? 'text-red-500 dark:text-red-400' : 'text-fg-token'}`}>
      {value}
    </p>
  </div>
);

export interface AiDailySummaryCardProps {
  /** Slug ou id da loja (backend aceita ambos). */
  store: string;
  className?: string;
}

/**
 * Ícone, cor e nome de cada natureza de bloco.
 *
 * As cores são semânticas, não decorativas: `atencao` usa o âmbar de aviso do
 * painel e `acao` usa o ouro da marca, porque é a linha que pede um clique.
 */
const ESTILO_DO_BLOCO: Record<
  string,
  { icone: React.ComponentType<{ className?: string }>; chip: string; rotulo: string }
> = {
  resultado: {
    icone: ChartBarIcon,
    chip: 'bg-surface-2 text-fg-muted-token',
    rotulo: 'resultado de ontem',
  },
  tendencia: {
    icone: ArrowTrendingUpIcon,
    chip: 'bg-surface-2 text-fg-muted-token',
    rotulo: 'tendência',
  },
  atencao: {
    icone: ExclamationTriangleIcon,
    chip: 'bg-surface-2 text-warning-token',
    rotulo: 'requer atenção',
  },
  acao: {
    icone: LightBulbIcon,
    chip: 'bg-surface-2 text-fg-token',
    rotulo: 'o que fazer hoje',
  },
};

export const AiDailySummaryCard: React.FC<AiDailySummaryCardProps> = ({ store, className }) => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useAiDailySummary(store);
  const [refreshing, setRefreshing] = useState(false);

  // Regenera com refresh=1 e injeta o resultado direto no cache do react-query
  // (invalidate simples repetiria a chamada SEM refresh e voltaria o cacheado).
  const handleRefresh = useCallback(async () => {
    if (!store || refreshing) return;
    setRefreshing(true);
    try {
      const fresh = await aiService.getDailySummary(store, true);
      queryClient.setQueryData(aiDailySummaryQueryKey(store), fresh);
    } catch {
      toast.error('O Dex não conseguiu atualizar o resumo');
    } finally {
      setRefreshing(false);
    }
  }, [store, refreshing, queryClient]);

  return (
    <Card className={className}>
      <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border-token">
        <h2 className="flex items-center gap-2.5 text-sm font-semibold text-fg-token">
          <RostoDoDex className="h-9 w-9" />
          <span>
            Dex
            <span className="block text-xs font-normal text-fg-muted-token">Resumo de ontem</span>
          </span>
        </h2>
        <div className="flex items-center gap-2">
          {data?.source === 'template' && (
            <span className="text-overline font-medium text-fg-muted-token bg-surface-2 border border-border-token rounded-full px-2 py-0.5">
              gerado sem IA
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || isLoading}
            aria-label="Regenerar resumo IA"
            title="Regenerar resumo"
            className="p-1.5 rounded-lg text-fg-muted-token hover:text-fg-token hover:bg-bg-hover
                       disabled:opacity-50 transition-colors"
          >
            <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isLoading || refreshing ? (
        <div className="p-5 space-y-3" aria-busy="true" aria-label="Carregando resumo IA">
          <Skeleton variant="text" height={16} width="90%" />
          <Skeleton variant="text" height={16} width="70%" />
          <div className="grid grid-cols-4 max-md:grid-cols-2 gap-3 pt-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} variant="rounded" height={36} />
            ))}
          </div>
        </div>
      ) : isError || !data ? (
        <EmptyState
          className="py-8"
          icon={<RostoDoDex className="h-12 w-12 opacity-70" />}
          title="O Dex não conseguiu ler o dia de ontem"
          description="Tente de novo mais tarde."
        />
      ) : (
        <div className="p-5 space-y-4">
          {(() => {
            const recorde = recordeDeOntem(data.forecast);
            if (!recorde || !data.forecast) return null;
            const dias = data.forecast.window_days || data.forecast.daily.length;
            const janela = dias % 7 === 0 ? `em ${dias / 7} semanas` : `em ${dias} dias`;
            return <RecordeDoDex recorde={recorde} janela={janela} />;
          })()}
          {/* Blocos, não parágrafo.
              O texto corrido de 4 a 6 frases nivelava informações de natureza
              diferente — como foi ontem, para onde está indo, o que fazer hoje
              — e enterrava a AÇÃO, que é a única parte acionável, na última
              linha. Cada bloco tem ícone e cor da sua natureza.
              O `summary` continua sendo o plano B: cache antigo e backend não
              atualizado ainda devolvem só ele. */}
          {data.blocos?.length ? (
            <ul className="space-y-2.5">
              {data.blocos.map((bloco, i) => {
                const estilo = ESTILO_DO_BLOCO[bloco.tipo] ?? ESTILO_DO_BLOCO.resultado;
                const Icone = estilo.icone;
                return (
                  <li key={`${bloco.tipo}-${i}`} className="flex gap-2.5">
                    <span
                      aria-hidden
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${estilo.chip}`}
                    >
                      <Icone className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-body font-semibold text-fg-token">
                        {bloco.titulo}
                        {/* A natureza do bloco em palavra: cor e ícone não
                            chegam a quem usa leitor de tela. */}
                        <span className="sr-only"> ({estilo.rotulo})</span>
                      </p>
                      <p className="mt-0.5 text-body leading-relaxed text-fg-muted-token">
                        {bloco.texto}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm leading-relaxed text-fg-token font-medium">
              {data.summary}
            </p>
          )}

          <div className="grid grid-cols-5 max-md:grid-cols-2 gap-3 pt-1 border-t border-border-token [&>*]:pt-3">
            <MiniStat label="Pedidos" value={data.stats.orders} />
            <MiniStat label="Receita" value={formatCurrency(data.stats.revenue)} />
            <MiniStat label="Ticket médio" value={formatCurrency(data.stats.avg_ticket)} />
            <MiniStat
              label="Pico"
              value={data.stats.peak_hour !== null && data.stats.peak_hour !== undefined ? `${data.stats.peak_hour}h` : '—'}
            />
            {data.stats.cancelled > 0 && (
              <MiniStat label="Cancelados" value={data.stats.cancelled} danger />
            )}
            {data.referencia && data.referencia.receita > 0 && (
              // Duas colunas: numa só, "Média das últimas 4 segundas" quebrava em 3 linhas.
              <MiniStat className="col-span-2" label={`Média das ${data.referencia.janela}`} value={formatCurrency(data.referencia.receita)} />
            )}
          </div>

          {data.stats.top_products?.length > 0 && (
            <p className="text-xs text-fg-muted-token">
              Top produto:{' '}
              <span className="font-semibold text-fg-token">{data.stats.top_products[0].name}</span>
              {' · '}{data.stats.top_products[0].qty}x{' · '}{formatCurrency(data.stats.top_products[0].total)}
            </p>
          )}

          <div className="border-t border-border-token pt-4">
            <PerguntasDoDex resumo={data} rotaDaLoja={store} />
          </div>
        </div>
      )}
    </Card>
  );
};

export default AiDailySummaryCard;
