/**
 * "Para fazer agora" — o que pede um clique HOJE, com contagem, cada tarefa
 * com o lugar onde se resolve.
 *
 * Regra, não layout: por isso mora fora do `.tsx`. E é a MESMA regra do
 * quadro de pedidos, importada de lá, para a home e o quadro nunca
 * discordarem:
 *
 *   - "Para confirmar" / "Para preparar" saem de `proximaAcaoDoPedido` — o
 *     botão que o cartão do quadro mostraria. PIX não pago não tem próximo
 *     passo (trava do servidor), então ele conta em "PIX pendente", não aqui.
 *   - "A cobrar na entrega" é o `precisaCobrar` do cartão: pago em mãos
 *     (dinheiro, maquininha, vale) e ainda não recebido.
 *   - Encomenda de outro dia não entra: quem chama passa só o que
 *     `separarAgenda` deixou no dia.
 *
 * Tarefa com zero não existe — "0 para confirmar" é o cartão de zero que o
 * redesign tirou da home.
 */
import type { BadgeTone } from '../../components/ui/Badge';
import { estadoDePedido } from '../../components/ui/estados';
import type { StoreOrder } from '../../services/storesApi';
import type { Order } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { pagoNaEntrega } from '../../utils/rotulosDeEstado';
import { pixNaoPago, proximaAcaoDoPedido } from '../orders/proximaAcao';
import { tarefasDeSaude, type AlertaDeSaude } from './alertasDeSaude';

/** A tarefa como dado: o destino é uma rota, quem desenha decide navegar. */
export interface TarefaDoInicio {
  chave: string;
  titulo: string;
  contagem?: number;
  detalhe?: string;
  tom: BadgeTone;
  acao: { rotulo: string; destino: string };
}

export interface EntradaDasTarefas {
  /** Pedidos do dia (já sem a agenda). Encerrados são ignorados aqui. */
  pedidos: StoreOrder[];
  /** Conversas esperando resposta. `null` = não se sabe (não vira tarefa). */
  conversasEsperando: number | null;
  alertasDeSaude: AlertaDeSaude[];
  /** Slug (ou id) da loja nas rotas do painel. */
  rotaDaLoja: string;
}

const ENCERRADOS = new Set(['delivered', 'completed', 'cancelled', 'refunded', 'failed']);

/** Como o entregador recebe, no vocabulário de quem está no balcão. */
const FORMA_NA_PORTA: Record<string, string> = {
  card_on_delivery: 'maquininha',
  voucher_on_delivery: 'vale',
  cash: 'dinheiro',
  dinheiro: 'dinheiro',
};

const comoPedido = (o: StoreOrder) => o as unknown as Order;

/** "2 maquininha · 1 dinheiro" — a ordem é a de quem aparece mais. */
function formasNaPorta(pedidos: StoreOrder[]): string {
  const porForma = new Map<string, number>();
  for (const o of pedidos) {
    const forma = FORMA_NA_PORTA[(o.payment_method || '').trim().toLowerCase()] ?? 'outro';
    porForma.set(forma, (porForma.get(forma) ?? 0) + 1);
  }
  return [...porForma.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([forma, n]) => `${n} ${forma}`)
    .join(' · ');
}

const soma = (pedidos: StoreOrder[]) =>
  pedidos.reduce((s, o) => s + (Number.isFinite(Number(o.total)) ? Number(o.total) : 0), 0);

export function tarefasDoInicio({ pedidos, conversasEsperando, alertasDeSaude, rotaDaLoja }: EntradaDasTarefas): TarefaDoInicio[] {
  const quadro = `/stores/${rotaDaLoja}/orders`;
  const abertos = pedidos.filter((o) => !ENCERRADOS.has(o.status));

  const proximo = (o: StoreOrder) => proximaAcaoDoPedido(comoPedido(o))?.status;
  const paraConfirmar = abertos.filter((o) => proximo(o) === 'confirmed').length;
  const paraPreparar = abertos.filter((o) => proximo(o) === 'preparing').length;
  const pix = abertos.filter((o) => pixNaoPago(comoPedido(o)));
  const naPorta = abertos.filter((o) => o.payment_status !== 'paid' && pagoNaEntrega(o.payment_method));

  const candidatas: TarefaDoInicio[] = [
    {
      chave: 'confirmar',
      titulo: 'Para confirmar',
      contagem: paraConfirmar,
      // Mesma cor da coluna no quadro: é onde o botão leva.
      tom: estadoDePedido('pending').tone,
      acao: { rotulo: 'Quadro', destino: `${quadro}?status=pending` },
    },
    {
      chave: 'pix',
      titulo: 'PIX pendente',
      contagem: pix.length,
      detalhe: formatCurrency(soma(pix)),
      tom: 'warning',
      acao: { rotulo: 'Quadro', destino: `${quadro}?status=pending` },
    },
    {
      chave: 'responder',
      titulo: 'Clientes sem resposta',
      contagem: conversasEsperando ?? 0,
      tom: 'warning',
      acao: { rotulo: 'Conversas', destino: '/inbox/whatsapp' },
    },
    {
      chave: 'preparar',
      titulo: 'Para preparar',
      contagem: paraPreparar,
      tom: estadoDePedido('confirmed').tone,
      acao: { rotulo: 'Quadro', destino: `${quadro}?status=confirmed` },
    },
    {
      chave: 'cobrar',
      titulo: 'A cobrar na entrega',
      contagem: naPorta.length,
      detalhe: formasNaPorta(naPorta),
      tom: 'warning',
      acao: { rotulo: 'Expedição', destino: `/stores/${rotaDaLoja}/expedicao` },
    },
  ];
  const tarefas = candidatas.filter((t) => (t.contagem ?? 0) > 0);

  // O que impede a loja de vender vem por último: não é do minuto, é do dia —
  // e no topo esconderia o pedido que o cliente está esperando agora.
  return [...tarefas, ...tarefasDeSaude(alertasDeSaude, rotaDaLoja)];
}
