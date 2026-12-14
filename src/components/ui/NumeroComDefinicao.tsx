/**
 * Número de destaque fora de uma faixa de cartões — o "Recebido" e o
 * "Agendado" do Seu dia, no Início.
 *
 * Mesma regra do `KpiGrid`: a `definicao` é obrigatória e vai impressa embaixo
 * do número. Número que o dono não sabe conferir é número que ele não usa
 * (ver `semCartaoDeNumeroArtesanal.test.ts`). Fica dentro de um `<dl>`.
 */
import React from 'react';

export interface NumeroComDefinicaoProps {
  rotulo: string;
  valor: React.ReactNode;
  /** O que o número conta, em poucas palavras ("pagos hoje"). */
  definicao: string;
  /** Linhas extras (`<dd>`): comparativo, mini-gráfico. */
  children?: React.ReactNode;
}

export const NumeroComDefinicao: React.FC<NumeroComDefinicaoProps> = ({ rotulo, valor, definicao, children }) => (
  <div className="min-w-0">
    <dt className="text-caption text-fg-muted-token">{rotulo}</dt>
    <dd className="mt-0.5 text-2xl font-bold leading-tight tracking-tight tabular-nums text-fg-token">{valor}</dd>
    <dd className="mt-0.5 text-caption text-fg-muted-token">{definicao}</dd>
    {children}
  </div>
);

NumeroComDefinicao.displayName = 'NumeroComDefinicao';
