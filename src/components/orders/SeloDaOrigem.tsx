import React from 'react';
import { MegaphoneIcon } from '@heroicons/react/24/outline';
import { SeloDeEstado } from '../ui/SeloDeEstado';
import { origemDoPedido } from '../../pages/orders/origemDoPedido';

/** "Anúncio Meta", "Anúncio TikTok", "Instagram"… — de onde veio a venda. */
export const SeloDaOrigem: React.FC<{
  pedido: { metadata?: Record<string, unknown> | null };
  className?: string;
}> = ({ pedido, className }) => {
  const origem = origemDoPedido(pedido);
  if (!origem) return null;
  return (
    <span data-testid="selo-origem" title={origem.campanha ? `Campanha: ${origem.campanha}` : undefined}>
      <SeloDeEstado tone={origem.rotulo.startsWith('Anúncio') ? 'brand' : 'neutral'} className={className}>
        <MegaphoneIcon className="h-3 w-3" aria-hidden />
        {origem.rotulo}
      </SeloDeEstado>
    </span>
  );
};
