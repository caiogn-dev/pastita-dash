/**
 * Aba Resultados: os 6 números da roleta no período (7, 30 ou 90 dias), com o
 * que cada um conta escrito no cartão — o mesmo critério do servidor
 * (server2 apps/stores/services/roleta_resultados.py).
 *
 * Período sem giro nenhum vira uma frase, não seis zeros; resultado que não
 * carregou diz que falhou, nunca mostra zero.
 */
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import {
  Button, EmptyState, FalhaAoCarregar, KpiGrid, PeriodChips, StatsSkeleton, type KpiItem,
} from '../../../components/ui';
import { roletaService, type DiasDosResultados, type ResultadosDaRoleta } from '../../../services/roleta';
import { formatCurrency, formatNumber, formatPercentValue } from '../../../utils/formatters';

export interface AbaResultadosProps {
  loja: string;
  /** Roleta ligada (gravado): desligada, o vazio oferece ligar. */
  ligada: boolean;
  /** Liga o interruptor no rascunho e leva à Configuração (a confirmação vem no Salvar). */
  onLigar: () => void;
}

const PERIODOS: { value: `${DiasDosResultados}`; label: string }[] = [
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
  { value: '90', label: '90 dias' },
];

const chaveDosResultados = (loja: string, dias: DiasDosResultados) => ['roleta-resultados', loja, dias] as const;

function indicadores(r: ResultadosDaRoleta): KpiItem[] {
  return [
    { label: 'Roleta apareceu', value: formatNumber(r.apareceu), definicao: `${formatPercentValue(r.taxa_de_giro)} giraram` },
    { label: 'Giros', value: formatNumber(r.giros), definicao: `${formatNumber(r.sem_premio)} sem prêmio` },
    { label: 'Cupons ganhos', value: formatNumber(r.cupons_ganhos), definicao: 'Giros que deram prêmio' },
    { label: 'Cupons usados', value: formatNumber(r.cupons_usados), definicao: 'Em pedidos confirmados' },
    { label: 'Vendas com a roleta', value: formatCurrency(r.vendas), definicao: 'Pedidos pagos com o cupom, sem o frete' },
    { label: 'Conversão', value: formatPercentValue(r.conversao), definicao: 'Cupons ganhos que viraram pedido' },
  ];
}

export const AbaResultados: React.FC<AbaResultadosProps> = ({ loja, ligada, onLigar }) => {
  const [dias, setDias] = useState<DiasDosResultados>(30);
  const consulta = useQuery({
    queryKey: chaveDosResultados(loja, dias),
    queryFn: () => roletaService.resultados(loja, dias),
    enabled: Boolean(loja),
    // Trocar o período mantém os números de antes até os novos chegarem.
    placeholderData: (anterior) => anterior,
  });
  const r = consulta.data;

  let conteudo: React.ReactNode;
  if (!r && consulta.isError) {
    conteudo = (
      <FalhaAoCarregar
        titulo="Não foi possível carregar os resultados"
        onTentarDeNovo={() => void consulta.refetch()}
      />
    );
  } else if (!r) {
    conteudo = <StatsSkeleton count={6} />;
  } else if (r.apareceu === 0 && r.giros === 0) {
    conteudo = (
      <EmptyState
        titulo={`Ninguém girou a roleta nestes ${dias} dias`}
        acao={!ligada ? <Button onClick={onLigar}>Ligar a roleta</Button> : undefined}
      />
    );
  } else {
    conteudo = <KpiGrid itens={indicadores(r)} />;
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={consulta.isFetching}>
      <PeriodChips
        ariaLabel="Período dos resultados"
        options={PERIODOS}
        value={`${dias}` as `${DiasDosResultados}`}
        onChange={(v) => setDias(Number(v) as DiasDosResultados)}
      />
      {conteudo}
    </div>
  );
};

AbaResultados.displayName = 'AbaResultados';

export default AbaResultados;
