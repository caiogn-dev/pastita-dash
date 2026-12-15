/**
 * A ficha do pedido: TRÊS trilhos fixos para a tela inteira à esquerda da
 * coluna de contexto — rótulo | valor | à direita (ação ou preço).
 *
 * Por quê (dono, 15/12: "tá torto a disposição"): no desenho anterior cada
 * bloco tinha a sua borda esquerda — o nome depois do X, a régua centrada,
 * Cliente e Entrega em metades de alturas diferentes, o subtotal começando no
 * meio da coluna. Aqui todo rótulo cai na mesma borda, todo valor (telefone,
 * endereço, item, "Subtotal") na mesma segunda borda, e todo botão e todo
 * preço na mesma borda direita. No celular o rótulo sobe para cima do valor.
 */
import React from 'react';

import { cn } from '../../../utils/cn';

/** Os três trilhos. Itens e conta usam a MESMA grade para alinhar com a ficha. */
export const GRADE_DA_FICHA =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto]';

export interface LinhaDaFichaProps {
  /** Vazio = linha de continuação (some no celular, guarda o trilho no computador). */
  rotulo?: React.ReactNode;
  /** Na borda direita: um botão secundário, ou um preço. */
  direita?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  'data-testid'?: string;
}

export const LinhaDaFicha: React.FC<LinhaDaFichaProps> = ({ rotulo, direita, children, className, ...resto }) => (
  <div className={cn(GRADE_DA_FICHA, 'items-start py-3', className)} {...resto}>
    {rotulo ? (
      <p className="col-span-2 text-caption font-medium text-fg-muted-token sm:col-span-1 sm:pt-0.5">{rotulo}</p>
    ) : (
      <span aria-hidden className="hidden sm:block" />
    )}
    <div className="min-w-0 text-body text-fg-token">{children}</div>
    <div className="flex min-h-0 items-start justify-end gap-2">{direita}</div>
  </div>
);

LinhaDaFicha.displayName = 'LinhaDaFicha';

/** Botão secundário compacto da borda direita (link com cara de botão). */
export const ACAO_DA_FICHA =
  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border-token px-3 text-caption font-semibold text-fg-token transition-colors hover:bg-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

/** Celular: a ação vira só o ícone (quadrado de 36px) e o valor ganha a largura.
 *  O nome fica em `sr-only sm:not-sr-only` dentro do botão. */
export const SO_ICONE_NO_CELULAR = 'max-sm:w-9 max-sm:justify-center max-sm:px-0';
