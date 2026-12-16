/**
 * FiltroRapido — a escolha excludente da barra de uma tela de trabalho, com o
 * número de cada opção: "Atrasados 2 · Hoje 8 · Amanhã 1 · 7 dias 13".
 *
 * Primeiro uso: o período do quadro de pedidos (pedido do dono, 04/12), na
 * mesma barra da busca e do "Novo pedido" — por isso a altura é a do controle
 * `sm` (h-8) e o texto é de legenda. `PeriodChips` são pílulas soltas de
 * relatório; `Segmentado` ocupa a largura de um painel de propriedades. Aqui
 * é um bloco só, do tamanho do conteúdo.
 *
 * O número diz quanto a opção mostra. `tom` pinta o número que pede atenção
 * (atrasados) — só quando é maior que zero: zero vermelho é alarme falso.
 *
 * Forma "Comanda" (dono, 16/12 — "as bordas dos blocos para separação"): o
 * cinza `surface-2` sobre o balcão cinza sumia, e nada separava uma opção da
 * outra. Agora é papel com borda, um fio entre cada opção, e a escolhida
 * ganha o fundo do balcão com um traço de tinta embaixo — aba de comanda, não
 * botão preto (o preto da tela é do "Novo pedido").
 */
import React, { useRef } from 'react';

import { cn } from '../../utils/cn';

export interface OpcaoDeFiltro<T extends string = string> {
  valor: T;
  rotulo: string;
  /** Quantos itens a opção mostra. Ausente = sem número. */
  contagem?: number;
  /** Número que pede atenção: pinta só quando > 0. */
  tom?: 'danger' | 'warning';
  dica?: string;
}

export interface FiltroRapidoProps<T extends string = string> {
  /** Nome do grupo para leitor de tela: "Período", "Modo". */
  rotulo: string;
  opcoes: OpcaoDeFiltro<T>[];
  valor: T;
  onChange: (valor: T) => void;
  className?: string;
}

const TOM: Record<NonNullable<OpcaoDeFiltro['tom']>, string> = {
  danger: 'text-danger-token',
  warning: 'text-warning-token',
};

export function FiltroRapido<T extends string = string>({
  rotulo,
  opcoes,
  valor,
  onChange,
  className,
}: FiltroRapidoProps<T>) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const nenhuma = !opcoes.some((o) => o.valor === valor);

  const mover = (delta: number) => {
    const i = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
    const proxima = opcoes[(i + delta + opcoes.length) % opcoes.length];
    onChange(proxima.valor);
    requestAnimationFrame(() => refs.current[proxima.valor]?.focus());
  };

  const aoTeclar = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      mover(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      mover(-1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      onKeyDown={aoTeclar}
      className={cn(
        'inline-flex h-8 shrink-0 items-stretch overflow-hidden rounded-lg border border-border-strong-token bg-surface',
        'divide-x divide-border-token',
        className,
      )}
    >
      {opcoes.map((o, idx) => {
        const escolhida = o.valor === valor;
        const temNumero = typeof o.contagem === 'number';
        const alerta = o.tom && temNumero && (o.contagem as number) > 0;
        return (
          <button
            key={o.valor}
            ref={(el) => { refs.current[o.valor] = el; }}
            type="button"
            role="radio"
            aria-checked={escolhida}
            title={o.dica}
            tabIndex={escolhida || (nenhuma && idx === 0) ? 0 : -1}
            onClick={() => onChange(o.valor)}
            className={cn(
              'flex items-center gap-1.5 whitespace-nowrap px-3 text-caption font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
              escolhida
                ? 'bg-brand-soft text-fg-token shadow-[inset_0_-2px_0_var(--brand)]'
                : 'text-fg-muted-token hover:bg-bg-hover hover:text-fg-token',
            )}
          >
            <span>{o.rotulo}</span>
            {temNumero && (
              <>
                {' '}
                <span
                  className={cn(
                    'tabular-nums',
                    alerta ? TOM[o.tom as NonNullable<OpcaoDeFiltro['tom']>] : escolhida ? 'text-fg-token' : 'text-fg-muted-token',
                  )}
                >
                  {o.contagem}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

FiltroRapido.displayName = 'FiltroRapido';

export default FiltroRapido;
