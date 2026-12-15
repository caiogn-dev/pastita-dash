/**
 * O estado de um produto em UMA palavra (DIRECAO 14/12: status = ponto +
 * palavra). A lista, a página do produto e a prévia usam a mesma régua —
 * "Pausado" na linha e "No ar" na página do mesmo item é o tipo de coisa que
 * faz o dono desconfiar da tela.
 *
 * A ordem é a do que o cliente sente: fora do cardápio vem antes de estoque,
 * e estoque antes de "no ar".
 */
import type { BadgeTone } from '../../components/ui/Badge';
import { estaPausado } from '../../components/products/pausaDoProduto';
import { estaAcabando, estaSemEstoque, type ProdutoContavel } from './numerosDoCardapio';

export interface SeloDoProduto {
  tone: BadgeTone;
  rotulo: string;
}

export interface ProdutoComEstado extends ProdutoContavel {
  is_paused?: boolean;
  paused_until?: string | null;
}

const FORA_DO_CARDAPIO: Record<string, SeloDoProduto> = {
  draft: { tone: 'neutral', rotulo: 'Rascunho' },
  inactive: { tone: 'neutral', rotulo: 'Pausado' },
  discontinued: { tone: 'neutral', rotulo: 'Descontinuado' },
  out_of_stock: { tone: 'warning', rotulo: 'Esgotado' },
};

export function seloDoProduto(p: ProdutoComEstado, agora: Date = new Date()): SeloDoProduto {
  const status = p.status ?? 'active';
  if (status !== 'active') return FORA_DO_CARDAPIO[status] ?? { tone: 'neutral', rotulo: 'Fora do ar' };
  // Pausa por tempo: volta sozinha, então é atenção, não desligado.
  if (estaPausado(p, agora)) return { tone: 'warning', rotulo: 'Pausado' };
  // Sem estoque ainda aparece para o cliente: ele pede e você cancela.
  if (estaSemEstoque(p)) return { tone: 'danger', rotulo: 'Sem estoque' };
  if (estaAcabando(p)) return { tone: 'warning', rotulo: 'Acabando' };
  return { tone: 'success', rotulo: 'No ar' };
}
