/**
 * "Desfazer" de um pagamento lançado à mão, com a confirmação na própria linha.
 *
 * Nasceu do CE-2612151525 (Cê, 15/12): débito lançado 33 s antes de o Mercado
 * Pago aprovar o link no crédito — dois "Recebido" e nenhum jeito de tirar o
 * errado pelo painel. Sem `confirm()` do navegador: a pergunta fica onde o
 * dedo já está.
 */
import { useState } from 'react';
import toast from 'react-hot-toast';
import { ordersService, getErrorMessage } from '../../services';
import type { Order } from '../../types';

interface Props {
  orderId: string;
  paymentId: string;
  storeSlug?: string;
  onDesfeito: (order: Order) => void | Promise<void>;
}

const botao = 'rounded-full border border-border-token px-2 py-0.5 font-medium transition hover:bg-surface-2 disabled:opacity-50';

export function DesfazerLancamento({ orderId, paymentId, storeSlug, onDesfeito }: Props) {
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const desfazer = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const { order } = await ordersService.desfazerPagamento(orderId, paymentId, storeSlug);
      toast.success('Lançamento desfeito');
      await onDesfeito(order);
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Não deu para desfazer');
      setConfirmando(false);
    } finally {
      setOcupado(false);
    }
  };

  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className={`${botao} text-fg-muted-token`}>
        Desfazer
      </button>
    );
  }

  return (
    <span role="group" aria-label="Desfazer este lançamento?" className="flex items-center gap-1">
      <span className="font-medium text-danger-token">Desfazer?</span>
      <button type="button" onClick={() => void desfazer()} disabled={ocupado} className={`${botao} text-danger-token`}>
        Sim
      </button>
      <button type="button" onClick={() => setConfirmando(false)} disabled={ocupado} className={`${botao} text-fg-token`}>
        Não
      </button>
    </span>
  );
}
