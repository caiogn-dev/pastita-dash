/**
 * OrderDetailModal — o pedido aberto por cima da tela (quadro, início).
 *
 * Lê `?pedido=<id>` (useOrderDetailModal) e mostra <OrderDetailContent /> numa
 * gaveta à direita, com o quadro à vista atrás (molde do gestor do iFood que
 * o dono mandou em 15/12), ou numa janela larga no molde "comanda".
 *
 * Fechar: Esc e clique fora (calados enquanto um sub-modal está aberto) e o ✕
 * do próprio conteúdo.
 */
import React, { useEffect, useState } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import { useSearchParams } from 'react-router-dom';
import { Modal } from '../common';
import { Gaveta } from '../ui/Gaveta';
import { OrderDetailContent, type MoldeDoPedido } from '../../pages/orders/OrderDetailContent';
import { useOrderDetailModal } from '../../hooks/useOrderDetailModal';
import type { Order } from '../../types';

const BOTAO_DA_FILA =
  'flex h-10 w-8 items-center justify-center rounded-md text-fg-muted-token transition-colors hover:bg-bg-hover hover:text-fg-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-40';

/** Em teste com o dono (15/12): `&molde=abas|corrida|comanda` na URL troca o arranjo. Sai depois da escolha. */
const MOLDES: MoldeDoPedido[] = ['abas', 'corrida', 'comanda'];

interface OrderDetailModalProps {
  /**
   * Bubble mutations up so the host surface (board/list) reflects status,
   * payment and edit changes without a full reload.
   */
  onOrderChanged?: (order: Order) => void;
  /**
   * Ids dos pedidos "irmãos" do aberto (ex.: a mesma coluna de status do
   * board), na ordem exibida. Quando presente e o pedido aberto pertence à
   * lista, o modal ganha navegação anterior/próximo + contador — dá pra
   * percorrer a fila sem fechar o modal.
   */
  siblings?: string[];
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({ onOrderChanged, siblings }) => {
  const { orderId, openOrder, closeOrder } = useOrderDetailModal();
  const [searchParams] = useSearchParams();
  const pedido = searchParams.get('molde') as MoldeDoPedido | null;
  const molde: MoldeDoPedido = pedido && MOLDES.includes(pedido) ? pedido : 'abas';
  // Quando um sub-modal interno (cancelar/editar/pagamento) está aberto, suspende o
  // fechamento por Escape / click-fora — senão o Escape fecharia o pedido inteiro
  // (e destruiria a gaveta de edição no meio, perdendo o que foi digitado).
  const [nestedOpen, setNestedOpen] = useState(false);

  // Se o modal fecha por completo, zera o sinal (o conteúdo desmonta sem
  // disparar onNestedOpenChange(false)).
  useEffect(() => {
    if (!orderId) setNestedOpen(false);
  }, [orderId]);

  const siblingIndex = orderId && siblings ? siblings.indexOf(orderId) : -1;
  const hasNav = siblingIndex >= 0 && (siblings?.length ?? 0) > 1;
  const prevId = hasNav && siblingIndex > 0 ? siblings![siblingIndex - 1] : null;
  const nextId = hasNav && siblingIndex < siblings!.length - 1 ? siblings![siblingIndex + 1] : null;

  // A fila (anterior / próximo da mesma coluna) mora no cabeçalho, junto dos
  // outros ícones. O "2 de 4" fica para leitor de tela e no título dos botões.
  const posicao = hasNav ? `${siblingIndex + 1} de ${siblings!.length}` : '';
  const navegacao = hasNav ? (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => prevId && openOrder(prevId)}
        disabled={!prevId}
        className={BOTAO_DA_FILA}
        aria-label="Pedido anterior"
        title={`Pedido anterior · ${posicao}`}
      >
        <ChevronUpIcon className="h-5 w-5" aria-hidden="true" />
      </button>
      <span className="sr-only" aria-live="polite">{posicao}</span>
      <button
        type="button"
        onClick={() => nextId && openOrder(nextId)}
        disabled={!nextId}
        className={BOTAO_DA_FILA}
        aria-label="Próximo pedido"
        title={`Próximo pedido · ${posicao}`}
      >
        <ChevronDownIcon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  ) : undefined;

  if (!orderId) return null;

  // Sub-modal aberto (cancelar, editar, pagamento): Esc e clique fora são dele.
  const fechar = () => {
    if (!nestedOpen) closeOrder();
  };

  const conteudo = (
    <OrderDetailContent
      orderId={orderId}
      variant="modal"
      molde={molde}
      onClose={closeOrder}
      onOrderChanged={onOrderChanged}
      onNestedOpenChange={setNestedOpen}
      navegacao={navegacao}
    />
  );

  // Comanda larga: janela central. Abas e corrida: gaveta à direita, com o
  // quadro à vista atrás (molde do gestor do iFood, dono 15/12).
  if (molde === 'comanda') {
    return (
      <Modal
        open
        onClose={closeOrder}
        size="full"
        showCloseButton={false}
        closeOnEscape={!nestedOpen}
        closeOnOverlayClick={!nestedOpen}
        className="!max-w-5xl bg-surface text-fg-token"
      >
        {conteudo}
      </Modal>
    );
  }

  return (
    <Gaveta ariaLabel="Pedido" onClose={fechar} className="max-w-[40rem]">
      {conteudo}
    </Gaveta>
  );
};

export default OrderDetailModal;
