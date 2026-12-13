/**
 * A janela da roleta como o cliente vê no cardápio: título, texto, a roda nas
 * cores da loja, o campo de WhatsApp e o botão de girar. Acompanha o rascunho:
 * muda enquanto o lojista digita, antes de salvar.
 *
 * O campo e o botão são desenho (aria-hidden), não controles: na prévia não
 * há o que preencher nem o que girar.
 */
import React from 'react';
import { DevicePhoneMobileIcon } from '@heroicons/react/24/outline';

import { paletaDaRoda } from './coresDaRoda';
import { RodaDaRoleta } from './RodaDaRoleta';

export interface PreviaDaRoletaProps {
  titulo: string;
  texto: string;
  /** Texto das fatias ativas, na ordem da roda. */
  fatias: string[];
  primaria?: string | null;
  secundaria?: string | null;
}

export const PreviaDaRoleta: React.FC<PreviaDaRoletaProps> = ({ titulo, texto, fatias, primaria, secundaria }) => {
  const { botao } = paletaDaRoda(fatias.length, primaria, secundaria);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption font-medium text-fg-muted-token">Prévia no cardápio</p>
      <div className="superficie flex flex-col items-center gap-4 p-5 text-center">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="break-words text-base font-semibold text-fg-token">{titulo}</p>
          <p className="break-words text-caption text-fg-muted-token">{texto}</p>
        </div>
        <RodaDaRoleta fatias={fatias} primaria={primaria} secundaria={secundaria} className="max-w-[15rem]" />
        {fatias.length === 0 && <p className="text-caption text-fg-muted-token">Nenhum prêmio ativo</p>}
        <div aria-hidden className="flex w-full flex-col gap-2">
          <div className="flex h-10 items-center gap-2 rounded border border-border-input bg-surface px-3 text-sm text-fg-muted-token">
            <DevicePhoneMobileIcon className="h-4 w-4 shrink-0" />
            Seu WhatsApp
          </div>
          <div
            className="flex h-10 items-center justify-center rounded text-sm font-semibold"
            style={{ backgroundColor: botao.fundo, color: botao.texto }}
          >
            Girar
          </div>
        </div>
      </div>
    </div>
  );
};

PreviaDaRoleta.displayName = 'PreviaDaRoleta';

export default PreviaDaRoleta;
