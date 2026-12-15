/**
 * Uma linha da gaveta do pedido: ícone num círculo, o dado, e a ação à
 * direita (molde do gestor do iFood que o dono mandou em 15/12).
 *
 * Substitui a coluna de rótulos ("Cliente", "Entrega", "Avisos") com um fio
 * entre cada linha: aquilo lia como planilha ("parece planilha", dono). O
 * ícone diz o que é a linha; o rótulo escrito sobrava.
 */
import React from 'react';

import { cn } from '../../../utils/cn';

/** Botão de texto à direita da linha ("Ver no mapa"). */
export const ACAO_DA_LINHA =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border-token px-3 text-caption font-semibold text-fg-token transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

export interface LinhaComIconeProps {
  icone: React.ReactNode;
  /** À direita, alinhada ao topo do dado. */
  acao?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  'data-bloco'?: string;
  'data-testid'?: string;
}

export const LinhaComIcone: React.FC<LinhaComIconeProps> = ({ icone, acao, children, className, ...resto }) => (
  <div className={cn('flex items-start gap-3 py-3', className)} {...resto}>
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-surface-2 text-fg-muted-token [&>svg]:h-[18px] [&>svg]:w-[18px]"
    >
      {icone}
    </span>
    <div className="min-w-0 flex-1 pt-1.5 text-body text-fg-token">{children}</div>
    {acao && <div className="flex shrink-0 items-center gap-2">{acao}</div>}
  </div>
);

LinhaComIcone.displayName = 'LinhaComIcone';

export default LinhaComIcone;
