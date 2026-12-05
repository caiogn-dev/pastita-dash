/**
 * Tamanho/porção do produto no criador de pedidos (05/12).
 *
 * Dono: "Tornedor tem 5 e 10 pessoas e no criador de pedidos não consigo
 * escolher". Cada tamanho entra como uma linha própria (chave produto:variante,
 * como o combo), com o nome e o preço dele, e vai ao servidor como
 * product_id + variant_id — é o servidor que confere e cobra.
 */
import type { Product, ProductVariant } from '../../../services/products';
import type { CartItem } from '../../../components/orders/newOrder/types';
import { precoVigenteDoProduto } from '../../../utils/precoVigente';

export function variantesAtivas(p: Pick<Product, 'variants'>): ProductVariant[] {
  return [...(p.variants ?? [])]
    .filter((v) => v.is_active !== false)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

/** Preço do tamanho; sem preço próprio, o do produto (mesma regra do servidor). */
export function precoDaVariante(p: Product, v: ProductVariant): number {
  const proprio = Number(v.price);
  return proprio > 0 ? proprio : precoVigenteDoProduto(p as never);
}

export function linhaDaVariante(p: Product, v: ProductVariant): CartItem {
  return {
    product: {
      ...p,
      id: `${p.id}:${v.id}`,
      name: `${p.name} · ${v.name}`,
      price: precoDaVariante(p, v),
      // A linha já carrega o preço do tamanho: a promoção do produto base não vale aqui.
      preco_vigente: null,
      stock_quantity: v.stock_quantity ?? p.stock_quantity,
    } as Product,
    quantity: 1,
    variant: { id: v.id, nome: v.name, produtoId: p.id },
  };
}

/** Linha do carrinho → item do POST do pedido. */
export function itemDoPedido(c: CartItem) {
  if (c.combo) return { combo_id: c.combo.id, selections: c.combo.selections, quantity: c.quantity };
  if (c.variant) return { product_id: c.variant.produtoId, variant_id: c.variant.id, quantity: c.quantity };
  return { product_id: c.product.id, quantity: c.quantity };
}
