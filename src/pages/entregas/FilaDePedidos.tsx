/**
 * Coluna da esquerda: os pedidos de entrega da casa, por horário. Cada um diz
 * em que rota e parada está ("1·2") ou oferece pôr numa rota ("+").
 */
import React from 'react';
import { TruckIcon } from '@heroicons/react/24/outline';

import { RowActions } from '../../components/ui';
import type { PedidoDaEntrega } from '../../services/entregas';
import { cn } from '../../utils/cn';
import { corDaRota, hora, km, marcasDaFila, numeroDaSacola } from './montagem';
import { IconeDoCanal, NotaDoPedido, SeloDaMarca } from './pecas';

export interface LugarNaRota {
  /** Rota 1, 2… (do rascunho ou já enviada). */
  rota: number;
  parada: number;
}

interface Props {
  titulo: string;
  pedidos: PedidoDaEntrega[];
  todos: PedidoDaEntrega[];
  marca: string;
  onMarca: (nome: string) => void;
  lugarDe: (pedidoId: string) => LugarNaRota | null;
  /** Rotas onde dá para pôr um pedido ("Rota 1 · Felipe"); vazio = sem botão. */
  destinos: { chave: string; rotulo: string }[];
  onPor: (pedidoId: string, chave: string | null) => void;
  levadosPeloApp: number;
  rotaDestacada: number | null;
}

export const FilaDePedidos: React.FC<Props> = ({
  titulo, pedidos, todos, marca, onMarca, lugarDe, destinos, onPor, levadosPeloApp, rotaDestacada,
}) => {
  const marcas = marcasDaFila(todos);
  return (
    <section aria-label={titulo} className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border-token bg-surface">
      <header className="flex items-center gap-2 border-b border-border-token px-3.5 py-2.5 text-sm font-semibold text-fg-token">
        {titulo}
        <span className="font-medium text-fg-muted-token">{pedidos.length}</span>
        <span className="ml-auto text-xs font-medium text-fg-muted-token">por horário</span>
      </header>
      {marcas.length > 1 && (
        <div role="group" aria-label="Marcas" className="flex flex-wrap gap-1 border-b border-border-token px-2.5 py-2">
          <button
            type="button"
            aria-pressed={!marca}
            onClick={() => onMarca('')}
            className={cn('rounded-md px-2 py-0.5 text-xs font-semibold', !marca ? 'bg-surface-2 text-fg-token' : 'text-fg-muted-token')}
          >
            Todas <span className="text-fg-muted-token">{todos.length}</span>
          </button>
          {marcas.map((m) => (
            <button
              key={m.nome}
              type="button"
              aria-pressed={marca === m.nome}
              title={m.nome}
              onClick={() => onMarca(marca === m.nome ? '' : m.nome)}
              className={cn('flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold', marca === m.nome ? 'bg-surface-2 text-fg-token' : 'text-fg-muted-token')}
            >
              <SeloDaMarca marca={m} />
              <span>{m.n}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        {pedidos.length === 0 && (
          <li className="px-2 py-6 text-center text-sm text-fg-muted-token">Nenhum pedido de entrega esperando.</li>
        )}
        {pedidos.map((p) => {
          const lugar = lugarDe(p.id);
          const cor = lugar ? corDaRota(lugar.rota) : '';
          const apagado = rotaDestacada !== null && lugar?.rota !== rotaDestacada;
          return (
            <li
              key={p.id}
              className={cn('grid grid-cols-[26px_minmax(0,1fr)] gap-x-2 gap-y-0.5 rounded-[10px] border border-border-token bg-surface-2 px-2.5 py-2', apagado && 'opacity-40')}
            >
              {lugar ? (
                <span
                  title={`Rota ${lugar.rota}, parada ${lugar.parada}`}
                  className="row-span-3 mt-px grid h-5 w-[26px] place-items-center rounded-md text-[10px] font-extrabold text-[#0f0d0b]"
                  style={{ background: cor }}
                >
                  {lugar.rota}·{lugar.parada}
                </span>
              ) : destinos.length ? (
                <span className="row-span-3">
                  <RowActions
                    rotulo={`Pôr o pedido ${numeroDaSacola(p)} numa rota`}
                    acoes={[
                      ...destinos.map((d) => ({ rotulo: d.rotulo, onClick: () => onPor(p.id, d.chave) })),
                      { rotulo: 'Nova rota', onClick: () => onPor(p.id, null) },
                    ]}
                  />
                </span>
              ) : (
                <span className="row-span-3" />
              )}
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="text-[13px] font-bold text-fg-token" title={p.janela ? `${hora(p.janela.inicio)}–${hora(p.janela.fim)}` : 'Hora do pedido'}>
                  {hora(p.janela?.inicio ?? p.criado_em)}
                </span>
                <SeloDaMarca marca={p.marca} />
                <IconeDoCanal canal={p.marca.canal} />
                <span className="truncate text-[11px] tabular-nums text-fg-muted-token">#{numeroDaSacola(p)}</span>
                <span className="ml-auto whitespace-nowrap text-[11px] text-fg-muted-token">{km(p.km)}</span>
              </div>
              <div className="flex min-w-0 items-baseline gap-1.5 text-[13px]">
                <b className="whitespace-nowrap font-semibold text-fg-token">{p.cliente || 'Cliente'}</b>
                <span className="truncate text-fg-muted-token">{p.bairro || p.endereco}</span>
              </div>
              <div className="flex min-w-0 items-center gap-1.5">
                <NotaDoPedido pedido={p} />
                {p.voltou && <span className="ml-auto whitespace-nowrap text-[11px] font-semibold text-warning-token">voltou</span>}
              </div>
            </li>
          );
        })}
        {levadosPeloApp > 0 && (
          <li
            title="O entregador do iFood/99 busca na loja — não entra nas rotas da casa"
            className="flex items-center gap-2 rounded-[10px] border border-dashed border-border-token px-2.5 py-2 text-xs text-fg-muted-token"
          >
            <TruckIcon className="h-3.5 w-3.5" />
            Entregador do app
            <span className="ml-auto font-bold">{levadosPeloApp}</span>
          </li>
        )}
      </ul>
    </section>
  );
};
