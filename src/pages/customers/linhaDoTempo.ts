/**
 * Um ponto por pedido nos últimos meses, para a ficha do cliente.
 *
 * A tabela do histórico responde "o que ele pediu"; a linha responde "com
 * que frequência" num relance — quem pede toda semana vira uma fileira de
 * pontos, quem sumiu vira um vazio à direita.
 */
import { addMonths, startOfMonth, subMonths } from 'date-fns';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Os mesmos status que o servidor tira da receita. */
const NAO_E_COMPRA = new Set(['cancelled', 'refunded', 'failed']);

interface PedidoDaLinha {
  id: string | number;
  created_at: string;
  status: string;
  total: number | string;
}

export function linhaDoTempo(
  pedidos: PedidoDaLinha[],
  agora: Date,
  meses = 6,
): {
  pontos: Array<{ id: string; pct: number; quando: Date; total: number }>;
  marcas: Array<{ rotulo: string; pct: number }>;
} {
  const inicio = startOfMonth(subMonths(agora, meses - 1)).getTime();
  const fim = agora.getTime();
  const largura = Math.max(1, fim - inicio);
  const posicao = (t: number) => ((t - inicio) / largura) * 100;

  const marcas = Array.from({ length: meses }, (_, k) => {
    const mes = addMonths(new Date(inicio), k);
    return { rotulo: MESES[mes.getMonth()], pct: posicao(mes.getTime()) };
  });

  const pontos = pedidos
    .filter((p) => !NAO_E_COMPRA.has(p.status))
    .map((p) => ({ id: String(p.id), quando: new Date(p.created_at), total: Number(p.total || 0) }))
    .filter((p) => {
      const t = p.quando.getTime();
      return !Number.isNaN(t) && t >= inicio && t <= fim;
    })
    .sort((a, b) => a.quando.getTime() - b.quando.getTime())
    .map((p) => ({ ...p, pct: posicao(p.quando.getTime()) }));

  return { pontos, marcas };
}
