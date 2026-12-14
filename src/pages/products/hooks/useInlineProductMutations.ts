import { useCallback, useRef } from 'react';
import type { Product } from '../../../services/products';
import type { EstadoDaPausa } from '../../../components/products/pausaDoProduto';
import * as storesApi from '../../../services/storesApi';

interface Args {
  products: Product[];
  setProducts: (updater: (prev: Product[]) => Product[]) => void;
  onError: (err: unknown) => void;
}

export function useInlineProductMutations({ products, setProducts, onError }: Args) {
  const debouncers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const originais = useRef<Record<string, number | undefined>>({});

  const patchLocal = useCallback((id: string, patch: Partial<Product>) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, [setProducts]);

  const run = useCallback(async (id: string, patch: Partial<Product>, call: () => Promise<unknown>) => {
    const before = products.find((p) => p.id === id);
    patchLocal(id, patch);
    try { await call(); }
    catch (err) { if (before) patchLocal(id, before); onError(err); }
  }, [products, patchLocal, onError]);

  const setPrice = useCallback((id: string, price: number) =>
    run(id, { price }, () => storesApi.updateProduct(id, { price })), [run]);

  const setStatus = useCallback((id: string, active: boolean) =>
    run(id, { status: active ? 'active' : 'inactive' } as Partial<Product>,
      () => storesApi.updateProduct(id, { status: active ? 'active' : 'inactive' })), [run]);

  const setFeatured = useCallback((id: string, featured: boolean) =>
    run(id, { featured } as Partial<Product>,
      () => storesApi.updateProduct(id, { featured })), [run]);

  const setStock = useCallback((id: string, qty: number) => {
    // Reverte igual ao run() acima. Sem isto o patch otimista ficava na tela
    // mesmo com o PATCH falhando: a lista mostrava estoque 0, o backend seguia
    // com 12, e o produto continuava vendável no cardápio público — o operador
    // só descobria quando o pedido caía.
    //
    // O "antes" é o de ANTES DA PRIMEIRA tecla da rajada: digitar "1" e "12"
    // e falhar voltava para "1", valor que nunca foi gravado (01/12).
    if (!(id in originais.current)) {
      originais.current[id] = products.find((p) => p.id === id)?.stock_quantity;
    }
    patchLocal(id, { stock_quantity: qty } as Partial<Product>);
    clearTimeout(debouncers.current[id]);
    debouncers.current[id] = setTimeout(() => {
      const antes = originais.current[id];
      delete originais.current[id];
      storesApi.updateProductStock(id, qty, 'set').catch((err) => {
        if (antes !== undefined) patchLocal(id, { stock_quantity: antes } as Partial<Product>);
        onError(err);
      });
    }, 600);
  }, [products, patchLocal, onError]);

  // A pausa já foi gravada pelo botão (POST /pause/); aqui só entra na linha
  // o estado que o servidor devolveu, sem rebuscar o cardápio inteiro.
  const setPausa = useCallback((id: string, estado: EstadoDaPausa) =>
    patchLocal(id, estado as Partial<Product>), [patchLocal]);

  return { setPrice, setStatus, setFeatured, setStock, setPausa };
}
