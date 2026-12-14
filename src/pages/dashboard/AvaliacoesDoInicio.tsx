/**
 * "O que os clientes acharam" — as avaliações dos últimos 30 dias no Início.
 *
 * A loja tinha 4 avaliações com média 5,0 e o dono não via nenhuma: o
 * endpoint existia, a aba de relatório existia, e a tela que ele abre todo
 * dia não tocava no assunto.
 *
 * Saiu de dentro do DashboardPage no redesign de 14/12 (mudança só de
 * lugar: mesmo hook, mesma leitura, mesmas guardas de erro).
 */
import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightIcon } from '@heroicons/react/24/outline';

import { Button, FalhaAoCarregar, Secao, Skeleton } from '../../components/ui';
import { useAvaliacoesDaLoja } from '../../hooks/queries/useAvaliacoesDaLoja';
import { formatDecimal } from '../../utils/formatters';
import { leituraDeAvaliacoes } from './leituraDeAvaliacoes';

export const AvaliacoesDoInicio: React.FC<{ loja: string }> = ({ loja }) => {
  const navigate = useNavigate();
  const {
    data: avaliacoes,
    isLoading: avaliacoesLoading,
    isError: avaliacoesErro,
    refetch: recarregarAvaliacoes,
  } = useAvaliacoesDaLoja(loja);
  const leitura = useMemo(() => leituraDeAvaliacoes(avaliacoes), [avaliacoes]);
  const comentarios = (avaliacoes?.recent ?? []).filter((r) => r.comment?.trim()).slice(0, 2);

  return (
    <Secao
      titulo="O que os clientes acharam"
      descricao="Avaliações dos últimos 30 dias."
      acoes={
        <Button
          size="sm"
          variant="ghost"
          rightIcon={<ArrowRightIcon className="h-3.5 w-3.5" />}
          onClick={() => navigate('/avaliacoes')}
        >
          Ver todas
        </Button>
      }
    >
      {avaliacoesLoading && !avaliacoes ? (
        <Skeleton count={3} className="h-6" />
      ) : avaliacoesErro && !avaliacoes ? (
        // Sem esta guarda, uma falha de rede cairia no `leituraDeAvaliacoes(undefined)`
        // e a home diria "Nota média —", "0 avaliações", "Ninguém avaliou ainda" —
        // afirmando que a loja não tem avaliação quando na verdade a consulta caiu.
        <FalhaAoCarregar
          titulo="Não foi possível carregar as avaliações"
          onTentarDeNovo={() => recarregarAvaliacoes()}
        />
      ) : (
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <div>
            <p className="mb-1 text-caption text-fg-muted-token">Nota média</p>
            <p className="text-3xl font-bold leading-none text-fg-token">
              {/* "0,0 estrelas" numa loja que ninguém avaliou seria uma nota
                  péssima inventada por falta de dado. */}
              {leitura.nota ?? '—'}
              {leitura.nota && <span className="ml-1 text-base font-semibold text-fg-muted-token">de 5</span>}
            </p>
            <p className="mt-1 text-xs text-fg-muted-token">
              {leitura.total} {leitura.total === 1 ? 'avaliação' : 'avaliações'}
            </p>
          </div>

          <div className="min-w-[260px] flex-1">
            <p className="text-sm text-fg-token">{leitura.contexto}</p>
            <p className="mt-1 text-sm text-fg-muted-token">{leitura.recomendacao}</p>
          </div>

          {/* Pilares, do PIOR para o melhor. A ordem já é o diagnóstico:
              "nota 4,2" não diz o que consertar, "entrega 3,1" diz. */}
          {leitura.pilares.length > 0 && (
            <div className="flex w-full flex-wrap gap-x-8 gap-y-3 border-t border-border-token pt-3">
              {leitura.pilares.map((p, i) => (
                <div key={p.chave}>
                  <p className="mb-0.5 text-caption text-fg-muted-token">{p.rotulo}</p>
                  <p className={`text-xl font-bold leading-none ${
                    i === 0 && (p.media as number) < 4.5 ? 'text-warning-token' : 'text-fg-token'
                  }`}>
                    {formatDecimal(p.media as number)}
                  </p>
                  {/* O volume junto: cada pilar tem o seu, porque responder é
                      opcional e quem retira não avalia entrega. */}
                  <p className="mt-0.5 text-badge text-fg-muted-token">
                    {p.total} {p.total === 1 ? 'nota' : 'notas'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {comentarios.length > 0 && (
            <div className="w-full space-y-2 border-t border-border-token pt-3">
              {comentarios.map((r, i) => (
                <div key={i} className="text-sm">
                  <span className="font-semibold text-fg-token" aria-label={`${r.rating} de 5 estrelas`}>
                    {'★'.repeat(r.rating)}
                    <span className="text-fg-muted-token">{'★'.repeat(Math.max(0, 5 - r.rating))}</span>
                  </span>
                  <span className="ml-2 text-fg-muted-token">
                    {r.customer_name || 'Cliente'}: “{r.comment}”
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Secao>
  );
};

export default AvaliacoesDoInicio;
