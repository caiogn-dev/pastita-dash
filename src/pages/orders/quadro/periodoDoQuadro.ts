/**
 * O que o quadro mostra — o filtro do topo (pedido do dono, 04/12).
 *
 *   Atrasados  o fluxo de hoje, só o que passou da faixa (o vermelho do cartão)
 *   Hoje       o fluxo de hoje, nas colunas de trabalho
 *   Amanhã     a agenda do dia seguinte, fora das colunas
 *   7 dias     a agenda de amanhã até daqui a uma semana, um dia por coluna
 *   Entregues  o que já saiu hoje (as abas do gestor do iFood: em andamento,
 *              agendados, concluídos). Era um botão com gaveta; como opção do
 *              filtro, a barra cabe numa linha com a coluna lateral aberta.
 *
 * Encomenda de outro dia não entra em "Confirmado" com "Preparar": ela mora
 * na agenda (`separarAgenda`). Aqui só se escolhe qual pedaço mostrar.
 */
import { FUSO_DE_NEGOCIO } from '../../../utils/fusoDeNegocio';
import type { DiaDaAgenda } from '../quadroDoDia';
import { prazoDoCartao } from './prazoDoCartao';

export type PeriodoDoQuadro = 'atrasados' | 'hoje' | 'amanha' | 'semana' | 'entregues';

export const PERIODOS_DO_QUADRO: { valor: PeriodoDoQuadro; rotulo: string }[] = [
  { valor: 'atrasados', rotulo: 'Atrasados' },
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'amanha', rotulo: 'Amanhã' },
  { valor: 'semana', rotulo: '7 dias' },
  { valor: 'entregues', rotulo: 'Entregues' },
];

const DIAS_DA_SEMANA = 7;

export const ehPeriodoDaAgenda = (periodo: PeriodoDoQuadro): boolean =>
  periodo === 'amanha' || periodo === 'semana';

/** "YYYY-MM-DD" de hoje + `n` dias, no fuso do negócio. */
function diaMais(agora: Date, n: number): string {
  const [a, m, d] = agora
    .toLocaleDateString('en-CA', { timeZone: FUSO_DE_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit' })
    .split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

/**
 * Os dias da agenda que o período mostra. Em "7 dias", o que é depois da
 * semana vem em `depois`: encomenda de festa marcada para daqui a três semanas
 * não pode sumir só porque o filtro diz "7 dias".
 */
export function agendaDoPeriodo<T>(
  agenda: DiaDaAgenda<T>[],
  periodo: PeriodoDoQuadro,
  agora: Date = new Date(),
): { dias: DiaDaAgenda<T>[]; depois: DiaDaAgenda<T>[] } {
  if (periodo === 'amanha') {
    const amanha = diaMais(agora, 1);
    return { dias: agenda.filter((d) => d.dia === amanha), depois: [] };
  }
  if (periodo === 'semana') {
    const limite = diaMais(agora, DIAS_DA_SEMANA);
    return {
      dias: agenda.filter((d) => d.dia <= limite),
      depois: agenda.filter((d) => d.dia > limite),
    };
  }
  return { dias: [], depois: [] };
}

/** Os pedidos do dia que o cartão pinta de vermelho — a mesma regra, a mesma conta. */
export function atrasadosDoDia<T extends Parameters<typeof prazoDoCartao>[0]>(pedidos: T[], agora: Date = new Date()): T[] {
  return pedidos.filter((o) => prazoDoCartao(o, agora).urgencia === 'critical');
}

export function quantosNaAgenda<T>(dias: DiaDaAgenda<T>[]): number {
  return dias.reduce((s, d) => s + d.pedidos.length, 0);
}
