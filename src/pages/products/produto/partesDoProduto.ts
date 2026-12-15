/** As partes da página do produto (âncoras da coluna da esquerda). */
import type { AbaDoProduto } from '../validarProduto';

export interface SecaoDoProduto {
  id: AbaDoProduto;
  rotulo: string;
}

/** A ordem é a do `validarProduto` (o primeiro erro é o primeiro na página). */
export const SECOES: SecaoDoProduto[] = [
  { id: 'basic', rotulo: 'Básico' },
  { id: 'pricing', rotulo: 'Preço' },
  { id: 'inventory', rotulo: 'Estoque e venda' },
  { id: 'variants', rotulo: 'Variações' },
  { id: 'media', rotulo: 'Foto' },
  { id: 'seo', rotulo: 'No Google' },
  { id: 'nutrition', rotulo: 'Nutrição' },
];

export const PREFIXO_DA_SECAO = 'secao-';
