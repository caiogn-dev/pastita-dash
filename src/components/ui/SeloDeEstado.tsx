import React from 'react';
import type { BadgeTone } from './Badge';
import { cn } from '../../utils/cn';

export interface SeloDeEstadoProps {
  tone: BadgeTone;
  children: React.ReactNode;
  /** Mantido por compatibilidade: desde a "Comanda" (15/12) o ponto é sempre desenhado. */
  ponto?: boolean;
  className?: string;
}

const COR: Record<BadgeTone, string> = {
  brand: 'text-fg-token',
  success: 'text-[var(--success)]',
  warning: 'text-[var(--warning)]',
  danger: 'text-[var(--danger)]',
  info: 'text-[var(--info)]',
  neutral: 'text-fg-muted-token',
};

/** Estado = PONTO + PALAVRA (DESIGN.md, regra 4). Sem fundo, sem borda, sem
 *  pílula: o cartão nunca muda de cor, quem avisa é a palavra. Substitui Selo,
 *  PaymentBadge e PaymentStatusBadge, cada um com sua paleta. */
export const SeloDeEstado: React.FC<SeloDeEstadoProps> = ({ tone, children, className }) => (
  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-caption font-medium', COR[tone], className)}>
    <span aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />
    {children}
  </span>
);
