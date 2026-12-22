/**
 * Encomendas dos próximos 7 dias na home: o que já está vendido e ainda vai
 * sair. Mesma separação do quadro de pedidos (quadroDoDia), para a home e o
 * quadro nunca discordarem sobre o que é "agenda".
 *
 * Redesign 14/12: sete barras clicáveis (a semana inteira, dias vazios
 * inclusive — o desenho da semana é a informação) e, embaixo, os pedidos do
 * dia escolhido. Antes era uma lista corrida que crescia sem fim.
 *
 * Não busca nada: recebe os pedidos do quadro que a página já trouxe. Antes
 * eram duas buscas iguais do quadro ao abrir a home.
 */
import React, { useMemo, useState } from 'react';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';

import { Button, EmptyState, FalhaAoCarregar, Secao, Skeleton } from '../../components/ui';
import type { StoreOrder } from '../../services/storesApi';
import { cn } from '../../utils/cn';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { dinheiroNaFrase, formatCurrency } from '../../utils/formatters';
import { janelaDoPedido } from '../orders/quadroDoDia';
import { proximosSeteDias } from './proximosSeteDias';

export interface ProximosDiasProps {
  /** Pedidos do quadro. `null` = nunca carregou. */
  pedidos: StoreOrder[] | null;
  carregando: boolean;
  falhou: boolean;
  /** Presente = botão "Tentar novamente". No Início o botão fica no "Seu dia" (mesma fonte). */
  onTentarDeNovo?: () => void;
  onAbrir: (id: string) => void;
  onNovoPedido: () => void;
  agora?: Date;
  className?: string;
}

const plural = (n: number) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`;

/** Alturas fixas: o esqueleto tem a forma da semana, não de uma lista. */
const ALTURAS_DO_ESQUELETO = ['h-10', 'h-16', 'h-6', 'h-12', 'h-8', 'h-14', 'h-6'];

const EsqueletoDaSemana: React.FC = () => (
  <div aria-busy="true" aria-label="Carregando os próximos 7 dias">
    <div className="grid h-24 grid-cols-7 items-end gap-1.5">
      {ALTURAS_DO_ESQUELETO.map((h, i) => <Skeleton key={i} className={cn('w-full rounded', h)} />)}
    </div>
    <div className="mt-4 space-y-2">
      <Skeleton className="h-9 w-full rounded" />
      <Skeleton className="h-9 w-full rounded" />
    </div>
  </div>
);

export const ProximosDias: React.FC<ProximosDiasProps> = ({
  pedidos,
  carregando,
  falhou,
  onTentarDeNovo,
  onAbrir,
  onNovoPedido,
  agora,
  className,
}) => {
  const dias = useMemo(() => proximosSeteDias(pedidos ?? [], agora), [pedidos, agora]);
  const [escolhido, setEscolhido] = useState<string | null>(null);

  const quantos = dias.reduce((s, d) => s + d.pedidos.length, 0);
  const total = dias.reduce((s, d) => s + d.soma, 0);
  const maior = Math.max(...dias.map((d) => d.soma), 0);
  const estado = estadoDaLista({ temDados: pedidos !== null, buscando: carregando, falhou, quantidade: quantos });

  // O escolhido some quando a encomenda é cancelada ou entra no quadro:
  // cai para o primeiro dia com pedido, nunca para um dia vazio.
  const aberto = dias.find((d) => d.dia === escolhido && d.pedidos.length > 0) ?? dias.find((d) => d.pedidos.length > 0);

  return (
    <Secao
      titulo="Próximos 7 dias"
      className={className}
      acoes={
        estado === 'lista' ? (
          <span className="font-display text-lg font-bold tabular-nums text-fg-token">{formatCurrency(total)}</span>
        ) : undefined
      }
    >
      {estado === 'carregando' ? (
        <EsqueletoDaSemana />
      ) : estado === 'falhou' ? (
        <FalhaAoCarregar titulo="Não foi possível carregar as encomendas" onTentarDeNovo={onTentarDeNovo} />
      ) : estado === 'vazio' ? (
        <EmptyState
          className="py-6"
          icone={<CalendarDaysIcon className="h-8 w-8" />}
          titulo="Nenhuma encomenda marcada"
          acao={<Button size="sm" variant="outline" onClick={onNovoPedido}>Nova encomenda</Button>}
        />
      ) : (
        <>
          <div role="group" aria-label="Encomendas por dia" className="grid grid-cols-7 items-end gap-1.5">
            {dias.map((d) => {
              const vazio = d.pedidos.length === 0;
              const ativo = aberto?.dia === d.dia;
              // Pelo valor, com piso: encomenda de R$ 0 (resgate) ainda é barra.
              const pct = vazio ? 0 : maior > 0 ? Math.max(10, Math.round((d.soma / maior) * 100)) : 100;
              return (
                <Button
                  key={d.dia}
                  variant="ghost"
                  disabled={vazio}
                  aria-pressed={ativo}
                  aria-label={vazio ? `${d.rotulo}: nada marcado` : `${d.rotulo}: ${plural(d.pedidos.length)}, ${dinheiroNaFrase(d.soma)}`}
                  onClick={() => setEscolhido(d.dia)}
                  className="h-auto flex-col items-stretch gap-1 px-0.5 py-1 font-normal"
                >
                  <span aria-hidden className="h-3 text-center text-badge font-semibold tabular-nums text-fg-muted-token">
                    {vazio ? '' : d.pedidos.length}
                  </span>
                  <span aria-hidden className="flex h-16 items-end">
                    <span
                      className={cn('w-full rounded-sm', vazio ? 'bg-surface-2' : ativo ? 'bg-brand-ink' : 'bg-border-strong-token')}
                      style={{ height: vazio ? '3px' : `${pct}%` }}
                    />
                  </span>
                  <span aria-hidden className={cn('text-center text-badge', ativo ? 'font-semibold text-brand-ink' : 'text-fg-muted-token')}>{d.semana}</span>
                  <span aria-hidden className={cn('text-center font-display text-base font-bold leading-none tabular-nums', ativo ? 'text-fg-token' : 'text-fg-muted-token')}>{d.numero}</span>
                </Button>
              );
            })}
          </div>

          {aberto && (
            <div className="mt-3 border-t border-border-token pt-2">
              <div className="flex px-2 py-1 text-xs font-semibold text-fg-muted-token">
                <span>{aberto.rotulo} · {plural(aberto.pedidos.length)}</span>
                <span className="ml-auto tabular-nums">{formatCurrency(aberto.soma)}</span>
              </div>
              <ul aria-label={`Encomendas de ${aberto.rotulo}`} className="max-h-60 overflow-y-auto">
                {aberto.pedidos.map((o) => (
                  <li key={o.id}>
                    <Button
                      variant="ghost"
                      fullWidth
                      onClick={() => onAbrir(o.id)}
                      className="h-auto justify-start gap-3 px-2 py-2 font-normal"
                    >
                      <span className="w-20 shrink-0 text-left font-display text-sm font-bold tabular-nums text-fg-token">
                        {janelaDoPedido(o) || 'dia todo'}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-left text-sm font-medium text-fg-token">
                        {o.customer_name || 'Cliente'}
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-fg-muted-token">{formatCurrency(o.total)}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Secao>
  );
};

export default ProximosDias;
