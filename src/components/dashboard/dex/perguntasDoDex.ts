/**
 * O que o Dex responde quando o dono pergunta, e quando ele comemora.
 *
 * Dono, 22/12: o Dex vira o "Assistente de Loja", com respostas
 * pré-determinadas a partir dos números da loja, todo dia. Tudo aqui sai do
 * resumo do dia (`/stores/ai/daily-summary/`: estatística de ontem + a série
 * das últimas 4 semanas do `compute_forecast`). Nenhuma conta nova no
 * servidor e nenhuma chamada de IA: a mesma pergunta, com os mesmos números,
 * dá sempre a mesma resposta.
 */
import type { AiDailySummary, AiForecast } from '../../../services/ai';
import { formatCurrency } from '../../../utils/formatters';

export type PerguntaDoDex = 'mais_saiu' | 'mes' | 'semana' | 'crescendo' | 'sumiu';

export const PERGUNTAS_DO_DEX: { id: PerguntaDoDex; rotulo: string }[] = [
  { id: 'mais_saiu', rotulo: 'O que mais saiu?' },
  { id: 'mes', rotulo: 'Como fecha o mês?' },
  { id: 'semana', rotulo: 'Qual o melhor dia?' },
  { id: 'crescendo', rotulo: 'Estou crescendo?' },
  { id: 'sumiu', rotulo: 'Quem sumiu?' },
];

/** 0 = segunda, como o `weekday` do servidor. */
const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

// "R$" nunca fica sozinho no fim da linha (a foto de 22/12 quebrou "R$ / 1.540,00").
const R = (v: number) => formatCurrency(v).replace(/^R\$\s/, 'R$\u00a0');
export { R as reais };
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

/**
 * A resposta do Dex: linhas rótulo → valor (dono, 22/12: "menos texto, mais
 * resumo estruturado e claro"). `aviso` é a única frase, e só quando não há
 * número para mostrar.
 */
export interface LinhaDaResposta {
  rotulo: string;
  valor: string;
  tom?: 'bom' | 'ruim';
}

export interface RespostaDoDex {
  linhas: LinhaDaResposta[];
  aviso?: string;
  /** Quantos ficaram de fora da lista ("+ 3"). */
  mais?: number;
}

const L = (rotulo: string, valor: string, tom?: LinhaDaResposta['tom']): LinhaDaResposta => (
  tom ? { rotulo, valor, tom } : { rotulo, valor }
);
const so = (aviso: string): RespostaDoDex => ({ linhas: [], aviso });

/** "+12%", "−21%" (sinal de menos de verdade), "igual". */
function variacao(pct: number): { valor: string; tom?: LinhaDaResposta['tom'] } {
  const n = Math.round(Math.abs(pct));
  if (n === 0) return { valor: 'igual' };
  return pct > 0 ? { valor: `+${n}%`, tom: 'bom' } : { valor: `−${n}%`, tom: 'ruim' };
}

/** "em 4 semanas" (28 dias) ou "em N dias". */
function emJanela(f: AiForecast): string {
  const dias = f.window_days || f.daily.length;
  return dias % 7 === 0 ? `em ${dias / 7} semanas` : `em ${dias} dias`;
}

function cedoDemais(f: AiForecast): RespostaDoDex {
  const n = f.days_with_sale;
  return so(`Cedo para dizer: ${n} ${plural(n, 'dia', 'dias')} com venda ${emJanela(f)}.`);
}

function maisSaiu(r: AiDailySummary): RespostaDoDex {
  const top = (r.stats.top_products ?? []).slice(0, 3);
  if (top.length === 0) return so('Nada vendido ontem.');
  return { linhas: top.map((p) => L(p.name, `${p.qty}×`)) };
}

function mesDeOntem(f: AiForecast, r: AiDailySummary): string {
  const data = f.daily[f.daily.length - 1]?.date || r.stats.date;
  return MESES[Number(data.slice(5, 7)) - 1] ?? 'Mês';
}

function comoFechaOMes(r: AiDailySummary): RespostaDoDex {
  const f = r.forecast;
  if (!f) return so('Sem as contas do mês ainda.');
  const mes = mesDeOntem(f, r);
  if (f.days_left_in_month === 0) return { linhas: [L(`${mes} fechou`, R(f.month_realized))] };
  if (!f.month_realized) return so(`${mes} sem venda até agora.`);
  const ate = L(`${mes} até ontem`, R(f.month_realized));
  return f.trend_reliable
    ? { linhas: [ate, L('Previsão do mês', R(f.month_projection))] }
    : { linhas: [ate], aviso: 'Pouca venda para prever.' };
}

function melhorDia(r: AiDailySummary): RespostaDoDex {
  const f = r.forecast;
  if (!f) return so('Sem as contas das últimas semanas ainda.');
  if (!f.trend_reliable || !f.best_weekday) return cedoDemais(f);
  const porDia = (dia: string) => `${R(f.weekday_avg[dia] ?? 0)}/dia`;
  const linhas = [L(`Melhor: ${f.best_weekday}`, porDia(f.best_weekday), 'bom')];
  if (f.worst_weekday && f.worst_weekday !== f.best_weekday) {
    linhas.push(L(`Mais fraco: ${f.worst_weekday}`, porDia(f.worst_weekday)));
  }
  return { linhas };
}

function crescendo(r: AiDailySummary): RespostaDoDex {
  const f = r.forecast;
  if (!f) return so('Sem as contas das últimas semanas ainda.');
  if (!f.trend_reliable) return cedoDemais(f);
  // Até 2% para cada lado é ruído de semana, não tendência.
  if (Math.abs(f.trend_pct) <= 2) return { linhas: [L('Últimas 2 semanas', 'Estável')] };
  const v = variacao(f.trend_pct);
  return { linhas: [L('Últimas 2 semanas', v.valor, v.tom)] };
}

/** Resposta das perguntas que saem só do resumo do dia ("Quem sumiu?" tem a sua). */
export function responder(pergunta: PerguntaDoDex, r: AiDailySummary): RespostaDoDex {
  switch (pergunta) {
    case 'mais_saiu': return maisSaiu(r);
    case 'mes': return comoFechaOMes(r);
    case 'semana': return melhorDia(r);
    case 'crescendo': return crescendo(r);
    default: return { linhas: [] };
  }
}

export interface ClienteSumido {
  nome: string;
  /** Dias sem pedir; null = nunca pediu. */
  dias: number | null | undefined;
}

/** Até 3 nomes com os dias sem pedir; o resto vira "+ N". */
export function responderQuemSumiu(clientes: ClienteSumido[], total: number): RespostaDoDex {
  if (!total) return so('Ninguém sumindo agora.');
  const mostrados = clientes.slice(0, 3);
  const linhas = mostrados.map((c) => L(c.nome, c.dias == null ? 'nunca pediu' : `${c.dias} ${plural(c.dias, 'dia', 'dias')}`));
  const mais = total - mostrados.length;
  return mais > 0 ? { linhas, mais } : { linhas };
}

export interface Recorde {
  /** Venda de ontem (sem frete, a régua do forecast). */
  valor: number;
  /** O melhor dia antes de ontem, na mesma janela. */
  anterior: number;
  /** "sex 04/12". */
  diaAnterior: string;
}

/**
 * Menos que isso de dias com venda na janela e qualquer dia vira "recorde":
 * a loja que vendeu duas vezes no mês não pode ganhar festa toda semana.
 */
const DIAS_COM_VENDA_PARA_RECORDE = 7;

/** Ontem vendeu mais que qualquer outro dia das últimas 4 semanas? Empate não conta. */
export function recordeDeOntem(f: AiForecast | undefined | null): Recorde | null {
  if (!f || !f.daily?.length || f.days_with_sale < DIAS_COM_VENDA_PARA_RECORDE) return null;
  const ontem = f.daily[f.daily.length - 1];
  if (!(ontem.revenue > 0)) return null;
  const outros = f.daily.slice(0, -1);
  if (outros.length === 0) return null;
  const melhor = outros.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  if (ontem.revenue <= melhor.revenue) return null;
  const dia = `${DIAS_CURTOS[melhor.weekday] ?? ''} ${melhor.date.slice(8, 10)}/${melhor.date.slice(5, 7)}`;
  return { valor: ontem.revenue, anterior: melhor.revenue, diaAnterior: dia };
}
