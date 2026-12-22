/**
 * Perguntas prontas do Dex: seis botões e a resposta embaixo.
 *
 * As respostas saem de `perguntasDoDex.ts` (os números do resumo do dia).
 * "Quem sumiu?" busca os clientes em risco pelo MESMO hook e a mesma chave do
 * "Chame hoje" (react-query reaproveita), e só quando é perguntado.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type { AiDailySummary } from '../../../services/ai';
import type { StoreCustomer } from '../../../services/storesApi';
import { useCustomers } from '../../../hooks/queries/useCustomers';
import { estadoDaLista } from '../../../utils/estadoDaLista';
import {
  PERGUNTAS_DO_DEX, responder, responderQuemSumiu, type PerguntaDoDex, type RespostaDoDex,
} from './perguntasDoDex';

/** Os mesmos 5 do "Chame hoje": mesma chave de cache. */
const QUANTOS_SUMIDOS = 5;

const nomeDe = (c: StoreCustomer) => c.user_name?.trim() || c.nome_fantasia?.trim() || c.razao_social?.trim() || 'Cliente';

const TOM = { bom: 'text-success-ink', ruim: 'text-danger-token' } as const;

/** Linhas rótulo → valor; o aviso só quando não há número. */
const Resposta: React.FC<{ resposta: RespostaDoDex; rodape?: React.ReactNode }> = ({ resposta, rodape }) => (
  <>
    {resposta.linhas.length > 0 && (
      <dl className="divide-y divide-border-token">
        {resposta.linhas.map((l) => (
          <div key={l.rotulo} className="flex items-baseline justify-between gap-4 py-1.5">
            <dt className="min-w-0 truncate text-body text-fg-muted-token">{l.rotulo}</dt>
            <dd className={`shrink-0 whitespace-nowrap font-display text-lg font-bold tabular-nums ${l.tom ? TOM[l.tom] : 'text-fg-token'}`}>
              {l.valor}
            </dd>
          </div>
        ))}
      </dl>
    )}
    {resposta.aviso && <p className="py-1.5 text-body text-fg-token">{resposta.aviso}</p>}
    {rodape}
  </>
);

const RespostaQuemSumiu: React.FC<{ rotaDaLoja: string }> = ({ rotaDaLoja }) => {
  const navigate = useNavigate();
  const query = useCustomers(rotaDaLoja, '', 1, QUANTOS_SUMIDOS, 'em_risco');
  const clientes = query.data?.results ?? [];
  const estado = estadoDaLista({
    temDados: query.data !== undefined,
    buscando: query.isLoading,
    falhou: query.isError,
    quantidade: clientes.length,
  });

  if (estado === 'carregando') return <p className="py-1.5 text-body text-fg-muted-token">Procurando…</p>;
  if (estado === 'falhou') return <p className="py-1.5 text-body text-fg-token">Não consegui buscar os clientes.</p>;

  const total = query.data?.count ?? clientes.length;
  const resposta = responderQuemSumiu(
    clientes.map((c) => ({ nome: nomeDe(c), dias: c.dias_sem_comprar })),
    total,
  );
  const rodape = total > 0 && (
    <div className="flex items-center justify-between gap-4 border-t border-border-token pt-2">
      <span className="text-body text-fg-muted-token">{resposta.mais ? `+ ${resposta.mais}` : ''}</span>
      <button
        type="button"
        onClick={() => navigate(`/stores/${rotaDaLoja}/customers?segmento=em_risco`)}
        className="text-body font-semibold text-brand-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        Ver todos
      </button>
    </div>
  );
  return <Resposta resposta={resposta} rodape={rodape} />;
};

export interface PerguntasDoDexProps {
  resumo: AiDailySummary;
  /** Slug (ou id) da loja — o mesmo do "Chame hoje". */
  rotaDaLoja: string;
}

export const PerguntasDoDex: React.FC<PerguntasDoDexProps> = ({ resumo, rotaDaLoja }) => {
  const [pergunta, setPergunta] = useState<PerguntaDoDex | null>(null);

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Pergunte ao Dex" className="flex flex-wrap gap-2">
        {PERGUNTAS_DO_DEX.map((p) => {
          const escolhida = pergunta === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={escolhida}
              onClick={() => setPergunta(escolhida ? null : p.id)}
              className={`h-8 rounded-sm border px-2.5 text-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                escolhida
                  ? 'border-fg-token bg-surface-2 font-semibold text-fg-token'
                  : 'border-border-token text-fg-muted-token hover:border-fg-muted-token hover:text-fg-token'
              }`}
            >
              {p.rotulo}
            </button>
          );
        })}
      </div>
      {/* Sempre no DOM: o leitor de tela só anuncia mudança numa região que já existia. */}
      <div
        data-resposta
        aria-live="polite"
        className={pergunta ? 'max-w-md rounded-lg bg-surface-2 px-3 py-1.5' : 'sr-only'}
      >
        {pergunta === 'sumiu' && <RespostaQuemSumiu rotaDaLoja={rotaDaLoja} />}
        {pergunta && pergunta !== 'sumiu' && <Resposta resposta={responder(pergunta, resumo)} />}
      </div>
    </div>
  );
};

export default PerguntasDoDex;
