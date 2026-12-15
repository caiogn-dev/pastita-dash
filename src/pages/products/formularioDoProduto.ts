/**
 * O formulário de um produto a partir do que o servidor guarda — UMA função,
 * usada pelo modal (criar) e pela página do produto (editar). Duas cópias
 * desse mapeamento divergem no primeiro campo novo, e aí um dos dois lados
 * grava o campo em branco sem ninguém ver.
 */
import type { StoreProduct, StoreProductInput } from '../../services/storesApi';

/** `attributes` é JSON livre: alguém vai salvar string onde devia ser lista. */
export const itensInclusos = (attributes?: Record<string, unknown>): string[] => {
  const bruto = attributes?.inclui;
  if (typeof bruto === 'string') return bruto.trim() ? [bruto] : [];
  if (!Array.isArray(bruto)) return [];
  return bruto.map((item) => String(item)).filter((item) => item.trim());
};

/** O produto salvo, como o formulário edita. */
export function formularioDoProduto(p: StoreProduct, storeId: string): StoreProductInput {
  return {
    store: storeId || p.store || '',
    name: p.name || '',
    description: p.description || '',
    short_description: p.short_description || '',
    sku: p.sku || '',
    barcode: p.barcode || '',
    price: p.price || 0,
    compare_at_price: p.compare_at_price,
    promo_price: p.promo_price ?? undefined,
    promo_weekday: p.promo_weekday ?? undefined,
    regras_de_venda: p.regras_de_venda ?? {},
    cost_price: p.cost_price,
    category: p.category ?? null,
    product_type: p.product_type ?? null,
    type_attributes: p.type_attributes || {},
    attributes: (p as unknown as { attributes?: Record<string, unknown> }).attributes || {},
    track_stock: p.track_stock ?? true,
    stock_quantity: p.stock_quantity || 0,
    low_stock_threshold: p.low_stock_threshold || 5,
    allow_backorder: p.allow_backorder ?? false,
    pausar_ao_zerar: p.pausar_ao_zerar ?? false,
    is_brinde: p.is_brinde ?? false,
    status: p.status || 'active',
    featured: p.featured ?? false,
    tags: p.tags || [],
    meta_title: p.meta_title || '',
    meta_description: p.meta_description || '',
  };
}

/** Os campos que a página compara para contar "3 alterações". */
export const CAMPOS_DO_FORMULARIO: (keyof StoreProductInput)[] = [
  'name', 'description', 'short_description', 'sku', 'barcode', 'price', 'compare_at_price',
  'promo_price', 'promo_weekday', 'regras_de_venda', 'cost_price', 'category', 'product_type',
  'type_attributes', 'attributes', 'track_stock', 'stock_quantity', 'low_stock_threshold',
  'allow_backorder', 'pausar_ao_zerar', 'is_brinde', 'status', 'featured', 'main_image',
  'main_image_url', 'meta_title', 'meta_description',
];

const igual = (a: unknown, b: unknown): boolean => {
  // undefined, null e '' são "vazio" para o lojista: trocar um pelo outro não é alteração.
  const vazio = (v: unknown) => v === undefined || v === null || v === '';
  if (vazio(a) && vazio(b)) return true;
  if (typeof a === 'object' || typeof b === 'object') return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  return a === b;
};

/** Quais campos mudaram desde o que está gravado. */
export function camposAlterados(atual: StoreProductInput, gravado: StoreProductInput): (keyof StoreProductInput)[] {
  return CAMPOS_DO_FORMULARIO.filter((c) => !igual(atual[c], gravado[c]));
}
