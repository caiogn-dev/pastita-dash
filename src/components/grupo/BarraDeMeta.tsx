/**
 * A régua da meta (17/12): preenchimento na cor da situação, deslizando
 * quando o número muda, e o tracinho de "hoje" na fração do mês. Sem meta,
 * só o trilho tracejado.
 */
import React from 'react';

interface Props {
  /** Nome que o leitor de tela anuncia: "Faturamento – Agrião". */
  rotulo: string;
  /** % feito; null = sem meta. */
  pct: number | null;
  cor: string;
  /** Fração do mês já vivida; null fora do mês corrente. */
  fracao: number | null;
  className?: string;
}

export const BarraDeMeta: React.FC<Props> = ({ rotulo, pct, cor, fracao, className = '' }) => (
  <div className={`relative h-2.5 ${className}`}>
    {pct !== null ? (
      <div
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        className="h-full overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full transition-[width,background-color] duration-500 ease-out"
          style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: cor }}
        />
      </div>
    ) : (
      <div className="h-full rounded-full border border-dashed border-border-strong-token" />
    )}
    {fracao !== null && (
      <span
        aria-hidden="true"
        className="absolute -top-1 h-[18px] w-0.5 -translate-x-1/2 rounded-full bg-fg-token opacity-60"
        style={{ left: `${fracao * 100}%` }}
      />
    )}
  </div>
);
