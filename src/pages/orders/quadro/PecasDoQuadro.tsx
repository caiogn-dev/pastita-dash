/**
 * As peças do quadro em volta dos cartões: a agenda dos próximos dias, a régua
 * do dia e a faixa estreita de coluna recolhida.
 */
import React, { useCallback, useState } from 'react';
import { CalendarDaysIcon, ChevronLeftIcon } from '@heroicons/react/24/outline';
import { useDroppable } from '@dnd-kit/core';

import type { StoreOrder } from '../../../services/storesApi';
import { estadoDePagamento } from '../../../components/ui';
import { formatCurrency } from '../../../utils/formatters';
import type { DiaDaAgenda, LinhaDoDia } from '../quadroDoDia';
import { janelaDoPedido, rotuloDoDiaDaAgenda } from '../quadroDoDia';

/** Aberto/fechado que sobrevive ao F5: cada loja abre o quadro do seu jeito. */
export function usePreferencia(chave: string, padrao: boolean): [boolean, () => void] {
  const [valor, setValor] = useState<boolean>(() => {
    try {
      const salvo = localStorage.getItem(chave);
      return salvo === null ? padrao : salvo === '1';
    } catch { return padrao; }
  });
  const alternar = useCallback(() => {
    setValor((v) => {
      try { localStorage.setItem(chave, v ? '0' : '1'); } catch { /* modo privado */ }
      return !v;
    });
  }, [chave]);
  return [valor, alternar];
}

/**
 * Coluna vazia vira uma faixa de 48px: ocupar a mesma largura que a coluna
 * com sete pedidos só empurrava o trabalho para fora da tela. Continua sendo
 * alvo de arrasto — soltar ali move o pedido.
 */
export const FaixaRecolhida: React.FC<{
  id?: string;
  rotulo: string;
  quantidade: number;
  icone?: React.ReactNode;
  onAbrir?: () => void;
  tracejada?: boolean;
}> = ({ id, rotulo, quantidade, icone, onAbrir, tracejada }) => {
  const { setNodeRef, isOver } = useDroppable({ id: id ?? `faixa-${rotulo}`, disabled: !id });
  const Tag = onAbrir ? 'button' : 'div';
  return (
    <Tag
      ref={setNodeRef as never}
      type={onAbrir ? 'button' : undefined}
      onClick={onAbrir}
      title={onAbrir ? `Abrir ${rotulo}` : `${rotulo}: nenhum agora`}
      aria-label={`${rotulo}, ${quantidade}`}
      className={[
        'superficie flex w-12 shrink-0 flex-col items-center gap-2.5 rounded-xl py-3 text-fg-muted-token transition-colors',
        tracejada ? 'border-dashed' : '',
        onAbrir ? 'cursor-pointer hover:text-fg-token' : '',
        isOver ? 'bg-brand-soft text-fg-token' : '',
      ].join(' ')}
    >
      {icone}
      <span className="text-sm font-bold tabular-nums text-fg-token">{quantidade}</span>
      <span className="text-xs font-semibold [writing-mode:vertical-rl] rotate-180 whitespace-nowrap">{rotulo}</span>
    </Tag>
  );
};

/**
 * Encomendas de amanhã em diante, agrupadas por dia. Saíram do fluxo de hoje:
 * eram elas que enchiam "Confirmado" com um "Preparar" fora de hora.
 */
export const ColunaDaAgenda: React.FC<{
  dias: DiaDaAgenda<StoreOrder>[];
  onAbrirPedido: (o: StoreOrder) => void;
  onRecolher: () => void;
}> = ({ dias, onAbrirPedido, onRecolher }) => {
  const total = dias.reduce((s, d) => s + d.soma, 0);
  const quantidade = dias.reduce((s, d) => s + d.pedidos.length, 0);
  return (
    <section aria-label={`Agenda: ${quantidade} pedidos`} className="superficie flex w-[290px] shrink-0 flex-col overflow-hidden rounded-xl border-dashed">
      <header className="flex items-center gap-2 border-b border-border-token px-3 py-2.5 text-sm font-semibold">
        <CalendarDaysIcon className="h-4 w-4 text-fg-muted-token" aria-hidden />
        Agenda
        <span className="font-medium text-fg-muted-token tabular-nums">{quantidade}</span>
        <span className="ml-auto text-xs font-medium text-fg-muted-token tabular-nums">{formatCurrency(total)}</span>
        <button type="button" onClick={onRecolher} title="Recolher" aria-label="Recolher agenda"
          className="grid h-6 w-6 place-items-center rounded-md border border-border-token text-fg-muted-token hover:text-fg-token">
          <ChevronLeftIcon className="h-3.5 w-3.5" aria-hidden />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-2.5 [scrollbar-width:thin]">
        {dias.length === 0 && (
          <div className="grid flex-1 place-items-center text-xs text-fg-muted-token">Nenhuma encomenda futura</div>
        )}
        {dias.map((dia) => (
          <div key={dia.dia} className="flex flex-col gap-1.5">
            <div className="flex px-0.5 pt-1 text-xs font-bold text-fg-muted-token">
              <span>{rotuloDoDiaDaAgenda(dia.dia)}</span>
              <span className="ml-auto font-medium tabular-nums">{formatCurrency(dia.soma)}</span>
            </div>
            {dia.pedidos.map((o) => {
              const pag = estadoDePagamento(o.payment_status, o.payment_method);
              const pendente = pag.tone !== 'success';
              const retirada = o.delivery_method === 'pickup' || o.delivery_method === 'digital';
              return (
                <button key={o.id} type="button" onClick={() => onAbrirPedido(o)}
                  className="superficie-alta grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-0.5 rounded-lg border border-border-token px-2.5 py-2 text-left hover:border-border-strong-token">
                  <span className="truncate text-sm font-semibold">{o.customer_name || 'Cliente'}</span>
                  <span className="text-sm font-semibold tabular-nums">{formatCurrency(o.total)}</span>
                  <span className="truncate text-xs text-fg-muted-token">
                    <b className="font-bold text-brand">{janelaDoPedido(o) || 'dia todo'}</b> · {retirada ? 'Retirada' : 'Entrega'}
                  </span>
                  <span className={`whitespace-nowrap text-xs ${pendente ? 'font-semibold text-warning-token' : 'text-fg-muted-token'}`}>
                    {pendente ? pag.rotulo : `${o.items?.length ?? 0} ${(o.items?.length ?? 0) === 1 ? 'item' : 'itens'}`}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
};

/** A régua do dia: os agendados de hoje na hora deles, e o traço de agora. */
export const ReguaDoDia: React.FC<{ linha: LinhaDoDia; onAbrirPedido: (id: string) => void }> = ({ linha, onAbrirPedido }) => {
  const largura = 100 / (linha.ate - linha.de);
  const pos = (h: number) => ((h - linha.de) / (linha.ate - linha.de)) * 100;
  const marcas = [];
  for (let h = linha.de; h <= linha.ate; h += 2) marcas.push(h);
  return (
    <div className="relative mx-3 h-10 min-w-0 flex-1" aria-label="Linha do dia">
      <div className="absolute inset-x-0 top-[15px] h-1.5 rounded-full bg-surface-2" />
      <div className="absolute left-0 top-[15px] h-1.5 rounded-full bg-border-strong-token" style={{ width: `${linha.agoraPct}%` }} />
      {linha.faixas.map((f) => (
        <button
          key={f.hora}
          type="button"
          onClick={() => onAbrirPedido(f.pedidos[0].id)}
          title={`${f.hora}h: ${f.pedidos.map((p) => p.nome).join(', ')}`}
          className="absolute top-2 h-5 truncate rounded-md border border-info-token bg-surface px-1 text-badge font-bold text-info-token hover:bg-surface-2"
          style={{ left: `calc(${pos(f.hora)}% + 2px)`, width: `calc(${largura}% - 4px)` }}
        >
          {f.hora}h · {f.rotulo}
        </button>
      ))}
      <div className="absolute bottom-3 top-0 w-0.5 rounded bg-brand" style={{ left: `${linha.agoraPct}%` }} aria-hidden />
      {/* Cada marca na posição exata da hora (justify-between desalinhava). */}
      <div className="absolute inset-x-0 bottom-0 h-3 text-badge leading-none text-fg-muted-token" aria-hidden>
        {marcas.map((h) => (
          <span key={h} className="absolute -translate-x-1/2" style={{ left: `${pos(h)}%` }}>{h}h</span>
        ))}
      </div>
    </div>
  );
};

