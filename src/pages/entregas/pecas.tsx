/** Peças pequenas repetidas na fila, nas rotas e na rua: selo da marca, canal, nota do pedido. */
import React from 'react';

import type { CanalDaMarca, MarcaDoPedido, PedidoDaEntrega } from '../../services/entregas';
import { cn } from '../../utils/cn';
import { COR_DO_TOM, notaDoPedido } from './montagem';
import { SeloDeEstado } from '../../components/ui';

export const SeloDaMarca: React.FC<{ marca: Pick<MarcaDoPedido, 'nome' | 'sigla' | 'cor'>; pequeno?: boolean }> = ({ marca, pequeno }) => (
  <span
    title={marca.nome}
    aria-label={marca.nome}
    role="img"
    className={cn(
      'grid shrink-0 place-items-center rounded-sm font-extrabold text-white',
      pequeno ? 'h-4 w-4 text-badge' : 'h-[18px] w-[18px] text-badge',
    )}
    style={{ background: marca.cor }}
  >
    {marca.sigla}
  </span>
);

const CANAIS: Record<CanalDaMarca, { nome: string; d: string; cor: string }> = {
  ifood: { nome: 'iFood', d: 'M5 11h14l-1.5 8h-11zM8 11l4-6 4 6', cor: '#f87171' },
  '99food': { nome: '99Food', d: 'M5 17a2 2 0 104 0 2 2 0 00-4 0zM15 17a2 2 0 104 0 2 2 0 00-4 0zM9 17h6M3 9h11v8', cor: '#fbbf24' },
  proprio: { nome: 'Cardápio próprio', d: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18', cor: '#a89880' },
};

export const IconeDoCanal: React.FC<{ canal: CanalDaMarca }> = ({ canal }) => {
  const c = CANAIS[canal] ?? CANAIS.proprio;
  return (
    <svg role="img" aria-label={c.nome} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={c.cor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <title>{c.nome}</title>
      <path d={c.d} />
    </svg>
  );
};

export const NotaDoPedido: React.FC<{ pedido: PedidoDaEntrega; className?: string }> = ({ pedido, className }) => {
  const nota = notaDoPedido(pedido);
  // Estado é ponto + palavra (DESIGN.md); cobrança e "pago" são recado, ficam texto.
  if (nota.tom === 'preparo') {
    return <SeloDeEstado tone="brand" className={cn('text-overline font-semibold', className)}>{nota.texto}</SeloDeEstado>;
  }
  return <span className={cn('truncate text-overline font-semibold', COR_DO_TOM[nota.tom], className)} title={nota.texto}>{nota.texto}</span>;
};
