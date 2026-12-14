/**
 * "Seu dia" — a faixa do topo do Início (redesign aprovado em 04/12).
 *
 * Dois números e a régua do dia, no lugar dos quatro cartões grandes:
 *
 *   Recebido   o `today_revenue` do /stats (pagos hoje). Pinta assim que o
 *              /stats volta, sem esperar a lista de pedidos.
 *   Agendado   quanto vale o que é de hoje (`resumoDoDia`). O par que o dono
 *              pediu: "receita agendada × recebida".
 *   Régua      cada pedido de hoje na sua hora, com a marca de agora. Um
 *              pedido abre o detalhe; vários na mesma hora abrem a lista.
 *
 * Dia sem pedido e sem dinheiro não mostra "R$ 0,00" em cartão: mostra o vazio
 * com a ação que muda isso.
 */
import React, { useId, useMemo, useState } from 'react';
import { ShoppingBagIcon } from '@heroicons/react/24/outline';

import {
  Button,
  EmptyState,
  FalhaAoCarregar,
  Secao,
  SeloDeEstado,
  Skeleton,
  Sparkline,
  estadoDePedido,
} from '../../components/ui';
import type { StoreOrder } from '../../services/storesApi';
import { cn } from '../../utils/cn';
import { estadoDaLista } from '../../utils/estadoDaLista';
import { formatCurrency } from '../../utils/formatters';
import type { LinhaDoDia } from '../orders/quadroDoDia';
import { leituraDoComparativo, linhaComTodosOsPedidos, resumoDoDia } from './seuDia';

export interface SeuDiaProps {
  /** Recebido hoje. `null` = ainda não chegou, ou a consulta caiu. */
  recebido: number | null;
  recebidoCarregando: boolean;
  comparativo?: { variacao_pct: number | null; rotulo: string };
  /** Últimos 14 dias da receita: textura sob o número. */
  serie?: number[];
  /** Pedidos do quadro (em aberto + entregues hoje). `null` = nunca carregou. */
  pedidos: StoreOrder[] | null;
  pedidosCarregando: boolean;
  pedidosFalharam: boolean;
  onTentarDeNovo: () => void;
  onAbrirPedido: (id: string) => void;
  onNovoPedido: () => void;
  agora?: Date;
}

const TOM_DO_TEXTO = { success: 'text-success-token', danger: 'text-danger-token', neutral: 'text-fg-muted-token' } as const;

const EsqueletoDoDia: React.FC = () => (
  <div aria-busy="true" aria-label="Carregando o seu dia" className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center">
    <div className="grid grid-cols-2 gap-4">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3 w-16 rounded" />
          <Skeleton className="h-7 w-28 rounded" />
          <Skeleton className="h-3 w-24 rounded" />
        </div>
      ))}
    </div>
    <Skeleton className="h-14 w-full rounded-lg" />
  </div>
);

interface NumeroProps {
  rotulo: string;
  valor: React.ReactNode;
  /** No máximo 4 palavras. */
  definicao?: string;
  children?: React.ReactNode;
}

const Numero: React.FC<NumeroProps> = ({ rotulo, valor, definicao, children }) => (
  <div className="min-w-0">
    <dt className="text-caption text-fg-muted-token">{rotulo}</dt>
    <dd className="mt-0.5 text-2xl font-bold leading-tight tracking-tight tabular-nums text-fg-token">{valor}</dd>
    {definicao && <dd className="mt-0.5 text-caption text-fg-muted-token">{definicao}</dd>}
    {children}
  </div>
);

interface ReguaProps {
  linha: LinhaDoDia;
  statusPorId: Map<string, string>;
  onAbrirPedido: (id: string) => void;
}

const FEITO = new Set(['delivered', 'completed']);

/** A régua: uma coluna por hora, a marca de agora por cima. */
const ReguaDoDia: React.FC<ReguaProps> = ({ linha, statusPorId, onAbrirPedido }) => {
  const [horaAberta, setHoraAberta] = useState<number | null>(null);
  const idDaLista = useId();
  const horas = Array.from({ length: linha.ate - linha.de }, (_, i) => linha.de + i);
  const porHora = new Map(linha.faixas.map((f) => [f.hora, f]));
  const aberta = horaAberta === null ? undefined : porHora.get(horaAberta);

  return (
    <div className="min-w-0">
      <div className="overflow-x-auto">
        <div role="group" aria-label="Linha do dia" className="relative min-w-[560px]">
          <div className="grid" style={{ gridTemplateColumns: `repeat(${horas.length}, minmax(0, 1fr))` }}>
            {horas.map((hora) => {
              const faixa = porHora.get(hora);
              const feita = !!faixa && faixa.pedidos.every((p) => FEITO.has(statusPorId.get(p.id) ?? ''));
              const nomes = faixa?.pedidos.map((p) => p.nome).join(', ') ?? '';
              const varios = (faixa?.pedidos.length ?? 0) > 1;
              return (
                <div key={hora} className="flex flex-col gap-1 border-l border-border-token px-0.5 first:border-l-0">
                  <div className="flex h-8 items-end">
                    {faixa && (
                      <Button
                        size="xs"
                        variant={feita ? 'ghost' : 'outline'}
                        title={nomes}
                        aria-label={`${hora}h: ${nomes}`}
                        aria-expanded={varios ? horaAberta === hora : undefined}
                        aria-controls={varios ? idDaLista : undefined}
                        onClick={() =>
                          varios
                            ? setHoraAberta((h) => (h === hora ? null : hora))
                            : onAbrirPedido(faixa.pedidos[0].id)
                        }
                        className={cn(
                          'h-6 w-full min-w-0 gap-1 px-1 text-badge',
                          feita ? 'text-fg-muted-token' : 'text-brand-ink',
                          horaAberta === hora && 'border-brand',
                        )}
                      >
                        {varios ? (
                          // "3 pedidos" não cabe numa hora da régua; o nome de cada um
                          // está no title, no nome acessível e na lista que abre.
                          <>
                            <ShoppingBagIcon className="h-3 w-3 shrink-0" aria-hidden />
                            <span className="tabular-nums">{faixa.pedidos.length}</span>
                          </>
                        ) : (
                          <span className="truncate">{faixa.rotulo}</span>
                        )}
                      </Button>
                    )}
                  </div>
                  <span aria-hidden className="text-center text-badge tabular-nums text-fg-muted-token">{hora}h</span>
                </div>
              );
            })}
          </div>
          <span
            aria-hidden
            title="agora"
            className="pointer-events-none absolute inset-y-0 w-0.5 rounded-pill bg-brand"
            style={{ left: `${linha.agoraPct}%` }}
          />
        </div>
      </div>

      {aberta && (
        <ul id={idDaLista} aria-label={`Pedidos das ${aberta.hora}h`} className="mt-2 divide-y divide-border-token border-t border-border-token">
          {aberta.pedidos.map((p) => {
            const estado = estadoDePedido(statusPorId.get(p.id));
            return (
              <li key={p.id}>
                <Button
                  variant="ghost"
                  fullWidth
                  onClick={() => onAbrirPedido(p.id)}
                  className="h-auto justify-start gap-3 px-2 py-2 font-normal"
                >
                  <span className="min-w-0 flex-1 truncate text-left text-sm font-medium text-fg-token">{p.nome}</span>
                  <SeloDeEstado tone={estado.tone}>{estado.rotulo}</SeloDeEstado>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const SeuDia: React.FC<SeuDiaProps> = ({
  recebido,
  recebidoCarregando,
  comparativo,
  serie,
  pedidos,
  pedidosCarregando,
  pedidosFalharam,
  onTentarDeNovo,
  onAbrirPedido,
  onNovoPedido,
  agora,
}) => {
  const resumo = useMemo(() => resumoDoDia(pedidos ?? [], agora), [pedidos, agora]);
  const linha = useMemo(() => linhaComTodosOsPedidos(pedidos ?? [], agora), [pedidos, agora]);
  const statusPorId = useMemo(() => new Map((pedidos ?? []).map((p) => [p.id, p.status])), [pedidos]);

  const estado = estadoDaLista({
    temDados: pedidos !== null,
    buscando: pedidosCarregando,
    falhou: pedidosFalharam,
    quantidade: resumo.quantidade,
  });
  const leitura = recebido === null ? null : leituraDoComparativo(recebido, comparativo);
  const semMovimento = estado === 'vazio' && !recebidoCarregando && (recebido ?? 0) === 0;

  return (
    <Secao titulo="Seu dia">
      {estado === 'carregando' && recebidoCarregando ? (
        <EsqueletoDoDia />
      ) : semMovimento ? (
        <EmptyState
          className="py-6"
          icone={<ShoppingBagIcon className="h-8 w-8" />}
          titulo="Nenhum pedido hoje"
          acao={<Button size="sm" onClick={onNovoPedido}>Novo pedido</Button>}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center">
          <dl className="grid grid-cols-2 gap-4">
            <Numero
              rotulo="Recebido"
              valor={recebidoCarregando && recebido === null ? <Skeleton className="h-7 w-28 rounded" /> : recebido === null ? '—' : formatCurrency(recebido)}
              definicao="pagos hoje"
            >
              {leitura && (
                <dd className={cn('mt-0.5 text-caption font-semibold tabular-nums', TOM_DO_TEXTO[leitura.tom])}>{leitura.texto}</dd>
              )}
              {serie && serie.length > 1 && (
                <dd className="mt-1.5 text-fg-muted-token">
                  <Sparkline valores={serie} rotulo={`Recebido: variação dos últimos ${serie.length} dias`} className="h-6" />
                </dd>
              )}
            </Numero>
            <Numero
              rotulo="Agendado"
              valor={
                estado === 'carregando' ? <Skeleton className="h-7 w-28 rounded" />
                  : estado === 'falhou' ? '—'
                    : formatCurrency(resumo.agendado)
              }
              definicao={
                estado === 'lista' || estado === 'vazio'
                  ? `${resumo.quantidade} ${resumo.quantidade === 1 ? 'pedido' : 'pedidos'} para hoje`
                  : undefined
              }
            />
          </dl>

          {estado === 'falhou' ? (
            <FalhaAoCarregar titulo="Não foi possível carregar os pedidos de hoje" onTentarDeNovo={onTentarDeNovo} />
          ) : estado === 'carregando' ? (
            <Skeleton className="h-14 w-full rounded-lg" />
          ) : (
            <ReguaDoDia linha={linha} statusPorId={statusPorId} onAbrirPedido={onAbrirPedido} />
          )}
        </div>
      )}
    </Secao>
  );
};

export default SeuDia;
