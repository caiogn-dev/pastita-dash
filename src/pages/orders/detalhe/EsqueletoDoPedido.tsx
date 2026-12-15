/**
 * Carregando do detalhe do pedido, com a forma do que vem: cabeçalho, régua
 * de status, itens à esquerda e a coluna de contexto à direita.
 *
 * O `EsqueletoDe molde="mestre-detalhe"` do kit desenha uma LISTA à esquerda
 * (Ingredientes, Combos); o pedido não tem lista, e o esqueleto errado faz a
 * tela pular quando o dado chega.
 */
import React from 'react';

import { BarraDeEsqueleto as Barra } from '../../../components/ui';

const LARGURAS = ['w-48', 'w-36', 'w-56', 'w-40'];

export const EsqueletoDoPedido: React.FC = () => (
  <div role="status" aria-live="polite" aria-busy="true" aria-label="Carregando pedido" className="flex flex-col gap-6">
    <div className="flex items-center gap-3">
      <Barra className="h-10 w-10 shrink-0 rounded-lg" />
      <div className="flex flex-col gap-2">
        <Barra className="h-7 w-64" />
        <Barra className="h-3.5 w-48" />
      </div>
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-6">
        <Barra className="h-14 w-full" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Barra className="h-20 w-full" />
          <Barra className="h-20 w-full" />
        </div>
        <div className="flex flex-col divide-y divide-border-token">
          {LARGURAS.map((w) => (
            <div key={w} className="flex items-center gap-3 py-3">
              <Barra className="h-5 w-7 shrink-0" />
              <Barra className={`h-4 ${w}`} />
              <Barra className="ml-auto h-4 w-16" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 max-lg:hidden">
        <Barra className="h-5 w-24" />
        {['w-20', 'w-28', 'w-16'].map((w) => (
          <div key={w} className="flex items-center justify-between gap-3">
            <Barra className="h-3.5 w-20" />
            <Barra className={`h-3.5 ${w}`} />
          </div>
        ))}
        <Barra className="mt-4 h-10 w-full" />
      </div>
    </div>
  </div>
);

EsqueletoDoPedido.displayName = 'EsqueletoDoPedido';

export default EsqueletoDoPedido;
