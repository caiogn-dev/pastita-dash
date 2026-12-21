/**
 * FiltrosNoCelular — os filtros de uma lista guardados atrás de um botão no
 * celular, à vista no desktop.
 *
 * Dono, 18/12, no Histórico em 390px: "está apenas um desktop espremido". Três
 * selects de largura cheia empurravam a lista uma tela inteira para baixo. No
 * celular fica o botão "Filtros" (com quantos estão escolhidos); no desktop os
 * filtros continuam na linha da busca, sem botão.
 *
 * Monte dentro da barra da lista, depois da busca:
 *
 *   <div className="flex flex-wrap items-center gap-2">
 *     <SearchInput className="w-80 max-md:w-auto max-md:min-w-0 max-md:flex-1" … />
 *     <FiltrosNoCelular id="cupons-filtros" ativos={[status, tipo].filter(Boolean).length}>
 *       <Select … />
 *       <Select … />
 *     </FiltrosNoCelular>
 *   </div>
 */
import React, { useState } from 'react';
import { AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';
import { Button } from './Button';

export interface FiltrosNoCelularProps {
  /** id da caixa dos filtros (o botão aponta para ela com aria-controls). */
  id: string;
  /** Quantos filtros estão escolhidos: aparece no botão, para não esquecer filtro guardado. */
  ativos?: number;
  children: React.ReactNode;
}

export function FiltrosNoCelular({ id, ativos = 0, children }: FiltrosNoCelularProps) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className="md:hidden"
        leftIcon={<AdjustmentsHorizontalIcon className="h-4 w-4" />}
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((v) => !v)}
      >
        Filtros
        {ativos > 0 && <span className="ml-1 font-display font-bold tabular-nums">{ativos}</span>}
      </Button>
      <div
        id={id}
        className={cn(
          'flex flex-wrap items-center gap-2 max-md:w-full max-md:flex-col max-md:items-stretch',
          !aberto && 'max-md:hidden',
        )}
      >
        {children}
      </div>
    </>
  );
}
