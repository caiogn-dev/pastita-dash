/**
 * Reais — dinheiro do jeito da DIRECAO (regra 4): "R$" menor e em tinta 2,
 * dígitos tabulares. O olho lê o número; a unidade fica de apoio.
 *
 *   <Reais valor={order.total} />                    → R$ 111,60
 *   <Reais valor={desconto} sinal="-" />             → − R$ 5,00
 *   <Reais valor={total} className="font-display text-3xl" />
 *
 * O texto continua "R$ 111,60" para leitor de tela e para quem copia.
 * Candidata ao kit (`components/ui`) — mora aqui até a sessão principal decidir.
 */
import React from 'react';

import { cn } from '../../../utils/cn';
import { formatCurrency } from '../../../utils/formatters';

export interface ReaisProps {
  valor: number | string | null | undefined;
  /** Desconto, estorno: "−" antes do R$. */
  sinal?: '-' | '+';
  className?: string;
}

export const Reais: React.FC<ReaisProps> = ({ valor, sinal, className }) => (
  <span className={cn('whitespace-nowrap tabular-nums', className)}>
    {sinal && <span>{sinal === '-' ? '−' : '+'}</span>}
    <span className="mr-[0.2em] text-[0.72em] font-medium text-fg-muted-token">R$</span>
    {formatCurrency(valor ?? 0, { semSimbolo: true })}
  </span>
);

Reais.displayName = 'Reais';

export default Reais;
