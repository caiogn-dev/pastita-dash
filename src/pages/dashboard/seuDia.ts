/**
 * Os números da faixa "Seu dia" que o servidor não manda prontos.
 *
 * "Recebido" é o `today_revenue` do /stats (pagos hoje, pela data do
 * pagamento) e NÃO é recalculado aqui. O que nasce aqui é o outro lado da
 * comparação que o dono pediu — "receita agendada × recebida": quanto vale o
 * dia que está marcado para hoje. E a linha do dia, que põe cada pedido na
 * sua hora.
 */
import { FUSO_DE_NEGOCIO, horaNoFuso } from '../../utils/fusoDeNegocio';
import { formatPercentValue, variacaoComBasePequena } from '../../utils/formatters';
import { linhaDoDia, type LinhaDoDia } from '../orders/quadroDoDia';

export interface PedidoDoDia {
  id: string;
  status: string;
  created_at: string;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  customer_name?: string | null;
  total?: number | string | null;
}

/** Fora do valor do dia: não vai sair nem entrar dinheiro. */
const FORA_DO_DIA = new Set(['cancelled', 'refunded', 'failed']);

/** "YYYY-MM-DD" do instante no fuso do negócio. */
export function diaNoFuso(quando: Date): string {
  return quando.toLocaleDateString('en-CA', { timeZone: FUSO_DE_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit' });
}

/**
 * O dia a que o pedido pertence: o agendado, ou o da chegada.
 *
 * Pedido de ontem que ficou parado no quadro NÃO é do dia de hoje: ele está
 * nas tarefas (é trabalho), mas somar o valor dele em "agendado hoje" faria o
 * dia de hoje parecer maior a cada pedido esquecido.
 */
export function diaDoPedido(pedido: Pick<PedidoDoDia, 'scheduled_date' | 'created_at'>): string {
  return pedido.scheduled_date || diaNoFuso(new Date(pedido.created_at));
}

const valor = (total: PedidoDoDia['total']): number => {
  const n = Number(total ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export interface ResumoDoDia {
  /** Pedidos que são de hoje, inclusive os já entregues. */
  quantidade: number;
  /** Soma dos totais desses pedidos. */
  agendado: number;
}

export function resumoDoDia(pedidos: PedidoDoDia[], agora: Date = new Date()): ResumoDoDia {
  const hoje = diaNoFuso(agora);
  const doDia = pedidos.filter((p) => !FORA_DO_DIA.has(p.status) && diaDoPedido(p) === hoje);
  return { quantidade: doDia.length, agendado: doDia.reduce((s, p) => s + valor(p.total), 0) };
}

/**
 * A régua do dia com TODOS os pedidos de hoje.
 *
 * `linhaDoDia` (do quadro) põe só o agendado, na hora da janela. Numa loja
 * de delivery quase nada é agendado: a régua ficava vazia num dia de 30
 * pedidos. Aqui o pedido "para agora" entra na hora em que chegou — a mesma
 * função desenha, a regra da janela continua uma só.
 */
export function linhaComTodosOsPedidos<T extends PedidoDoDia>(pedidos: T[], agora: Date = new Date()): LinhaDoDia {
  const hoje = diaNoFuso(agora);
  const naHora = pedidos.map((p) => {
    if (p.scheduled_date) return p;
    const chegada = new Date(p.created_at);
    if (diaNoFuso(chegada) !== hoje) return p;
    return { ...p, scheduled_date: hoje, scheduled_time: horaNoFuso(chegada) };
  });
  return linhaDoDia(naHora, agora);
}

export interface LeituraDoComparativo {
  texto: string;
  tom: 'success' | 'danger' | 'neutral';
}

/**
 * "▲ 12% vs ontem" — ou nada, quando o percentual mentiria.
 *
 * Mesmas três guardas do `StatCard`: sem base (null), base pequena (o
 * percentual explode e não diz nada) e dia que ainda não começou (R$ 0 às 8h
 * é −100%, e alarme que toca todo dia às 8h não é alarme).
 */
export function leituraDoComparativo(
  recebido: number,
  comparativo: { variacao_pct: number | null; rotulo: string } | undefined,
): LeituraDoComparativo | null {
  const pct = comparativo?.variacao_pct;
  if (!comparativo || pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  if (variacaoComBasePequena(pct)) return null;
  if (recebido === 0 && pct <= -99.9) return null;
  const seta = pct > 0 ? '▲' : pct < 0 ? '▼' : '=';
  return {
    texto: `${seta} ${formatPercentValue(Math.abs(pct))} ${comparativo.rotulo}`.trim(),
    tom: pct > 0 ? 'success' : pct < 0 ? 'danger' : 'neutral',
  };
}
