/**
 * Tamanho/porção antes de entrar no pedido (05/12): um toque no tamanho e ele
 * entra com o preço dele. Tamanho esgotado (com controle de estoque) não entra.
 */
import React from 'react';
import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from '../../../components/ui';
import { formatCurrency } from '../../../utils/formatters';
import type { Product, ProductVariant } from '../../../services/products';
import { precoDaVariante, variantesAtivas } from './variantesDoPedido';

export function EscolhaDoTamanho({ produto, onFechar, onEscolher }: {
  produto: Product;
  onFechar: () => void;
  onEscolher: (v: ProductVariant) => void;
}) {
  return (
    <Modal open onClose={onFechar} ariaLabel={produto.name} size="md">
      <ModalHeader title={produto.name} />
      <ModalBody>
        <ul className="grid gap-2 sm:grid-cols-2">
          {variantesAtivas(produto).map((v) => {
            const esgotado = Boolean(produto.track_stock) && (Number(v.stock_quantity) || 0) <= 0;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  disabled={esgotado}
                  onClick={() => onEscolher(v)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border-token px-4 py-3 text-left text-sm hover:border-brand hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="font-medium text-fg-token">{v.name}</span>
                  <span className="tabular-nums text-fg-muted-token">
                    {esgotado ? 'Esgotado' : formatCurrency(precoDaVariante(produto, v))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onFechar}>Cancelar</Button>
      </ModalFooter>
    </Modal>
  );
}
