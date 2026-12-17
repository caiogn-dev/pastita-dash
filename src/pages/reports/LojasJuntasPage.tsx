/**
 * Relatórios › Lojas juntas (17/12): o painel do grupo com escolha de período.
 * O Início mostra o mês; aqui o dono olha hoje, a semana, 30 dias.
 */
import React, { useState } from 'react';
import { PageShell, PeriodChips, PERIODOS_PADRAO } from '../../components/ui';
import { PainelDoGrupo } from '../../components/grupo/PainelDoGrupo';

export const LojasJuntasPage: React.FC = () => {
  const [periodo, setPeriodo] = useState('mes');
  return (
    <PageShell
      titulo="Lojas juntas"
      filtros={<PeriodChips options={PERIODOS_PADRAO} value={periodo} onChange={setPeriodo} ariaLabel="Período" />}
    >
      <PainelDoGrupo period={periodo} />
    </PageShell>
  );
};

export default LojasJuntasPage;
