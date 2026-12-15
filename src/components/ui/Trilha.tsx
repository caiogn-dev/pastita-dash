/**
 * Trilha — os passos de um assistente (molde M5), extraída do Novo pedido.
 *
 * Cada passo mostra número, título e o que JÁ foi decidido nele ("Maria
 * Silva", "3 itens"): a pessoa olha a trilha e sabe onde está e o que fez,
 * sem voltar para conferir. Clicar num passo feito volta até ele.
 *
 * Diferente de `FormStepper` (o assistente inteiro, com rodapé e "Avançar"):
 * aqui é só a trilha. O botão que segue é o `BotaoQueDizOQueFalta`, na
 * `ColunaDeContexto` — o mesmo arranjo do Novo pedido.
 *
 *   <Trilha
 *     rotulo="Passos do pedido"
 *     passos={[
 *       { id: 'cliente', titulo: 'Cliente', resumo: cliente?.nome, feito: !!cliente },
 *       { id: 'itens', titulo: 'Itens', resumo: '3 itens', pendente: itens.length === 0 },
 *     ]}
 *     atual={passo}
 *     onIr={setPasso}
 *   />
 */
import React, { useEffect, useRef } from 'react';
import { CheckIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';

export interface PassoDaTrilha<T extends string = string> {
  id: T;
  titulo: string;
  /** O que o passo já decidiu: "Maria Silva", "3 itens". Vazio = "—". */
  resumo?: string;
  /** Concluído: ganha o ✓ e dá para voltar a ele. Padrão: veio antes do atual e não está pendente. */
  feito?: boolean;
  /** Algo falta neste passo: ponto âmbar ao lado do título. */
  pendente?: boolean;
}

export interface TrilhaProps<T extends string = string> {
  passos: PassoDaTrilha<T>[];
  /** O passo na tela. */
  atual: T;
  onIr: (id: T) => void;
  /** Nome da navegação para leitor de tela: "Passos do pedido". */
  rotulo?: string;
  /**
   * Para onde o clique leva. `feitos` (padrão): passos feitos e os que vieram
   * antes do atual. `livre`: qualquer passo — quem já conhece o fluxo pula
   * (é o comportamento do Novo pedido).
   */
  navegacao?: 'feitos' | 'livre';
  className?: string;
}

export function Trilha<T extends string = string>({
  passos,
  atual,
  onIr,
  rotulo = 'Passos',
  navegacao = 'feitos',
  className,
}: TrilhaProps<T>) {
  const indiceAtual = passos.findIndex((p) => p.id === atual);
  const refAtual = useRef<HTMLButtonElement>(null);

  // Com muitos passos a trilha rola de lado no celular: o atual fica à vista.
  useEffect(() => {
    refAtual.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [atual]);

  if (passos.length === 0) return null;

  return (
    <nav aria-label={rotulo} className={cn('border-b border-border-token', className)}>
      <ol className="scrollbar-none grid auto-cols-[minmax(7.5rem,1fr)] grid-flow-col overflow-x-auto">
        {passos.map((p, i) => {
          const ativo = p.id === atual;
          const feito = p.feito ?? (i < indiceAtual && !p.pendente);
          const alcancavel = !ativo && (navegacao === 'livre' || feito || i < indiceAtual);
          const estado = [feito && !ativo ? 'feito' : null, p.pendente ? 'falta algo' : null].filter(Boolean).join(', ');
          return (
            <li key={p.id} className="min-w-0">
              <button
                ref={ativo ? refAtual : undefined}
                type="button"
                aria-current={ativo ? 'step' : undefined}
                aria-label={`${i + 1}. ${p.titulo}${p.resumo ? `: ${p.resumo}` : ''}${estado ? ` (${estado})` : ''}`}
                disabled={!ativo && !alcancavel}
                onClick={() => { if (alcancavel) onIr(p.id); }}
                className={cn(
                  'flex h-full w-full min-w-0 items-center gap-2.5 px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
                  'disabled:cursor-default',
                  ativo && 'shadow-inner-primary',
                  alcancavel && 'hover:bg-surface-2',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-pill text-caption font-semibold tabular-nums',
                    ativo
                      ? 'bg-brand text-on-brand'
                      : feito
                        ? 'bg-success-soft text-success-token'
                        : 'bg-surface-2 text-fg-muted-token',
                  )}
                >
                  {feito && !ativo ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span aria-hidden className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className={cn('truncate text-body text-fg-token', ativo ? 'font-semibold' : 'font-medium')}>
                      {p.titulo}
                    </span>
                    {p.pendente && <span className="h-1.5 w-1.5 shrink-0 rounded-pill bg-warning-token" />}
                  </span>
                  <span className="block truncate text-caption text-fg-muted-token">{p.resumo || '—'}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

Trilha.displayName = 'Trilha';

export default Trilha;
