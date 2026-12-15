/**
 * Os números do Cardápio — a contagem de cada aba da lista (eram os quatro
 * cartões do topo até 14/12).
 *
 * Separados da tela porque contagem com regra ("sem estoque" só vale para
 * quem controla estoque) é exatamente o tipo de coisa que envelhece errado
 * dentro do JSX.
 */
import { estaPausado } from '../../components/products/pausaDoProduto';

export interface ProdutoContavel {
  status?: string;
  stock_quantity?: number | null;
  track_stock?: boolean;
  low_stock_threshold?: number | null;
  image?: string | null;
  image_url?: string | null;
  main_image?: string | null;
  main_image_url?: string | null;
  is_paused?: boolean;
  paused_until?: string | null;
}

/**
 * No ar = ativo e sem pausa por tempo correndo. A pausa de 2 h tira o item do
 * cardápio do mesmo jeito que o switch: na aba "No ar" ele mentiria.
 */
export function estaNoAr(p: ProdutoContavel, agora: Date = new Date()): boolean {
  return p.status === 'active' && !estaPausado(p, agora);
}

/** A foto que o cliente vê. O backend entrega em `main_image_url` (ver insightsDeCardapio). */
export function fotoDoProduto(p: ProdutoContavel): string | null {
  return p.main_image_url || p.image_url || p.image || p.main_image || null;
}

/** Controla estoque e zerou. Quem não controla é ilimitado por decisão, não por falta. */
export function estaSemEstoque(p: ProdutoContavel): boolean {
  return p.track_stock !== false && Number(p.stock_quantity ?? 0) <= 0;
}

/** Ainda tem, mas chegou no alerta de estoque baixo da própria loja. */
export function estaAcabando(p: ProdutoContavel): boolean {
  if (!p.track_stock) return false;
  const q = Number(p.stock_quantity ?? 0);
  const minimo = Number(p.low_stock_threshold ?? 0);
  return q > 0 && minimo > 0 && q <= minimo;
}

export interface NumerosDoCardapio {
  cadastrados: number;
  ativos: number;
  pausados: number;
  semEstoque: number;
}

export function numerosDoCardapio(produtos: ProdutoContavel[]): NumerosDoCardapio {
  const ativos = produtos.filter((p) => estaNoAr(p)).length;
  return {
    cadastrados: produtos.length,
    ativos,
    pausados: produtos.length - ativos,
    // Produto que não controla estoque nunca está "sem estoque": ele é
    // ilimitado por decisão da loja, não por falta.
    semEstoque: produtos.filter(estaSemEstoque).length,
  };
}

/**
 * As abas da lista (14/12). `acabando` e `sem_foto` vieram do bloco "O que
 * pede atenção": viraram recorte da lista, com contagem, em vez de frase.
 */
export type EstadoDoProduto = 'todos' | 'no_ar' | 'pausados' | 'sem_estoque' | 'acabando' | 'sem_foto';

/**
 * Os filtros rápidos do Cardápio (e os cards clicáveis) usam a MESMA régua
 * dos números do topo — um card que diz "2 sem estoque" e um filtro que
 * mostra 3 é o tipo de divergência que tira a confiança na tela.
 */
export function filtrarPorEstado<T extends ProdutoContavel>(produtos: T[], estado: EstadoDoProduto): T[] {
  switch (estado) {
    case 'no_ar':
      return produtos.filter((p) => estaNoAr(p));
    case 'pausados':
      return produtos.filter((p) => !estaNoAr(p));
    case 'sem_estoque':
      return produtos.filter(estaSemEstoque);
    case 'acabando':
      return produtos.filter(estaAcabando);
    case 'sem_foto':
      return produtos.filter((p) => !fotoDoProduto(p));
    default:
      return produtos;
  }
}
