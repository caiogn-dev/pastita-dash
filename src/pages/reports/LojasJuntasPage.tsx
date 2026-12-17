/**
 * Relatórios › Lojas juntas (17/12): o painel do grupo com escolha de período.
 * O Início mostra o mês; aqui o dono olha hoje, a semana, 30 dias.
 *
 * No Início o painel some calado quando não há grupo. Aqui ele É a página:
 * carregando, falha e "uma loja só" têm tela própria (revisão 17/12).
 */
import React, { useState } from 'react';
import { EmptyState, EsqueletoDe, FalhaAoCarregar, PageShell, PeriodChips, PERIODOS_PADRAO } from '../../components/ui';
import { PainelDoGrupo } from '../../components/grupo/PainelDoGrupo';
import { useNumerosDoGrupo } from '../../hooks/queries/useGrupo';
import { useRootStore } from '../../stores/rootStore';

export const LojasJuntasPage: React.FC = () => {
  const [periodo, setPeriodo] = useState('mes');
  const lojasDoGrupo = useRootStore((s) => s.lojasDoGrupo);
  const marcasFora = useRootStore((s) => s.marcasFora);
  // Mesma chave do painel: a busca é uma só, a página só lê o estado dela.
  const consulta = useNumerosDoGrupo({ lojas: lojasDoGrupo, marcasFora, period: periodo });

  let corpo: React.ReactNode;
  if (consulta.data?.grupo === true) corpo = <PainelDoGrupo period={periodo} />;
  else if (consulta.isError) {
    corpo = <FalhaAoCarregar titulo="Não consegui somar as lojas" onTentarDeNovo={() => void consulta.refetch()} />;
  } else if (consulta.data?.grupo === false) corpo = <EmptyState titulo="Uma loja só por enquanto" />;
  else corpo = <EsqueletoDe molde="central" rotulo="Carregando as lojas" />;

  return (
    <PageShell
      titulo="Lojas juntas"
      filtros={<PeriodChips options={PERIODOS_PADRAO} value={periodo} onChange={setPeriodo} ariaLabel="Período" />}
    >
      {corpo}
    </PageShell>
  );
};

export default LojasJuntasPage;
