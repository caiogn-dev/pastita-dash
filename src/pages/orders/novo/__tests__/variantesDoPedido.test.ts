/**
 * Tamanho/porção no criador de pedidos (05/12): "Tornedor tem 5 e 10 pessoas
 * e não consigo escolher". Cada tamanho vira uma linha própria do pedido.
 */
import { variantesAtivas, linhaDaVariante, itemDoPedido } from '../variantesDoPedido';

const tornedor: any = {
  id: 'p1', name: 'Tornedor', price: 299, preco_vigente: 250, track_stock: false, stock_quantity: 0,
  variants: [
    { id: 'v10', name: '10 pessoas', price: '580.00', is_active: true, sort_order: 2, stock_quantity: 0 },
    { id: 'v5', name: '5 pessoas', price: '299.00', is_active: true, sort_order: 1, stock_quantity: 0 },
    { id: 'vx', name: 'Velha', price: '1.00', is_active: false, sort_order: 0, stock_quantity: 0 },
  ],
};

it('lista só os tamanhos ativos, na ordem do cadastro', () => {
  expect(variantesAtivas(tornedor).map((v) => v.id)).toEqual(['v5', 'v10']);
  expect(variantesAtivas({ ...tornedor, variants: undefined })).toEqual([]);
});

it('a linha do tamanho tem chave, nome e preço próprios', () => {
  const linha = linhaDaVariante(tornedor, tornedor.variants[0]);
  expect(linha.product.id).toBe('p1:v10');
  expect(linha.product.name).toBe('Tornedor · 10 pessoas');
  expect(Number(linha.product.price)).toBe(580);
  // promoção do produto base não vale para o tamanho com preço próprio
  expect((linha.product as any).preco_vigente).toBeNull();
  expect(linha.variant).toEqual({ id: 'v10', nome: '10 pessoas', produtoId: 'p1' });
});

it('tamanho sem preço usa o preço vigente do produto', () => {
  const linha = linhaDaVariante(tornedor, { ...tornedor.variants[1], price: null });
  expect(Number(linha.product.price)).toBe(250);
});

it('vai ao servidor como produto + variant_id', () => {
  const linha = linhaDaVariante(tornedor, tornedor.variants[0]);
  expect(itemDoPedido({ ...linha, quantity: 2 })).toEqual({ product_id: 'p1', variant_id: 'v10', quantity: 2 });
  expect(itemDoPedido({ product: tornedor, quantity: 1 })).toEqual({ product_id: 'p1', quantity: 1 });
  expect(itemDoPedido({ product: tornedor, quantity: 1, combo: { id: 'c1', selections: { g: ['a'] }, resumo: '' } }))
    .toEqual({ combo_id: 'c1', selections: { g: ['a'] }, quantity: 1 });
});
