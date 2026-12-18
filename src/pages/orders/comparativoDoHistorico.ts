/**
 * O "vs. 04/12–10/12" embaixo de cada número do Histórico.
 *
 * O servidor manda a variação já calculada (anterior zero vem `null`, nunca
 * 0%); aqui só se monta o comparativo que o `StatCard` desenha.
 */
import type { StatCardComparativo } from '../../components/ui/StatCard';
import type { ChaveComparada, ResumoDePedidos } from '../../services/storesApi';

const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function rotuloDoAnterior(p: { de: string; ate: string }): string {
  return p.de === p.ate ? `vs. ${diaMes(p.de)}` : `vs. ${diaMes(p.de)}–${diaMes(p.ate)}`;
}

/** `undefined` sem período fechado: aí não há com o que comparar. */
export function comparativoDe(
  resumo: ResumoDePedidos,
  chave: ChaveComparada,
  { menorEMelhor = false, diaEmCurso = false }: { menorEMelhor?: boolean; diaEmCurso?: boolean } = {},
): StatCardComparativo | undefined {
  if (!resumo.variacao || !resumo.periodo_anterior) return undefined;
  return {
    variacaoPct: resumo.variacao[chave] ?? null,
    rotulo: rotuloDoAnterior(resumo.periodo_anterior),
    menorEMelhor,
    // "Ainda sem movimento hoje" só faz sentido no Hoje, e nunca quando zerar
    // é a boa notícia (cancelado).
    diaEmCurso: diaEmCurso && !menorEMelhor,
  };
}
