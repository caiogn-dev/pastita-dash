/**
 * EsqueletoDoQuadro — o carregando do molde Quadro (Pedidos, KDS).
 *
 * Antes o quadro trocava a tela inteira por um spinner no meio do nada até a
 * lista chegar: o operador perdia o cabeçalho (busca, Novo pedido) e via a
 * página "piscar" a cada troca de loja. O esqueleto tem a forma do que vem —
 * colunas com cabeçalho e cartões — dentro da mesma moldura, então nada pula
 * quando os pedidos chegam.
 */
import React from 'react';

import { cn } from '../../utils/cn';

export interface EsqueletoDoQuadroProps {
  /** Quantas colunas desenhar. */
  colunas?: number;
  /** Cartões por coluna, da primeira à última (o resto repete o último). */
  cartoes?: number[];
  /** Nome para leitor de tela: "Carregando pedidos". */
  rotulo?: string;
  className?: string;
}

const Barra: React.FC<{ className?: string }> = ({ className }) => (
  <span aria-hidden className={cn('block animate-pulse rounded-md bg-surface-2', className)} />
);

export const EsqueletoDoQuadro: React.FC<EsqueletoDoQuadroProps> = ({
  colunas = 4,
  cartoes = [3, 2, 2, 1],
  rotulo = 'Carregando',
  className,
}) => (
  <div
    role="status"
    aria-live="polite"
    aria-busy="true"
    aria-label={rotulo}
    className={cn('flex min-h-0 flex-1 gap-4 overflow-hidden pb-1', className)}
  >
    {Array.from({ length: colunas }).map((_, c) => (
      <div key={c} data-testid="esqueleto-coluna" className="coluna-do-quadro flex min-w-[240px] flex-1 flex-col overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border-token px-4 py-3">
          <Barra className="h-5 w-24 rounded-pill" />
          <Barra className="h-4 w-5" />
        </div>
        <div className="flex flex-col gap-3 p-3">
          {Array.from({ length: cartoes[c] ?? cartoes[cartoes.length - 1] ?? 1 }).map((__, k) => (
            <div key={k} className="cartao-do-quadro flex flex-col gap-2.5 p-4">
              <Barra className="h-4 w-20" />
              <div className="flex items-center justify-between gap-3">
                <Barra className="h-4 w-32" />
                <Barra className="h-4 w-14" />
              </div>
              <Barra className="h-3 w-40" />
              <Barra className="h-8 w-full" />
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

EsqueletoDoQuadro.displayName = 'EsqueletoDoQuadro';

export default EsqueletoDoQuadro;
