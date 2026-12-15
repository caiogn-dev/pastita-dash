/**
 * ListaDeTarefas — a faixa "Agora" do molde Central de comando (M1).
 *
 * Tarefa antes de número: a tela abre com o que pede um clique, cada linha com
 * QUANTOS e UM botão que leva até lá. Os cartões grandes de indicador faziam
 * o contrário — "Aguardando 0", "Esperando resposta 0" ocupavam a primeira
 * dobra dizendo que não havia nada, e o que havia ficava para quem rolasse.
 *
 * Três decisões que o componente impõe:
 *
 * 1. Tarefa com zero não existe. Quem monta a lista filtra; aqui só se desenha
 *    o que veio. Sem tarefa, entra o `vazio` da tela (ícone + uma ação).
 * 2. Um botão por linha, e a linha inteira é a área de toque dele (o `after`
 *    estica o botão sobre a linha). Um só elemento focável: leitor de tela e
 *    teclado não passam duas vezes pela mesma tarefa.
 * 3. O número sai em tinta, na letra da comanda. Toda linha aqui já pede ação,
 *    então cor por linha não separa nada (Comanda, 15/12): só o `danger`
 *    (loja fora do ar, algo quebrado) pinta o número de tomate.
 */
import React from 'react';
import { ChevronRightIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';

import { cn } from '../../utils/cn';
import type { BadgeTone } from './Badge';
import { Button } from './Button';
import { Skeleton } from './skeleton';

export interface Tarefa {
  /** Chave estável: lista do React e teste. */
  chave: string;
  /** O que fazer, curto: "Confirmar", "PIX pendente". */
  titulo: string;
  /** Quantos. Sem número (ex.: endereço da loja), aparece um sinal de alerta. */
  contagem?: number;
  /** Até 4 palavras: "2 maquininha · 1 dinheiro". */
  detalhe?: string;
  /** Tom do número. Default neutro. */
  tom?: BadgeTone;
  /** O único botão da linha. */
  acao: { rotulo: string; onClick: () => void };
}

export interface ListaDeTarefasProps {
  tarefas: Tarefa[];
  /** Nome da lista para leitor de tela: "Para fazer agora". */
  rotulo: string;
  /** Primeira carga: esqueleto no formato das linhas. */
  carregando?: boolean;
  /** Quantas linhas o esqueleto desenha. */
  linhasDoEsqueleto?: number;
  /** O vazio da tela, com ícone e uma ação. Sem ele, nada é desenhado. */
  vazio?: React.ReactNode;
  className?: string;
}

const TOM_DO_NUMERO: Record<BadgeTone, string> = {
  brand: 'text-fg-token',
  success: 'text-fg-token',
  warning: 'text-fg-token',
  danger: 'text-danger-token',
  info: 'text-fg-token',
  neutral: 'text-fg-token',
};

const EsqueletoDaTarefa: React.FC = () => (
  <li className="flex items-center gap-3 py-2.5" aria-hidden>
    <Skeleton className="h-7 w-9 rounded" />
    <div className="min-w-0 flex-1 space-y-1.5">
      <Skeleton className="h-3.5 w-28 rounded" />
      <Skeleton className="h-3 w-20 rounded" />
    </div>
    <Skeleton className="h-7 w-20 rounded" />
  </li>
);

export const ListaDeTarefas: React.FC<ListaDeTarefasProps> = ({
  tarefas,
  rotulo,
  carregando = false,
  linhasDoEsqueleto = 3,
  vazio,
  className,
}) => {
  if (carregando) {
    return (
      <ul aria-label={rotulo} aria-busy="true" className={cn('divide-y divide-border-token', className)}>
        {Array.from({ length: linhasDoEsqueleto }).map((_, i) => <EsqueletoDaTarefa key={i} />)}
      </ul>
    );
  }

  if (tarefas.length === 0) return vazio ? <>{vazio}</> : null;

  return (
    <ul aria-label={rotulo} className={cn('divide-y divide-border-token', className)}>
      {tarefas.map((t) => {
        const tom = t.tom ?? 'neutral';
        return (
          <li
            key={t.chave}
            data-tarefa={t.chave}
            className="relative flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-bg-hover"
          >
            <span
              className={cn('flex w-9 shrink-0 justify-end font-display text-2xl font-bold leading-none tabular-nums', TOM_DO_NUMERO[tom])}
            >
              {typeof t.contagem === 'number' ? (
                t.contagem
              ) : (
                <span role="img" aria-label="Atenção">
                  <ExclamationTriangleIcon className="h-5 w-5" aria-hidden />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-fg-token">{t.titulo}</span>
              {t.detalhe && <span className="block truncate text-caption text-fg-muted-token">{t.detalhe}</span>}
            </span>
            <Button
              size="xs"
              variant="ghost"
              // 14/12: a linha inteira já abre (after:inset-0). O botão com borda e
              // seta em cada linha era ruído repetido; fica o destino, quieto, e
              // um chevron — a pista de "linha que abre".
              rightIcon={<ChevronRightIcon className="h-4 w-4" aria-hidden />}
              // O nome começa pelo texto visível (WCAG 2.5.3) e diz de QUAL
              // tarefa é: dez botões "Abrir" seguidos não dizem nada no leitor.
              aria-label={`${t.acao.rotulo}: ${t.titulo}${typeof t.contagem === 'number' ? ` (${t.contagem})` : ''}`}
              onClick={t.acao.onClick}
              className="shrink-0 font-medium text-fg-muted-token after:absolute after:inset-0 after:content-['']"
            >
              {/* No celular só a seta: o título da tarefa é que não pode cortar. */}
              <span className="hidden sm:inline">{t.acao.rotulo}</span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
};

ListaDeTarefas.displayName = 'ListaDeTarefas';

export default ListaDeTarefas;
