/**
 * Excluir produto — a MESMA confirmação na lista, no menu da linha e na
 * página do produto.
 *
 * Não quebra o histórico (o pedido guarda o nome do item), mas tira o produto
 * de todo combo em silêncio. Por isso mostra onde ele aparece e lembra que
 * pausar esconde sem apagar. Devolve se excluiu.
 */
import React, { useCallback } from 'react';
import toast from 'react-hot-toast';

import * as storesApi from '../../../services/storesApi';
import { useConfirm } from '../../../hooks/useConfirm';

export function useExcluirProduto(): [React.ReactNode, (alvo: { id: string | number; name: string }) => Promise<boolean>] {
  const [ConfirmDialog, confirmar] = useConfirm();

  const excluir = useCallback(async (alvo: { id: string | number; name: string }): Promise<boolean> => {
    const id = String(alvo.id);
    const partes: string[] = [];
    try {
      const data = await storesApi.getProductUso(id);
      if (data.combos) partes.push(`Sai de ${data.combos} combo${data.combos > 1 ? 's' : ''}.`);
      if (data.pedidos) partes.push(`${data.pedidos} pedido${data.pedidos > 1 ? 's' : ''} antigo${data.pedidos > 1 ? 's' : ''} continua${data.pedidos > 1 ? 'm' : ''} com o nome do item.`);
    } catch { /* sem o uso, confirma do mesmo jeito */ }
    partes.push('Para tirar só do cardápio por um tempo, pause em vez de excluir.');
    const ok = await confirmar({
      title: `Excluir "${alvo.name}"?`,
      message: partes.join(' '),
      confirmText: 'Excluir produto',
      variant: 'danger',
    });
    if (!ok) return false;
    try {
      await storesApi.deleteStoreProduct(id);
      toast.success('Produto excluído');
      return true;
    } catch {
      toast.error('Não foi possível excluir o produto');
      return false;
    }
  }, [confirmar]);

  return [ConfirmDialog, excluir];
}
