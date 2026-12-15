/**
 * O agora do pedido, em frase: "Em preparo há 3 min". É o que o operador quer
 * saber antes de tudo (molde do gestor do iFood, dono 15/12). Embaixo, a régua
 * só de barras e uma linha com quando chegou e para onde vai.
 *
 * A frase sai da MESMA conta da régua (`etapasDaLinhaDoTempo`): as duas não
 * podem discordar sobre qual é a etapa da vez.
 */
import React, { useEffect, useState } from 'react';

import {
  LinhaDoTempoDoPedido,
  etapasDaLinhaDoTempo,
  type PedidoDaLinhaDoTempo,
} from '../../../components/orders/LinhaDoTempoDoPedido';
import { cn } from '../../../utils/cn';

const UM_MINUTO = 60_000;

/** "agora", "há 3 min", "há 1 h 05", "há 2 dias". Nunca negativo. */
export function haQuanto(desde: number, agora: number): string {
  const minutos = Math.max(0, Math.floor((agora - desde) / UM_MINUTO));
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas >= 24) {
    const dias = Math.floor(horas / 24);
    return `há ${dias} dia${dias > 1 ? 's' : ''}`;
  }
  const resto = minutos % 60;
  return resto ? `há ${horas} h ${String(resto).padStart(2, '0')}` : `há ${horas} h`;
}

export interface AgoraDoPedidoProps {
  pedido: PedidoDaLinhaDoTempo;
  /** Linha de baixo da régua: "Recebido às 20:15 · entrega em Plano Diretor Sul". */
  detalhe?: React.ReactNode;
  className?: string;
}

export const AgoraDoPedido: React.FC<AgoraDoPedidoProps> = ({ pedido, detalhe, className }) => {
  const etapas = etapasDaLinhaDoTempo(pedido);
  const daVez =
    etapas.find((e) => e.estado === 'atual' || e.estado === 'cancelada') ??
    [...etapas].reverse().find((e) => e.estado === 'concluida');
  const status = (pedido.status || '').toLowerCase();
  const encerrado = ['delivered', 'completed', 'cancelled'].includes(status);

  // O "há 3 min" anda sozinho com o pedido aberto; encerrado não anda.
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (encerrado) return undefined;
    const relogio = window.setInterval(() => setAgora(Date.now()), 30_000);
    return () => window.clearInterval(relogio);
  }, [encerrado]);

  const quando = !daVez
    ? ''
    : encerrado
      ? daVez.hora ? `às ${daVez.hora}` : ''
      : daVez.desde ? haQuanto(daVez.desde, agora) : '';

  return (
    <section aria-label="Andamento" className={cn('flex flex-col gap-3', className)}>
      {daVez && (
        <p className="font-display text-xl font-semibold tracking-tight text-fg-token" data-testid="agora-do-pedido">
          <span className={daVez.estado === 'cancelada' ? 'text-[var(--danger)]' : undefined}>{daVez.rotulo}</span>
          {quando && <span className="font-normal text-fg-muted-token"> {quando}</span>}
        </p>
      )}
      <LinhaDoTempoDoPedido pedido={pedido} soARegua />
      {detalhe && <p className="text-caption text-fg-muted-token">{detalhe}</p>}
    </section>
  );
};

AgoraDoPedido.displayName = 'AgoraDoPedido';

export default AgoraDoPedido;
