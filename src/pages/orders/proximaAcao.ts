/**
 * O próximo passo de um pedido, em UM lugar só.
 *
 * Cada mudança de status dispara uma mensagem no WhatsApp do cliente, então o
 * caminho não é cosmético: é quantas vezes a pessoa é avisada e com que texto.
 *
 * ENTREGA e RETIRADA são caminhos diferentes, e o erro de tratá-los igual tem
 * nome e data — pedido CE-2608129257 (Diana, 12/ago). A página de pedido
 * levava todo mundo por `ready` antes de `out_for_delivery`; a cliente, que era
 * de entrega, recebeu "pronto para retirada" e, dois segundos depois, "está a
 * caminho". O kanban já ramificava certo; a página de pedido tinha a própria
 * cópia da regra e ela estava errada. Por isso agora é função única — as duas
 * telas importam daqui e não têm como divergir de novo.
 *
 *   entrega:  preparando → saiu para entrega → entregue
 *   retirada: preparando → pronto p/ retirada → entregue
 */
import type { Order } from '../../types';

export interface ProximaAcao {
  /** Status a enviar no PATCH. */
  status: string;
  /** Texto do botão. */
  rotulo: string;
  /** Classe de cor usada pelo cartão do kanban. */
  cor: string;
}

/** Retirada e digital não têm entregador; o resto é entrega. */
const ehRetirada = (pedido: Order) =>
  pedido.delivery_method === 'pickup' || pedido.delivery_method === 'digital';

/** Espelha a trava do servidor (order_views: PIX não pago não avança). */
export const pixNaoPago = (pedido: Order) =>
  pedido.payment_method === 'pix' && !['paid', 'completed'].includes(String(pedido.payment_status));

export const proximaAcaoDoPedido = (pedido: Order): ProximaAcao | null => {
  // O botão "Confirmar" em PIX não pago só levava a um erro depois do clique
  // (varredura 30/11). Sem pagamento, não há próximo passo na tela.
  if (pixNaoPago(pedido)) return null;
  switch (pedido.status) {
    case 'pending':
    case 'processing':
      return { status: 'confirmed', rotulo: 'Confirmar', cor: 'bg-blue-500 hover:bg-blue-600' };

    case 'confirmed':
    case 'paid':
      return { status: 'preparing', rotulo: 'Preparar', cor: 'bg-orange-500 hover:bg-orange-600' };

    case 'preparing':
      return ehRetirada(pedido)
        ? { status: 'ready', rotulo: 'Pronto p/ Retirada', cor: 'bg-indigo-500 hover:bg-indigo-600' }
        : { status: 'out_for_delivery', rotulo: 'Saiu p/ Entrega', cor: 'bg-indigo-500 hover:bg-indigo-600' };

    case 'ready':
      // Numa entrega, `ready` só acontece por caminho antigo ou pela cozinha:
      // daqui ainda falta despachar. Numa retirada, o próximo é o cliente levar.
      return ehRetirada(pedido)
        ? { status: 'delivered', rotulo: 'Retirado ✓', cor: 'bg-emerald-500 hover:bg-emerald-600' }
        : { status: 'out_for_delivery', rotulo: 'Saiu p/ Entrega', cor: 'bg-indigo-500 hover:bg-indigo-600' };

    case 'out_for_delivery':
    case 'shipped':
      return { status: 'delivered', rotulo: 'Entregue ✓', cor: 'bg-emerald-500 hover:bg-emerald-600' };

    default:
      return null;
  }
};

export type ColunaDoQuadro = 'pending' | 'confirmed' | 'preparing' | 'dispatch' | 'done';

/**
 * Status gravado ao ARRASTAR o cartão para uma coluna. "Em entrega" numa
 * retirada é "pronto p/ retirada": gravar out_for_delivery mandava "saiu para
 * entrega" no WhatsApp de quem vem buscar (auditoria 28/10, varredura 30/11).
 */
export const statusDoArrasto = (pedido: Order, coluna: ColunaDoQuadro): string => {
  if (coluna === 'dispatch') return ehRetirada(pedido) ? 'ready' : 'out_for_delivery';
  if (coluna === 'done') return 'delivered';
  return coluna;
};
