/**
 * A barra do quadro de pedidos: UMA linha (pedido do dono, 04/12).
 *
 * Eram ~13 coisas no mesmo nível em cima das colunas — Agenda, Entregues,
 * Quadro/Expedição, ao vivo, busca, atualizar, histórico, cozinha, Novo
 * pedido, "Hoje 23", "preparo típico", uma fila de "Próximos" e o filtro do
 * Início. O dono achou a linha "Hoje 23 Cliente 2 Cliente 1" feia e cara em
 * altura. Agora:
 *
 *   esquerda  ao vivo · Mostrar (Atrasados · Hoje · Amanhã · 7 dias · Entregues)
 *   direita   Quadro|Expedição · busca (/) · ⋯ · Novo pedido (N)
 *
 * O número de "Hoje" substitui o "Hoje 23"; o tempo típico de preparo foi para
 * o cabeçalho da coluna Preparando; Agenda e Entregues viraram opções do
 * filtro; atualizar, histórico e cozinha moram no "⋯" (atualizar aparece solto
 * quando o tempo real cai — é aí que ele faz falta). Medida: cabe numa linha
 * em 1440px com a coluna lateral aberta (~1.136px úteis).
 */
import React from 'react';
import { ArrowPathIcon, PlusIcon } from '@heroicons/react/24/outline';

import { Button, FiltroRapido, RowActions, SearchInput, SeloDeEstado } from '../../../components/ui';
import { horaNoFuso } from '../../../utils/fusoDeNegocio';
import { PERIODOS_DO_QUADRO } from './periodoDoQuadro';
import type { PeriodoDoQuadro } from './periodoDoQuadro';

export type ModoDoQuadro = 'quadro' | 'expedicao';

const MODOS: { valor: ModoDoQuadro; rotulo: string }[] = [
  { valor: 'quadro', rotulo: 'Quadro' },
  { valor: 'expedicao', rotulo: 'Expedição' },
];

export interface SeloDoQuadroProps {
  aoVivo: boolean;
  atualizando: boolean;
  onAtualizar: () => void;
  periodo: PeriodoDoQuadro;
  contagens: Record<PeriodoDoQuadro, number>;
  onPeriodo: (p: PeriodoDoQuadro) => void;
  /** Drill-down do Início (?status=): mostra a coluna filtrada e o jeito de sair. */
  filtrando?: { rotulo: string; onLimpar: () => void } | null;
}

export const SeloDoQuadro: React.FC<SeloDoQuadroProps> = ({
  aoVivo, atualizando, onAtualizar, periodo, contagens, onPeriodo, filtrando,
}) => (
  <div className="ml-1 flex min-w-0 flex-wrap items-center gap-2">
    {aoVivo ? (
      <SeloDeEstado tone="success" ponto>ao vivo</SeloDeEstado>
    ) : (
      // Sem tempo real, o quadro só muda quando alguém atualiza: o próprio
      // selo vira o botão, no lugar onde o olho já foi procurar o "ao vivo".
      <button
        type="button"
        onClick={onAtualizar}
        disabled={atualizando}
        aria-label="Offline: atualizar"
        title="Tempo real fora do ar — atualizar"
        className="rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <SeloDeEstado tone="neutral" ponto>
          offline
          <ArrowPathIcon className={`h-3 w-3 ${atualizando ? 'animate-spin' : ''}`} aria-hidden />
        </SeloDeEstado>
      </button>
    )}
    <FiltroRapido
      rotulo="Mostrar"
      valor={periodo}
      onChange={onPeriodo}
      opcoes={PERIODOS_DO_QUADRO.map((p) => ({
        ...p,
        contagem: contagens[p.valor],
        tom: p.valor === 'atrasados' ? 'danger' as const : undefined,
      }))}
    />
    {filtrando && (
      <button
        type="button"
        onClick={filtrando.onLimpar}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-pill bg-surface-2 px-3 text-caption font-semibold text-fg-token transition-colors hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        title="Limpar filtro"
        aria-label={`Limpar filtro: ${filtrando.rotulo}`}
      >
        {filtrando.rotulo}
        <span aria-hidden="true">×</span>
      </button>
    )}
  </div>
);

export interface AcoesDoQuadroProps {
  modo: ModoDoQuadro;
  onModo: (m: ModoDoQuadro) => void;
  /** Na agenda e nos entregues não há Quadro/Expedição: é só a lista. */
  mostrarModo: boolean;
  busca: string;
  onBusca: (texto: string) => void;
  buscaRef?: React.Ref<HTMLInputElement>;
  atualizando: boolean;
  ultimaSincronizacao: Date | null;
  onAtualizar: () => void;
  onHistorico: () => void;
  onCozinha: () => void;
  onNovoPedido: () => void;
}

export const AcoesDoQuadro: React.FC<AcoesDoQuadroProps> = ({
  modo, onModo, mostrarModo, busca, onBusca, buscaRef,
  atualizando, ultimaSincronizacao, onAtualizar, onHistorico, onCozinha, onNovoPedido,
}) => (
  <>
    {mostrarModo && <FiltroRapido rotulo="Modo de visualização" opcoes={MODOS} valor={modo} onChange={onModo} />}
    <SearchInput
      ref={buscaRef}
      size="sm"
      className="w-48"
      placeholder="Nº, nome, telefone"
      aria-label="Buscar pedido no quadro"
      title="Buscar (atalho: /)"
      value={busca}
      onChange={(e) => onBusca(e.target.value)}
    />
    <RowActions
      rotulo="Mais ações do quadro"
      acoes={[
        {
          rotulo: atualizando ? 'Atualizando…' : ultimaSincronizacao ? `Atualizar (às ${horaNoFuso(ultimaSincronizacao)})` : 'Atualizar',
          onClick: onAtualizar,
          desabilitada: atualizando,
        },
        { rotulo: 'Histórico', onClick: onHistorico },
        { rotulo: 'Tela da cozinha', onClick: onCozinha },
      ]}
    />
    <Button size="sm" onClick={onNovoPedido} leftIcon={<PlusIcon className="h-4 w-4" />} title="Novo pedido (atalho: N)">
      Novo pedido
    </Button>
  </>
);
