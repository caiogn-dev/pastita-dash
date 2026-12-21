/**
 * StatCard canônico — redesign painel (identidade Pastita/Cardapidex)
 * Métrica de dashboard usando o Card canônico.
 */
import React from 'react';
import { cn } from '../../utils/cn';
import { formatPercentValue, variacaoComBasePequena } from '../../utils/formatters';
import { Card } from './Card';
import { Sparkline } from './Sparkline';
import { useNumeroQueSobe } from '../../hooks/useNumeroQueSobe';

export type StatCardTone = 'default' | 'brand' | 'warning' | 'success' | 'danger';

/**
 * Comparativo com o período anterior.
 *
 * `variacaoPct: null` significa SEM BASE DE COMPARAÇÃO — o período anterior foi
 * zero. Mostrar "0%" ali seria mentira: uma loja que saiu de R$ 0 para R$ 2.888
 * não teve 0% de variação (aconteceu de verdade na Pastita em ago/2026).
 */
export interface StatCardComparativo {
  variacaoPct: number | null;
  rotulo: string;
  /** Cancelado, reembolso, atraso: aqui subir é a notícia ruim e pinta de perigo. */
  menorEMelhor?: boolean;
  /**
   * O período é o dia de hoje, ainda em andamento: zero com −100% lê como
   * "ainda sem movimento hoje". Fora disso, zerar é notícia (queda, ou alívio
   * quando menor é melhor) e precisa aparecer.
   */
  diaEmCurso?: boolean;
}

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  /**
   * Número CRU do indicador. Quando vem junto de `formatarValor`, o card anima
   * a contagem até ele — "R$ 305,62" subindo de zero diz que o número é de
   * HOJE e ainda está andando, coisa que o texto pronto não diz.
   * API aditiva: sem os dois, `value` continua mandando.
   */
  valorAnimado?: number;
  formatarValor?: (n: number) => string;
  sub?: string;
  tone?: StatCardTone;
  comparativo?: StatCardComparativo;
  /** Explicação do indicador — vira `title` acessível no rótulo. */
  ajuda?: string;
  /**
   * Ícone do indicador, exibido num chip tonalizado.
   *
   * Não é enfeite: numa faixa de quatro números iguais em tipo e peso, o olho
   * não tem âncora e lê os quatro para achar o que queria. O chip colorido dá
   * a cada card uma identidade reconhecível de relance — você acha "receita"
   * pela cor antes de ler a palavra.
   */
  icone?: React.ReactNode;
  /**
   * Série curta para o mini-gráfico.
   *
   * Vive ABAIXO do valor e do comparativo, nunca no lugar deles: é contexto,
   * não a informação. Quem quer o número exato lê o número.
   */
  serie?: number[];
  onClick?: () => void;
  className?: string;
  /** Sem superfície própria: o número mora numa faixa (KpiGrid) que já é a superfície. */
  plano?: boolean;
  /**
   * Celular de verdade (dono, 18/12): menos respiro e a base da comparação
   * fora do cartão (a tela a mostra uma vez, acima da grade). A definição
   * continua impressa — é ela que diz "sem frete".
   */
  compacto?: boolean;
}

const VALUE_TONE: Record<StatCardTone, string> = {
  default: 'text-fg-token',
  // 15/12 "Comanda": número é tinta. O ouro marca só "a vez" (etapa, menu,
  // pedido aberto); 94 números dourados diluíam o sinal. tone="brand" fica
  // aceito para não mexer nos chamadores, mas desenha como o padrão.
  brand: 'text-fg-token',
  warning: 'text-[var(--warning)]',
  success: 'text-[var(--success)]',
  danger: 'text-[var(--danger)]',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sub,
  tone = 'default',
  comparativo,
  ajuda,
  serie,
  valorAnimado,
  formatarValor,
  onClick,
  className,
  plano = false,
  compacto = false,
}) => {
  const clickable = typeof onClick === 'function';
  // Só anima com os DOIS: número cru e formatador. Um sem o outro não sabe
  // escrever o valor, e um card mudo seria pior que um card sem graça.
  const contando = typeof valorAnimado === 'number' && typeof formatarValor === 'function';
  const refDoValor = useNumeroQueSobe<HTMLSpanElement>(
    contando ? valorAnimado : 0,
    formatarValor ?? String,
    contando ? undefined : 0,
  );
  const pct = comparativo?.variacaoPct;

  /**
   * Dia que ainda não começou não é queda.
   *
   * Às 8h da manhã a receita de hoje é R$ 0, e o comparativo devolve −100%.
   * O card pintava isso de vermelho com "▼ 100,0% vs ontem" — a primeira
   * coisa que o dono via ao abrir o painel era um alarme sobre um dia que
   * ainda nem aconteceu. Alarme que aparece todo dia às 8h não é alarme.
   *
   * −100% exato com valor zerado é o dia não começado; a comparação volta a
   * fazer sentido assim que entrar o primeiro pedido.
   *
   * Só vale com `diaEmCurso`: em "7 dias", cancelado que zerou é a melhor
   * notícia da semana e aparecia como "ainda sem movimento hoje" (18/12).
   */
  const valorZerado =
    value === 0 || value === '0' || (typeof value === 'string' && /^R\$\s*0[,.]00$/.test(value));
  const semBase = Boolean(comparativo?.diaEmCurso) && valorZerado && pct !== null && pct !== undefined && pct <= -99.9;

  const subiu = !semBase && typeof pct === 'number' && pct > 0;
  const caiu = !semBase && typeof pct === 'number' && pct < 0;
  const melhorou = comparativo?.menorEMelhor ? caiu : subiu;
  const piorou = comparativo?.menorEMelhor ? subiu : caiu;

  return (
    <Card
      onClick={onClick}
      // Card clicável era só uma div com onClick: sem teclado e mudo para o
      // leitor de tela (06/10, cards do Cardápio que filtram a lista).
      {...(clickable ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': label,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); }
        },
      } : {})}
      variant={plano ? 'filled' : undefined}
      // A casca já tem p-4; sem isto o corpo do Card somava outro (18/12).
      noPadding={plano}
      className={cn(
        'p-4 transition-colors',
        // Faixa compacta (18/12, "KPI muito grande"): número de 24px e respiro
        // de 12px — como o Prefiro, a faixa informa sem empurrar a tabela.
        plano && 'rounded-none bg-surface px-4 py-2.5',
        // Celular de verdade (18/12): cartão de meia largura, respiro de 12px.
        compacto && 'max-sm:px-3',
        clickable && 'cursor-pointer hover:bg-[var(--bg-hover)]',
        className
      )}
    >
      {/* 14/12: o ícone em quadradinho colorido saiu (DIRECAO.md). O rótulo e o
          número dizem o que é; o quadradinho só repetia, em cor. `icone` segue
          aceito para não quebrar quem passa. */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="overline" title={ajuda}>
            {label}
            {ajuda && <span className="ml-1 cursor-help opacity-60" aria-hidden>?</span>}
          </p>
          {/* Na faixa (plano) a definição senta ao lado do número: duas
              linhas em vez de três (18/12, "KPI muito grande"). */}
          <div className={cn('mt-1', plano && 'flex flex-wrap items-baseline gap-x-2 gap-y-0.5')}>
            <p
              className={cn(
                // tabular-nums: sem isso os dígitos mudam de largura e o número
                // "pula" a cada atualização em tempo real — o painel parece
                // instável mesmo quando o dado está certo.
                'font-display font-bold leading-none tabular-nums',
                plano ? 'text-2xl' : 'text-3xl',
                VALUE_TONE[tone]
              )}
            >
              {contando ? <span ref={refDoValor} /> : value}
            </p>
            {plano && sub && <p className="text-caption text-fg-muted-token">{sub}</p>}
          </div>
        </div>
      </div>
      {comparativo && (
        <p className="mt-1 flex items-center gap-1 text-xs">
          {pct === null ? (
            // Sem período anterior não há percentual honesto a mostrar.
            <span className="text-fg-muted-token">sem base de comparação</span>
          ) : variacaoComBasePequena(pct) ? (
            <>
              <span className="font-semibold text-fg-muted-token">novo</span>
              <span className="text-fg-muted-token">{comparativo.rotulo}</span>
            </>
          ) : semBase ? (
            <span className="text-fg-muted-token">ainda sem movimento hoje</span>
          ) : (
            <>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  melhorou && 'text-[var(--success)]',
                  piorou && 'text-[var(--danger)]',
                  !subiu && !caiu && 'text-fg-muted-token'
                )}
              >
                {subiu ? '▲' : caiu ? '▼' : '='} {formatPercentValue(Math.abs(pct ?? 0))}
              </span>
              <span className={cn('text-fg-muted-token', compacto && 'max-sm:hidden')}>{comparativo.rotulo}</span>
            </>
          )}
        </p>
      )}
      {sub && !plano && <p className="mt-1.5 text-caption text-fg-muted-token">{sub}</p>}

      {serie && serie.length > 1 && (
        // Depois do texto, não antes: a linha é contexto do número, e ler
        // primeiro a forma e depois o valor inverte a ordem da pergunta.
        <Sparkline
          valores={serie}
          rotulo={`${label}: variação dos últimos ${serie.length} dias`}
          className={cn('mt-2.5', VALUE_TONE[tone])}
        />
      )}
    </Card>
  );
};

StatCard.displayName = 'StatCard';

export default StatCard;
